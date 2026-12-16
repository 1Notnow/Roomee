import { validateAndNormalizePhone } from '../utils/phoneUtils.ts';

export type SmsCategory =
  | 'OTP_VERIFICATION'
  | 'VIEWING_ALERT'
  | 'LEASE_NOTICE'
  | 'PAYMENT_RECEIPT'
  | 'TEST_SMS';

export interface TalksasaRuntimeConfig {
  apiToken: string;
  senderId: string;
  baseUrl: string;
}

export interface SmsDeliveryRecord {
  id: string;
  timestamp: string;
  maskedRecipient: string;
  senderId: string;
  messagePreview: string;
  category: SmsCategory;
  gateway: 'TALKSASA';
  status: 'SENT' | 'FAILED';
  messageId?: string;
  costOrUnits?: string;
  error?: string;
}

export interface TalksasaPublicStatus {
  configured: boolean;
  gateway: 'TALKSASA' | 'SANDBOX';
  source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  baseUrl: string;
  senderId: string;
  apiTokenMasked: string;
  hasApiToken: boolean;
  verifiedAt: string | null;
  lastVerifyOk: boolean | null;
  lastVerifyError: string | null;
  balanceLabel: string | null;
  recentDeliveries: SmsDeliveryRecord[];
}

const DEFAULT_TALKSASA_BASE_URL = 'https://bulksms.talksasa.com/api/v3';
const SENDER_ID_REGEX = /^[A-Za-z0-9 _-]{2,11}$/;

function sanitizeText(value: string): string {
  return String(value || '').replace(/[\r\n\0]+/g, ' ').trim();
}

export function maskPhoneNumber(e164: string): string {
  const clean = sanitizeText(e164);
  if (clean.length <= 6) return '***';
  return `${clean.slice(0, 6)}•••${clean.slice(-3)}`;
}

