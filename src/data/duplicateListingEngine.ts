/**
 * Roomee Duplicate Listing Detection Engine
 * 
 * When a new property is submitted, compares:
 * 1. Coordinates (Geodesic distance threshold in meters)
 * 2. Address (Normalized street, plot, and neighborhood matching)
 * 3. Property / Building name (Normalized token and fuzzy similarity)
 * 4. Unit number (Exact and normalized unit designation)
 * 5. Images (Visual fingerprint / perceptual photo hash overlap)
 * 6. Owner (Identical ownership vs conflicting ownership claims)
 * 7. Assigned agents (Overlapping brokerages or conflicting agency mandates)
 * 8. Phone / account relationships (Where legally & appropriately permitted under privacy compliance)
 * 
 * Core Rule: "Do not automatically delete solely based on similarity. Admin must investigate."
 * 
 * Admin Actions:
 * - Merge / resolve where supported
 * - Approve Both
 * - Reject Duplicate
 * - Request Clarification
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';
import { CURRENT_ADMIN } from './mockData.ts';

export type DuplicateStatus =
  | 'POSSIBLE_DUPLICATE'
  | 'RESOLVED_MERGED'
  | 'RESOLVED_APPROVED_BOTH'
  | 'RESOLVED_REJECTED'
  | 'CLARIFICATION_REQUESTED';

export type DuplicateResolutionActionType =
  | 'MERGE_RESOLVE'
  | 'APPROVE_BOTH'
  | 'REJECT_DUPLICATE'
  | 'REQUEST_CLARIFICATION';

export interface ListingSnapshot {
  id: string;
  code: string; // e.g. "PROP-A201"
  title: string;
  buildingName: string;
  unitNumber: string;
  address: string;
  neighborhood: string;
  coordinates: { lat: number; lng: number };
  images: string[];
  owner: {
    id: string;
    name: string;
    entityType: 'INDIVIDUAL' | 'CORPORATE_LANDLORD' | 'PROPERTY_MANAGEMENT';
    maskedPhone: string;
    verified: boolean;
  };
  assignedAgents: {
    id: string;
    name: string;
    agencyName: string;
    licenseNumber: string;
  }[];
  phoneAccountRelationship: {
    maskedPhone: string;
    accountAge: string;
    deviceClusterHash?: string;
    kycLevel: string;
  };
  rentMonthly: number;
  submittedAt: string;
  status: 'ACTIVE' | 'SUBMITTED' | 'MERGED' | 'REJECTED';
}

export interface SimilarityBreakdown {
  coordinates: {
    matchPercent: number;
    distanceMeters: number;
    detail: string;
    status: 'EXACT' | 'NEAR' | 'FAR';
  };
  address: {
    matchPercent: number;
    detail: string;
    status: 'HIGH' | 'MODERATE' | 'LOW';
  };
  buildingName: {
    matchPercent: number;
    detail: string;
    status: 'HIGH' | 'MODERATE' | 'LOW';
  };
  unitNumber: {
    matchPercent: number;
    isExactMatch: boolean;
    detail: string;
    status: 'MATCH' | 'DIFFERENT' | 'AMBIGUOUS';
  };
  images: {
    matchPercent: number;
    matchingCount: number;
    totalCompared: number;
    detail: string;
    status: 'HIGH' | 'MODERATE' | 'LOW';
  };
  owner: {
    matchPercent: number;
    isSameOwner: boolean;
    isConflict: boolean;
    detail: string;
    status: 'SAME_OWNER' | 'CONFLICTING_CLAIM' | 'UNLINKED';
  };
  assignedAgents: {
    overlapCount: number;
    isCompetingBroker: boolean;
    detail: string;
    status: 'SHARED' | 'COMPETING' | 'NONE';
  };
  phoneAccount: {
    matchPercent: number;
    detail: string;
    complianceNote: string;
    status: 'LINKED' | 'SUSPICIOUS_CLUSTER' | 'CLEAN';
  };
  overallScore: number; // 0 - 100
  confidenceTier: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW';
  summaryHeadline: string;
}

export interface DuplicateCaseAuditLog {
  id: string;
  admin: string;
  action: DuplicateResolutionActionType;
  actionLabel: string;
  timestamp: string;
  reason: string;
  resultingStatus: DuplicateStatus;
  affectedListings: string[];
}

export interface DuplicateListingCase {
  id: string; // e.g. "DUP-901"
  detectedAt: string;
  timeAgo: string;
  status: DuplicateStatus;
  listingA: ListingSnapshot; // Existing or Primary Listing
  listingB: ListingSnapshot; // Newly submitted or Secondary Listing
  similarity: SimilarityBreakdown;
  investigationNotes?: string;
  clarificationDetails?: {
    requestedAt: string;
    recipient: string;
    query: string;
    deadlineHours: number;
  };
  auditLogs: DuplicateCaseAuditLog[];
}

// ----------------------------------------------------------------------------
// Geodesic & Text Similarity Helper Algorithms
// ----------------------------------------------------------------------------

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stringSimilarity(a: string, b: string): number {
  const s1 = normalizeText(a);
  const s2 = normalizeText(b);
  if (s1 === s2) return 1.0;
  if (!s1 || !s2) return 0;

  const words1 = new Set(s1.split(' '));
  const words2 = new Set(s2.split(' '));
  const intersection = new Set([...words1].filter((x) => words2.has(x)));
  const union = new Set([...words1, ...words2]);

  return Math.round((intersection.size / union.size) * 100);
}

/**
 * 8-Point Algorithmic Comparator for Submissions
 */
