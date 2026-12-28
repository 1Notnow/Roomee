import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify as cryptoVerify } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import { authService } from './authService.ts';
import type { RoomeeRole } from './rbacAuthorizationEngine.ts';

export interface StoredWebAuthnCredential {
  credentialId: string; // base64url
  userId: string;
  role: RoomeeRole;
  publicKeySpkiBase64url: string;
  algorithm: number; // -7 (ES256), -257 (RS256)
  signCount: number;
  deviceLabel: string;
  transports: string[];
  createdAt: string;
  lastUsedAt?: string;
}

interface WebAuthnChallengeRecord {
  challenge: string;
  type: 'register' | 'authenticate';
  userId?: string;
  expectedRole?: RoomeeRole;
  rpId: string;
  expectedOrigin: string;
  expiresAt: number;
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

// Minimal CBOR decoder tailored to WebAuthn attestationObject & COSE keys
function decodeCborValue(buf: Buffer, offset = 0): { value: any; nextOffset: number } {
  if (offset >= buf.length) {
    throw new Error('Unexpected end of CBOR payload.');
  }
  const initial = buf[offset];
  const major = initial >> 5;
  const info = initial & 0x1f;
  let pos = offset + 1;

  const readLength = (): number => {
    if (info < 24) return info;
    if (info === 24) {
      const v = buf.readUInt8(pos);
      pos += 1;
      return v;
    }
    if (info === 25) {
      const v = buf.readUInt16BE(pos);
      pos += 2;
      return v;
    }
    if (info === 26) {
      const v = buf.readUInt32BE(pos);
      pos += 4;
      return v;
    }
    throw new Error('Unsupported CBOR length encoding.');
  };

  if (major === 0) {
    return { value: readLength(), nextOffset: pos };
  }
  if (major === 1) {
    return { value: -1 - readLength(), nextOffset: pos };
  }
  if (major === 2) {
    const len = readLength();
    const slice = buf.subarray(pos, pos + len);
    return { value: Buffer.from(slice), nextOffset: pos + len };
  }
  if (major === 3) {
    const len = readLength();
    const slice = buf.subarray(pos, pos + len);
    return { value: slice.toString('utf8'), nextOffset: pos + len };
  }
  if (major === 4) {
    const len = readLength();
    const arr: any[] = [];
    for (let i = 0; i < len; i += 1) {
      const item = decodeCborValue(buf, pos);
      arr.push(item.value);
      pos = item.nextOffset;
    }
    return { value: arr, nextOffset: pos };
  }
  if (major === 5) {
    const len = readLength();
    const obj: Record<string, any> = {};
    for (let i = 0; i < len; i += 1) {
      const keyRes = decodeCborValue(buf, pos);
      pos = keyRes.nextOffset;
      const valRes = decodeCborValue(buf, pos);
      pos = valRes.nextOffset;
      obj[String(keyRes.value)] = valRes.value;
    }
    return { value: obj, nextOffset: pos };
  }
  if (major === 7) {
    if (info === 20) return { value: false, nextOffset: pos };
    if (info === 21) return { value: true, nextOffset: pos };
    if (info === 22) return { value: null, nextOffset: pos };
    return { value: undefined, nextOffset: pos };
  }
  throw new Error(`Unsupported CBOR major type ${major}.`);
}

function coseMapToSpki(coseMap: Record<string, any>): { spkiBase64url: string; algorithm: number } {
  const kty = Number(coseMap['1']);
  const alg = Number(coseMap['3']);

  // EC2 P-256 (-7 / ES256)
  if (kty === 2 && Number(coseMap['-1']) === 1) {
    const xBuf = Buffer.isBuffer(coseMap['-2']) ? coseMap['-2'] : Buffer.from(coseMap['-2']);
    const yBuf = Buffer.isBuffer(coseMap['-3']) ? coseMap['-3'] : Buffer.from(coseMap['-3']);
    const pubKey = createPublicKey({
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: xBuf.toString('base64url'),
        y: yBuf.toString('base64url'),
      },
      format: 'jwk',
    });
    const der = pubKey.export({ type: 'spki', format: 'der' }) as Buffer;
    return { spkiBase64url: der.toString('base64url'), algorithm: alg || -7 };
  }

