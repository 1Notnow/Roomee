import { Property } from '../types/index.ts';
import { MOCK_PROPERTIES, CARETAKERS } from '../data/mockData.ts';
import { LandlordDb } from '../data/landlordDb.ts';

export interface PropertyEmergencyLine {
  id: string;
  label: string;
  category: 'plumbing' | 'electrical' | 'security' | 'safety' | 'national';
  specialty: string;
  phone: string;
  availableHours: string;
  priority: 'critical' | 'urgent' | 'standard';
}

export interface PropertyQrPass {
  qrCodeId: string;
  propertyId: string;
  propertyTitle: string;
  unitNumber: string;
  address: string;
  neighborhood: string;
  city: string;
  smartLockZone: string;
  scanUrl: string;
  caretaker: {
    id: string;
    name: string;
    role: string;
    phone: string;
    responseTime: string;
    rating: number;
    reviewsCount: number;
    avatar: string;
    isOnline: boolean;
  };
  emergencyLines: PropertyEmergencyLine[];
}

function computeShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
}

export function buildUniquePropertyQrId(property: Property): string {
  const cleanPropToken = property.id
    .replace(/^prop_/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const hash = computeShortHash(
    `${property.id}|${property.unitNumber}|${property.address}|${property.neighborhood}`
  );
  return `RM-QR-${cleanPropToken || 'UNIT'}-${hash}`;
}

export function buildPropertyQrScanUrl(
  propertyId: string,
  qrCodeId: string
): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://roomee.co.ke';
  const params = new URLSearchParams({
    propertyQr: propertyId,
    qrRef: qrCodeId,
  });
  return `${origin}/?${params.toString()}`;
}

export function createPropertyQrPass(property: Property): PropertyQrPass {
  const qrCodeId = buildUniquePropertyQrId(property);
  const scanUrl = buildPropertyQrScanUrl(property.id, qrCodeId);

  const fallbackCaretaker = CARETAKERS[0];
  const caretaker = property.caretaker || fallbackCaretaker;
  const caretakerPhone = caretaker?.phone || '+254 722 890 123';

  const emergencyLines: PropertyEmergencyLine[] = [
    {
      id: 'maint_plumbing',
      label: '24/7 Emergency Plumbing & Water Reserve',
      category: 'plumbing',
      specialty: 'Burst pipes, borehole pump faults, & tank shutoff valves',
      phone: '+254 720 418 902',
      availableHours: '24/7 On-Call (< 25m dispatch)',
      priority: 'urgent',
    },
    {
      id: 'maint_electrical',
      label: 'Certified Electrical & Generator Desk',
      category: 'electrical',
      specialty: 'Power outage, main breaker trips, & backup inverter support',
      phone: '+254 734 892 110',
      availableHours: '24/7 Licensed Technician',
      priority: 'urgent',
    },
    {
      id: 'maint_security',
      label: 'Gate Security & Smart Access Override',
      category: 'security',
      specialty: `Lockout assistance & perimeter security · Zone ${property.smartLockId || 'GATE-A'}`,
      phone: '+254 711 509 334',
      availableHours: '24/7 On-Site Desk',
      priority: 'critical',
    },
    {
      id: 'roomee_safety',
      label: 'Roomee 24/7 Safety & Emergency Command',
      category: 'safety',
      specialty: 'Immediate viewing safety escalation & landlord emergency dispatch',
      phone: '+254 709 884 000',
      availableHours: '24/7 Rapid Response',
      priority: 'critical',
    },
    {
      id: 'national_999',
      label: 'Kenya Police, Fire & Medical Dispatch',
      category: 'national',
      specialty: 'National emergency response (Police / Fire Brigade / Ambulance)',
      phone: '999',
      availableHours: '24/7 National Hotline',
      priority: 'critical',
    },
  ];

  return {
    qrCodeId,
    propertyId: property.id,
    propertyTitle: property.title,
    unitNumber: property.unitNumber || 'Unit 1',
    address: property.address,
    neighborhood: property.neighborhood,
    city: property.city || 'Nairobi',
    smartLockZone: property.smartLockId || 'LK-STD-01',
    scanUrl,
    caretaker: {
      id: caretaker.id,
      name: caretaker.name,
      role: caretaker.role || 'Assigned Caretaker',
      phone: caretakerPhone,
      responseTime: caretaker.responseTime || '2 mins',
      rating: caretaker.rating || 4.9,
      reviewsCount: caretaker.reviewsCount || 110,
      avatar: caretaker.avatar,
      isOnline: caretaker.isOnline ?? true,
    },
    emergencyLines,
  };
}

function convertLandlordDbProperty(
  dp: ReturnType<typeof LandlordDb.getProperties>[number]
): Property {
  const matchedCaretaker =
    CARETAKERS.find(
      (c) =>
        dp.caretakerName &&
        c.name.toLowerCase() === dp.caretakerName.toLowerCase()
    ) || CARETAKERS[0];

  return {
    id: dp.id,
    title: dp.title,
    unitNumber: dp.unitNumber || 'Unit 1',
    address: dp.address,
    neighborhood: dp.estateNeighborhood || dp.estateName || 'Nairobi',
    city: dp.townCity || dp.county || 'Nairobi',
    distanceMins: 8,
    distanceMiles: 0.8,
    lat: dp.latitude || -1.2833,
    lng: dp.longitude || 36.8172,
    xPercent: 50,
    yPercent: 50,
    rentMonthly: dp.rentMonthly,
    deposit: dp.deposit,
    utilityEst: dp.serviceCharge || 1500,
    bedrooms: dp.bedrooms || 1,
    bathrooms: dp.bathrooms || 1,
    sqft: parseInt(dp.floorArea || '650', 10) || 650,
    floor: parseInt(dp.floor || '2', 10) || 2,
    status: 'vacant_now',
    instantTourAvailable: dp.smartlockEnabled ?? true,
    caretaker: {
      ...matchedCaretaker,
      name: dp.caretakerName || matchedCaretaker.name,
      phone: dp.caretakerPhone || matchedCaretaker.phone,
    },
    images:
      dp.images && dp.images.length > 0
        ? dp.images
        : [dp.image],
    amenities: dp.amenities || [],
    smartLockId: 'LK-VERIFIED-01',
    lockPasscode: 'Protected',
    description: dp.description || 'Verified residential unit.',
    highlights: ['Verified Listing'],
    availableDate: 'Immediately',
    propertyType: dp.propertyType,
    isVerified: dp.verificationStatus === 'VERIFIED',
  };
}