export function compareListings(a: ListingSnapshot, b: ListingSnapshot): SimilarityBreakdown {
  // 1. Coordinates comparison
  const dist = calculateDistanceMeters(
    a.coordinates.lat,
    a.coordinates.lng,
    b.coordinates.lat,
    b.coordinates.lng
  );
  let coordMatch = 0;
  let coordStatus: 'EXACT' | 'NEAR' | 'FAR' = 'FAR';
  if (dist <= 15) {
    coordMatch = 99;
    coordStatus = 'EXACT';
  } else if (dist <= 60) {
    coordMatch = 90;
    coordStatus = 'NEAR';
  } else if (dist <= 200) {
    coordMatch = 72;
    coordStatus = 'NEAR';
  } else {
    coordMatch = Math.max(0, 50 - Math.round(dist / 50));
    coordStatus = 'FAR';
  }

  // 2. Address comparison
  const addrSim = stringSimilarity(a.address, b.address);
  const addrStatus: 'HIGH' | 'MODERATE' | 'LOW' =
    addrSim >= 80 ? 'HIGH' : addrSim >= 50 ? 'MODERATE' : 'LOW';

  // 3. Property / building name
  const bldgSim = stringSimilarity(a.buildingName, b.buildingName);
  const bldgStatus: 'HIGH' | 'MODERATE' | 'LOW' =
    bldgSim >= 80 ? 'HIGH' : bldgSim >= 50 ? 'MODERATE' : 'LOW';

  // 4. Unit number
  const u1 = normalizeText(a.unitNumber).replace('unit', '').replace('apt', '').trim();
  const u2 = normalizeText(b.unitNumber).replace('unit', '').replace('apt', '').trim();
  const isExactUnit = u1 === u2 && u1.length > 0;
  const unitMatch = isExactUnit ? 100 : u1 && u2 && (u1.includes(u2) || u2.includes(u1)) ? 75 : 15;
  const unitStatus: 'MATCH' | 'DIFFERENT' | 'AMBIGUOUS' = isExactUnit
    ? 'MATCH'
    : unitMatch >= 75
    ? 'AMBIGUOUS'
    : 'DIFFERENT';

  // 5. Images perceptual overlap
  const totalImgs = Math.max(a.images.length, b.images.length, 1);
  // Match based on identical URLs or simulated perceptual hashes
  const commonImgs = a.images.filter((img) => b.images.includes(img)).length;
  const imgMatch = commonImgs > 0 ? Math.round((commonImgs / totalImgs) * 100) : 10;
  const imgStatus: 'HIGH' | 'MODERATE' | 'LOW' =
    imgMatch >= 60 ? 'HIGH' : imgMatch >= 30 ? 'MODERATE' : 'LOW';

  // 6. Owner relationship
  const sameOwner = a.owner.id === b.owner.id || normalizeText(a.owner.name) === normalizeText(b.owner.name);
  const isConflict = !sameOwner && (coordStatus === 'EXACT' || coordStatus === 'NEAR') && isExactUnit;
  const ownerMatch = sameOwner ? 95 : isConflict ? 90 : 20;
  const ownerStatus: 'SAME_OWNER' | 'CONFLICTING_CLAIM' | 'UNLINKED' = sameOwner
    ? 'SAME_OWNER'
    : isConflict
    ? 'CONFLICTING_CLAIM'
    : 'UNLINKED';

  // 7. Assigned agents
  const aAgentIds = new Set(a.assignedAgents.map((ag) => ag.id));
  const overlapAgents = b.assignedAgents.filter((ag) => aAgentIds.has(ag.id)).length;
  const isCompetingBroker = !sameOwner && b.assignedAgents.length > 0 && a.assignedAgents.length > 0 && overlapAgents === 0;
  const agentStatus: 'SHARED' | 'COMPETING' | 'NONE' =
    overlapAgents > 0 ? 'SHARED' : isCompetingBroker ? 'COMPETING' : 'NONE';

  // 8. Phone / account relationships (compliance-permitted hash comparison)
  const phone1 = a.phoneAccountRelationship.maskedPhone;
  const phone2 = b.phoneAccountRelationship.maskedPhone;
  const isSamePhoneHash = phone1.slice(-4) === phone2.slice(-4) && phone1.length > 6;
  const phoneMatch = sameOwner || isSamePhoneHash ? 92 : 15;
  const phoneStatus: 'LINKED' | 'SUSPICIOUS_CLUSTER' | 'CLEAN' =
    sameOwner || isSamePhoneHash
      ? 'LINKED'
      : isConflict
      ? 'SUSPICIOUS_CLUSTER'
      : 'CLEAN';

  // Weighted Overall Similarity Score Calculation
  // Weights:
  // Coordinates (25%), Address (15%), Building Name (15%), Unit Number (20%), Images (15%), Owner/Phone (10%)
  const overallScore = Math.min(
    100,
    Math.round(
      coordMatch * 0.25 +
        addrSim * 0.15 +
        bldgSim * 0.15 +
        unitMatch * 0.20 +
        imgMatch * 0.15 +
        (sameOwner ? 90 : isConflict ? 85 : 20) * 0.10
    )
  );

  const confidenceTier: 'VERY_HIGH' | 'HIGH' | 'MEDIUM' | 'LOW' =
    overallScore >= 85
      ? 'VERY_HIGH'
      : overallScore >= 70
      ? 'HIGH'
      : overallScore >= 50
      ? 'MEDIUM'
      : 'LOW';

  let summaryHeadline = '';
  if (isConflict && isExactUnit) {
    summaryHeadline = 'Critical: Conflicting ownership claim on identical unit and coordinates';
  } else if (sameOwner && isExactUnit) {
    summaryHeadline = 'Duplicate submission: Same owner submitted identical unit twice';
  } else if (imgMatch >= 60 && coordStatus !== 'EXACT') {
    summaryHeadline = 'Cross-property image duplication: Photos scraped or reused across locations';
  } else if (coordStatus === 'EXACT' && !isExactUnit) {
    summaryHeadline = 'Adjacent unit in same building: Review for distinct floorplans or duplicate entry';
  } else {
    summaryHeadline = 'High heuristic similarity detected across coordinates, address, and title';
  }

  return {
    coordinates: {
      matchPercent: coordMatch,
      distanceMeters: dist,
      detail:
        dist <= 15
          ? `Virtually identical coordinates (${dist}m difference). Same building footprint.`
          : `Within ${dist}m radius. Likely within same parcel or gated compound.`,
      status: coordStatus,
    },
    address: {
      matchPercent: addrSim,
      detail: `Address text similarity is ${addrSim}%. "${a.address}" vs "${b.address}".`,
      status: addrStatus,
    },
    buildingName: {
      matchPercent: bldgSim,
      detail: `Building name similarity is ${bldgSim}%. "${a.buildingName}" vs "${b.buildingName}".`,
      status: bldgStatus,
    },
    unitNumber: {
      matchPercent: unitMatch,
      isExactMatch: isExactUnit,
      detail: isExactUnit
        ? `Exact unit match: Both designated "${a.unitNumber}".`
        : `Unit designations differ: "${a.unitNumber}" vs "${b.unitNumber}".`,
      status: unitStatus,
    },
    images: {
      matchPercent: imgMatch,
      matchingCount: commonImgs,
      totalCompared: totalImgs,
      detail:
        commonImgs > 0
          ? `${commonImgs} of ${totalImgs} photos share matching perceptual visual hash.`
          : `Zero photo hash collision across ${totalImgs} submitted images.`,
      status: imgStatus,
    },
    owner: {
      matchPercent: ownerMatch,
      isSameOwner: sameOwner,
      isConflict: isConflict,
      detail: sameOwner
        ? `Same registered owner: ${a.owner.name} (${a.owner.maskedPhone}).`
        : isConflict
        ? `CONFLICTING CLAIM: ${a.owner.name} vs ${b.owner.name} claiming identical unit!`
        : `Distinct owners: ${a.owner.name} vs ${b.owner.name}.`,
      status: ownerStatus,
    },
    assignedAgents: {
      overlapCount: overlapAgents,
      isCompetingBroker: isCompetingBroker,
      detail:
        overlapAgents > 0
          ? `Both listings authorized under agent: ${a.assignedAgents[0]?.name || 'Shared Agent'}.`
          : isCompetingBroker
          ? `Competing brokers: ${a.assignedAgents[0]?.agencyName || 'Broker A'} vs ${b.assignedAgents[0]?.agencyName || 'Broker B'}.`
          : 'No competing brokerage conflict detected.',
      status: agentStatus,
    },
    phoneAccount: {
      matchPercent: phoneMatch,
      detail:
        sameOwner || isSamePhoneHash
          ? `Matching phone account relationship detected (${phone1} ↔ ${phone2}).`
          : 'Distinct verified telephone hashes within authorized compliance parameters.',
      complianceNote:
        'Audited pursuant to Data Protection Act 2019 (Kenya) for authorized marketplace anti-fraud purposes only.',
      status: phoneStatus,
    },
    overallScore,
    confidenceTier,
    summaryHeadline,
  };
}