  // RSA (-257 / RS256)
  if (kty === 3) {
    const nBuf = Buffer.isBuffer(coseMap['-1']) ? coseMap['-1'] : Buffer.from(coseMap['-1']);
    const eBuf = Buffer.isBuffer(coseMap['-2']) ? coseMap['-2'] : Buffer.from(coseMap['-2']);
    const pubKey = createPublicKey({
      key: {
        kty: 'RSA',
        n: nBuf.toString('base64url'),
        e: eBuf.toString('base64url'),
      },
      format: 'jwk',
    });
    const der = pubKey.export({ type: 'spki', format: 'der' }) as Buffer;
    return { spkiBase64url: der.toString('base64url'), algorithm: alg || -257 };
  }

  throw new Error('Unsupported WebAuthn public key type. Only ES256 and RS256 platform passkeys are supported.');
}

function extractPublicKeyFromAttestationObject(attestationObjectBase64url: string): {
  credentialIdFromAttestation: string;
  spkiBase64url: string;
  algorithm: number;
  signCount: number;
} {
  const raw = Buffer.from(attestationObjectBase64url, 'base64url');
  const { value: attObj } = decodeCborValue(raw, 0);
  const authData: Buffer = attObj?.authData;
  if (!Buffer.isBuffer(authData) || authData.length < 55) {
    throw new Error('Invalid WebAuthn attestation authData.');
  }
  const flags = authData[32];
  const hasAttestedCredData = (flags & 0x40) !== 0;
  if (!hasAttestedCredData) {
    throw new Error('Attestation authData missing attested credential data.');
  }
  const signCount = authData.readUInt32BE(33);
  // Skip rpIdHash(32) + flags(1) + signCount(4) + aaguid(16) = 53
  const credIdLen = authData.readUInt16BE(53);
  const credIdStart = 55;
  const credIdEnd = credIdStart + credIdLen;
  if (authData.length <= credIdEnd) {
    throw new Error('Invalid credentialId length in authData.');
  }
  const credentialIdFromAttestation = authData.subarray(credIdStart, credIdEnd).toString('base64url');
  const { value: coseMap } = decodeCborValue(authData, credIdEnd);
  const { spkiBase64url, algorithm } = coseMapToSpki(coseMap);
  return { credentialIdFromAttestation, spkiBase64url, algorithm, signCount };
}

class WebAuthnServiceStore {
  private credentials = new Map<string, StoredWebAuthnCredential>();
  private challenges = new Map<string, WebAuthnChallengeRecord>();

  private cleanupExpiredChallenges() {
    const now = Date.now();
    for (const [key, rec] of this.challenges.entries()) {
      if (rec.expiresAt <= now) {
        this.challenges.delete(key);
      }
    }
  }

  resolveRpAndOrigin(params: {
    hostHeader?: string;
    originHeader?: string;
    forwardedProto?: string;
    forwardedHost?: string;
  }): { rpId: string; expectedOrigin: string } {
    const rawHost = String(params.forwardedHost || params.hostHeader || 'localhost:3000')
      .split(',')[0]
      .trim();
    const hostname = rawHost.split(':')[0] || 'localhost';
    const proto = String(params.forwardedProto || (hostname === 'localhost' || hostname === '127.0.0.1' ? 'http' : 'https'))
      .split(',')[0]
      .trim();
    const fallbackOrigin = `${proto}://${rawHost}`;
    let expectedOrigin = fallbackOrigin;
    let rpId = hostname;

    if (params.originHeader) {
      try {
        const parsed = new URL(params.originHeader);
        expectedOrigin = parsed.origin;
        rpId = parsed.hostname;
      } catch {
        // Keep derived host
      }
    }

    return { rpId, expectedOrigin };
  }

