import { randomInt } from 'node:crypto';
import {
  validateAndNormalizePhone,
  detectCountryFromE164,
  formatE164ForDisplay,
} from '../utils/phoneUtils.ts';
import { talksasaSmsService } from './talksasaSmsService.ts';

export interface OtpChallengeRecord {
  id: string;
  phoneE164: string;
  code: string;
  purpose: 'REGISTRATION' | 'LOGIN' | 'PROFILE_UPDATE' | 'PAYOUT_SETUP';
  userId?: string;
  expiresAt: number;
  attemptsRemaining: number;
  lockedUntil?: number;
  verified: boolean;
  createdAt: string;
}

export interface VerifiedPhoneRecord {
  phoneE164: string;
  verifiedAt: string;
  method: 'SMS_OTP' | 'SEEDED_KYC';
  userId?: string;
}

class PhoneServiceStore {
  private challenges: Map<string, OtpChallengeRecord> = new Map();
  private verifiedPhones: Map<string, VerifiedPhoneRecord> = new Map();

  constructor() {
    // Seed verified KYC phone records for built-in test & demo accounts (strict E.164)
    const seeded: Array<{ phone: string; userId: string }> = [
      { phone: '+254712345678', userId: 'user_mohammed' },
      { phone: '+254712987654', userId: 'host_james' },
      { phone: '+254722112233', userId: 'landlord_peter' },
      { phone: '+254733445512', userId: 'agt_sarah_prime' },
      { phone: '+254700000001', userId: 'admin_super' },
      { phone: '+254700000002', userId: 'admin_finance' },
      { phone: '+254798112233', userId: 'user_amina' },
    ];
    const now = new Date().toISOString();
    seeded.forEach((s) => {
      this.verifiedPhones.set(s.phone, {
        phoneE164: s.phone,
        verifiedAt: now,
        method: 'SEEDED_KYC',
        userId: s.userId,
      });
    });
  }

  normalizeOrThrow(rawPhone: string, countryIso: string = 'KE'): string {
    const res = validateAndNormalizePhone(rawPhone, countryIso);
    if (!res.valid || !res.e164) {
      throw new Error(res.error || 'Invalid phone number.');
    }
    return res.e164;
  }

  normalizeSafe(rawPhone: string, countryIso: string = 'KE') {
    return validateAndNormalizePhone(rawPhone, countryIso);
  }

  isPhoneVerified(phoneE164: string): boolean {
    const normalized = this.normalizeSafe(phoneE164, detectCountryFromE164(phoneE164).iso);
    if (!normalized.valid || !normalized.e164) return false;
    return this.verifiedPhones.has(normalized.e164);
  }

  getVerifiedRecord(phoneE164: string): VerifiedPhoneRecord | undefined {
    const normalized = this.normalizeSafe(phoneE164, detectCountryFromE164(phoneE164).iso);
    if (!normalized.valid || !normalized.e164) return undefined;
    return this.verifiedPhones.get(normalized.e164);
  }

  markUnverified(phoneE164: string) {
    this.verifiedPhones.delete(phoneE164);
  }

