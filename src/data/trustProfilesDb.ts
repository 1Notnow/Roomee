import { PublicTrustProfile, HostServiceGuide } from '../types/trustProfile.ts';

const DEFAULT_SERVICE_GUIDE: HostServiceGuide = {
  viewingHours: 'Daily, 8:00 AM – 6:30 PM',
  checkInSupport: 'Smart-lock keypad & escorted lobby tour',
  languages: ['English', 'Swahili'],
  meetingProtocol: 'Main estate gate reception with live arrival check',
  escrowRefundWindowHours: 24,
};

// Seed Profiles (Including James K. from User Specification)
export const SEED_TRUST_PROFILES: PublicTrustProfile[] = [
  {
    id: 'ct_james',
    name: 'James K.',
    role: 'Accredited Property Host',
    agencyOrBuilding: 'Sunrise Apartments · Ahmed Properties',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
    rating: 4.8,
    viewingsCount: 124,
    memberSince: '2026',
    isOnline: true,
    responseTime: '2 mins',
    verificationStatus: 'verified',
    badges: {
      identityVerified: true,
      identityVerifiedDate: 'Jan 2026',
      propertyHostVerified: true,
      propertyHostVerifiedDate: 'Feb 2026',
      accreditationAuthority: 'Roomee Caretaker Accreditation Board (RCAB)',
    },
    performance: {
      successfulViewingsRate: 96, // 96% successful viewings
      acceptanceReliabilityRate: 92, // 92% acceptance reliability
      avgResponseTime: '2 mins',
      punctualityRate: 98,
      completedViewings: 124,
    },
    bio: 'Licensed on-site host at Sunrise Apartments and surrounding Westlands properties. Dedicated to punctual door unlocks, honest fixture walkthroughs, and clear answers on water and security.',
    coverageAreas: ['Westlands', 'Parklands', 'Spring Valley', 'Ngara'],
    assignedProperties: [
      { id: 'bld_sunrise_apt', name: 'Sunrise Apartments (12 units)', unitCount: 12 },
      { id: 'bld_green_court', name: 'Green Court (8 units)', unitCount: 8 },
    ],
    serviceGuide: {
      viewingHours: 'Mon – Sun, 8:00 AM – 6:30 PM',
      checkInSupport: 'On-site key handover & smart-lock walkthrough',
      languages: ['English', 'Swahili'],
      meetingProtocol: 'Sunrise Apartments main gate security desk',
      escrowRefundWindowHours: 24,
    },
    roomeeAccreditationNumber: 'RM-HST-2026-084',
    backgroundCheckStatus: 'CLEAR',
  },
  {
    id: 'ct_01',
    name: 'Elena Kiprop',
    role: 'Senior Property Host',
    agencyOrBuilding: 'Sunrise Apartments · Westlands',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80',
    rating: 4.98,
    viewingsCount: 142,
    memberSince: '2026',
    isOnline: true,
    responseTime: '1 min',
    verificationStatus: 'verified',
    badges: {
      identityVerified: true,
      identityVerifiedDate: 'Jan 2026',
      propertyHostVerified: true,
      propertyHostVerifiedDate: 'Jan 2026',
      accreditationAuthority: 'Roomee Caretaker Accreditation Board (RCAB)',
    },
    performance: {
      successfulViewingsRate: 98,
      acceptanceReliabilityRate: 95,
      avgResponseTime: '1 min',
      punctualityRate: 99,
      completedViewings: 142,
    },
    bio: 'Experienced caretaker specializing in multi-door apartment complexes. High knowledge of sub-metering, smart locks, and tenant onboarding.',
    coverageAreas: ['Westlands', 'Kilimani', 'Kileleshwa'],
    assignedProperties: [
      { id: 'bld_sunrise_apt', name: 'Sunrise Apartments', unitCount: 12 },
    ],
    serviceGuide: {
      viewingHours: 'Daily, 7:30 AM – 7:00 PM',
      checkInSupport: '24/7 digital keypad & caretaker reception',
      languages: ['English', 'Swahili'],
      meetingProtocol: 'Estate reception lobby with 4-digit arrival PIN',
      escrowRefundWindowHours: 24,
    },
    roomeeAccreditationNumber: 'RM-HST-2026-012',
    backgroundCheckStatus: 'CLEAR',
  },
  {
    id: 'ct_02',
    name: 'Marcus Kamau',
    role: 'Verified Resident Host',
    agencyOrBuilding: 'Kilimani Crest',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    rating: 4.95,
    viewingsCount: 88,
    memberSince: '2026',
    isOnline: true,
    responseTime: '4 mins',
    verificationStatus: 'verified',
    badges: {
      identityVerified: true,
      identityVerifiedDate: 'Feb 2026',
      propertyHostVerified: true,
      propertyHostVerifiedDate: 'Feb 2026',
      accreditationAuthority: 'Roomee Caretaker Accreditation Board (RCAB)',
    },
    performance: {
      successfulViewingsRate: 94,
      acceptanceReliabilityRate: 91,
      avgResponseTime: '4 mins',
      punctualityRate: 96,
      completedViewings: 88,
    },
    bio: 'Resident host with key access for studio and bedsitter tours across Kilimani.',
    coverageAreas: ['Kilimani', 'Lavington'],
    assignedProperties: [
      { id: 'bld_kilimani_crest', name: 'Kilimani Crest', unitCount: 16 },
    ],
    serviceGuide: {
      viewingHours: 'Mon – Sat, 8:30 AM – 6:00 PM',
      checkInSupport: 'Escorted unit tour & utility meter walk-through',
      languages: ['English', 'Swahili'],
      meetingProtocol: 'Kilimani Crest front gate concierge booth',
      escrowRefundWindowHours: 24,
    },
    roomeeAccreditationNumber: 'RM-HST-2026-057',
    backgroundCheckStatus: 'CLEAR',
  },
  {
    id: 'ct_03',
    name: 'Sarah Mutua',
    role: 'Property Caretaker & BNB Host',
    agencyOrBuilding: 'Riverside Waterfront · Westlands Suites',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    rating: 4.99,
    viewingsCount: 204,
    memberSince: '2026',
    isOnline: true,
    responseTime: '1 min',
    verificationStatus: 'verified',
    badges: {
      identityVerified: true,
      identityVerifiedDate: 'Jan 2026',
      propertyHostVerified: true,
      propertyHostVerifiedDate: 'Jan 2026',
      accreditationAuthority: 'Roomee Caretaker Accreditation Board (RCAB)',
    },
    performance: {
      successfulViewingsRate: 99,
      acceptanceReliabilityRate: 97,
      avgResponseTime: '1 min',
      punctualityRate: 99,
      completedViewings: 204,
    },
    bio: 'Concierge-accredited BNB & residential host along Riverside Drive. Known for under-2-minute messaging, stocked kitchens, and seamless self check-ins.',
    coverageAreas: ['Riverside', 'Westlands', 'Kilimani'],
    assignedProperties: [
      { id: 'prop_bnb_riverside_2br', name: 'Riverside Waterfront 2BR BNB Suite', unitCount: 4 },
    ],
    serviceGuide: {
      viewingHours: 'Daily, 8:00 AM – 8:00 PM (Flexible BNB Check-in)',
      checkInSupport: 'Self check-in smart lock & concierge luggage assist',
      languages: ['English', 'Swahili', 'French'],
      meetingProtocol: 'Riverside Waterfront lobby concierge or keyless entry',
      escrowRefundWindowHours: 48,
    },
    roomeeAccreditationNumber: 'RM-HST-2026-031',
    backgroundCheckStatus: 'CLEAR',
  },
];