// ----------------------------------------------------------------------------
// Initial Seeded Duplicate Cases (Covering Critical Scenarios)
// ----------------------------------------------------------------------------

const SEED_DUPLICATE_CASES: DuplicateListingCase[] = [
  // CASE 1: Conflicting Ownership Claim on Sunrise Apartments (Critical)
  {
    id: 'DUP-901',
    detectedAt: 'Today, 11:15 AM',
    timeAgo: '1 hour ago',
    status: 'POSSIBLE_DUPLICATE',
    listingA: {
      id: 'PROP-A-20481',
      code: 'LISTING #RM20481 (A)',
      title: 'Sunrise Apartments - Modern 2-Bed with Biometric Access',
      buildingName: 'Sunrise Apartments',
      unitNumber: 'Unit 4B',
      address: '14 Parklands Avenue, Nairobi',
      neighborhood: 'Parklands',
      coordinates: { lat: -1.2618, lng: 36.8189 },
      images: [
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
      ],
      owner: {
        id: 'usr_l_ahmed',
        name: 'Ahmed Properties Ltd',
        entityType: 'CORPORATE_LANDLORD',
        maskedPhone: '+254 720 ••• 110',
        verified: true,
      },
      assignedAgents: [
        {
          id: 'usr_agt_01',
          name: 'Sarah M. Wambui',
          agencyName: 'Prime Homes Kenya',
          licenseNumber: 'EARB/2026/0891',
        },
      ],
      phoneAccountRelationship: {
        maskedPhone: '+254 720 ••• 110',
        accountAge: '2 years active',
        deviceClusterHash: 'IMEI-AF-9902-KE',
        kycLevel: 'TIER_3_CORPORATE_VERIFIED',
      },
      rentMonthly: 65000,
      submittedAt: 'Today, 10:45 AM',
      status: 'SUBMITTED',
    },
    listingB: {
      id: 'PROP-B-20512',
      code: 'LISTING #RM20512 (B - NEW)',
      title: 'Executive Parklands 2 Bedroom Master Ensuite (Sunrise)',
      buildingName: 'Sunrise Suites & Court',
      unitNumber: 'Unit 4B',
      address: '14 Parklands Ave, Near Avenue Hospital',
      neighborhood: 'Parklands',
      coordinates: { lat: -1.26185, lng: 36.81894 }, // 6 meters away
      images: [
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80', // Identical facade
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80', // Identical lounge
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80',
      ],
      owner: {
        id: 'usr_l_unverif_44',
        name: 'Premier Living Ltd (Rep: Davis K.)',
        entityType: 'INDIVIDUAL',
        maskedPhone: '+254 799 ••• 419',
        verified: false,
      },
      assignedAgents: [
        {
          id: 'usr_agt_free_09',
          name: 'Kevin Mwangi',
          agencyName: 'Urban Realty Kenya',
          licenseNumber: 'EARB/2025/1102',
        },
      ],
      phoneAccountRelationship: {
        maskedPhone: '+254 799 ••• 419',
        accountAge: '4 days active',
        deviceClusterHash: 'IMEI-NEW-7712-KE',
        kycLevel: 'TIER_1_BASIC',
      },
      rentMonthly: 68000,
      submittedAt: 'Today, 11:15 AM',
      status: 'SUBMITTED',
    },
    similarity: {
      coordinates: {
        matchPercent: 99,
        distanceMeters: 6,
        detail: 'Virtually identical coordinates (6m difference). Exact GPS footprint collision.',
        status: 'EXACT',
      },
      address: {
        matchPercent: 92,
        detail: 'High text match: "14 Parklands Avenue" vs "14 Parklands Ave, Near Avenue Hospital".',
        status: 'HIGH',
      },
      buildingName: {
        matchPercent: 88,
        detail: 'Near match: "Sunrise Apartments" vs "Sunrise Suites & Court".',
        status: 'HIGH',
      },
      unitNumber: {
        matchPercent: 100,
        isExactMatch: true,
        detail: 'Exact collision: Both claiming Unit 4B.',
        status: 'MATCH',
      },
      images: {
        matchPercent: 67,
        matchingCount: 2,
        totalCompared: 3,
        detail: '2 of 3 photos share identical perceptual hashes (building exterior & lounge).',
        status: 'HIGH',
      },
      owner: {
        matchPercent: 92,
        isSameOwner: false,
        isConflict: true,
        detail: 'CONFLICTING OWNERSHIP: Ahmed Properties Ltd vs Premier Living Ltd claiming same unit!',
        status: 'CONFLICTING_CLAIM',
      },
      assignedAgents: {
        overlapCount: 0,
        isCompetingBroker: true,
        detail: 'Competing brokerages: Prime Homes Kenya vs Urban Realty Kenya.',
        status: 'COMPETING',
      },
      phoneAccount: {
        matchPercent: 20,
        detail: 'Unlinked telephone accounts. New submission created from newly registered SIM.',
        complianceNote: 'Audited pursuant to Data Protection Act 2019 for anti-fraud purposes only.',
        status: 'SUSPICIOUS_CLUSTER',
      },
      overallScore: 94,
      confidenceTier: 'VERY_HIGH',
      summaryHeadline: 'Critical: Conflicting ownership claim on identical unit and coordinates',
    },
    auditLogs: [
      {
        id: 'AUD-DUP-01',
        admin: 'Intake Comparator Engine',
        action: 'REQUEST_CLARIFICATION',
        actionLabel: 'Duplicate Flag Generated',
        timestamp: 'Today, 11:15 AM',
        reason: 'Automated 8-point comparison triggered at 94% similarity threshold. Admin investigation required.',
        resultingStatus: 'POSSIBLE_DUPLICATE',
        affectedListings: ['PROP-A-20481', 'PROP-B-20512'],
      },
    ],
  },

  // CASE 2: Same Owner Duplicate Re-Submission (Obsidian Lofts)
  {
    id: 'DUP-902',
    detectedAt: 'Today, 09:30 AM',
    timeAgo: '3 hours ago',
    status: 'POSSIBLE_DUPLICATE',
    listingA: {
      id: 'PROP-A-10892',
      code: 'LISTING #RM10892 (A - PUBLISHED)',
      title: 'The Obsidian Loft - Penthouse PH12',
      buildingName: 'The Obsidian Loft',
      unitNumber: 'PH-12',
      address: 'Riverside Drive, Nairobi',
      neighborhood: 'Riverside',
      coordinates: { lat: -1.2721, lng: 36.7954 },
      images: [
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
      ],
      owner: {
        id: 'usr_l_elena',
        name: 'Elena Kiprop',
        entityType: 'INDIVIDUAL',
        maskedPhone: '+254 722 ••• 123',
        verified: true,
      },
      assignedAgents: [
        {
          id: 'usr_agt_01',
          name: 'Sarah M. Wambui',
          agencyName: 'Prime Homes Kenya',
          licenseNumber: 'EARB/2026/0891',
        },
      ],
      phoneAccountRelationship: {
        maskedPhone: '+254 722 ••• 123',
        accountAge: '1 year active',
        deviceClusterHash: 'IMEI-EK-4819',
        kycLevel: 'TIER_2_ID_VERIFIED',
      },
      rentMonthly: 145000,
      submittedAt: 'Yesterday, 02:00 PM',
      status: 'ACTIVE',
    },
    listingB: {
      id: 'PROP-B-10904',
      code: 'LISTING #RM10904 (B - SUBMITTED)',
      title: 'Obsidian Riverside Penthouse 12 (Updated Balcony)',
      buildingName: 'The Obsidian Loft Riverside',
      unitNumber: 'PH-12',
      address: 'Riverside Drive, Westlands',
      neighborhood: 'Riverside',
      coordinates: { lat: -1.27212, lng: 36.79543 }, // 3 meters
      images: [
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=600&q=80',
      ],
      owner: {
        id: 'usr_l_elena',
        name: 'Elena Kiprop',
        entityType: 'INDIVIDUAL',
        maskedPhone: '+254 722 ••• 123',
        verified: true,
      },
      assignedAgents: [
        {
          id: 'usr_agt_01',
          name: 'Sarah M. Wambui',
          agencyName: 'Prime Homes Kenya',
          licenseNumber: 'EARB/2026/0891',
        },
      ],
      phoneAccountRelationship: {
        maskedPhone: '+254 722 ••• 123',
        accountAge: '1 year active',
        deviceClusterHash: 'IMEI-EK-4819',
        kycLevel: 'TIER_2_ID_VERIFIED',
      },
      rentMonthly: 145000,
      submittedAt: 'Today, 09:30 AM',
      status: 'SUBMITTED',
    },
    similarity: {
      coordinates: {
        matchPercent: 99,
        distanceMeters: 3,
        detail: 'Identical coordinates (3m difference).',
        status: 'EXACT',
      },
      address: {
        matchPercent: 94,
        detail: 'Address match: Riverside Drive, Nairobi vs Riverside Drive, Westlands.',
        status: 'HIGH',
      },
      buildingName: {
        matchPercent: 90,
        detail: 'The Obsidian Loft vs The Obsidian Loft Riverside.',
        status: 'HIGH',
      },
      unitNumber: {
        matchPercent: 100,
        isExactMatch: true,
        detail: 'Exact unit match: Both PH-12.',
        status: 'MATCH',
      },
      images: {
        matchPercent: 67,
        matchingCount: 2,
        totalCompared: 3,
        detail: '2 identical photos, plus 1 new balcony photo.',
        status: 'HIGH',
      },
      owner: {
        matchPercent: 95,
        isSameOwner: true,
        isConflict: false,
        detail: 'SAME VERIFIED OWNER: Elena Kiprop re-submitted unit with additional photo.',
        status: 'SAME_OWNER',
      },
      assignedAgents: {
        overlapCount: 1,
        isCompetingBroker: false,
        detail: 'Same agent assigned: Sarah M. Wambui (Prime Homes Kenya).',
        status: 'SHARED',
      },
      phoneAccount: {
        matchPercent: 95,
        detail: 'Identical authenticated phone number and device token.',
        complianceNote: 'Authorized single-user session re-upload.',
        status: 'LINKED',
      },
      overallScore: 96,
      confidenceTier: 'VERY_HIGH',
      summaryHeadline: 'Duplicate submission: Same owner submitted identical unit twice (Candidate for Merge)',
    },
    auditLogs: [],
  },

  // CASE 3: Adjacent Units in Same Building (Samuel Gathii - Kilimani)
  {
    id: 'DUP-903',
    detectedAt: 'Yesterday, 04:20 PM',
    timeAgo: '1 day ago',
    status: 'POSSIBLE_DUPLICATE',
    listingA: {
      id: 'PROP-A-09941',
      code: 'LISTING #RM09941 (A)',
      title: 'Silver Springs Court - Unit B4 (Floor 2)',
      buildingName: 'Silver Springs Court',
      unitNumber: 'Unit B4',
      address: 'Argwings Kodhek Road, Kilimani',
      neighborhood: 'Kilimani',
      coordinates: { lat: -1.2912, lng: 36.7865 },
      images: [
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
      ],
      owner: {
        id: 'usr_l_samuel',
        name: 'Samuel Gathii',
        entityType: 'INDIVIDUAL',
        maskedPhone: '+254 711 ••• 300',
        verified: true,
      },
      assignedAgents: [],
      phoneAccountRelationship: {
        maskedPhone: '+254 711 ••• 300',
        accountAge: '6 months active',
        kycLevel: 'TIER_2_ID_VERIFIED',
      },
      rentMonthly: 48000,
      submittedAt: 'Yesterday, 02:10 PM',
      status: 'ACTIVE',
    },
    listingB: {
      id: 'PROP-B-09948',
      code: 'LISTING #RM09948 (B)',
      title: 'Silver Springs Court - Unit B5 (Floor 2 Adjacent)',
      buildingName: 'Silver Springs Court',
      unitNumber: 'Unit B5',
      address: 'Argwings Kodhek Rd, Kilimani',
      neighborhood: 'Kilimani',
      coordinates: { lat: -1.29122, lng: 36.78652 }, // 4 meters
      images: [
        'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80',
      ],
      owner: {
        id: 'usr_l_samuel',
        name: 'Samuel Gathii',
        entityType: 'INDIVIDUAL',
        maskedPhone: '+254 711 ••• 300',
        verified: true,
      },
      assignedAgents: [],
      phoneAccountRelationship: {
        maskedPhone: '+254 711 ••• 300',
        accountAge: '6 months active',
        kycLevel: 'TIER_2_ID_VERIFIED',
      },
      rentMonthly: 48000,
      submittedAt: 'Yesterday, 04:20 PM',
      status: 'SUBMITTED',
    },
    similarity: {
      coordinates: {
        matchPercent: 99,
        distanceMeters: 4,
        detail: 'Same building coordinates (4m difference).',
        status: 'EXACT',
      },
      address: {
        matchPercent: 96,
        detail: 'Same street address in Kilimani.',
        status: 'HIGH',
      },
      buildingName: {
        matchPercent: 100,
        detail: 'Exact building match: Silver Springs Court.',
        status: 'HIGH',
      },
      unitNumber: {
        matchPercent: 20,
        isExactMatch: false,
        detail: 'Distinct unit designations: Unit B4 vs Unit B5.',
        status: 'DIFFERENT',
      },
      images: {
        matchPercent: 10,
        matchingCount: 0,
        totalCompared: 4,
        detail: 'Completely different photo sets showing distinct interiors.',
        status: 'LOW',
      },
      owner: {
        matchPercent: 95,
        isSameOwner: true,
        isConflict: false,
        detail: 'Same registered landlord listing adjacent units in same building.',
        status: 'SAME_OWNER',
      },
      assignedAgents: {
        overlapCount: 0,
        isCompetingBroker: false,
        detail: 'Direct landlord self-management.',
        status: 'NONE',
      },
      phoneAccount: {
        matchPercent: 95,
        detail: 'Same authorized landlord profile.',
        complianceNote: 'Valid multiple-unit portfolio.',
        status: 'LINKED',
      },
      overallScore: 71,
      confidenceTier: 'HIGH',
      summaryHeadline: 'Adjacent units in same building: Legitimate multiple-unit listing (Candidate for Approve Both)',
    },
    auditLogs: [],
  },
];