  createRegistrationOptions(params: {
    userId: string;
    expectedRole?: string;
    rpId: string;
    expectedOrigin: string;
  }) {
    this.cleanupExpiredChallenges();
    const user = authService.findById(params.userId);
    if (!user) {
      throw new Error('Authenticated user account not found.');
    }
    const role = authService.normalizeExpectedRole(params.expectedRole) || user.role;
    if (!authService.hasRoleAccess(user, role)) {
      throw new Error(`Your account does not have access to the ${role} portal.`);
    }

    const challenge = randomBytes(32).toString('base64url');
    this.challenges.set(challenge, {
      challenge,
      type: 'register',
      userId: user.id,
      expectedRole: role,
      rpId: params.rpId,
      expectedOrigin: params.expectedOrigin,
      expiresAt: Date.now() + CHALLENGE_TTL_MS,
    });

    const existingForUser = Array.from(this.credentials.values())
      .filter((c) => c.userId === user.id)
      .map((c) => ({
        id: c.credentialId,
        type: 'public-key' as const,
        transports: c.transports,
      }));

    return {
      challenge,
      rp: {
        id: params.rpId,
        name: 'Roomee Kenya',
      },
      user: {
        id: Buffer.from(user.id, 'utf8').toString('base64url'),
        name: user.email || user.phoneE164,
        displayName: `${user.fullName} (${role})`,
      },
      pubKeyCredParams: [
        { type: 'public-key' as const, alg: -7 }, // ES256 (iOS/Android Secure Enclave)
        { type: 'public-key' as const, alg: -257 }, // RS256 fallback
      ],
      timeout: 60000,
      attestation: 'none' as const,
      excludeCredentials: existingForUser,
      authenticatorSelection: {
        authenticatorAttachment: 'platform' as const,
        userVerification: 'required' as const,
        residentKey: 'preferred' as const,
        requireResidentKey: false,
      },
    };
  }

  verifyRegistration(params: {
    userId: string;
    expectedRole?: string;
    credentialId: string;
    clientDataJSON: string;
    attestationObject?: string;
    publicKeySpki?: string;
    publicKeyAlgorithm?: number;
    transports?: string[];
    deviceLabel?: string;
    rpId: string;
    expectedOrigin: string;
  }) {
    this.cleanupExpiredChallenges();

    const clientJsonRaw = Buffer.from(params.clientDataJSON, 'base64url');
    let clientData: any;
    try {
      clientData = JSON.parse(clientJsonRaw.toString('utf8'));
    } catch {
      throw new Error('Malformed WebAuthn clientDataJSON.');
    }

    if (clientData.type !== 'webauthn.create') {
      throw new Error('Invalid WebAuthn ceremony type for registration.');
    }

    const challengeRec = this.challenges.get(String(clientData.challenge || ''));
    if (!challengeRec || challengeRec.type !== 'register') {
      throw new Error('Biometric registration challenge expired or invalid. Please retry.');
    }
    this.challenges.delete(challengeRec.challenge);

    if (challengeRec.userId !== params.userId) {
      throw new Error('Registration challenge does not match signed-in account.');
    }
    if (challengeRec.expiresAt <= Date.now()) {
      throw new Error('Biometric registration challenge expired.');
    }
    if (clientData.origin !== challengeRec.expectedOrigin && clientData.origin !== params.expectedOrigin) {
      throw new Error(`Origin mismatch during biometric registration (${clientData.origin}).`);
    }

    let spkiBase64url = params.publicKeySpki || '';
    let algorithm = typeof params.publicKeyAlgorithm === 'number' ? params.publicKeyAlgorithm : -7;
    let signCount = 0;

    if (params.attestationObject) {
      const extracted = extractPublicKeyFromAttestationObject(params.attestationObject);
      if (!spkiBase64url) {
        spkiBase64url = extracted.spkiBase64url;
        algorithm = extracted.algorithm;
      }
      signCount = extracted.signCount;
    }

    if (!spkiBase64url) {
      throw new Error('Device did not return a valid public key for biometric registration.');
    }

    // Validate SPKI DER can be loaded by Node crypto
    const keyObj = createPublicKey({
      key: Buffer.from(spkiBase64url, 'base64url'),
      format: 'der',
      type: 'spki',
    });
    if (!keyObj) {
      throw new Error('Invalid SPKI public key material.');
    }

    const user = authService.findById(params.userId);
    if (!user) {
      throw new Error('Authenticated user account not found.');
    }
    const boundRole =
      challengeRec.expectedRole ||
      authService.normalizeExpectedRole(params.expectedRole) ||
      user.role;

    const stored: StoredWebAuthnCredential = {
      credentialId: params.credentialId,
      userId: user.id,
      role: boundRole,
      publicKeySpkiBase64url: spkiBase64url,
      algorithm,
      signCount,
      deviceLabel: (params.deviceLabel || 'Mobile Biometrics').slice(0, 60),
      transports: Array.isArray(params.transports) && params.transports.length > 0 ? params.transports : ['internal'],
      createdAt: new Date().toISOString(),
    };

    this.credentials.set(stored.credentialId, stored);

    return {
      credentialId: stored.credentialId,
      role: stored.role,
      deviceLabel: stored.deviceLabel,
      createdAt: stored.createdAt,
      maskedIdentifier: user.email,
    };
  }

