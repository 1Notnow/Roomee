import { normalizePhoneToE164 } from '../utils/phoneUtils.ts';
import type { EmailNotificationPreferences } from '../types/notifications.ts';

export interface AuthSessionUser {
  id: string;
  fullName: string;
  email: string;
  emailVerified?: boolean;
  emailVerifiedAt?: string | null;
  phoneE164: string;
  phoneVerified: boolean;
  phoneVerifiedAt?: string | null;
  emergencyContactName?: string;
  emergencyContactPhoneE164?: string;
  role: string;
  primaryRole?: string;
  grantedRoles?: string[];
  status?: string;
  accountStatus?: string;
  verificationStatus?: 'verified' | 'pending' | 'unverified';
  kycStatus?: string;
  assignedPropertyIds?: string[];
  emailNotificationPreferences?: EmailNotificationPreferences;
  hasPasswordSet?: boolean;
  signUpMethod?: 'password' | 'gmail' | 'otp' | 'seeded';
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleDirectoryInfo {
  role: string;
  title: string;
  portalCategory: 'MARKETPLACE' | 'ADMINISTRATION';
  description: string;
  accountEmail: string;
  phoneHint: string;
  hasPasswordSet: boolean;
  isStaffRole: boolean;
}

// Strict in-memory session storage (tokens are NEVER persisted to localStorage or sessionStorage)
let memoryToken: string | null = null;
let memoryUser: AuthSessionUser | null = null;
let interceptorInstalled = false;

// Clear any legacy token keys if they existed from earlier versions
try {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    localStorage.removeItem('roomee_session_token_v1');
    localStorage.removeItem('roomee_session_user_v1');
  }
} catch {
  // ignore storage errors
}

export function getStoredToken(): string | null {
  return memoryToken;
}

export function getStoredUser(): AuthSessionUser | null {
  return memoryUser;
}

export function saveSession(token: string | null, user: AuthSessionUser | null) {
  memoryToken = token;
  memoryUser = user;
  try {
    window.dispatchEvent(new CustomEvent('roomee:auth-changed', { detail: { user, token } }));
  } catch {
    // ignore dispatch errors
  }
}

export function clearSession() {
  saveSession(null, null);
}

