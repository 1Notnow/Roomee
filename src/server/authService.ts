import { createHash, createHmac, createVerify, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { phoneService } from './phoneService.ts';
import type { RoomeeRole } from './rbacAuthorizationEngine.ts';
import { smtpService } from './smtpService.ts';

import type { EmailAlertDigestCadence, EmailNotificationPreferences } from '../types/notifications.ts';

export const DEFAULT_EMAIL_NOTIFICATION_PREFERENCES: EmailNotificationPreferences = {
  newListings: true,
  viewingReminders: true,
  paymentConfirmations: true,
  digestCadence: 'instant',
};

export type AccountVerificationStatus = 'verified' | 'pending' | 'unverified';
export type AccountKycStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_REVIEW'
  | 'IN_REVIEW'
  | 'INFO_REQUESTED'
  | 'VERIFIED'
  | 'REJECTED';

export interface RoomeeUserAccount {
  id: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
  phoneE164: string;
  phoneVerified: boolean;
  emergencyContactName?: string;
  emergencyContactPhoneE164?: string;
  role: RoomeeRole;
  grantedRoles: RoomeeRole[];
  accountStatus: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
  verificationStatus?: AccountVerificationStatus;
  kycStatus?: AccountKycStatus;
  assignedPropertyIds: string[];
  payoutAccount?: string;
  emailNotificationPreferences?: EmailNotificationPreferences;
  signUpMethod?: 'password' | 'gmail' | 'otp' | 'seeded';
  passwordHash?: string;
  passwordSalt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SanitizedUserAccount {
  id: string;
  fullName: string;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt?: string | null;
  phoneE164: string;
  phoneVerified: boolean;
  emergencyContactName?: string;
  emergencyContactPhoneE164?: string;
  role: RoomeeRole;
  primaryRole?: RoomeeRole;
  grantedRoles: RoomeeRole[];
  accountStatus: 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';
  verificationStatus: AccountVerificationStatus;
  kycStatus: AccountKycStatus;
  assignedPropertyIds: string[];
  payoutAccount?: string;
  emailNotificationPreferences: EmailNotificationPreferences;
  hasPasswordSet: boolean;
  signUpMethod: 'password' | 'gmail' | 'otp' | 'seeded';
  createdAt: string;
  updatedAt: string;
}

export interface RoleDirectoryEntry {
  role: RoomeeRole;
  title: string;
  portalCategory: 'MARKETPLACE' | 'ADMINISTRATION';
  description: string;
  accountEmail: string;
  phoneHint: string;
  hasPasswordSet: boolean;
  isStaffRole: boolean;
}

const SESSION_SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');

const ENV_PASSCODE_BY_ROLE: Partial<Record<RoomeeRole, string>> = {
  SUPER_ADMIN: 'ROOMEE_SUPER_ADMIN_PASSCODE',
  FINANCE_ADMIN: 'ROOMEE_FINANCE_ADMIN_PASSCODE',
  LANDLORD: 'ROOMEE_LANDLORD_PASSCODE',
  AGENT: 'ROOMEE_AGENT_PASSCODE',
  CARETAKER: 'ROOMEE_HOST_PASSCODE',
  TENANT: 'ROOMEE_TENANT_PASSCODE',
  HUNTER: 'ROOMEE_HUNTER_PASSCODE',
};

function hashPasswordScrypt(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || randomBytes(16).toString('hex');
  const derived = scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

function verifyPasswordScrypt(password: string, expectedHash: string, salt: string): boolean {
  try {
    const derived = scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(expectedHash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(rawInput: string, envValue: string): boolean {
  const a = Buffer.from(rawInput, 'utf8');
  const b = Buffer.from(envValue, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

class AuthServiceStore {
  private users: Map<string, RoomeeUserAccount> = new Map();
  private revokedTokenIds: Set<string> = new Set();
  private userTokenRevokedBefore: Map<string, number> = new Map();
  private passwordResetTokens: Map<
    string,
    {
      tokenHash: string;
      userId: string;
      role: RoomeeRole;
      email: string;
      expiresAt: number;
      used: boolean;
      createdAt: string;
    }
  > = new Map();
  private resetRateLimit: Map<string, number[]> = new Map();
  private emailVerificationTokens: Map<
    string,
    {
      tokenHash: string;
      userId: string;
      role: RoomeeRole;
      email: string;
      expiresAt: number;
      used: boolean;
      createdAt: string;
    }
  > = new Map();
  private verifyEmailRateLimit: Map<string, number[]> = new Map();
  private failedLoginAttempts: Map<string, { count: number; firstAttemptAt: number; lockedUntil?: number }> =
    new Map();
  private auditEvents: Array<{
    id: string;
    actorId: string;
    actorRole: string;
    action: string;
    targetId: string;
    details: string;
    timestamp: string;
  }> = [];

  constructor() {
    const now = new Date().toISOString();
    const seeded: RoomeeUserAccount[] = [
      {
        id: 'user_mohammed',
        fullName: 'Mohammed Kamau',
        email: 'mohammed.k@roomee.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254712345678',
        phoneVerified: true,
        emergencyContactName: 'Amina Kamau',
        emergencyContactPhoneE164: '+254798112233',
        role: 'HUNTER',
        grantedRoles: ['HUNTER', 'AGENT', 'LANDLORD', 'TENANT'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'user_mohammed_tenant',
        fullName: 'Mohammed Kamau (Resident)',
        email: 'mohammed.tenant@roomee.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254712345679',
        phoneVerified: true,
        role: 'TENANT',
        grantedRoles: ['TENANT', 'HUNTER'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: ['prop_sunrise'],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'host_james',
        fullName: 'James Kariuki',
        email: 'james.host@roomee.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254712987654',
        phoneVerified: true,
        role: 'CARETAKER',
        grantedRoles: ['CARETAKER', 'HUNTER'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: ['prop_sunrise', 'prop_18k', 'prop_parkview', 'prop_alnoor', 'prop_2bed'],
        payoutAccount: 'MPESA-B2C-+254712987654',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'landlord_peter',
        fullName: 'Peter Mwangi',
        email: 'peter@sunriseproperties.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254722112233',
        phoneVerified: true,
        role: 'LANDLORD',
        grantedRoles: ['LANDLORD', 'AGENT', 'HUNTER'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: ['prop_sunrise', 'prop_18k', 'prop_parkview', 'prop_obsidian', 'prop_10k_bedsitter'],
        payoutAccount: 'PAYBILL-542542-ACC-SUNRISE01',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'agt_sarah_prime',
        fullName: 'Sarah M. Wambui',
        email: 'sarah.wambui@primehomes.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254733445512',
        phoneVerified: true,
        role: 'AGENT',
        grantedRoles: ['AGENT', 'LANDLORD', 'HUNTER'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: [
          'prop_p1',
          'prop_p2',
          'prop_p3',
          'prop_p4',
          'prop_sunrise',
          'prop_18k',
          'bld_sunrise_apt',
          'bld_obsidian_loft',
          'bld_alnoor',
        ],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'admin_finance',
        fullName: 'Alex Mwangi (Finance Controller)',
        email: 'finance@roomee.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254700000002',
        phoneVerified: true,
        role: 'FINANCE_ADMIN',
        grantedRoles: ['FINANCE_ADMIN', 'LANDLORD', 'HUNTER'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'admin_super',
        fullName: 'Roomee Operations Admin',
        email: 'admin@roomee.co.ke',
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: '+254700000001',
        phoneVerified: true,
        role: 'SUPER_ADMIN',
        grantedRoles: ['SUPER_ADMIN', 'FINANCE_ADMIN', 'LANDLORD', 'AGENT', 'CARETAKER', 'TENANT', 'HUNTER'],
        accountStatus: 'ACTIVE',
        verificationStatus: 'verified',
        kycStatus: 'VERIFIED',
        assignedPropertyIds: [],
        createdAt: now,
        updatedAt: now,
      },
    ];

    seeded.forEach((u) => {
      const envPass = this.getConfiguredEnvPasscode(u.role);
      if (envPass) {
        const { hash, salt } = hashPasswordScrypt(envPass);
        u.passwordHash = hash;
        u.passwordSalt = salt;
        u.signUpMethod = 'password';
      } else {
        delete u.passwordHash;
        delete u.passwordSalt;
        u.signUpMethod = 'seeded';
      }
      this.users.set(u.id, u);
    });
  }

  private getConfiguredEnvPasscode(role: RoomeeRole): string | undefined {
    const envVar = ENV_PASSCODE_BY_ROLE[role];
    if (!envVar) return undefined;
    const val = process.env[envVar];
    return val && val.trim().length > 0 ? val.trim() : undefined;
  }

  getGrantedRoles(user: RoomeeUserAccount): RoomeeRole[] {
    const raw = [user.role, ...(Array.isArray(user.grantedRoles) ? user.grantedRoles : [])];
    const seen = new Set<RoomeeRole>();
    for (const r of raw) {
      if (r && !seen.has(r)) {
        seen.add(r);
      }
    }
    return Array.from(seen);
  }

  hasRoleAccess(user: RoomeeUserAccount, role?: RoomeeRole | null): boolean {
    if (!role) return false;
    return this.getGrantedRoles(user).includes(role);
  }

  hasCredentialConfigured(user: RoomeeUserAccount, activeRoleOverride?: RoomeeRole): boolean {
    const effectiveRole = activeRoleOverride && this.hasRoleAccess(user, activeRoleOverride)
      ? activeRoleOverride
      : user.role;
    if (this.getConfiguredEnvPasscode(effectiveRole)) return true;
    return Boolean(user.passwordHash && user.passwordSalt);
  }

  private maskPayoutAccount(raw?: string): string | undefined {
    const clean = String(raw || '').trim();
    if (!clean) return undefined;
    if (clean.length <= 4) return '••••';
    return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
  }

  private maskPhoneForDirectory(raw?: string): string | undefined {
    const clean = String(raw || '').trim();
    if (!clean) return undefined;
    if (clean.length <= 6) return '••••';
    return `${clean.slice(0, 4)} ••• ${clean.slice(-3)}`;
  }

  sanitizeUser(
    user: RoomeeUserAccount,
    activeRoleOverride?: RoomeeRole,
    options?: { maskSensitiveContacts?: boolean }
  ): SanitizedUserAccount {
    const { passwordHash, passwordSalt, ...rest } = user;
    const grantedRoles = this.getGrantedRoles(user);
    const activeRole =
      activeRoleOverride && grantedRoles.includes(activeRoleOverride)
        ? activeRoleOverride
        : user.role;
    const defaultUnverified = user.id.startsWith('usr_');
    const maskContacts = Boolean(options?.maskSensitiveContacts);
    return {
      ...rest,
      payoutAccount: this.maskPayoutAccount(user.payoutAccount),
      emergencyContactPhoneE164: maskContacts
        ? this.maskPhoneForDirectory(user.emergencyContactPhoneE164)
        : user.emergencyContactPhoneE164,
      role: activeRole,
      primaryRole: user.role,
      grantedRoles,
      verificationStatus:
        user.verificationStatus ?? (defaultUnverified ? 'unverified' : 'verified'),
      kycStatus:
        user.kycStatus ?? (defaultUnverified ? 'NOT_SUBMITTED' : 'VERIFIED'),
      emailNotificationPreferences: this.getEmailNotificationPreferences(user.id),
      hasPasswordSet: this.hasCredentialConfigured(user, activeRole),
      signUpMethod: user.signUpMethod || (user.passwordHash ? 'password' : 'seeded'),
    };
  }

  private signToken(user: RoomeeUserAccount, activeRoleOverride?: RoomeeRole): string {
    const jti = randomBytes(12).toString('hex');
    const grantedRoles = this.getGrantedRoles(user);
    const activeRole =
      activeRoleOverride && grantedRoles.includes(activeRoleOverride)
        ? activeRoleOverride
        : user.role;
    const iat = Date.now();
    const sessionTtlMs = 12 * 60 * 60 * 1000;
    const exp = iat + sessionTtlMs;
    const payload = Buffer.from(
      JSON.stringify({
        jti,
        sub: user.id,
        role: activeRole,
        grantedRoles,
        phone: user.phoneE164,
        email: user.email,
        iat,
        exp,
      })
    ).toString('base64url');
    const sig = createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  verifySessionToken(token?: string | null): { jti: string; sub: string; role: RoomeeRole; phone: string } | null {
    if (!token || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expectedSig = createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (parsed.jti && this.revokedTokenIds.has(parsed.jti)) return null;
      if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
      const user = this.users.get(parsed.sub);
      if (!user || user.accountStatus === 'SUSPENDED') return null;
      const revokedBefore = this.userTokenRevokedBefore.get(user.id);
      if (revokedBefore && typeof parsed.iat === 'number' && parsed.iat < revokedBefore) {
        return null;
      }
      const claimedRole = this.normalizeExpectedRole(parsed.role) || user.role;
      if (!this.hasRoleAccess(user, claimedRole)) {
        return null;
      }
      return { jti: parsed.jti || '', sub: user.id, role: claimedRole, phone: user.phoneE164 };
    } catch {
      return null;
    }
  }

  revokeToken(token?: string | null): boolean {
    const verified = this.verifySessionToken(token);
    if (!verified) return false;
    if (verified.jti) {
      this.revokedTokenIds.add(verified.jti);
    }
    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: verified.sub,
      actorRole: verified.role,
      action: 'SESSION_LOGOUT',
      targetId: verified.sub,
      details: `Signed out and revoked session token for role=${verified.role}`,
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  normalizeExpectedRole(rawRole?: string): RoomeeRole | undefined {
    if (!rawRole) return undefined;
    const upper = rawRole.trim().toUpperCase();
    if (upper === 'HOST') return 'CARETAKER';
    if (upper === 'ADMIN') return 'SUPER_ADMIN';
    if (upper === 'REAL_ESTATE_AGENT' || upper === 'REAL ESTATE AGENT') return 'AGENT';
    if (upper === 'OWNER' || upper === 'LANDLORD / OWNER') return 'LANDLORD';
    return upper as RoomeeRole;
  }

  isDuplicatePhone(phoneE164: string, excludeUserId?: string): { duplicate: boolean; existingUserId?: string } {
    for (const user of this.users.values()) {
      if (user.phoneE164 === phoneE164 && user.id !== excludeUserId) {
        return { duplicate: true, existingUserId: user.id };
      }
    }
    return { duplicate: false };
  }

  isDuplicateEmail(email: string, excludeUserId?: string): boolean {
    const normalized = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized && user.id !== excludeUserId) {
        return true;
      }
    }
    return false;
  }

  findByPhone(rawPhone: string, countryIso: string = 'KE'): RoomeeUserAccount | undefined {
    const check = phoneService.normalizeSafe(rawPhone, countryIso);
    if (!check.valid || !check.e164) return undefined;
    for (const user of this.users.values()) {
      if (user.phoneE164 === check.e164) return user;
    }
    return undefined;
  }

  findByIdentifier(identifier: string, countryIso: string = 'KE'): RoomeeUserAccount | undefined {
    const clean = identifier.trim();
    if (!clean) return undefined;
    if (clean.includes('@')) {
      const lower = clean.toLowerCase();
      for (const user of this.users.values()) {
        if (user.email.toLowerCase() === lower) return user;
      }
      return undefined;
    }
    return this.findByPhone(clean, countryIso);
  }

  findById(id: string): RoomeeUserAccount | undefined {
    return this.users.get(id);
  }

  listUsers(roleFilter?: string, options?: { maskSensitiveContacts?: boolean }): SanitizedUserAccount[] {
    const all = Array.from(this.users.values());
    const target = roleFilter ? roleFilter.toUpperCase() : 'ALL';
    const filtered =
      !roleFilter || target === 'ALL'
        ? all
        : all.filter((u) => u.role === target || this.getGrantedRoles(u).includes(target as RoomeeRole));
    return filtered.map((u) => this.sanitizeUser(u, undefined, options));
  }

  getRoleLoginDirectories(): RoleDirectoryEntry[] {
    const definitions: Array<{
      role: RoomeeRole;
      defaultUserId: string;
      title: string;
      portalCategory: 'MARKETPLACE' | 'ADMINISTRATION';
      description: string;
      isStaffRole: boolean;
    }> = [
      {
        role: 'HUNTER',
        defaultUserId: 'user_mohammed',
        title: 'Hunter',
        portalCategory: 'MARKETPLACE',
        description: 'Browse verified listings, 360° tours, market insights, and instant viewing bookings.',
        isStaffRole: false,
      },
      {
        role: 'AGENT',
        defaultUserId: 'agt_sarah_prime',
        title: 'Real Estate Agent',
        portalCategory: 'MARKETPLACE',
        description: 'Manage agency portfolio, client leads, property viewings, and commissions.',
        isStaffRole: false,
      },
      {
        role: 'LANDLORD',
        defaultUserId: 'landlord_peter',
        title: 'Landlord / Owner',
        portalCategory: 'MARKETPLACE',
        description: 'List properties, manage units, issue leases, and receive rent disbursements.',
        isStaffRole: false,
      },
      {
        role: 'FINANCE_ADMIN',
        defaultUserId: 'admin_finance',
        title: 'Finance Controller',
        portalCategory: 'ADMINISTRATION',
        description: 'Audit multi-gateway payouts, ledger reconciliations, and landlord settlements.',
        isStaffRole: true,
      },
      {
        role: 'SUPER_ADMIN',
        defaultUserId: 'admin_super',
        title: 'Super Admin',
        portalCategory: 'ADMINISTRATION',
        description: 'Full platform governance, KYC document policies, CMS pages, and RBAC security.',
        isStaffRole: true,
      },
    ];

    return definitions.map((def) => {
      const account = this.users.get(def.defaultUserId);
      return {
        role: def.role,
        title: def.title,
        portalCategory: def.portalCategory,
        description: def.description,
        accountEmail: account?.email || '',
        phoneHint: account?.phoneE164 || '',
        hasPasswordSet: account ? this.hasCredentialConfigured(account, def.role) : false,
        isStaffRole: def.isStaffRole,
      };
    });
  }

  claimRoleCredential(params: {
    role: string;
    identifier: string;
    password: string;
    countryIso?: string;
  }) {
    const expectedRole = this.normalizeExpectedRole(params.role);
    if (!expectedRole) {
      throw new Error('Target role is required to claim credentials.');
    }
    const password = String(params.password || '');
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const user = this.findByIdentifier(params.identifier, params.countryIso || 'KE');
    if (!user) {
      throw new Error(`No ${expectedRole} account matched '${params.identifier}'.`);
    }
    if (!this.hasRoleAccess(user, expectedRole)) {
      const err: any = new Error(
        `ROLE_MISMATCH: Identifier '${params.identifier}' belongs to ${user.role}, not ${expectedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }
    if (user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('This account has been suspended by an administrator.');
      err.statusCode = 403;
      err.code = 'ACCOUNT_SUSPENDED';
      throw err;
    }

    if (this.hasCredentialConfigured(user, expectedRole)) {
      const err: any = new Error(
        `CREDENTIAL_ALREADY_CLAIMED: Credentials for ${expectedRole} are already locked. Please sign in with your password.`
      );
      err.statusCode = 409;
      err.code = 'CREDENTIAL_ALREADY_CLAIMED';
      throw err;
    }

    const { hash, salt } = hashPasswordScrypt(password);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    if (!user.signUpMethod || user.signUpMethod === 'seeded') {
      user.signUpMethod = 'password';
    }
    user.updatedAt = new Date().toISOString();

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: expectedRole,
      action: 'CREDENTIAL_CLAIMED',
      targetId: user.id,
      details: `First-run credential password initialized and salted via scrypt for role=${expectedRole}`,
      timestamp: new Date().toISOString(),
    });

    return {
      user: this.sanitizeUser(user, expectedRole),
      token: this.signToken(user, expectedRole),
    };
  }

  private checkLoginLockout(key: string) {
    const record = this.failedLoginAttempts.get(key);
    if (!record) return;
    const now = Date.now();
    if (record.lockedUntil && now < record.lockedUntil) {
      const waitMins = Math.max(1, Math.ceil((record.lockedUntil - now) / 60_000));
      const err: any = new Error(
        `Too many failed sign-in attempts for this account. Locked for ${waitMins} minute(s).`
      );
      err.statusCode = 429;
      err.code = 'LOGIN_LOCKED';
      throw err;
    }
    if (now - record.firstAttemptAt > 15 * 60 * 1000) {
      this.failedLoginAttempts.delete(key);
    }
  }

  private recordFailedLoginAttempt(key: string) {
    const now = Date.now();
    const existing = this.failedLoginAttempts.get(key);
    if (!existing || now - existing.firstAttemptAt > 15 * 60 * 1000) {
      this.failedLoginAttempts.set(key, { count: 1, firstAttemptAt: now });
      return;
    }
    existing.count += 1;
    if (existing.count >= 5) {
      existing.lockedUntil = now + 15 * 60 * 1000;
    }
    this.failedLoginAttempts.set(key, existing);
  }

  private clearFailedLoginAttempts(key: string) {
    this.failedLoginAttempts.delete(key);
  }

  loginWithCredentials(params: {
    identifier: string;
    password: string;
    expectedRole?: string;
    countryIso?: string;
  }) {
    const lockKey = `${String(params.identifier || '').trim().toLowerCase()}:${String(params.expectedRole || '').toUpperCase()}`;
    this.checkLoginLockout(lockKey);

    const user = this.findByIdentifier(params.identifier, params.countryIso || 'KE');
    if (!user) {
      this.recordFailedLoginAttempt(lockKey);
      const err: any = new Error('Invalid account identifier or password.');
      err.statusCode = 401;
      throw err;
    }

    const expectedRole = this.normalizeExpectedRole(params.expectedRole);
    if (expectedRole && !this.hasRoleAccess(user, expectedRole)) {
      const err: any = new Error(
        `ROLE_MISMATCH: Credentials belong to ${user.role} (${this.getGrantedRoles(user).join(', ')}) and cannot access ${expectedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }
    const effectiveRole: RoomeeRole = expectedRole || user.role;

    if (user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('This account has been suspended by an administrator.');
      err.statusCode = 403;
      err.code = 'ACCOUNT_SUSPENDED';
      throw err;
    }

    const password = String(params.password || '');
    const envPasscode = this.getConfiguredEnvPasscode(effectiveRole);

    if (envPasscode) {
      if (!verifyEnvPasscode(password, envPasscode)) {
        this.recordFailedLoginAttempt(lockKey);
        const err: any = new Error(`Invalid credentials for ${effectiveRole} portal.`);
        err.statusCode = 401;
        throw err;
      }
    } else if (user.passwordHash && user.passwordSalt) {
      if (!verifyPasswordScrypt(password, user.passwordHash, user.passwordSalt)) {
        this.recordFailedLoginAttempt(lockKey);
        const err: any = new Error(`Invalid credentials for ${effectiveRole} portal.`);
        err.statusCode = 401;
        throw err;
      }
    } else {
      const err: any = new Error(
        `CREDENTIAL_UNCLAIMED: Please set an initial password first for the ${effectiveRole} role account.`
      );
      err.statusCode = 428;
      err.code = 'CREDENTIAL_UNCLAIMED';
      throw err;
    }

    if (!user.emailVerified) {
      this.purgeExpiredEmailVerificationTokens();
      const masked = this.maskEmail(user.email);
      const err: any = new Error(
        `Please verify your email address (${masked}) via the verification link sent to your inbox before logging in.`
      );
      err.statusCode = 403;
      err.code = 'EMAIL_NOT_VERIFIED';
      err.maskedEmail = masked;
      err.verificationExpiresAt = this.getActiveVerificationExpiresAt(user.id);
      throw err;
    }

    this.clearFailedLoginAttempts(lockKey);

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: effectiveRole,
      action: 'PASSWORD_LOGIN',
      targetId: user.id,
      details: `Authenticated role-isolated session for ${effectiveRole} (${user.email})`,
      timestamp: new Date().toISOString(),
    });

    return {
      user: this.sanitizeUser(user, effectiveRole),
      token: this.signToken(user, effectiveRole),
    };
  }

  private getEmailVerificationTtlMs(): number {
    const raw = Number(process.env.EMAIL_VERIFICATION_TTL_SECONDS || '900');
    const seconds = Number.isFinite(raw) && raw >= 5 && raw <= 86400 ? Math.floor(raw) : 900;
    return seconds * 1000;
  }

  private purgeExpiredEmailVerificationTokens(): void {
    const now = Date.now();
    for (const [hashKey, record] of this.emailVerificationTokens.entries()) {
      if (now > record.expiresAt) {
        this.emailVerificationTokens.delete(hashKey);
      }
    }
  }

  private getActiveVerificationExpiresAt(userId: string): string | null {
    const now = Date.now();
    for (const record of this.emailVerificationTokens.values()) {
      if (record.userId === userId && !record.used && now <= record.expiresAt) {
        return new Date(record.expiresAt).toISOString();
      }
    }
    return null;
  }

  private createEmailVerificationTokenForUser(
    user: RoomeeUserAccount,
    ttlMs: number = this.getEmailVerificationTtlMs()
  ): {
    rawToken: string;
    expiresAt: number;
  } {
    this.purgeExpiredEmailVerificationTokens();
    for (const [hashKey, record] of this.emailVerificationTokens.entries()) {
      if (record.userId === user.id && !record.used) {
        this.emailVerificationTokens.delete(hashKey);
      }
    }
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = Date.now() + ttlMs;
    this.emailVerificationTokens.set(tokenHash, {
      tokenHash,
      userId: user.id,
      role: user.role,
      email: user.email,
      expiresAt,
      used: false,
      createdAt: new Date().toISOString(),
    });
    return { rawToken, expiresAt };
  }

  async registerUser(params: {
    fullName: string;
    email?: string;
    phone: string;
    password: string;
    countryIso?: string;
    role?: RoomeeRole;
    emergencyContactPhone?: string;
    requestBaseUrl?: string;
  }) {
    const normalizedPhone = phoneService.normalizeOrThrow(params.phone, params.countryIso || 'KE');
    const dup = this.isDuplicatePhone(normalizedPhone);
    if (dup.duplicate) {
      throw new Error(`DUPLICATE_PHONE: An account with phone number ${normalizedPhone} already exists.`);
    }

    const cleanEmail = (params.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('A valid email address is required.');
    }
    if (this.isDuplicateEmail(cleanEmail)) {
      throw new Error(`DUPLICATE_EMAIL: An account with email ${cleanEmail} already exists.`);
    }

    let emergencyE164: string | undefined;
    if (params.emergencyContactPhone?.trim()) {
      emergencyE164 = phoneService.normalizeOrThrow(params.emergencyContactPhone, params.countryIso || 'KE');
    }

    // Security: Public self-registration is strictly scoped to Hunter, Real Estate Agent, and Landlord / Owner
    const allowedSelfRoles: RoomeeRole[] = ['HUNTER', 'AGENT', 'LANDLORD'];
    const requestedRole = this.normalizeExpectedRole(params.role) || 'HUNTER';
    if (!allowedSelfRoles.includes(requestedRole)) {
      const err: any = new Error(
        'Please select one of the available account types: Hunter, Real Estate Agent, or Landlord / Owner.'
      );
      err.statusCode = 400;
      throw err;
    }
    const assignedRole: RoomeeRole = requestedRole;

    const rawPassword = typeof params.password === 'string' ? params.password.trim() : '';
    if (!rawPassword || rawPassword.length < 6) {
      const err: any = new Error('A password of at least 6 characters is required to register.');
      err.statusCode = 400;
      throw err;
    }
    if (rawPassword.length > 128) {
      const err: any = new Error('Password must not exceed 128 characters.');
      err.statusCode = 400;
      throw err;
    }
    const { hash: passwordHash, salt: passwordSalt } = hashPasswordScrypt(rawPassword);

    const id = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const user: RoomeeUserAccount = {
      id,
      fullName: (params.fullName || 'Roomee User').trim(),
      email: cleanEmail,
      emailVerified: false,
      emailVerifiedAt: null,
      phoneE164: normalizedPhone,
      phoneVerified: false,
      emergencyContactPhoneE164: emergencyE164,
      role: assignedRole,
      grantedRoles: [assignedRole],
      accountStatus: 'PENDING_VERIFICATION',
      verificationStatus: 'unverified',
      kycStatus: 'NOT_SUBMITTED',
      assignedPropertyIds: [],
      signUpMethod: 'password',
      passwordHash,
      passwordSalt,
      createdAt: now,
      updatedAt: now,
    };

    this.users.set(id, user);

    const ttlMs = this.getEmailVerificationTtlMs();
    const ttlSeconds = Math.round(ttlMs / 1000);
    const { rawToken, expiresAt } = this.createEmailVerificationTokenForUser(user, ttlMs);
    const baseUrl = this.resolveSafeAppBaseUrl(params.requestBaseUrl);
    const verifyUrl = `${baseUrl}/?verifyEmailToken=${encodeURIComponent(rawToken)}&role=${encodeURIComponent(user.role)}#verify-email`;

    const emailTransportConfigured = smtpService.isConfigured();
    let emailDispatched = false;
    let transportType: 'SMTP' | 'RESEND' | 'NONE' = smtpService.getTransportType();
    let smtpError: string | undefined;

    if (emailTransportConfigured) {
      const sendResult = await smtpService.sendVerificationEmail({
        to: user.email,
        fullName: user.fullName,
        role: user.role,
        verifyUrl,
        rawToken,
        expiresInSeconds: ttlSeconds,
      });
      emailDispatched = sendResult.sent;
      transportType = sendResult.transport;
      smtpError = sendResult.error;
    }

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_REGISTERED_PENDING_EMAIL',
      targetId: user.id,
      details: `Registered ${user.role} account awaiting email verification (ttl=${ttlSeconds}s, transport=${emailDispatched ? transportType : 'NOT_SENT'})`,
      timestamp: now,
    });

    const maskedEmail = this.maskEmail(user.email);

    return {
      user: this.sanitizeUser(user),
      requiresEmailVerification: true,
      emailTransportConfigured,
      emailDispatched,
      transportType,
      smtpError,
      maskedEmail,
      ...(!emailTransportConfigured && process.env.NODE_ENV !== 'production'
        ? { previewVerificationCode: rawToken }
        : {}),
      expiresAt: new Date(expiresAt).toISOString(),
      expiresInSeconds: ttlSeconds,
      expiresInMinutes: Math.max(1, Math.round(ttlSeconds / 60)),
      serverTime: new Date().toISOString(),
      message: emailDispatched
        ? `Verification link sent to ${maskedEmail}. Click the link in your email before signing in.`
        : emailTransportConfigured
        ? `Account created, but email delivery reported an issue. Check email settings and click Resend Verification Link.`
        : `Account created for ${maskedEmail}. Complete your email verification below.`,
    };
  }

  async loginWithPhone(params: { phone: string; countryIso?: string; roleHint?: string }) {
    const normalizedPhone = phoneService.normalizeOrThrow(params.phone, params.countryIso || 'KE');
    const user = this.findByPhone(normalizedPhone, params.countryIso || 'KE');
    if (!user) {
      throw new Error(`Account not found for ${normalizedPhone}. Please register first.`);
    }
    const expectedRole = this.normalizeExpectedRole(params.roleHint);
    if (expectedRole && !this.hasRoleAccess(user, expectedRole)) {
      const err: any = new Error(
        `ROLE_MISMATCH: Phone ${normalizedPhone} belongs to ${user.role}, not ${expectedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }
    if (user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('This account has been suspended by an administrator.');
      err.statusCode = 403;
      err.code = 'ACCOUNT_SUSPENDED';
      throw err;
    }
    if (!user.emailVerified) {
      const masked = this.maskEmail(user.email);
      const err: any = new Error(
        `Please verify your email address (${masked}) via the verification link sent to your inbox before signing in.`
      );
      err.statusCode = 403;
      err.code = 'EMAIL_NOT_VERIFIED';
      err.maskedEmail = masked;
      throw err;
    }

    const otp = await phoneService.issueOtpWithSms({
      phone: normalizedPhone,
      countryIso: params.countryIso || 'KE',
      purpose: 'LOGIN',
      userId: user.id,
    });

    return {
      user: this.sanitizeUser(user, expectedRole),
      requiresOtp: true,
      otpChallenge: otp,
    };
  }

  completeOtpLogin(params: { phone: string; countryIso?: string; code: string; expectedRole?: string }) {
    const normalizedPhone = phoneService.normalizeOrThrow(params.phone, params.countryIso || 'KE');
    const user = this.findByPhone(normalizedPhone, params.countryIso || 'KE');
    const expectedRole = this.normalizeExpectedRole(params.expectedRole);
    if (user && expectedRole && !this.hasRoleAccess(user, expectedRole)) {
      return {
        verified: false,
        statusCode: 403,
        code: 'ROLE_MISMATCH',
        error: `ROLE_MISMATCH: Phone ${normalizedPhone} is bound to ${user.role}, not ${expectedRole}.`,
      };
    }

    if (user && !user.emailVerified) {
      const masked = this.maskEmail(user.email);
      return {
        verified: false,
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        maskedEmail: masked,
        error: `Please verify your email address (${masked}) via the verification link sent to your inbox before signing in.`,
      };
    }

    const result = phoneService.verifyOtp({
      phone: normalizedPhone,
      countryIso: params.countryIso || 'KE',
      code: params.code,
    });

    if (!result.verified) {
      return result;
    }

    if (user) {
      const effectiveRole: RoomeeRole = expectedRole || user.role;
      user.phoneVerified = true;
      if (user.accountStatus === 'PENDING_VERIFICATION' && user.emailVerified) {
        user.accountStatus = 'ACTIVE';
      }
      user.updatedAt = new Date().toISOString();
      this.auditEvents.unshift({
        id: `auth_audit_${Date.now()}`,
        actorId: user.id,
        actorRole: effectiveRole,
        action: 'OTP_LOGIN',
        targetId: user.id,
        details: `Verified SMS OTP session for ${effectiveRole} (${user.phoneE164})`,
        timestamp: new Date().toISOString(),
      });
      return {
        ...result,
        user: this.sanitizeUser(user, effectiveRole),
        token: this.signToken(user, effectiveRole),
      };
    }

    return result;
  }

  updateUserPhone(userId: string, newPhone: string, countryIso: string = 'KE') {
    const user = this.users.get(userId);
    if (!user) throw new Error('User account not found.');
    const e164 = phoneService.normalizeOrThrow(newPhone, countryIso);
    const dup = this.isDuplicatePhone(e164, userId);
    if (dup.duplicate) {
      throw new Error(`DUPLICATE_PHONE: Phone number ${e164} is already registered to another account.`);
    }
    const changed = user.phoneE164 !== e164;
    user.phoneE164 = e164;
    if (changed) {
      user.phoneVerified = false;
      phoneService.markUnverified(e164);
    }
    user.updatedAt = new Date().toISOString();
    return this.sanitizeUser(user);
  }

  getEmailNotificationPreferences(userId: string): EmailNotificationPreferences {
    const user = this.users.get(userId);
    const stored = user?.emailNotificationPreferences;
    return {
      newListings: stored?.newListings ?? DEFAULT_EMAIL_NOTIFICATION_PREFERENCES.newListings,
      viewingReminders: stored?.viewingReminders ?? DEFAULT_EMAIL_NOTIFICATION_PREFERENCES.viewingReminders,
      paymentConfirmations:
        stored?.paymentConfirmations ?? DEFAULT_EMAIL_NOTIFICATION_PREFERENCES.paymentConfirmations,
      digestCadence: stored?.digestCadence ?? DEFAULT_EMAIL_NOTIFICATION_PREFERENCES.digestCadence,
      updatedAt: stored?.updatedAt || user?.updatedAt,
    };
  }

  updateEmailNotificationPreferences(
    userId: string,
    patch: {
      newListings?: unknown;
      viewingReminders?: unknown;
      paymentConfirmations?: unknown;
      digestCadence?: unknown;
    },
    actorRole?: string
  ): { preferences: EmailNotificationPreferences; user: SanitizedUserAccount } {
    const user = this.users.get(userId);
    if (!user) {
      const err: any = new Error('User account not found.');
      err.statusCode = 404;
      throw err;
    }

    const current = this.getEmailNotificationPreferences(userId);
    const next: EmailNotificationPreferences = { ...current };

    if (patch.newListings !== undefined) {
      if (typeof patch.newListings !== 'boolean') {
        const err: any = new Error('newListings preference must be a boolean.');
        err.statusCode = 400;
        throw err;
      }
      next.newListings = patch.newListings;
    }

    if (patch.viewingReminders !== undefined) {
      if (typeof patch.viewingReminders !== 'boolean') {
        const err: any = new Error('viewingReminders preference must be a boolean.');
        err.statusCode = 400;
        throw err;
      }
      next.viewingReminders = patch.viewingReminders;
    }

    if (patch.paymentConfirmations !== undefined) {
      if (typeof patch.paymentConfirmations !== 'boolean') {
        const err: any = new Error('paymentConfirmations preference must be a boolean.');
        err.statusCode = 400;
        throw err;
      }
      next.paymentConfirmations = patch.paymentConfirmations;
    }

    if (patch.digestCadence !== undefined) {
      const allowedCadences: ReadonlySet<EmailAlertDigestCadence> = new Set([
        'instant',
        'daily_digest',
        'weekly_digest',
      ]);
      if (
        typeof patch.digestCadence !== 'string' ||
        !allowedCadences.has(patch.digestCadence as EmailAlertDigestCadence)
      ) {
        const err: any = new Error('digestCadence must be instant, daily_digest, or weekly_digest.');
        err.statusCode = 400;
        throw err;
      }
      next.digestCadence = patch.digestCadence as EmailAlertDigestCadence;
    }

    const nowIso = new Date().toISOString();
    next.updatedAt = nowIso;
    user.emailNotificationPreferences = next;
    user.updatedAt = nowIso;

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: actorRole || user.role,
      action: 'EMAIL_PREFERENCES_UPDATED',
      targetId: user.id,
      details: `Updated email alerts (newListings=${next.newListings}, viewingReminders=${next.viewingReminders}, paymentConfirmations=${next.paymentConfirmations}, cadence=${next.digestCadence})`,
      timestamp: nowIso,
    });

    return {
      preferences: { ...next },
      user: this.sanitizeUser(user),
    };
  }

  updateAccountByAdmin(
    targetUserId: string,
    updates: {
      accountStatus?: RoomeeUserAccount['accountStatus'];
      role?: RoomeeRole;
      grantedRoles?: RoomeeRole[];
      assignedPropertyIds?: string[];
    },
    adminActorId: string,
    adminActorRole: string
  ) {
    const user = this.users.get(targetUserId);
    if (!user) throw new Error('User not found.');
    const privilegedStaffRoles: RoomeeRole[] = ['SUPER_ADMIN', 'FINANCE_ADMIN'];
    if (updates.role) {
      const normalized = this.normalizeExpectedRole(updates.role);
      if (!normalized) throw new Error('Invalid primary role specified.');
      if (privilegedStaffRoles.includes(normalized) && adminActorRole !== 'SUPER_ADMIN') {
        throw new Error('Only SUPER_ADMIN may assign privileged administrative roles.');
      }
      user.role = normalized;
      if (!this.getGrantedRoles(user).includes(normalized)) {
        user.grantedRoles = [...this.getGrantedRoles(user), normalized];
      }
    }
    if (Array.isArray(updates.grantedRoles)) {
      const cleaned = updates.grantedRoles
        .map((r) => this.normalizeExpectedRole(String(r)))
        .filter((r): r is RoomeeRole => Boolean(r));
      if (
        adminActorRole !== 'SUPER_ADMIN' &&
        cleaned.some((r) => privilegedStaffRoles.includes(r) && !this.hasRoleAccess(user, r))
      ) {
        throw new Error('Only SUPER_ADMIN may grant privileged administrative roles.');
      }
      user.grantedRoles = Array.from(new Set([user.role, ...cleaned]));
    }
    if (updates.accountStatus) user.accountStatus = updates.accountStatus;
    if (updates.assignedPropertyIds) user.assignedPropertyIds = updates.assignedPropertyIds;
    user.updatedAt = new Date().toISOString();

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: adminActorId,
      actorRole: adminActorRole,
      action: 'ADMIN_USER_UPDATE',
      targetId: targetUserId,
      details: `Updated status=${user.accountStatus}, role=${user.role}, grantedRoles=[${this.getGrantedRoles(user).join(',')}], assignedProps=${user.assignedPropertyIds.length}`,
      timestamp: new Date().toISOString(),
    });

    return this.sanitizeUser(user);
  }

  private maskEmail(email: string): string {
    const [local = '', domain = ''] = email.split('@');
    if (!local || !domain) return '***';
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}${'•'.repeat(Math.max(2, local.length - prefix.length))}@${domain}`;
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private resolveSafeAppBaseUrl(requestBaseUrl?: string): string {
    const configured = process.env.APP_URL?.trim();
    if (configured && configured !== 'MY_APP_URL' && /^https?:\/\//i.test(configured)) {
      return configured.replace(/\/+$/, '');
    }
    if (requestBaseUrl && /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(requestBaseUrl)) {
      return requestBaseUrl;
    }
    return 'http://localhost:3000';
  }

  private createResetTokenForUser(user: RoomeeUserAccount, ttlMs: number = 15 * 60 * 1000): {
    rawToken: string;
    expiresAt: number;
  } {
    // Invalidate previous active reset tokens for the same user
    for (const [hashKey, record] of this.passwordResetTokens.entries()) {
      if (record.userId === user.id && !record.used) {
        this.passwordResetTokens.delete(hashKey);
      }
    }
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = Date.now() + ttlMs;
    this.passwordResetTokens.set(tokenHash, {
      tokenHash,
      userId: user.id,
      role: user.role,
      email: user.email,
      expiresAt,
      used: false,
      createdAt: new Date().toISOString(),
    });
    return { rawToken, expiresAt };
  }

  async requestPasswordReset(params: {
    email: string;
    expectedRole?: string;
    requestBaseUrl?: string;
  }) {
    const cleanEmail = String(params.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const err: any = new Error('Please enter a valid email address.');
      err.statusCode = 400;
      throw err;
    }

    // Per-email sliding-window rate limit (max 5 requests / 15 minutes)
    const nowMs = Date.now();
    const recent = (this.resetRateLimit.get(cleanEmail) || []).filter((ts) => nowMs - ts < 15 * 60 * 1000);
    if (recent.length >= 5) {
      const err: any = new Error('Too many password reset requests for this email. Please wait 15 minutes.');
      err.statusCode = 429;
      err.code = 'RATE_LIMITED';
      throw err;
    }
    recent.push(nowMs);
    this.resetRateLimit.set(cleanEmail, recent);

    const normalizedRole = this.normalizeExpectedRole(params.expectedRole);
    const matchedUser = this.findByIdentifier(cleanEmail);
    const emailTransportConfigured = smtpService.isConfigured();
    const transportType = smtpService.getTransportType();

    let emailDispatched = false;
    let usedTransport: 'SMTP' | 'RESEND' | 'NONE' = transportType;

    if (
      matchedUser &&
      matchedUser.accountStatus !== 'SUSPENDED' &&
      (!normalizedRole || matchedUser.role === normalizedRole)
    ) {
      const { rawToken } = this.createResetTokenForUser(matchedUser, 15 * 60 * 1000);
      const baseUrl = this.resolveSafeAppBaseUrl(params.requestBaseUrl);
      const resetUrl = `${baseUrl}/?resetToken=${encodeURIComponent(rawToken)}&role=${encodeURIComponent(matchedUser.role)}#reset-password`;

      if (emailTransportConfigured) {
        const sendResult = await smtpService.sendPasswordResetEmail({
          to: matchedUser.email,
          fullName: matchedUser.fullName,
          role: matchedUser.role,
          resetUrl,
        });
        emailDispatched = sendResult.sent;
        usedTransport = sendResult.transport;
      }

      this.auditEvents.unshift({
        id: `auth_audit_${Date.now()}`,
        actorId: matchedUser.id,
        actorRole: matchedUser.role,
        action: 'PASSWORD_RESET_REQUESTED',
        targetId: matchedUser.id,
        details: `Password reset link issued (15m TTL, transport=${emailDispatched ? usedTransport : 'SERVER_HELD'})`,
        timestamp: new Date().toISOString(),
      });
    }

    // Uniform response regardless of account existence or role match (prevents account enumeration)
    return {
      success: true,
      emailTransportConfigured,
      emailDispatched,
      transportType: usedTransport,
      deliveryMode: emailDispatched ? 'EMAIL_SENT' : emailTransportConfigured ? 'EMAIL_QUEUED' : 'PREVIEW_NO_SMTP',
      maskedEmail: this.maskEmail(cleanEmail),
      expiresInMinutes: 15,
      message: `If an active account matching ${this.maskEmail(cleanEmail)} exists in this portal, a password reset link valid for 15 minutes has been prepared.`,
    };
  }

  authorizePasswordResetViaOtp(params: {
    phone: string;
    countryIso?: string;
    code: string;
    expectedRole?: string;
  }) {
    const normalizedPhone = phoneService.normalizeOrThrow(params.phone, params.countryIso || 'KE');
    const user = this.findByPhone(normalizedPhone, params.countryIso || 'KE');
    const normalizedRole = this.normalizeExpectedRole(params.expectedRole);

    if (!user) {
      const err: any = new Error('No portal account matched that phone number.');
      err.statusCode = 404;
      throw err;
    }
    if (normalizedRole && user.role !== normalizedRole) {
      const err: any = new Error(
        `ROLE_MISMATCH: Phone ${normalizedPhone} belongs to ${user.role}, not ${normalizedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }
    if (user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('This account has been suspended by an administrator.');
      err.statusCode = 403;
      throw err;
    }

    const otpResult = phoneService.verifyOtp({
      phone: normalizedPhone,
      countryIso: params.countryIso || 'KE',
      code: params.code,
    });

    if (!otpResult.verified) {
      return {
        success: false,
        verified: false,
        error: (otpResult as any).error || 'Invalid or expired OTP verification code.',
      };
    }

    const { rawToken, expiresAt } = this.createResetTokenForUser(user, 10 * 60 * 1000);
    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_OTP_AUTHORIZED',
      targetId: user.id,
      details: `Issued short-lived password reset token after SMS OTP verification for role=${user.role}`,
      timestamp: new Date().toISOString(),
    });

    return {
      success: true,
      verified: true,
      resetToken: rawToken,
      role: user.role,
      maskedEmail: this.maskEmail(user.email),
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  verifyPasswordResetToken(params: { token: string; expectedRole?: string }) {
    const raw = String(params.token || '').trim();
    if (!raw || raw.length < 16) {
      const err: any = new Error('Reset token is missing or malformed.');
      err.statusCode = 400;
      throw err;
    }
    const tokenHash = createHash('sha256').update(raw).digest('hex');
    const record = this.passwordResetTokens.get(tokenHash);
    if (!record) {
      const err: any = new Error('Reset link is invalid or has already been replaced.');
      err.statusCode = 404;
      err.code = 'RESET_TOKEN_INVALID';
      throw err;
    }
    if (record.used) {
      const err: any = new Error('This password reset link has already been used.');
      err.statusCode = 410;
      err.code = 'RESET_TOKEN_USED';
      throw err;
    }
    if (Date.now() > record.expiresAt) {
      this.passwordResetTokens.delete(tokenHash);
      const err: any = new Error('This password reset link has expired. Request a new one.');
      err.statusCode = 410;
      err.code = 'RESET_TOKEN_EXPIRED';
      throw err;
    }

    const normalizedRole = this.normalizeExpectedRole(params.expectedRole);
    if (normalizedRole && record.role !== normalizedRole) {
      const err: any = new Error(
        `ROLE_MISMATCH: This reset link is scoped to the ${record.role} portal, not ${normalizedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }

    return {
      valid: true,
      role: record.role,
      maskedEmail: this.maskEmail(record.email),
      expiresAt: new Date(record.expiresAt).toISOString(),
    };
  }

  confirmPasswordReset(params: { token: string; newPassword: string; expectedRole?: string }) {
    const newPassword = String(params.newPassword || '');
    if (newPassword.length < 6 || newPassword.length > 128) {
      const err: any = new Error('New password must be between 6 and 128 characters.');
      err.statusCode = 400;
      throw err;
    }

    const raw = String(params.token || '').trim();
    if (!raw || raw.length < 16) {
      const err: any = new Error('Reset token is missing or malformed.');
      err.statusCode = 400;
      throw err;
    }

    const tokenHash = createHash('sha256').update(raw).digest('hex');
    const record = this.passwordResetTokens.get(tokenHash);
    if (!record) {
      const err: any = new Error('Reset link is invalid or has expired.');
      err.statusCode = 404;
      err.code = 'RESET_TOKEN_INVALID';
      throw err;
    }
    if (record.used) {
      const err: any = new Error('This password reset link has already been used.');
      err.statusCode = 410;
      err.code = 'RESET_TOKEN_USED';
      throw err;
    }
    if (Date.now() > record.expiresAt) {
      this.passwordResetTokens.delete(tokenHash);
      const err: any = new Error('This password reset link has expired. Request a new one.');
      err.statusCode = 410;
      err.code = 'RESET_TOKEN_EXPIRED';
      throw err;
    }

    const normalizedRole = this.normalizeExpectedRole(params.expectedRole);
    if (normalizedRole && record.role !== normalizedRole) {
      const err: any = new Error(
        `ROLE_MISMATCH: This reset token belongs to ${record.role}, not ${normalizedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }

    const user = this.users.get(record.userId);
    if (!user || user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('Target account is unavailable or suspended.');
      err.statusCode = 403;
      throw err;
    }

    if (this.getConfiguredEnvPasscode(user.role)) {
      const err: any = new Error(
        `ENV_OVERRIDE_ACTIVE: ${user.role} uses a server environment passcode override. Update the secret in Settings -> Secrets to change it.`
      );
      err.statusCode = 409;
      err.code = 'ENV_OVERRIDE_ACTIVE';
      throw err;
    }

    // Consume reset token atomically before mutating credentials
    record.used = true;

    const { hash, salt } = hashPasswordScrypt(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.updatedAt = new Date().toISOString();

    // Immediately revoke all prior issued sessions for this user
    this.userTokenRevokedBefore.set(user.id, Date.now());

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      targetId: user.id,
      details: `Completed single-use password reset and revoked prior active sessions for role=${user.role}`,
      timestamp: new Date().toISOString(),
    });

    return {
      success: true,
      role: user.role,
      email: user.email,
      message: `Password updated for ${user.role} portal. Prior sessions were signed out cleanly.`,
    };
  }

  verifyEmailToken(params: { token: string; expectedRole?: string }) {
    const raw = String(params.token || '').trim();
    if (!raw || raw.length < 16) {
      const err: any = new Error('Verification link or code is missing or malformed.');
      err.statusCode = 400;
      err.code = 'VERIFICATION_TOKEN_INVALID';
      throw err;
    }

    const tokenHash = createHash('sha256').update(raw).digest('hex');
    const record = this.emailVerificationTokens.get(tokenHash);
    if (!record) {
      const err: any = new Error('Verification link is invalid or has already been replaced.');
      err.statusCode = 404;
      err.code = 'VERIFICATION_TOKEN_INVALID';
      throw err;
    }
    if (record.used) {
      const err: any = new Error('This email verification link has already been used.');
      err.statusCode = 410;
      err.code = 'VERIFICATION_TOKEN_USED';
      throw err;
    }
    if (Date.now() > record.expiresAt) {
      this.emailVerificationTokens.delete(tokenHash);
      this.auditEvents.unshift({
        id: `auth_audit_${Date.now()}`,
        actorId: record.userId,
        actorRole: record.role,
        action: 'EMAIL_VERIFICATION_EXPIRED',
        targetId: record.userId,
        details: `Invalidated expired email verification token for ${record.role} (${this.maskEmail(record.email)})`,
        timestamp: new Date().toISOString(),
      });
      const err: any = new Error(
        'Your verification link or code has expired and been invalidated. Request a new verification link.'
      );
      err.statusCode = 410;
      err.code = 'VERIFICATION_TOKEN_EXPIRED';
      throw err;
    }

    const user = this.users.get(record.userId);
    if (!user || user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('Target account is unavailable or suspended.');
      err.statusCode = 403;
      throw err;
    }

    const normalizedRole = this.normalizeExpectedRole(params.expectedRole);
    if (normalizedRole && !this.hasRoleAccess(user, normalizedRole)) {
      const err: any = new Error(
        `ROLE_MISMATCH: This verification link belongs to the ${record.role} portal, not ${normalizedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }
    const effectiveRole: RoomeeRole =
      normalizedRole && this.hasRoleAccess(user, normalizedRole) ? normalizedRole : user.role;

    // Consume verification token atomically before activating account
    record.used = true;
    const now = new Date().toISOString();
    user.emailVerified = true;
    user.emailVerifiedAt = now;
    if (user.accountStatus === 'PENDING_VERIFICATION') {
      user.accountStatus = 'ACTIVE';
    }
    user.updatedAt = now;

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: effectiveRole,
      action: 'EMAIL_VERIFIED',
      targetId: user.id,
      details: `Email address verified via single-use SMTP token for ${effectiveRole} (${this.maskEmail(user.email)})`,
      timestamp: now,
    });

    return {
      success: true,
      verified: true,
      role: effectiveRole,
      email: user.email,
      maskedEmail: this.maskEmail(user.email),
      user: this.sanitizeUser(user, effectiveRole),
      token: this.signToken(user, effectiveRole),
      message: `Email verified for your ${effectiveRole} account. Your portal session is ready.`,
    };
  }

  async resendVerificationEmail(params: {
    email: string;
    expectedRole?: string;
    requestBaseUrl?: string;
  }) {
    const cleanEmail = String(params.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const err: any = new Error('Please enter a valid email address.');
      err.statusCode = 400;
      throw err;
    }

    // Per-email sliding-window rate limit (max 5 resends / 15 minutes)
    const nowMs = Date.now();
    const recent = (this.verifyEmailRateLimit.get(cleanEmail) || []).filter(
      (ts) => nowMs - ts < 15 * 60 * 1000
    );
    if (recent.length >= 5) {
      const err: any = new Error('Too many verification email requests. Please wait 15 minutes.');
      err.statusCode = 429;
      err.code = 'RATE_LIMITED';
      throw err;
    }
    recent.push(nowMs);
    this.verifyEmailRateLimit.set(cleanEmail, recent);

    const ttlMs = this.getEmailVerificationTtlMs();
    const ttlSeconds = Math.round(ttlMs / 1000);
    let effectiveExpiresAt = Date.now() + ttlMs;

    const normalizedRole = this.normalizeExpectedRole(params.expectedRole);
    const matchedUser = this.findByIdentifier(cleanEmail);
    const emailTransportConfigured = smtpService.isConfigured();
    let emailDispatched = false;
    let transportType: 'SMTP' | 'RESEND' | 'NONE' = smtpService.getTransportType();
    let previewVerificationCode: string | undefined;

    if (
      matchedUser &&
      !matchedUser.emailVerified &&
      matchedUser.accountStatus !== 'SUSPENDED' &&
      (!normalizedRole || this.hasRoleAccess(matchedUser, normalizedRole))
    ) {
      const issued = this.createEmailVerificationTokenForUser(matchedUser, ttlMs);
      effectiveExpiresAt = issued.expiresAt;
      const baseUrl = this.resolveSafeAppBaseUrl(params.requestBaseUrl);
      const verifyUrl = `${baseUrl}/?verifyEmailToken=${encodeURIComponent(issued.rawToken)}&role=${encodeURIComponent(matchedUser.role)}#verify-email`;

      if (emailTransportConfigured) {
        const sendResult = await smtpService.sendVerificationEmail({
          to: matchedUser.email,
          fullName: matchedUser.fullName,
          role: matchedUser.role,
          verifyUrl,
          rawToken: issued.rawToken,
          expiresInSeconds: ttlSeconds,
        });
        emailDispatched = sendResult.sent;
        transportType = sendResult.transport;
      } else if (process.env.NODE_ENV !== 'production') {
        previewVerificationCode = issued.rawToken;
      }

      this.auditEvents.unshift({
        id: `auth_audit_${Date.now()}`,
        actorId: matchedUser.id,
        actorRole: matchedUser.role,
        action: 'EMAIL_VERIFICATION_RESENT',
        targetId: matchedUser.id,
        details: `Re-issued email verification link (ttl=${ttlSeconds}s, transport=${emailDispatched ? transportType : 'NOT_SENT'})`,
        timestamp: new Date().toISOString(),
      });
    }

    const maskedEmail = this.maskEmail(cleanEmail);
    const expiresMinutes = Math.max(1, Math.round(ttlSeconds / 60));
    return {
      success: true,
      emailTransportConfigured,
      emailDispatched,
      transportType,
      maskedEmail,
      ...(previewVerificationCode ? { previewVerificationCode } : {}),
      expiresAt: new Date(effectiveExpiresAt).toISOString(),
      expiresInSeconds: ttlSeconds,
      expiresInMinutes: expiresMinutes,
      serverTime: new Date().toISOString(),
      message: `If an unverified account matching ${maskedEmail} exists in this portal, a fresh verification link valid for ${ttlSeconds >= 60 ? `${expiresMinutes} minutes` : `${ttlSeconds} seconds`} has been issued.`,
    };
  }

  enterPreferredPortal(params: { role: string }) {
    const normalized = this.normalizeExpectedRole(params.role);
    const err: any = new Error(
      `This ${normalized || 'account'} portal is password-protected. Please sign in with your password or OTP.`
    );
    err.statusCode = 401;
    err.code = 'PASSWORD_REQUIRED';
    err.requiresPassword = true;
    throw err;
  }

  switchActiveContext(params: { sessionToken?: string | null; targetRole: string }) {
    const verified = this.verifySessionToken(params.sessionToken);
    if (!verified) {
      const err: any = new Error('Authentication required. Please sign in before switching portal contexts.');
      err.statusCode = 401;
      err.code = 'AUTHENTICATION_REQUIRED';
      throw err;
    }

    const user = this.users.get(verified.sub);
    if (!user || user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('Target account is unavailable or suspended.');
      err.statusCode = 403;
      err.code = 'ACCOUNT_SUSPENDED';
      throw err;
    }

    const normalizedTarget = this.normalizeExpectedRole(params.targetRole);
    const validTargetRoles: RoomeeRole[] = [
      'HUNTER',
      'TENANT',
      'LANDLORD',
      'CARETAKER',
      'PROPERTY_MANAGER',
      'AGENT',
      'FINANCE_ADMIN',
      'SUPER_ADMIN',
    ];
    if (!normalizedTarget || !validTargetRoles.includes(normalizedTarget)) {
      const err: any = new Error('Please choose a valid portal role context to switch into.');
      err.statusCode = 400;
      err.code = 'INVALID_TARGET_ROLE';
      throw err;
    }

    const grantedRoles = this.getGrantedRoles(user);
    if (!grantedRoles.includes(normalizedTarget)) {
      const err: any = new Error(
        `Access denied: Your account (${this.maskEmail(user.email)}) does not have permission for the ${normalizedTarget} portal.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_NOT_GRANTED';
      throw err;
    }

    const previousRole = verified.role;
    const nextToken = this.signToken(user, normalizedTarget);
    const sanitizedUser = this.sanitizeUser(user, normalizedTarget);

    if (previousRole !== normalizedTarget) {
      this.auditEvents.unshift({
        id: `auth_audit_${Date.now()}`,
        actorId: user.id,
        actorRole: normalizedTarget,
        action: 'CONTEXT_SWITCHED',
        targetId: user.id,
        details: `Switched multi-role context without re-authenticating: ${previousRole} -> ${normalizedTarget}`,
        timestamp: new Date().toISOString(),
      });
    }

    return {
      success: true,
      previousRole,
      activeRole: normalizedTarget,
      grantedRoles,
      user: sanitizedUser,
      token: nextToken,
      message:
        previousRole === normalizedTarget
          ? `Already active in the ${normalizedTarget} portal context.`
          : `Switched context from ${previousRole} to ${normalizedTarget} without re-authenticating.`,
    };
  }

  issueBiometricSession(params: {
    userId: string;
    expectedRole?: string;
    credentialId: string;
  }) {
    const user = this.findById(params.userId);
    if (!user) {
      const err: any = new Error('Passkey account could not be found.');
      err.statusCode = 404;
      throw err;
    }
    if (user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('This account has been suspended.');
      err.statusCode = 403;
      throw err;
    }

    const expectedRole = this.normalizeExpectedRole(params.expectedRole);
    const activeRole = expectedRole || user.role;
    if (expectedRole && !this.hasRoleAccess(user, expectedRole)) {
      const err: any = new Error(
        `Access denied: This biometric passkey belongs to ${user.role}, not ${expectedRole}.`
      );
      err.statusCode = 403;
      err.code = 'ROLE_MISMATCH';
      throw err;
    }

    const token = this.signToken(user, activeRole);
    const sanitized = this.sanitizeUser(user, activeRole);

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: activeRole,
      action: 'BIOMETRIC_LOGIN_SUCCESS',
      targetId: user.id,
      details: `Signed in via WebAuthn biometric passkey (${params.credentialId.slice(0, 12)}...) into ${activeRole} portal`,
      timestamp: new Date().toISOString(),
    });

    return {
      user: sanitized,
      token,
      activeRole,
    };
  }

  updateUserVerificationStatus(
    userIdOrEmail: string,
    patch: {
      verificationStatus: AccountVerificationStatus;
      kycStatus: AccountKycStatus;
    }
  ): SanitizedUserAccount | null {
    const needle = String(userIdOrEmail || '').trim().toLowerCase();
    if (!needle) return null;

    let target = this.users.get(userIdOrEmail.trim());
    if (!target) {
      for (const candidate of this.users.values()) {
        if (
          candidate.id.toLowerCase() === needle ||
          candidate.email.toLowerCase() === needle
        ) {
          target = candidate;
          break;
        }
      }
    }
    if (!target) return null;

    const now = new Date().toISOString();
    target.verificationStatus = patch.verificationStatus;
    target.kycStatus = patch.kycStatus;
    target.updatedAt = now;
    this.users.set(target.id, target);

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: target.id,
      actorRole: target.role,
      action: 'ACCOUNT_VERIFICATION_UPDATED',
      targetId: target.id,
      details: `Verification status updated to ${patch.verificationStatus} (KYC: ${patch.kycStatus})`,
      timestamp: now,
    });

    return this.sanitizeUser(target);
  }

  private firebaseCertCache: { certs: Record<string, string>; expiresAt: number } = {
    certs: {},
    expiresAt: 0,
  };

  private getFirebaseProjectId(): string {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (raw?.projectId && typeof raw.projectId === 'string') {
        return raw.projectId;
      }
    } catch {
      // fallback below
    }
    return process.env.FIREBASE_PROJECT_ID || '';
  }

  private async getFirebasePublicCerts(): Promise<Record<string, string>> {
    const now = Date.now();
    if (now < this.firebaseCertCache.expiresAt && Object.keys(this.firebaseCertCache.certs).length > 0) {
      return this.firebaseCertCache.certs;
    }
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
    );
    if (!resp.ok) {
      throw new Error('Unable to fetch Firebase verification certificates.');
    }
    const certs = (await resp.json()) as Record<string, string>;
    const cc = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cc.match(/max-age=(\d+)/i);
    const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
    this.firebaseCertCache = {
      certs,
      expiresAt: now + maxAgeMs,
    };
    return certs;
  }

  private async verifyFirebaseIdToken(idToken: string): Promise<{
    sub: string;
    email: string;
    email_verified: boolean;
    name?: string;
    picture?: string;
  }> {
    const parts = String(idToken || '').split('.');
    if (parts.length !== 3) {
      const err: any = new Error('Invalid Google ID token format.');
      err.statusCode = 401;
      throw err;
    }
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

    if (header.alg !== 'RS256' || !header.kid) {
      const err: any = new Error('Unsupported Firebase token algorithm.');
      err.statusCode = 401;
      throw err;
    }

    const projectId = this.getFirebaseProjectId();
    if (!projectId) {
      const err: any = new Error('Firebase project ID is not configured on the server.');
      err.statusCode = 500;
      throw err;
    }

    const certs = await this.getFirebasePublicCerts();
    const pem = certs[header.kid];
    if (!pem) {
      const err: any = new Error('Firebase token signing key not recognized.');
      err.statusCode = 401;
      throw err;
    }

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigValid = verifier.verify(pem, Buffer.from(sigB64, 'base64url'));
    if (!sigValid) {
      const err: any = new Error('Invalid Firebase token signature.');
      err.statusCode = 401;
      throw err;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      const err: any = new Error('Firebase token claims expired or mismatched.');
      err.statusCode = 401;
      throw err;
    }

    if (!payload.email || payload.email_verified !== true) {
      const err: any = new Error('Google account must have a verified email address.');
      err.statusCode = 403;
      throw err;
    }

    return {
      sub: String(payload.sub),
      email: String(payload.email).toLowerCase(),
      email_verified: true,
      name: payload.name ? String(payload.name) : undefined,
      picture: payload.picture ? String(payload.picture) : undefined,
    };
  }

  async loginWithFirebaseGoogle(params: {
    idToken: string;
    expectedRole?: string;
    mode?: 'login' | 'register';
    phoneE164?: string;
  }) {
    const claims = await this.verifyFirebaseIdToken(params.idToken);
    const normalizedExpected = this.normalizeExpectedRole(params.expectedRole) || 'HUNTER';
    const allowedSelfRoles: RoomeeRole[] = ['HUNTER', 'AGENT', 'LANDLORD'];
    const targetRole: RoomeeRole = allowedSelfRoles.includes(normalizedExpected)
      ? normalizedExpected
      : 'HUNTER';

    let cleanPhone = '';
    if (params.phoneE164 && params.phoneE164.trim()) {
      const check = phoneService.normalizeSafe(params.phoneE164.trim(), 'KE');
      if (check.valid && check.e164) {
        cleanPhone = check.e164;
      }
    }

    let user = this.findByIdentifier(claims.email);
    const now = new Date().toISOString();
    let isNewAccount = false;

    if (!user) {
      isNewAccount = true;
      const cleanId = `usr_g_${claims.sub.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}`;
      const isMarketplaceListingRole = targetRole === 'LANDLORD' || targetRole === 'AGENT';
      const dupPhone = cleanPhone ? this.isDuplicatePhone(cleanPhone) : { duplicate: false };
      user = {
        id: cleanId,
        fullName: claims.name || claims.email.split('@')[0] || 'Google User',
        email: claims.email,
        emailVerified: true,
        emailVerifiedAt: now,
        phoneE164: dupPhone.duplicate ? '' : cleanPhone,
        phoneVerified: false,
        role: targetRole,
        grantedRoles: [targetRole],
        accountStatus: 'ACTIVE',
        verificationStatus: isMarketplaceListingRole ? 'unverified' : 'verified',
        kycStatus: isMarketplaceListingRole ? 'NOT_SUBMITTED' : 'VERIFIED',
        assignedPropertyIds: [],
        emailNotificationPreferences: { ...DEFAULT_EMAIL_NOTIFICATION_PREFERENCES },
        signUpMethod: 'gmail',
        createdAt: now,
        updatedAt: now,
      };
      this.users.set(user.id, user);
    } else {
      if (user.accountStatus === 'SUSPENDED') {
        const err: any = new Error('This account has been suspended.');
        err.statusCode = 403;
        throw err;
      }
      if (!user.emailVerified) {
        user.emailVerified = true;
        user.emailVerifiedAt = now;
      }
      if (!user.phoneE164 && cleanPhone) {
        const dupPhone = this.isDuplicatePhone(cleanPhone, user.id);
        if (!dupPhone.duplicate) {
          user.phoneE164 = cleanPhone;
        }
      }
      if (!this.hasRoleAccess(user, targetRole)) {
        if (user.role === 'SUPER_ADMIN' || user.role === 'FINANCE_ADMIN') {
          const err: any = new Error(
            `Access denied: This Google email belongs to a ${user.role} staff account.`
          );
          err.statusCode = 403;
          err.code = 'ROLE_MISMATCH';
          throw err;
        }
        user.grantedRoles = Array.from(new Set([...(user.grantedRoles || [user.role]), targetRole]));
      }
      user.updatedAt = now;
      this.users.set(user.id, user);
    }

    const token = this.signToken(user, targetRole);
    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: targetRole,
      action: isNewAccount ? 'FIREBASE_GOOGLE_REGISTER' : 'FIREBASE_GOOGLE_LOGIN',
      targetId: user.id,
      details: `${isNewAccount ? 'Registered' : 'Signed in'} with Gmail/Google (${this.maskEmail(user.email)}) into ${targetRole} portal`,
      timestamp: now,
    });

    return {
      user: this.sanitizeUser(user, targetRole),
      token,
      isNewAccount,
    };
  }

  async verifyEmailWithFirebaseGoogle(params: {
    userId: string;
    activeRole?: string;
    idToken: string;
    allowEmailUpdate?: boolean;
  }) {
    const user = this.users.get(params.userId);
    if (!user || user.accountStatus === 'SUSPENDED') {
      const err: any = new Error('Target account is unavailable or suspended.');
      err.statusCode = 403;
      throw err;
    }

    const claims = await this.verifyFirebaseIdToken(params.idToken);
    const gmailAddress = claims.email.toLowerCase();

    if (gmailAddress !== user.email.toLowerCase()) {
      if (!params.allowEmailUpdate) {
        const err: any = new Error(
          `Your Gmail address (${gmailAddress}) differs from your profile email (${user.email}).`
        );
        err.statusCode = 409;
        err.code = 'EMAIL_MISMATCH';
        err.gmailAddress = gmailAddress;
        throw err;
      }
      if (this.isDuplicateEmail(gmailAddress, user.id)) {
        const err: any = new Error(
          `Gmail address ${gmailAddress} is already associated with another Roomee account.`
        );
        err.statusCode = 409;
        err.code = 'DUPLICATE_EMAIL';
        throw err;
      }
      user.email = gmailAddress;
    }

    const now = new Date().toISOString();
    user.emailVerified = true;
    user.emailVerifiedAt = now;
    if (user.accountStatus === 'PENDING_VERIFICATION') {
      user.accountStatus = 'ACTIVE';
    }
    user.updatedAt = now;

    const normalizedActive = this.normalizeExpectedRole(params.activeRole);
    const effectiveRole: RoomeeRole =
      normalizedActive && this.hasRoleAccess(user, normalizedActive) ? normalizedActive : user.role;

    this.auditEvents.unshift({
      id: `auth_audit_${Date.now()}`,
      actorId: user.id,
      actorRole: effectiveRole,
      action: 'EMAIL_VERIFIED_GOOGLE',
      targetId: user.id,
      details: `Verified account email (${this.maskEmail(user.email)}) via Gmail OAuth inside User Profile`,
      timestamp: now,
    });

    return {
      success: true,
      verified: true,
      email: user.email,
      user: this.sanitizeUser(user, effectiveRole),
      token: this.signToken(user, effectiveRole),
      message: `Email ${user.email} verified via Gmail.`,
    };
  }

  getAuditEvents() {
    return [...this.auditEvents];
  }
}

export const authService = new AuthServiceStore();