  createAuthenticationOptions(params: {
    identifier?: string;
    expectedRole?: string;
    credentialIds?: string[];
    rpId: string;
    expectedOrigin: string;
  }) {
    this.cleanupExpiredChallenges();
    const expectedRole = authService.normalizeExpectedRole(params.expectedRole);

    const matchedCredentials: StoredWebAuthnCredential[] = [];

    if (params.identifier && params.identifier.trim()) {
      const user = authService.findByIdentifier(params.identifier.trim(), 'KE');
      if (user) {
        for (const cred of this.credentials.values()) {
          if (cred.userId === user.id) {
            matchedCredentials.push(cred);
          }
        }
      }
    } else if (Array.isArray(params.credentialIds) && params.credentialIds.length > 0) {
      for (const cid of params.credentialIds) {
        const cred = this.credentials.get(cid);
        if (cred) {
          const user = authService.findById(cred.userId);
          if (user && (!expectedRole || authService.hasRoleAccess(user, expectedRole))) {
            matchedCredentials.push(cred);
          }
        }
      }
    }

    const challenge = randomBytes(32).toString('base64url');
    this.challenges.set(challenge, {
      challenge,
      type: 'authenticate',
      expectedRole,
      rpId: params.rpId,
      expectedOrigin: params.expectedOrigin,
      expiresAt: Date.now() + CHALLENGE_TTL_MS,
    });

    return {
      challenge,
      rpId: params.rpId,
      timeout: 60000,
      userVerification: 'required' as const,
      allowCredentials: matchedCredentials.map((c) => ({
        id: c.credentialId,
        type: 'public-key' as const,
        transports: c.transports,
      })),
    };
  }