// ----------------------------------------------------------------------------
// Reactive Engine Store
// ----------------------------------------------------------------------------

class DuplicateListingStoreEngine {
  private cases: DuplicateListingCase[] = [...SEED_DUPLICATE_CASES];
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getAllCases(): DuplicateListingCase[] {
    return [...this.cases];
  }

  public getCaseById(id: string): DuplicateListingCase | undefined {
    return this.cases.find((c) => c.id === id);
  }

  public getPendingCount(): number {
    return this.cases.filter((c) => c.status === 'POSSIBLE_DUPLICATE').length;
  }

  // --------------------------------------------------------------------------
  // ADMINISTRATIVE ACTIONS (ALL 4 REQUIRED)
  // --------------------------------------------------------------------------

  /**
   * Action 1: Merge / resolve where supported
   * Consolidates valid data, merges photos and notes into master listing,
   * retires the secondary duplicate alias.
   */
  public mergeAndResolve(
    caseId: string,
    adminName: string,
    masterListingChoice: 'A' | 'B',
    reason: string
  ): boolean {
    const item = this.cases.find((c) => c.id === caseId);
    if (!item) return false;

    item.status = 'RESOLVED_MERGED';
    item.investigationNotes = `Merged by ${adminName}: ${reason}`;

    const master = masterListingChoice === 'A' ? item.listingA : item.listingB;
    const secondary = masterListingChoice === 'A' ? item.listingB : item.listingA;

    // Merge non-duplicate photos from secondary into master
    secondary.images.forEach((img) => {
      if (!master.images.includes(img)) {
        master.images.push(img);
      }
    });

    // Merge agents
    secondary.assignedAgents.forEach((ag) => {
      if (!master.assignedAgents.some((mAg) => mAg.id === ag.id)) {
        master.assignedAgents.push(ag);
      }
    });

    master.status = 'ACTIVE';
    secondary.status = 'MERGED';

    const timestamp =
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ', ' +
      new Date().toLocaleDateString();

    const auditEntry: DuplicateCaseAuditLog = {
      id: `AUD-MRG-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'MERGE_RESOLVE',
      actionLabel: 'Merged & Resolved',
      timestamp,
      reason: reason || 'Combined verified attributes into single master listing; retired duplicate alias.',
      resultingStatus: 'RESOLVED_MERGED',
      affectedListings: [master.code, secondary.code],
    };

    item.auditLogs.unshift(auditEntry);

    // Global audit trail mirror
    AdminControlCenterStore.addAuditLog(
      'DUPLICATE_LISTING_MERGED',
      `${item.id} (${master.code} ← ${secondary.code})`,
      'SUCCESS',
      `Admin: ${adminName}. Justification: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 2: Approve Both
   * Confirms both listings are legitimate distinct entities (e.g. adjacent units, dual co-agency)
   */
  public approveBoth(caseId: string, adminName: string, reason: string): boolean {
    const item = this.cases.find((c) => c.id === caseId);
    if (!item) return false;

    item.status = 'RESOLVED_APPROVED_BOTH';
    item.listingA.status = 'ACTIVE';
    item.listingB.status = 'ACTIVE';
    item.investigationNotes = `Approved Both by ${adminName}: ${reason}`;

    const timestamp =
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ', ' +
      new Date().toLocaleDateString();

    const auditEntry: DuplicateCaseAuditLog = {
      id: `AUD-APP-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'APPROVE_BOTH',
      actionLabel: 'Approved Both Listings',
      timestamp,
      reason: reason || 'Verified as distinct legitimate listings (e.g. adjacent units or authorized co-representation).',
      resultingStatus: 'RESOLVED_APPROVED_BOTH',
      affectedListings: [item.listingA.code, item.listingB.code],
    };

    item.auditLogs.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'DUPLICATE_FLAG_OVERRIDDEN_APPROVE_BOTH',
      `${item.id} (${item.listingA.code} & ${item.listingB.code})`,
      'SUCCESS',
      `Admin: ${adminName}. Legitimate justification: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 3: Reject Duplicate
   * Rejects the duplicate submission with mandatory reason, preserving the authentic listing.
   */
  public rejectDuplicate(
    caseId: string,
    adminName: string,
    rejectedListingChoice: 'A' | 'B',
    mandatoryReason: string
  ): boolean {
    if (!mandatoryReason.trim()) {
      throw new Error('Mandatory reason required when rejecting a duplicate listing.');
    }

    const item = this.cases.find((c) => c.id === caseId);
    if (!item) return false;

    const rejected = rejectedListingChoice === 'B' ? item.listingB : item.listingA;
    const kept = rejectedListingChoice === 'B' ? item.listingA : item.listingB;

    item.status = 'RESOLVED_REJECTED';
    rejected.status = 'REJECTED';
    kept.status = 'ACTIVE';
    item.investigationNotes = `Rejected ${rejected.code} by ${adminName}: ${mandatoryReason}`;

    const timestamp =
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ', ' +
      new Date().toLocaleDateString();

    const auditEntry: DuplicateCaseAuditLog = {
      id: `AUD-REJ-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'REJECT_DUPLICATE',
      actionLabel: `Rejected Duplicate (${rejected.code})`,
      timestamp,
      reason: mandatoryReason,
      resultingStatus: 'RESOLVED_REJECTED',
      affectedListings: [rejected.code],
    };

    item.auditLogs.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'DUPLICATE_LISTING_REJECTED',
      `${item.id} (${rejected.code})`,
      'FAILED',
      `Admin: ${adminName}. Preserved authentic listing: ${kept.code}. Reason: ${mandatoryReason}`
    );

    this.notify();
    return true;
  }

  /**
   * Action 4: Request Clarification
   * Sends formal inquiry to applicant(s) for lease authority, title deed, or exclusive mandate.
   */
  public requestClarification(
    caseId: string,
    adminName: string,
    recipient: string,
    queryDetails: string,
    deadlineHours: number = 48
  ): boolean {
    const item = this.cases.find((c) => c.id === caseId);
    if (!item) return false;

    item.status = 'CLARIFICATION_REQUESTED';
    item.clarificationDetails = {
      requestedAt: 'Just now',
      recipient,
      query: queryDetails,
      deadlineHours,
    };
    item.investigationNotes = `Clarification requested from ${recipient}: ${queryDetails}`;

    const timestamp =
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ', ' +
      new Date().toLocaleDateString();

    const auditEntry: DuplicateCaseAuditLog = {
      id: `AUD-CLR-${Date.now().toString().slice(-4)}`,
      admin: adminName,
      action: 'REQUEST_CLARIFICATION',
      actionLabel: 'Requested Clarification',
      timestamp,
      reason: `Query sent to ${recipient}: ${queryDetails} (Response deadline: ${deadlineHours}h)`,
      resultingStatus: 'CLARIFICATION_REQUESTED',
      affectedListings: [item.listingA.code, item.listingB.code],
    };

    item.auditLogs.unshift(auditEntry);

    AdminControlCenterStore.addAuditLog(
      'DUPLICATE_CLARIFICATION_REQUESTED',
      `${item.id} (${item.listingB.code})`,
      'WARNING',
      `Admin: ${adminName}. Sent to: ${recipient}. Query: ${queryDetails}`
    );

    this.notify();
    return true;
  }

  /**
   * Intake Simulator: Compare a newly submitted property against the catalog
   */
  public simulatePropertySubmission(
    newSubmission: Partial<ListingSnapshot>,
    compareToExistingCaseId?: string
  ): DuplicateListingCase {
    const targetCase = compareToExistingCaseId
      ? this.cases.find((c) => c.id === compareToExistingCaseId)
      : this.cases[0];

    const baselineListingA = targetCase ? targetCase.listingA : this.cases[0].listingA;

    const fullListingB: ListingSnapshot = {
      id: `PROP-NEW-${Date.now().toString().slice(-4)}`,
      code: `LISTING #RM${Date.now().toString().slice(-5)} (NEW)`,
      title: newSubmission.title || 'Sunrise Executive 2-Bed Parklands',
      buildingName: newSubmission.buildingName || 'Sunrise Court & Suites',
      unitNumber: newSubmission.unitNumber || 'Unit 4B',
      address: newSubmission.address || '14 Parklands Avenue, Nairobi',
      neighborhood: newSubmission.neighborhood || 'Parklands',
      coordinates: newSubmission.coordinates || { lat: -1.26182, lng: 36.81891 },
      images: newSubmission.images || [
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80',
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
      ],
      owner: newSubmission.owner || {
        id: 'usr_l_simulated',
        name: 'Apex Crest Management (Unverified Rep)',
        entityType: 'CORPORATE_LANDLORD',
        maskedPhone: '+254 733 ••• 998',
        verified: false,
      },
      assignedAgents: newSubmission.assignedAgents || [
        {
          id: 'usr_agt_02',
          name: 'Kevin Mwangi',
          agencyName: 'Knight Frank Nairobi',
          licenseNumber: 'EARB/2025/1102',
        },
      ],
      phoneAccountRelationship: newSubmission.phoneAccountRelationship || {
        maskedPhone: '+254 733 ••• 998',
        accountAge: '1 day active',
        kycLevel: 'TIER_1_BASIC',
      },
      rentMonthly: newSubmission.rentMonthly || 66000,
      submittedAt: 'Just now',
      status: 'SUBMITTED',
    };

    const similarity = compareListings(baselineListingA, fullListingB);

    const newCase: DuplicateListingCase = {
      id: `DUP-${Math.floor(910 + Math.random() * 80)}`,
      detectedAt: 'Just now',
      timeAgo: 'Just now',
      status: 'POSSIBLE_DUPLICATE',
      listingA: baselineListingA,
      listingB: fullListingB,
      similarity,
      auditLogs: [
        {
          id: `AUD-DUP-SIM-${Date.now().toString().slice(-4)}`,
          admin: 'Submission Intake Comparator',
          action: 'REQUEST_CLARIFICATION',
          actionLabel: 'Intake Comparator Triggered',
          timestamp: 'Just now',
          reason: `Automatic 8-point comparison flagged ${similarity.overallScore}% overall similarity. Flagged for human review without auto-deletion.`,
          resultingStatus: 'POSSIBLE_DUPLICATE',
          affectedListings: [baselineListingA.code, fullListingB.code],
        },
      ],
    };

    this.cases.unshift(newCase);
    this.notify();
    return newCase;
  }
}

export const DuplicateListingStore = new DuplicateListingStoreEngine();
