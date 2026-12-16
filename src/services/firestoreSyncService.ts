import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase.ts';
import type { PortalKycPolicy } from '../types/kycPolicy.ts';

const VALID_ID_REGEX = /^[a-zA-Z0-9_:.-]{1,128}$/;

function sanitizeId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_:.-]/g, '_')
    .slice(0, 128);
  if (VALID_ID_REGEX.test(cleaned)) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`.slice(0, 128);
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = String(val ?? fallback).trim();
  return s.slice(0, maxLen);
}

const ALLOWED_SELF_ROLES = new Set(['HUNTER', 'AGENT', 'LANDLORD', 'TENANT', 'HOST']);

function normalizeSelfRole(role?: string): string {
  const upper = String(role || 'HUNTER').toUpperCase();
  return ALLOWED_SELF_ROLES.has(upper) ? upper : 'HUNTER';
}

export interface FirestoreSavedSearchInput {
  id: string;
  title: string;
  county: string;
  neighborhood?: string;
  propertyType?: string;
  maxRent: number;
  minBedrooms?: number;
  notifyOnMatch: boolean;
}

export interface FirestorePropertyInput {
  id: string;
  ownerName: string;
  title: string;
  propertyType: string;
  county: string;
  neighborhood: string;
  address: string;
  rentMonthly: number;
  securityDeposit: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  coverImage?: string;
}

export async function syncUserProfileToFirestore(params: {
  uid: string;
  displayName: string;
  email: string;
  role?: string;
  photoUrl?: string | null;
  county?: string;
  phoneE164?: string;
}): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== params.uid) return;
  const uid = sanitizeId(params.uid, 'usr');
  const publicPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  const displayName = clampStr(params.displayName, 100, 'Roomee User') || 'Roomee User';
  const safeRole = normalizeSelfRole(params.role);
  const safeEmail = clampStr(params.email, 200);
  const safePhoto = clampStr(params.photoUrl || '', 500);
  const safeCounty = clampStr(params.county || 'Nairobi', 64);

  try {
    const publicRef = doc(db, 'users', uid);
    const existingPublic = await getDoc(publicRef);
    if (!existingPublic.exists()) {
      await setDoc(publicRef, {
        uid,
        displayName,
        role: safeRole,
        verificationStatus: 'unverified',
        ...(safePhoto ? { photoUrl: safePhoto } : {}),
        ...(safeCounty ? { county: safeCounty } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existingPublic.data();
      if (
        prev.displayName !== displayName ||
        (safePhoto && prev.photoUrl !== safePhoto) ||
        (safeCounty && prev.county !== safeCounty)
      ) {
        await updateDoc(publicRef, {
          displayName,
          ...(safePhoto ? { photoUrl: safePhoto } : {}),
          ...(safeCounty ? { county: safeCounty } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, publicPath);
  }

  if (!safeEmail) return;

  try {
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    const existingPrivate = await getDoc(privateRef);
    const safePhone = clampStr(params.phoneE164 || '', 24);
    if (!existingPrivate.exists()) {
      await setDoc(privateRef, {
        uid,
        email: safeEmail,
        ...(safePhone ? { phoneE164: safePhone } : {}),
        role: safeRole,
        kycStatus: 'NOT_SUBMITTED',
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existingPrivate.data();
      if (prev.email !== safeEmail || (safePhone && prev.phoneE164 !== safePhone)) {
        await updateDoc(privateRef, {
          email: safeEmail,
          ...(safePhone ? { phoneE164: safePhone } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }
}

export async function saveSearchToFirestore(
  uid: string,
  input: FirestoreSavedSearchInput
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const searchId = sanitizeId(input.id, 'search');
  const path = `savedSearches/${searchId}`;
  try {
    const ref = doc(db, 'savedSearches', searchId);
    const existing = await getDoc(ref);
    const payload = {
      id: searchId,
      userId: uid,
      title: clampStr(input.title, 120, 'Saved Search') || 'Saved Search',
      county: clampStr(input.county, 64, 'Nairobi') || 'Nairobi',
      ...(input.neighborhood ? { neighborhood: clampStr(input.neighborhood, 80) } : {}),
      ...(input.propertyType ? { propertyType: clampStr(input.propertyType, 48) } : {}),
      maxRent: Math.max(0, Math.min(50000000, Number(input.maxRent) || 0)),
      ...(typeof input.minBedrooms === 'number'
        ? { minBedrooms: Math.max(0, Math.min(50, Math.trunc(input.minBedrooms))) }
        : {}),
      notifyOnMatch: Boolean(input.notifyOnMatch),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchUserSavedSearches(uid: string) {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  const path = 'savedSearches';
  try {
    const q = query(
      collection(db, 'savedSearches'),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveDraftPropertyToFirestore(
  uid: string,
  input: FirestorePropertyInput
): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;
  const propId = sanitizeId(input.id, 'prop');
  const path = `properties/${propId}`;
  try {
    const ref = doc(db, 'properties', propId);
    const existing = await getDoc(ref);
    const safeAmenities = (Array.isArray(input.amenities) ? input.amenities : [])
      .slice(0, 30)
      .map((a) => clampStr(a, 64))
      .filter(Boolean);

    const payload = {
      id: propId,
      ownerId: uid,
      ownerName: clampStr(input.ownerName, 100, 'Property Owner') || 'Property Owner',
      title: clampStr(input.title, 140, 'Untitled Property') || 'Untitled Property',
      propertyType: clampStr(input.propertyType, 48, 'Apartment') || 'Apartment',
      county: clampStr(input.county, 64, 'Nairobi') || 'Nairobi',
      neighborhood: clampStr(input.neighborhood, 80, 'Westlands') || 'Westlands',
      address: clampStr(input.address, 200, 'Nairobi') || 'Nairobi',
      rentMonthly: Math.max(500, Math.min(50000000, Number(input.rentMonthly) || 10000)),
      securityDeposit: Math.max(0, Math.min(50000000, Number(input.securityDeposit) || 0)),
      bedrooms: Math.max(0, Math.min(50, Math.trunc(Number(input.bedrooms) || 0))),
      bathrooms: Math.max(0, Math.min(50, Math.trunc(Number(input.bathrooms) || 1))),
      status: 'draft',
      verificationStatus: existing.exists()
        ? existing.data().verificationStatus
        : 'unverified',
      isPublished: false,
      amenities: safeAmenities,
      ...(input.coverImage && !input.coverImage.startsWith('data:')
        ? { coverImage: clampStr(input.coverImage, 500) }
        : {}),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function submitKycApplicationToFirestore(params: {
  uid: string;
  applicationId: string;
  submitterAuthority: 'OWNER' | 'LANDLORD' | 'LICENSED_AGENT' | 'PROPERTY_MANAGER' | 'CARETAKER';
  propertyType: string;
  notes?: string;
}): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== params.uid) return;
  const appId = sanitizeId(params.applicationId, 'kyc');
  const path = `kycApplications/${appId}`;
  try {
    await setDoc(doc(db, 'kycApplications', appId), {
      id: appId,
      userId: params.uid,
      submitterAuthority: params.submitterAuthority,
      propertyType: clampStr(params.propertyType, 48, 'Apartment') || 'Apartment',
      status: 'PENDING_VERIFICATION',
      ...(params.notes ? { notes: clampStr(params.notes, 1000) } : {}),
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncConversationMessageToFirestore(params: {
  uid: string;
  conversationId: string;
  conversationTitle: string;
  contextType: 'property' | 'viewing' | 'reservation';
  propertyId?: string;
  participantIds: string[];
  messageId: string;
  senderName: string;
  senderRole: 'hunter' | 'host' | 'landlord' | 'agent' | 'system';
  messageType: 'text' | 'property_card' | 'viewing_info' | 'attachment' | 'system';
  text: string;
}): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== params.uid) return;
  const convId = sanitizeId(params.conversationId, 'conv');
  const msgId = sanitizeId(params.messageId, 'msg');
  const uniqueParticipants = Array.from(
    new Set([params.uid, ...params.participantIds.map((id) => sanitizeId(id, 'usr'))])
  ).slice(0, 4);

  if (uniqueParticipants.length < 2) {
    uniqueParticipants.push('roomee_support');
  }

  const convPath = `conversations/${convId}`;
  const msgPath = `conversations/${convId}/messages/${msgId}`;
  const trimmedText = clampStr(params.text, 2000);
  if (!trimmedText) return;

  try {
    const convRef = doc(db, 'conversations', convId);
    const convSnap = await getDoc(convRef);
    let effectiveParticipants = uniqueParticipants;

    if (!convSnap.exists()) {
      await setDoc(convRef, {
        id: convId,
        title: clampStr(params.conversationTitle, 120, 'Roomee Inquiry') || 'Roomee Inquiry',
        participantIds: uniqueParticipants,
        contextType: params.contextType,
        ...(params.propertyId ? { propertyId: sanitizeId(params.propertyId, 'prop') } : {}),
        retentionPolicy: 'STANDARD_90_DAYS',
        isBlocked: false,
        isReported: false,
        lastMessage: clampStr(trimmedText, 500),
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = convSnap.data();
      if (Array.isArray(existingData.participantIds)) {
        effectiveParticipants = existingData.participantIds;
      }
      if (!effectiveParticipants.includes(params.uid)) {
        return;
      }
      await updateDoc(convRef, {
        lastMessage: clampStr(trimmedText, 500),
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'conversations', convId, 'messages', msgId), {
      id: msgId,
      conversationId: convId,
      participantIds: effectiveParticipants,
      senderId: params.uid,
      senderName: clampStr(params.senderName, 100, 'Roomee User') || 'Roomee User',
      senderRole: params.senderRole,
      messageType: params.messageType,
      text: trimmedText,
      deliveryStatus: 'sent',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${convPath} -> ${msgPath}`);
  }
}