export function installApiAuthInterceptor() {
  if (interceptorInstalled || typeof window === 'undefined') return;
  interceptorInstalled = true;

  const currentFetch = window.fetch;
  if (typeof currentFetch !== 'function') return;
  const nativeFetch = currentFetch.bind(window);

  const wrappedFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
        ? input.pathname
        : input.url;

    const isSameOriginApi =
      urlStr.startsWith('/api/') ||
      urlStr.startsWith(`${window.location.origin}/api/`);

    if (isSameOriginApi) {
      const headers = new Headers(
        init?.headers || (input instanceof Request ? input.headers : undefined)
      );
      if (memoryToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${memoryToken}`);
      }
      if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'XMLHttpRequest');
      }
      return nativeFetch(input, { ...init, headers });
    }

    return nativeFetch(input, init);
  };

  try {
    const ownDesc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (ownDesc && !ownDesc.configurable && !ownDesc.writable) {
      return;
    }
    Object.defineProperty(window, 'fetch', {
      value: wrappedFetch,
      configurable: true,
      writable: true,
      enumerable: ownDesc ? ownDesc.enumerable : true,
    });
  } catch {
    // Locked-down runtimes may prevent redefining window.fetch; authFetch handles Bearer headers directly.
  }
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  return fetch(input, { ...init, headers });
}

export const authClient = {
  getStoredToken,
  getStoredUser,
  saveSession,
  clearSession,
  installApiAuthInterceptor,
  authFetch,

  async getRoleDirectories(): Promise<{ success: boolean; roles: RoleDirectoryInfo[] }> {
    const res = await fetch('/api/auth/roles');
    return res.json();
  },

  async checkPhone(phone: string, countryIso: string = 'KE', excludeUserId?: string) {
    const params = new URLSearchParams({ phone, country: countryIso });
    if (excludeUserId) params.set('excludeUserId', excludeUserId);
    const res = await fetch(`/api/auth/phone/check?${params.toString()}`);
    return res.json();
  },

  async sendOtp(
    phone: string,
    countryIso: string = 'KE',
    purpose: 'LOGIN' | 'REGISTER' | 'PHONE_UPDATE' = 'LOGIN',
    userId?: string,
    expectedRole?: string
  ): Promise<{
    success: boolean;
    e164?: string;
    expiresInSeconds?: number;
    sandboxCode?: string;
    devPreviewCode?: string;
    error?: string;
  }> {
    const e164 = normalizePhoneToE164(phone, countryIso) || phone;
    const res = await fetch('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: e164, countryIso, purpose, userId, expectedRole }),
    });
    return res.json();
  },

  async verifyOtp(phone: string, countryIso: string = 'KE', code: string, expectedRole?: string) {
    const e164 = normalizePhoneToE164(phone, countryIso) || phone;
    const res = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: e164, countryIso, code, expectedRole }),
    });
    const data = await res.json();
    if (data.verified && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return data;
  },

  async register(params: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    countryIso?: string;
    role: string;
    emergencyContactPhone?: string;
  }) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (
      res.ok &&
      data.success &&
      !data.requiresEmailVerification &&
      data.token &&
      data.user &&
      data.user.emailVerified !== false
    ) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async verifyEmailToken(token: string, expectedRole?: string) {
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, expectedRole }),
    });
    const data = await res.json();
    if (getStoredToken() && res.ok && data.verified && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async resendVerificationEmail(email: string, expectedRole?: string) {
    const res = await fetch('/api/auth/verify-email/resend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, expectedRole }),
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, ...data };
  },

  async verifyEmailWithGoogle(idToken: string, allowEmailUpdate: boolean = false) {
    const res = await authFetch('/api/auth/verify-email/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, allowEmailUpdate }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.verified && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async loginWithCredentials(params: {
    identifier: string;
    password: string;
    expectedRole: string;
    countryIso?: string;
  }) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async enterPreferredPortal(role: string) {
    const res = await fetch('/api/auth/portal-enter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async switchContext(targetRole: string) {
    const res = await authFetch('/api/auth/switch-role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetRole }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async claimRoleCredential(params: {
    role: string;
    identifier: string;
    password: string;
    countryIso?: string;
  }) {
    const res = await fetch('/api/auth/claim-credential', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async loginWithPhone(phone: string, countryIso: string = 'KE', expectedRole?: string) {
    const e164 = normalizePhoneToE164(phone, countryIso) || phone;
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: e164, countryIso, useOtp: true, expectedRole }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async logout() {
    const token = getStoredToken();
    try {
      if (token) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } finally {
      clearSession();
    }
  },

  async fetchMe() {
    const res = await authFetch('/api/auth/me');
    if (!res.ok) return null;
    const data = await res.json();
    if (data.success && data.user) {
      saveSession(getStoredToken(), data.user);
    }
    return data;
  },

  async updateProfile(patch: {
    fullName?: string;
    email?: string;
    phone?: string;
    countryIso?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
  }) {
    const res = await authFetch('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.success && data.user) {
      saveSession(getStoredToken(), data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async getEmailPreferences(): Promise<{
    ok: boolean;
    status: number;
    success?: boolean;
    email?: string;
    emailVerified?: boolean;
    preferences?: EmailNotificationPreferences;
    error?: string;
  }> {
    const res = await authFetch('/api/notifications/email-preferences');
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, ...data };
  },

  async updateEmailPreferences(
    patch: Partial<EmailNotificationPreferences>
  ): Promise<{
    ok: boolean;
    status: number;
    success?: boolean;
    email?: string;
    emailVerified?: boolean;
    preferences?: EmailNotificationPreferences;
    user?: AuthSessionUser;
    error?: string;
  }> {
    const res = await authFetch('/api/notifications/email-preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.user) {
      saveSession(getStoredToken(), data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async requestPasswordReset(email: string, expectedRole?: string) {
    const res = await fetch('/api/auth/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, expectedRole }),
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, ...data };
  },

  async authorizePasswordResetViaOtp(params: {
    phone: string;
    countryIso?: string;
    code: string;
    expectedRole?: string;
  }) {
    const e164 = normalizePhoneToE164(params.phone, params.countryIso || 'KE') || params.phone;
    const res = await fetch('/api/auth/password-reset/authorize-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: e164,
        countryIso: params.countryIso || 'KE',
        code: params.code,
        expectedRole: params.expectedRole,
      }),
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, ...data };
  },

  async verifyPasswordResetToken(token: string, expectedRole?: string) {
    const params = new URLSearchParams({ token });
    if (expectedRole) params.set('role', expectedRole);
    const res = await fetch(`/api/auth/password-reset/verify?${params.toString()}`);
    const data = await res.json();
    return { ok: res.ok, status: res.status, ...data };
  },

  async confirmPasswordReset(params: {
    token: string;
    newPassword: string;
    expectedRole?: string;
  }) {
    const res = await fetch('/api/auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, ...data };
  },

  async getPortalKycPolicy(portal?: string) {
    const query = portal ? `?portal=${encodeURIComponent(portal)}` : '';
    const res = await fetch(`/api/kyc/policy${query}`);
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, ...data };
  },

  async getMyKycStatus() {
    const res = await authFetch('/api/kyc/me');
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.user) {
      saveSession(getStoredToken(), data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async submitMyKycVerification(payload: {
    applicantName: string;
    organizationName?: string;
    entityType?: 'INDIVIDUAL' | 'CORPORATE';
    phone?: string;
    idDocumentType: 'NATIONAL_ID' | 'PASSPORT' | 'CERTIFICATE_OF_INC';
    idNumber?: string;
    kraPin?: string;
    countyCity?: string;
    payoutChannel?: 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'NONE';
    payoutAccount?: string;
    propertyTitle?: string;
    authorityRole?: string;
    authorityDocumentType?: string;
    lrNumber?: string;
    selfieVerified?: boolean;
    submittedDocuments?: Array<{
      docId?: string;
      docKey: string;
      label?: string;
      referenceNumber?: string;
      fileName?: string;
    }>;
  }) {
    const res = await authFetch('/api/kyc/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.user) {
      saveSession(getStoredToken(), data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },

  async firebaseGoogleSignIn(params: {
    idToken: string;
    expectedRole?: string;
    mode?: 'login' | 'register';
    phoneE164?: string;
  }) {
    const res = await fetch('/api/auth/firebase-google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.token && data.user) {
      saveSession(data.token, data.user);
    }
    return { ok: res.ok, status: res.status, ...data };
  },
};