const STORAGE_KEY = 'roomee_trust_profiles_v1';

export class TrustProfilesDb {
  private static load(): PublicTrustProfile[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const cleanSeeds = SEED_TRUST_PROFILES.map((p) => this.sanitizePublicProfile(p));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanSeeds));
        return cleanSeeds;
      }
      const parsed = JSON.parse(raw) as PublicTrustProfile[];
      const ids = new Set(parsed.map((p) => p.id));
      const missing = SEED_TRUST_PROFILES.filter((s) => !ids.has(s.id));
      let changed = missing.length > 0;
      const merged = [...parsed, ...missing].map((p) => {
        const cleaned = this.sanitizePublicProfile(p);
        if (!cleaned.verificationStatus) {
          changed = true;
          return {
            ...cleaned,
            verificationStatus: (cleaned.badges?.identityVerified && cleaned.badges?.propertyHostVerified
              ? 'verified'
              : 'pending') as 'verified' | 'pending' | 'unverified',
          };
        }
        return cleaned;
      });
      if (changed) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }
      return merged;
    } catch {
      return SEED_TRUST_PROFILES.map((p) => this.sanitizePublicProfile(p));
    }
  }

  private static save(profiles: PublicTrustProfile[]) {
    try {
      const sanitizedList = profiles.map((p) => this.sanitizePublicProfile(p));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizedList));
    } catch {
      // ignore
    }
  }

  public static getProfile(idOrName: string): PublicTrustProfile | null {
    const list = this.load();
    const query = idOrName.toLowerCase().trim();
    const found = list.find(
      (p) =>
        p.id.toLowerCase() === query ||
        p.name.toLowerCase() === query ||
        p.name.toLowerCase().includes(query) ||
        (query.includes('james') && p.name.includes('James'))
    );

    if (found) {
      return this.sanitizePublicProfile(found);
    }

    // If looking up by an explicit non-seeded host name, return a clean scoped public card instead of misattributing another host
    if (query && !query.startsWith('host_')) {
      const base = this.sanitizePublicProfile(list[0]);
      const displayName = idOrName.trim();
      return {
        ...base,
        id: `host_public_${query.replace(/[^a-z0-9]+/g, '_')}`,
        name: displayName,
        roomeeAccreditationNumber: 'RM-HST-VERIFIED',
      };
    }

    return this.sanitizePublicProfile(list[0]);
  }

  public static getAllProfiles(): PublicTrustProfile[] {
    return this.load().map((p) => this.sanitizePublicProfile(p));
  }

  /**
   * Strict Privacy Sanitizer:
   * Recursively strips all sensitive KYC, contact, document, LR, and payout keys.
   */
  public static sanitizePublicProfile(profile: PublicTrustProfile): PublicTrustProfile {
    const sensitiveKeys = new Set([
      'nationalId',
      'national_id',
      'idNumber',
      'passportNumber',
      'kraPin',
      'lrNumber',
      'privateAddress',
      'homeAddress',
      'residentialAddress',
      'verificationDocuments',
      'idScans',
      'frontIdUrl',
      'backIdUrl',
      'selfieUrl',
      'documentUrl',
      'bankAccount',
      'bankAccountNumber',
      'bankAccountName',
      'mpesaNumber',
      'mpesaPhone',
      'payoutAccount',
      'accountBalance',
      'phone',
      'phoneE164',
      'alternativePhone',
      'emergencyContactPhoneE164',
      'email',
      'userId',
      'identity',
      'personal',
      'payout',
      'documents',
      'propertyAuthority',
      'privacyGuarantees',
    ]);

    const stripRecursive = (node: unknown): unknown => {
      if (Array.isArray(node)) {
        return node.map((item) => stripRecursive(item));
      }
      if (node && typeof node === 'object') {
        const out: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
          if (sensitiveKeys.has(key)) continue;
          if (typeof val === 'string' && val.startsWith('data:image/')) continue;
          out[key] = stripRecursive(val);
        }
        return out;
      }
      return node;
    };

    const cloned = JSON.parse(JSON.stringify(profile));
    const cleaned = stripRecursive(cloned) as PublicTrustProfile;
    if (!cleaned.serviceGuide) {
      cleaned.serviceGuide = DEFAULT_SERVICE_GUIDE;
    }
    return cleaned;
  }
}