export function resolvePropertyById(propertyId: string): Property | null {
  if (!propertyId) return null;
  const trimmed = propertyId.trim();

  const mockMatch = MOCK_PROPERTIES.find((p) => p.id === trimmed);
  if (mockMatch) return mockMatch;

  const dbProps = LandlordDb.getProperties();
  const dbMatch = dbProps.find((dp) => dp.id === trimmed);
  if (!dbMatch) return null;

  return convertLandlordDbProperty(dbMatch);
}

export interface QrPayloadMatch {
  property: Property;
  qrRef?: string;
  matchedBy: 'url_param' | 'qr_code_id' | 'property_id' | 'unit_match';
}

export function resolvePropertyFromQrPayload(
  rawPayload: string,
  candidateProperties: Property[] = []
): QrPayloadMatch | null {
  const trimmed = (rawPayload || '').trim();
  if (!trimmed) return null;

  // Build deduplicated pool across live hunter properties, MOCK_PROPERTIES, and LandlordDb
  const poolMap = new Map<string, Property>();
  for (const p of candidateProperties) {
    if (p?.id) poolMap.set(p.id, p);
  }
  for (const p of MOCK_PROPERTIES) {
    if (p?.id && !poolMap.has(p.id)) poolMap.set(p.id, p);
  }
  for (const dp of LandlordDb.getProperties()) {
    if (dp?.id && !poolMap.has(dp.id)) {
      poolMap.set(dp.id, convertLandlordDbProperty(dp));
    }
  }
  const pool = Array.from(poolMap.values());

  const findInPoolById = (id: string): Property | undefined => {
    const clean = id.trim().toLowerCase();
    return pool.find((p) => p.id.toLowerCase() === clean);
  };

  const findInPoolByQrId = (qrRef: string): Property | undefined => {
    const clean = qrRef.trim().toUpperCase();
    return pool.find((p) => buildUniquePropertyQrId(p).toUpperCase() === clean);
  };

  // 1. Try URL format (?propertyQr=...&qrRef=...) or query-string fragment
  try {
    const normalizedUrl = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : trimmed.startsWith('?') || trimmed.includes('propertyQr=') || trimmed.includes('qrRef=')
      ? `https://roomee.co.ke/${trimmed.startsWith('?') ? trimmed : `?${trimmed.replace(/^[/?]+/, '')}`}`
      : null;

    if (normalizedUrl) {
      const parsed = new URL(normalizedUrl);
      const propIdParam = parsed.searchParams.get('propertyQr') || parsed.searchParams.get('propertyId');
      const qrRefParam = parsed.searchParams.get('qrRef') || undefined;

      if (propIdParam) {
        const byId = findInPoolById(propIdParam) || resolvePropertyById(propIdParam);
        if (byId) {
          return { property: byId, qrRef: qrRefParam || buildUniquePropertyQrId(byId), matchedBy: 'url_param' };
        }
      }
      if (qrRefParam) {
        const byQr = findInPoolByQrId(qrRefParam);
        if (byQr) {
          return { property: byQr, qrRef: qrRefParam.toUpperCase(), matchedBy: 'qr_code_id' };
        }
      }
    }
  } catch {
    // Continue to direct matching
  }

  // 2. Try JSON payload if a sign encodes structured JSON
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        propertyQr?: string;
        propertyId?: string;
        qrRef?: string;
        qrCodeId?: string;
      };
      const pid = parsed.propertyQr || parsed.propertyId;
      const qref = parsed.qrRef || parsed.qrCodeId;
      if (pid) {
        const byId = findInPoolById(pid) || resolvePropertyById(pid);
        if (byId) {
          return { property: byId, qrRef: qref || buildUniquePropertyQrId(byId), matchedBy: 'property_id' };
        }
      }
      if (qref) {
        const byQr = findInPoolByQrId(qref);
        if (byQr) {
          return { property: byQr, qrRef: qref.toUpperCase(), matchedBy: 'qr_code_id' };
        }
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  // 3. Direct RM-QR-... reference ID match
  const upper = trimmed.toUpperCase();
  if (upper.startsWith('RM-QR-')) {
    const byQr = findInPoolByQrId(upper);
    if (byQr) {
      return { property: byQr, qrRef: upper, matchedBy: 'qr_code_id' };
    }
  }

  // 4. Direct property ID match
  const byId = findInPoolById(trimmed) || resolvePropertyById(trimmed);
  if (byId) {
    return { property: byId, qrRef: buildUniquePropertyQrId(byId), matchedBy: 'property_id' };
  }

  // 5. Fallback: exact unitNumber or title match for manual lookup
  const lower = trimmed.toLowerCase();
  const byUnit = pool.find(
    (p) =>
      (p.unitNumber && p.unitNumber.toLowerCase() === lower) ||
      p.title.toLowerCase() === lower
  );
  if (byUnit) {
    return { property: byUnit, qrRef: buildUniquePropertyQrId(byUnit), matchedBy: 'unit_match' };
  }

  return null;
}

