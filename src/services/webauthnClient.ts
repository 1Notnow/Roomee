import { authClient, AuthSessionUser } from './authClient.ts';

export interface LocalBiometricPasskeyMeta {
  credentialId: string;
  role: string;
  maskedIdentifier: string;
  deviceLabel: string;
  createdAt: string;
}

export interface BiometricSupportInfo {
  webauthnSupported: boolean;
  platformAuthenticatorAvailable: boolean;
  isMobileDevice: boolean;
  biometricLabel: string;
}

const LOCAL_ENROLLMENT_INDEX_KEY = 'roomee_biometric_passkeys_v1';

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlToArrayBuffer(base64url: string): ArrayBuffer {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function detectDeviceBiometricLabel(): string {
  if (typeof navigator === 'undefined') return 'Device Biometrics';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'Face ID / Touch ID';
  if (/Android/i.test(ua)) return 'Android Fingerprint / Face Unlock';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Touch ID / Passkey';
  if (/Windows/i.test(ua)) return 'Windows Hello / Biometrics';
  return 'Fingerprint / Face Recognition';
}

export async function checkBiometricSupport(): Promise<BiometricSupportInfo> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const biometricLabel = detectDeviceBiometricLabel();
  const webauthnSupported =
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials);

  if (!webauthnSupported) {
    return {
      webauthnSupported: false,
      platformAuthenticatorAvailable: false,
      isMobileDevice,
      biometricLabel,
    };
  }

  let platformAuthenticatorAvailable = false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      platformAuthenticatorAvailable =
        await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    platformAuthenticatorAvailable = false;
  }

  return {
    webauthnSupported,
    platformAuthenticatorAvailable,
    isMobileDevice,
    biometricLabel,
  };
}

export function getLocalBiometricPasskeys(roleFilter?: string): LocalBiometricPasskeyMeta[] {
  try {
    const raw = localStorage.getItem(LOCAL_ENROLLMENT_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is LocalBiometricPasskeyMeta =>
        Boolean(item && typeof item.credentialId === 'string' && typeof item.role === 'string')
    );
    if (!roleFilter) return valid;
    const upper = roleFilter.toUpperCase();
    return valid.filter((item) => item.role.toUpperCase() === upper);
  } catch {
    return [];
  }
}