  /**
   * Issues a cryptographic 6-digit OTP bound to normalized E.164.
   * Format validity NEVER grants verification; user must verify code via verifyOtp().
   */
  issueOtp(params: {
    phone: string;
    countryIso?: string;
    purpose?: OtpChallengeRecord['purpose'];
    userId?: string;
  }) {
    const e164 = this.normalizeOrThrow(params.phone, params.countryIso || 'KE');
    const existing = this.challenges.get(e164);
    if (existing) {
      const elapsedMs = Date.now() - new Date(existing.createdAt).getTime();
      if (elapsedMs >= 0 && elapsedMs < 30_000) {
        const waitSecs = Math.max(1, Math.ceil((30_000 - elapsedMs) / 1000));
        const err: any = new Error(`Please wait ${waitSecs} second(s) before requesting another OTP code.`);
        err.statusCode = 429;
        err.code = 'OTP_COOLDOWN';
        throw err;
      }
    }

    const code = String(randomInt(100000, 999999));
    const id = `otp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const ttlMs = 5 * 60 * 1000;

    const record: OtpChallengeRecord = {
      id,
      phoneE164: e164,
      code,
      purpose: params.purpose || 'LOGIN',
      userId: params.userId,
      expiresAt: Date.now() + ttlMs,
      attemptsRemaining: 5,
      verified: false,
      createdAt: new Date().toISOString(),
    };

    this.challenges.set(e164, record);

    const masked = `${e164.slice(0, 6)}•••${e164.slice(-3)}`;
    const hasLiveGateway =
      Boolean(process.env.AFRICASTALKING_API_KEY) || talksasaSmsService.isConfigured();
    const isProd = process.env.NODE_ENV === 'production';
    return {
      success: true,
      challengeId: id,
      phoneE164: e164,
      formattedPhone: formatE164ForDisplay(e164),
      maskedTarget: masked,
      expiresInSeconds: 300,
      verified: false,
      smsGateway: talksasaSmsService.isConfigured() ? ('TALKSASA' as const) : ('SANDBOX' as const),
      // Sandbox SMS preview code is strictly omitted in production
      sandboxCode: isProd || hasLiveGateway ? undefined : code,
      message: `6-digit verification code sent to ${masked}. Valid for 5 minutes.`,
    };
  }

  async issueOtpWithSms(params: {
    phone: string;
    countryIso?: string;
    purpose?: OtpChallengeRecord['purpose'];
    userId?: string;
  }) {
    const baseResult = this.issueOtp(params);
    const challenge = this.challenges.get(baseResult.phoneE164);

    if (!talksasaSmsService.isConfigured() || !challenge) {
      return {
        ...baseResult,
        smsGateway: 'SANDBOX' as const,
        smsDispatched: false,
      };
    }

    const smsResult = await talksasaSmsService.sendOtpSms({
      to: baseResult.phoneE164,
      countryIso: params.countryIso || 'KE',
      code: challenge.code,
      expiresMinutes: 5,
    });

    return {
      ...baseResult,
      smsGateway: smsResult.gateway,
      smsDispatched: smsResult.sent,
      ...(smsResult.messageId ? { smsMessageId: smsResult.messageId } : {}),
      ...(smsResult.error ? { smsError: smsResult.error } : {}),
      message: smsResult.sent
        ? `6-digit verification code dispatched via TalkSasa SMS to ${baseResult.maskedTarget}. Valid for 5 minutes.`
        : baseResult.message,
    };
  }

  verifyOtp(params: { phone: string; countryIso?: string; code: string; userId?: string }) {
    const e164 = this.normalizeOrThrow(params.phone, params.countryIso || 'KE');
    const challenge = this.challenges.get(e164);

    if (!challenge) {
      return {
        success: false,
        verified: false,
        statusCode: 400,
        error: 'No active OTP request found for this number. Request a new code.',
      };
    }

    if (challenge.lockedUntil && Date.now() < challenge.lockedUntil) {
      const waitSecs = Math.ceil((challenge.lockedUntil - Date.now()) / 1000);
      return {
        success: false,
        verified: false,
        statusCode: 429,
        locked: true,
        error: `Too many failed OTP attempts. Try again in ${waitSecs} seconds.`,
      };
    }

    if (Date.now() > challenge.expiresAt) {
      this.challenges.delete(e164);
      return {
        success: false,
        verified: false,
        statusCode: 400,
        expired: true,
        error: 'OTP code has expired. Please request a fresh verification code.',
      };
    }

    const supplied = String(params.code || '').trim();
    if (!supplied || supplied !== challenge.code) {
      challenge.attemptsRemaining -= 1;
      if (challenge.attemptsRemaining <= 0) {
        challenge.lockedUntil = Date.now() + 5 * 60 * 1000;
        return {
          success: false,
          verified: false,
          statusCode: 429,
          locked: true,
          attemptsRemaining: 0,
          error: 'Maximum OTP verification attempts exceeded. Number temporarily locked for 5 minutes.',
        };
      }
      return {
        success: false,
        verified: false,
        statusCode: 400,
        attemptsRemaining: challenge.attemptsRemaining,
        error: `Invalid OTP code. ${challenge.attemptsRemaining} attempt(s) remaining.`,
      };
    }

    challenge.verified = true;
    this.challenges.delete(e164);

    const verifiedRec: VerifiedPhoneRecord = {
      phoneE164: e164,
      verifiedAt: new Date().toISOString(),
      method: 'SMS_OTP',
      userId: params.userId || challenge.userId,
    };
    this.verifiedPhones.set(e164, verifiedRec);

    return {
      success: true,
      verified: true,
      statusCode: 200,
      phoneE164: e164,
      verifiedAt: verifiedRec.verifiedAt,
      message: 'Phone number verified successfully.',
    };
  }
}

export const phoneService = new PhoneServiceStore();