const VALID_KYC_PORTAL_IDS = ['LANDLORD', 'AGENT', 'HOST', 'TENANT', 'HUNTER'] as const;
const VALID_DOC_FORMATS = new Set(['IMAGE_OR_PDF', 'IMAGE_ONLY', 'PDF_ONLY', 'REFERENCE_ONLY']);

export async function syncKycPolicyToFirestore(policy: PortalKycPolicy): Promise<void> {
  if (!auth.currentUser) return;
  const portalId = String(policy.portal || '').toUpperCase();
  if (!VALID_KYC_PORTAL_IDS.includes(portalId as (typeof VALID_KYC_PORTAL_IDS)[number])) return;

  const docPath = `kycPolicies/${portalId}`;
  const clampedDocs = (Array.isArray(policy.documents) ? policy.documents : []).slice(0, 40).map((d) => ({
    id: sanitizeId(d.id, 'doc').slice(0, 80),
    docKey: clampStr(d.docKey, 60, 'doc_rule') || 'doc_rule',
    label: clampStr(d.label, 120, 'Document') || 'Document',
    description: clampStr(d.description || '', 260),
    acceptedFormats: VALID_DOC_FORMATS.has(d.acceptedFormats) ? d.acceptedFormats : 'IMAGE_OR_PDF',
    requiresReferenceNumber: Boolean(d.requiresReferenceNumber),
    requiresFileUpload: Boolean(d.requiresFileUpload),
    enabled: Boolean(d.enabled),
    required: Boolean(d.required),
    isBuiltIn: Boolean(d.isBuiltIn),
    updatedAt: clampStr(d.updatedAt || new Date().toISOString(), 64) || new Date().toISOString(),
  }));

  try {
    await setDoc(doc(db, 'kycPolicies', portalId), {
      portal: portalId,
      portalLabel: clampStr(policy.portalLabel, 120, `${portalId} Portal`) || `${portalId} Portal`,
      description: clampStr(policy.description, 400, 'Portal KYC compliance rules.') || 'Portal KYC compliance rules.',
      kycEnabled: Boolean(policy.kycEnabled),
      documents: clampedDocs,
      ...(policy.updatedBy ? { updatedBy: clampStr(policy.updatedBy, 120) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function fetchKycPoliciesFromFirestore(): Promise<PortalKycPolicy[]> {
  const path = 'kycPolicies';
  try {
    const q = query(
      collection(db, 'kycPolicies'),
      where('portal', 'in', [...VALID_KYC_PORTAL_IDS]),
      limit(5)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PortalKycPolicy);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