function maskToken(token: string): string {
  const clean = String(token || '').trim();
  if (!clean) return '';
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 4)}•••${clean.slice(-4)}`;
}

function validateTalksasaBaseUrl(rawUrl: string): string {
  const candidate = (rawUrl || DEFAULT_TALKSASA_BASE_URL).trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    const err: any = new Error('Please enter a valid HTTPS TalkSasa API base URL.');
    err.statusCode = 400;
    throw err;
  }

  if (parsed.protocol !== 'https:') {
    const err: any = new Error('TalkSasa API base URL must use HTTPS.');
    err.statusCode = 400;
    throw err;
  }

  const host = parsed.hostname.toLowerCase();
  const isTalksasaHost = host === 'bulksms.talksasa.com' || host.endsWith('.talksasa.com');
  if (!isTalksasaHost) {
    const err: any = new Error(
      'TalkSasa API base URL host must be bulksms.talksasa.com or an official talksasa.com subdomain.'
    );
    err.statusCode = 400;
    throw err;
  }

  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

class TalksasaSmsService {
  private runtimeOverride: Partial<TalksasaRuntimeConfig> | null = null;
  private verifiedAt: string | null = null;
  private lastVerifyOk: boolean | null = null;
  private lastVerifyError: string | null = null;
  private balanceLabel: string | null = null;
  private deliveries: SmsDeliveryRecord[] = [];

  private readEnvConfig(): TalksasaRuntimeConfig {
    let baseUrl = DEFAULT_TALKSASA_BASE_URL;
    try {
      baseUrl = validateTalksasaBaseUrl(
        process.env.TALKSASA_BASE_URL || DEFAULT_TALKSASA_BASE_URL
      );
    } catch {
      baseUrl = DEFAULT_TALKSASA_BASE_URL;
    }

    const rawSender = sanitizeText(process.env.TALKSASA_SENDER_ID || 'TALKSASA').slice(0, 11);
    return {
      apiToken: String(process.env.TALKSASA_API_TOKEN || '').trim(),
      senderId: SENDER_ID_REGEX.test(rawSender) ? rawSender : 'TALKSASA',
      baseUrl,
    };
  }

  private getEffectiveConfig(): {
    config: TalksasaRuntimeConfig;
    source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  } {
    const envCfg = this.readEnvConfig();
    if (this.runtimeOverride && this.runtimeOverride.apiToken) {
      return {
        config: {
          apiToken: this.runtimeOverride.apiToken,
          senderId: this.runtimeOverride.senderId || envCfg.senderId,
          baseUrl: this.runtimeOverride.baseUrl || envCfg.baseUrl,
        },
        source: 'ADMIN_RUNTIME',
      };
    }

    if (envCfg.apiToken) {
      return { config: envCfg, source: 'ENVIRONMENT' };
    }

    return { config: envCfg, source: 'UNCONFIGURED' };
  }

  private recordDelivery(entry: SmsDeliveryRecord) {
    this.deliveries.unshift(entry);
    if (this.deliveries.length > 100) {
      this.deliveries = this.deliveries.slice(0, 100);
    }
  }

  isConfigured(): boolean {
    const { config } = this.getEffectiveConfig();
    return Boolean(config.apiToken && config.senderId);
  }

  getSanitizedStatus(): TalksasaPublicStatus {
    const { config, source } = this.getEffectiveConfig();
    const configured = Boolean(config.apiToken && config.senderId);
    return {
      configured,
      gateway: configured ? 'TALKSASA' : 'SANDBOX',
      source,
      baseUrl: config.baseUrl,
      senderId: config.senderId,
      apiTokenMasked: maskToken(config.apiToken),
      hasApiToken: Boolean(config.apiToken),
      verifiedAt: this.verifiedAt,
      lastVerifyOk: this.lastVerifyOk,
      lastVerifyError: this.lastVerifyError,
      balanceLabel: this.balanceLabel,
      recentDeliveries: [...this.deliveries],
    };
  }

  updateRuntimeConfig(input: {
    apiToken?: string;
    senderId?: string;
    baseUrl?: string;
  }): TalksasaPublicStatus {
    const existing = this.getEffectiveConfig().config;
    const nextToken =
      input.apiToken !== undefined && input.apiToken.trim().length > 0
        ? input.apiToken.trim()
        : existing.apiToken;

    if (!nextToken) {
      const err: any = new Error('A valid TalkSasa API Bearer token is required.');
      err.statusCode = 400;
      throw err;
    }

    const rawSender = sanitizeText(input.senderId ?? existing.senderId ?? 'TALKSASA');
    if (!SENDER_ID_REGEX.test(rawSender)) {
      const err: any = new Error(
        'Sender ID must be 2 to 11 characters using letters, numbers, spaces, hyphens, or underscores.'
      );
      err.statusCode = 400;
      throw err;
    }

    const baseUrl = validateTalksasaBaseUrl(input.baseUrl ?? existing.baseUrl);

    this.runtimeOverride = {
      apiToken: nextToken,
      senderId: rawSender,
      baseUrl,
    };

    this.verifiedAt = null;
    this.lastVerifyOk = null;
    this.lastVerifyError = null;
    this.balanceLabel = null;

    return this.getSanitizedStatus();
  }

  clearRuntimeConfig(): TalksasaPublicStatus {
    this.runtimeOverride = null;
    this.verifiedAt = null;
    this.lastVerifyOk = null;
    this.lastVerifyError = null;
    this.balanceLabel = null;
    return this.getSanitizedStatus();
  }

  async verifyConnection(): Promise<{
    verified: boolean;
    verifiedAt: string;
    balanceLabel?: string | null;
    error?: string;
  }> {
    const { config } = this.getEffectiveConfig();
    const nowIso = new Date().toISOString();

    if (!config.apiToken) {
      this.verifiedAt = nowIso;
      this.lastVerifyOk = false;
      this.lastVerifyError = 'TalkSasa API token is not configured.';
      this.balanceLabel = null;
      return {
        verified: false,
        verifiedAt: nowIso,
        error: 'TalkSasa API token is not configured.',
      };
    }

    const candidatePaths = ['/balance', '/me'];
    let lastError = 'TalkSasa verification failed.';

    for (const pathSuffix of candidatePaths) {
      try {
        const res = await fetch(`${config.baseUrl}${pathSuffix}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${config.apiToken}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        });

        const payload: any = await res.json().catch(() => ({}));
        if (res.status === 404 && pathSuffix === '/balance') {
          continue;
        }

        if (res.ok && payload?.status !== 'error') {
          const dataObj = payload?.data ?? payload ?? {};
          const rawUnits =
            dataObj?.remaining_units ??
            dataObj?.sms_balance ??
            dataObj?.balance ??
            dataObj?.credits;
          const balanceText =
            rawUnits !== undefined && rawUnits !== null
              ? `${String(rawUnits)} units`
              : 'Account Connected';

          this.verifiedAt = nowIso;
          this.lastVerifyOk = true;
          this.lastVerifyError = null;
          this.balanceLabel = balanceText;

          return {
            verified: true,
            verifiedAt: nowIso,
            balanceLabel: balanceText,
          };
        }

        lastError = sanitizeText(
          payload?.message || payload?.error || `TalkSasa API returned HTTP ${res.status}`
        );
        break;
      } catch (err: any) {
        lastError = sanitizeText(err?.message || 'Unable to connect to TalkSasa API.');
        break;
      }
    }

    this.verifiedAt = nowIso;
    this.lastVerifyOk = false;
    this.lastVerifyError = lastError;
    this.balanceLabel = null;

    return {
      verified: false,
      verifiedAt: nowIso,
      error: lastError,
    };
  }

  async sendSms(params: {
    to: string;
    countryIso?: string;
    message: string;
    senderIdOverride?: string;
    category?: SmsCategory;
    redactPreview?: boolean;
  }): Promise<{
    sent: boolean;
    gateway: 'TALKSASA' | 'SANDBOX';
    messageId?: string;
    error?: string;
  }> {
    const phoneCheck = validateAndNormalizePhone(params.to, params.countryIso || 'KE');
    if (!phoneCheck.valid || !phoneCheck.e164) {
      const err: any = new Error(phoneCheck.error || 'Valid recipient phone number is required.');
      err.statusCode = 400;
      throw err;
    }

    const cleanMessage = String(params.message || '').trim();
    if (!cleanMessage) {
      const err: any = new Error('SMS message content cannot be empty.');
      err.statusCode = 400;
      throw err;
    }

    const { config } = this.getEffectiveConfig();
    if (!config.apiToken) {
      return {
        sent: false,
        gateway: 'SANDBOX',
        error: 'TalkSasa API token is not configured.',
      };
    }

    const senderId = sanitizeText(params.senderIdOverride || config.senderId || 'TALKSASA').slice(
      0,
      11
    );
    const recipientDigits = phoneCheck.e164.replace(/^\+/, '');
    const deliveryId = `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const category = params.category || 'VIEWING_ALERT';
    const preview = params.redactPreview
      ? '[One-time verification code redacted]'
      : cleanMessage.slice(0, 72) + (cleanMessage.length > 72 ? '…' : '');

    try {
      const response = await fetch(`${config.baseUrl}/sms/send`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          recipient: recipientDigits,
          sender_id: senderId,
          type: 'plain',
          message: cleanMessage,
        }),
        signal: AbortSignal.timeout(10000),
      });

      const data: any = await response.json().catch(() => ({}));
      const isOkStatus =
        response.ok &&
        data?.status !== 'error' &&
        data?.success !== false;

      if (isOkStatus) {
        const msgUid =
          data?.data?.uid ||
          data?.uid ||
          data?.data?.id ||
          data?.message_id ||
          `ts_${Date.now()}`;
        const costText = data?.data?.cost ? String(data.data.cost) : undefined;

        this.recordDelivery({
          id: deliveryId,
          timestamp: new Date().toISOString(),
          maskedRecipient: maskPhoneNumber(phoneCheck.e164),
          senderId,
          messagePreview: preview,
          category,
          gateway: 'TALKSASA',
          status: 'SENT',
          messageId: String(msgUid),
          costOrUnits: costText,
        });

        return {
          sent: true,
          gateway: 'TALKSASA',
          messageId: String(msgUid),
        };
      }

      const errorMsg = sanitizeText(
        data?.message || data?.error || `TalkSasa API returned HTTP ${response.status}`
      );
      this.recordDelivery({
        id: deliveryId,
        timestamp: new Date().toISOString(),
        maskedRecipient: maskPhoneNumber(phoneCheck.e164),
        senderId,
        messagePreview: preview,
        category,
        gateway: 'TALKSASA',
        status: 'FAILED',
        error: errorMsg,
      });

      return {
        sent: false,
        gateway: 'TALKSASA',
        error: errorMsg,
      };
    } catch (err: any) {
      const errorMsg = sanitizeText(err?.message || 'TalkSasa SMS dispatch failed.');
      this.recordDelivery({
        id: deliveryId,
        timestamp: new Date().toISOString(),
        maskedRecipient: maskPhoneNumber(phoneCheck.e164),
        senderId,
        messagePreview: preview,
        category,
        gateway: 'TALKSASA',
        status: 'FAILED',
        error: errorMsg,
      });

      return {
        sent: false,
        gateway: 'TALKSASA',
        error: errorMsg,
      };
    }
  }

  async sendOtpSms(params: {
    to: string;
    countryIso?: string;
    code: string;
    expiresMinutes?: number;
  }) {
    const mins = params.expiresMinutes ?? 5;
    const message = `Your Roomee verification code is ${params.code}. Valid for ${mins} minutes. Never share this code with anyone.`;
    return this.sendSms({
      to: params.to,
      countryIso: params.countryIso,
      message,
      category: 'OTP_VERIFICATION',
      redactPreview: true,
    });
  }

  async sendTestSms(params: {
    to: string;
    countryIso?: string;
    message?: string;
    requestedBy: string;
  }) {
    const msg =
      params.message && params.message.trim().length > 0
        ? params.message.trim()
        : `Roomee TalkSasa SMS Gateway verification test sent by ${params.requestedBy}.`;
    return this.sendSms({
      to: params.to,
      countryIso: params.countryIso || 'KE',
      message: msg,
      category: 'TEST_SMS',
    });
  }
}

export const talksasaSmsService = new TalksasaSmsService();