  verifyAuthentication(params: {
    credentialId: string;
    clientDataJSON: string;
    authenticatorData: string;
    signature: string;
    expectedRole?: string;
    rpId: string;
    expectedOrigin: string;
  }) {
    this.cleanupExpiredChallenges();

    const clientJsonRaw = Buffer.from(params.clientDataJSON, 'base64url');
    let clientData: any;
    try {
      clientData = JSON.parse(clientJsonRaw.toString('utf8'));
    } catch {
      throw new Error('Malformed WebAuthn clientDataJSON.');
    }

    if (clientData.type !== 'webauthn.get') {
      throw new Error('Invalid WebAuthn assertion type.');
    }

    const challengeRec = this.challenges.get(String(clientData.challenge || ''));
    if (!challengeRec || challengeRec.type !== 'authenticate') {
      throw new Error('Biometric login challenge expired or already used. Please try again.');
    }
    this.challenges.delete(challengeRec.challenge);

    if (challengeRec.expiresAt <= Date.now()) {
      throw new Error('Biometric login challenge expired.');
    }

    if (clientData.origin !== challengeRec.expectedOrigin && clientData.origin !== params.expectedOrigin) {
      throw new Error(`Origin mismatch during biometric sign-in (${clientData.origin}).`);
    }

    const stored = this.credentials.get(params.credentialId);
    if (!stored) {
      const err: any = new Error(
        'This biometric passkey is not registered on this server session. Enroll it once using your password or OTP.'
      );
      err.statusCode = 404;
      err.code = 'PASSKEY_NOT_FOUND';
      throw err;
    }

    const authDataBuf = Buffer.from(params.authenticatorData, 'base64url');
    if (authDataBuf.length < 37) {
      throw new Error('Invalid WebAuthn authenticatorData length.');
    }

    // Verify rpIdHash === SHA256(rpId)
    const receivedRpHash = authDataBuf.subarray(0, 32);
    const expectedRpHash = createHash('sha256').update(challengeRec.rpId).digest();
    const fallbackRpHash = createHash('sha256').update(params.rpId).digest();
    if (
      !timingSafeEqual(receivedRpHash, expectedRpHash) &&
      !timingSafeEqual(receivedRpHash, fallbackRpHash)
    ) {
      throw new Error('RP ID hash mismatch in biometric assertion.');
    }

    // Verify User Present (UP) and User Verified (UV) flags
    const flags = authDataBuf[32];
    const userPresent = (flags & 0x01) !== 0;
    const userVerified = (flags & 0x04) !== 0;
    if (!userPresent || !userVerified) {
      throw new Error('Biometric user verification (UP/UV) flag was not confirmed by device.');
    }

    // Anti-cloning signCount check
    const newSignCount = authDataBuf.readUInt32BE(33);
    if (stored.signCount > 0 && newSignCount > 0 && newSignCount <= stored.signCount) {
      throw new Error('Authenticator signature counter did not advance; possible cloned credential rejected.');
    }

    // Verify cryptographic signature over authenticatorData || sha256(clientDataJSON)
    const clientDataHash = createHash('sha256').update(clientJsonRaw).digest();
    const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);
    const signatureBuf = Buffer.from(params.signature, 'base64url');

    const publicKeyObj: KeyObject = createPublicKey({
      key: Buffer.from(stored.publicKeySpkiBase64url, 'base64url'),
      format: 'der',
      type: 'spki',
    });

    const isValidSignature = cryptoVerify('sha256', signedPayload, publicKeyObj, signatureBuf);
    if (!isValidSignature) {
      const err: any = new Error('Biometric cryptographic signature verification failed.');
      err.statusCode = 401;
      throw err;
    }

    if (newSignCount > 0) {
      stored.signCount = newSignCount;
    }
    stored.lastUsedAt = new Date().toISOString();

    const targetRole = params.expectedRole || challengeRec.expectedRole || stored.role;
    const session = authService.issueBiometricSession({
      userId: stored.userId,
      expectedRole: targetRole,
      credentialId: stored.credentialId,
    });

    return {
      ...session,
      credentialId: stored.credentialId,
      deviceLabel: stored.deviceLabel,
    };
  }

  listCredentialsForUser(userId: string) {
    return Array.from(this.credentials.values())
      .filter((c) => c.userId === userId)
      .map((c) => ({
        credentialId: c.credentialId,
        role: c.role,
        deviceLabel: c.deviceLabel,
        createdAt: c.createdAt,
        lastUsedAt: c.lastUsedAt,
      }));
  }

  revokeCredentialForUser(userId: string, credentialId: string): boolean {
    const existing = this.credentials.get(credentialId);
    if (!existing || existing.userId !== userId) {
      return false;
    }
    this.credentials.delete(credentialId);
    return true;
  }
}

export const webauthnService = new WebAuthnServiceStore();