function saveLocalBiometricPasskey(meta: LocalBiometricPasskeyMeta) {
  try {
    const existing = getLocalBiometricPasskeys();
    const filtered = existing.filter((item) => item.credentialId !== meta.credentialId);
    const next = [meta, ...filtered].slice(0, 12);
    localStorage.setItem(LOCAL_ENROLLMENT_INDEX_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function removeLocalBiometricPasskey(credentialId: string) {
  try {
    const existing = getLocalBiometricPasskeys();
    const next = existing.filter((item) => item.credentialId !== credentialId);
    localStorage.setItem(LOCAL_ENROLLMENT_INDEX_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function formatWebAuthnError(err: any): string {
  const name = err?.name || '';
  const msg = String(err?.message || '');
  if (name === 'NotAllowedError') {
    if (msg.toLowerCase().includes('permissions policy') || msg.toLowerCase().includes('publickey-credentials')) {
      return 'Biometric prompt was blocked inside this embedded preview frame. Open the app directly in your mobile browser tab over HTTPS to use Fingerprint or Face ID.';
    }
    return 'Biometric verification was cancelled or timed out on your device. Please tap again to retry.';
  }
  if (name === 'SecurityError') {
    return 'Biometric passkeys require an active HTTPS origin matching this domain. Open directly in a mobile browser tab.';
  }
  if (name === 'InvalidStateError') {
    return 'A biometric passkey for this portal is already registered on this device.';
  }
  if (name === 'NotSupportedError') {
    return 'This device or browser does not support platform biometric authentication.';
  }
  return msg || 'Biometric authentication could not complete.';
}

export const webauthnClient = {
  checkBiometricSupport,
  getLocalBiometricPasskeys,
  removeLocalBiometricPasskey,
  detectDeviceBiometricLabel,

  async registerDevicePasskey(params: {
    expectedRole: string;
    deviceLabel?: string;
    authToken?: string | null;
  }): Promise<{
    success: boolean;
    credential?: LocalBiometricPasskeyMeta;
    error?: string;
  }> {
    const support = await checkBiometricSupport();
    if (!support.webauthnSupported) {
      return {
        success: false,
        error: 'WebAuthn biometric authentication is not supported by this browser.',
      };
    }

    const token = params.authToken || authClient.getStoredToken();
    if (!token) {
      return {
        success: false,
        error: 'Sign in first to enroll biometric passkeys for this portal.',
      };
    }

    const optRes = await fetch('/api/auth/webauthn/register/options', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ expectedRole: params.expectedRole }),
    });
    const optData = await optRes.json();
    if (!optRes.ok || !optData.success || !optData.options) {
      return { success: false, error: optData.error || 'Could not start biometric setup.' };
    }

    const opts = optData.options;
    const publicKey: PublicKeyCredentialCreationOptions = {
      challenge: base64urlToArrayBuffer(opts.challenge),
      rp: opts.rp,
      user: {
        id: base64urlToArrayBuffer(opts.user.id),
        name: opts.user.name,
        displayName: opts.user.displayName,
      },
      pubKeyCredParams: opts.pubKeyCredParams,
      timeout: opts.timeout || 60000,
      attestation: opts.attestation || 'none',
      excludeCredentials: Array.isArray(opts.excludeCredentials)
        ? opts.excludeCredentials.map((c: any) => ({
            id: base64urlToArrayBuffer(c.id),
            type: 'public-key' as const,
            transports: c.transports,
          }))
        : [],
      authenticatorSelection: opts.authenticatorSelection,
    };

    try {
      const credential = (await navigator.credentials.create({
        publicKey,
      })) as PublicKeyCredential | null;

      if (!credential) {
        return { success: false, error: 'No biometric credential returned by device.' };
      }

      const response = credential.response as AuthenticatorAttestationResponse;
      const publicKeyBuf =
        typeof (response as any).getPublicKey === 'function'
          ? ((response as any).getPublicKey() as ArrayBuffer | null)
          : null;
      const publicKeyAlg =
        typeof (response as any).getPublicKeyAlgorithm === 'function'
          ? ((response as any).getPublicKeyAlgorithm() as number)
          : -7;
      const transports =
        typeof (response as any).getTransports === 'function'
          ? ((response as any).getTransports() as string[])
          : ['internal'];

      const verifyRes = await fetch('/api/auth/webauthn/register/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          expectedRole: params.expectedRole,
          credentialId: bufferToBase64url(credential.rawId),
          clientDataJSON: bufferToBase64url(response.clientDataJSON),
          attestationObject: bufferToBase64url(response.attestationObject),
          publicKeySpki: publicKeyBuf ? bufferToBase64url(publicKeyBuf) : undefined,
          publicKeyAlgorithm: publicKeyAlg,
          transports,
          deviceLabel: params.deviceLabel || support.biometricLabel,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success || !verifyData.credential) {
        return { success: false, error: verifyData.error || 'Could not save biometric passkey.' };
      }

      saveLocalBiometricPasskey(verifyData.credential);
      return { success: true, credential: verifyData.credential };
    } catch (err: any) {
      return { success: false, error: formatWebAuthnError(err) };
    }
  },

  async authenticateWithBiometrics(params: {
    expectedRole: string;
    identifier?: string;
  }): Promise<{
    success: boolean;
    token?: string;
    user?: AuthSessionUser;
    error?: string;
    code?: string;
  }> {
    const support = await checkBiometricSupport();
    if (!support.webauthnSupported) {
      return {
        success: false,
        error: 'Biometric sign-in requires a browser supporting WebAuthn / Passkeys.',
      };
    }

    const localRolePasskeys = getLocalBiometricPasskeys(params.expectedRole);
    const optRes = await fetch('/api/auth/webauthn/login/options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expectedRole: params.expectedRole,
        identifier: params.identifier?.trim() || undefined,
        credentialIds: localRolePasskeys.map((p) => p.credentialId),
      }),
    });
    const optData = await optRes.json();
    if (!optRes.ok || !optData.success || !optData.options) {
      return { success: false, error: optData.error || 'Unable to initiate biometric sign-in.' };
    }

    const opts = optData.options;
    const publicKey: PublicKeyCredentialRequestOptions = {
      challenge: base64urlToArrayBuffer(opts.challenge),
      rpId: opts.rpId,
      timeout: opts.timeout || 60000,
      userVerification: opts.userVerification || 'required',
      allowCredentials: Array.isArray(opts.allowCredentials)
        ? opts.allowCredentials.map((c: any) => ({
            id: base64urlToArrayBuffer(c.id),
            type: 'public-key' as const,
            transports: c.transports,
          }))
        : [],
    };

    try {
      const assertion = (await navigator.credentials.get({
        publicKey,
      })) as PublicKeyCredential | null;

      if (!assertion) {
        return { success: false, error: 'Biometric prompt did not return an assertion.' };
      }

      const response = assertion.response as AuthenticatorAssertionResponse;
      const verifyRes = await fetch('/api/auth/webauthn/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credentialId: bufferToBase64url(assertion.rawId),
          clientDataJSON: bufferToBase64url(response.clientDataJSON),
          authenticatorData: bufferToBase64url(response.authenticatorData),
          signature: bufferToBase64url(response.signature),
          expectedRole: params.expectedRole,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success || !verifyData.token || !verifyData.user) {
        return {
          success: false,
          error: verifyData.error || 'Biometric verification failed.',
          code: verifyData.code,
        };
      }

      authClient.saveSession(verifyData.token, verifyData.user);
      return {
        success: true,
        token: verifyData.token,
        user: verifyData.user,
      };
    } catch (err: any) {
      return { success: false, error: formatWebAuthnError(err) };
    }
  },
};
