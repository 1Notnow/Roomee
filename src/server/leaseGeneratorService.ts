import { createHash } from 'crypto';
import { MOCK_PROPERTIES } from '../data/mockData.ts';
import { authService } from './authService.ts';
import { financeRepository, generateStandardAgreementDocument } from './financeDb.ts';

export interface StandardizedLeaseTemplate {
  id: 'STANDARD_12_MONTH' | 'FURNISHED_MONTHLY' | 'CO_LIVING_SUITE';
  name: string;
  subtitle: string;
  defaultDurationMonths: number;
  noticePeriodDays: number;
  defaultPaymentTerms: string;
  defaultConditions: string[];
}

export interface PrefillPropertyOption {
  id: string;
  title: string;
  unitId: string;
  address: string;
  neighborhood: string;
  city: string;
  propertyType: string;
  rentMonthly: number;
  depositAmount: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  amenities: string[];
  landlordId: string;
  landlordName: string;
}

export interface PrefillTenantOption {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  idNumber: string;
  role: string;
}

export const STANDARD_LEASE_TEMPLATES: StandardizedLeaseTemplate[] = [
  {
    id: 'STANDARD_12_MONTH',
    name: 'Standard 12-Month Fixed Residential Lease',
    subtitle: 'Cap 300 & KICA Sec 83B fixed annual residential tenancy with 30-day exit notice and escrow protection.',
    defaultDurationMonths: 12,
    noticePeriodDays: 30,
    defaultPaymentTerms:
      'Rent payable on or before the 5th of every calendar month through Roomee verified rails (M-Pesa STK Push, Paystack, or DPO Pay). A 5-day grace period applies prior to statutory KSh 1,000 late fee.',
    defaultConditions: [
      'Quiet hours strictly observed between 10:00 PM and 6:00 AM.',
      'No unauthorized subletting or short-stay hosting without prior written landlord consent.',
      'Tenant responsible for individual metered utilities (KPLC token & metered water).',
      'Refundable security deposit held in Roomee Fiduciary Escrow and released within 14 days of handover.',
    ],
  },
  {
    id: 'FURNISHED_MONTHLY',
    name: 'Furnished Executive Monthly Tenancy',
    subtitle: 'Flexible 3-to-6 month executive suite agreement covering furnishings inventory and 14-day notice.',
    defaultDurationMonths: 6,
    noticePeriodDays: 14,
    defaultPaymentTerms:
      'Monthly rent payable in advance on or before the 1st of each billing cycle via M-Pesa STK Push or Paystack card checkout, inclusive of service charge.',
    defaultConditions: [
      'Signed move-in furnishing and appliance inventory schedule forms part of this lease.',
      'Fiber internet and estate garbage collection included in monthly service fee.',
      '14-day written exit notice prior to billing cycle renewal via Roomee Tenant Portal.',
      'No structural wall drilling or permanent alterations without written management approval.',
    ],
  },
  {
    id: 'CO_LIVING_SUITE',
    name: 'Single-Occupant / Student Co-Living Agreement',
    subtitle: 'Tailored for studios, bedsitters, and shared residences with clear common-area and guest rules.',
    defaultDurationMonths: 12,
    noticePeriodDays: 30,
    defaultPaymentTerms:
      'Rent due on or before the 5th of each month through Roomee payment channels with automated instant digital receipting.',
    defaultConditions: [
      'Single occupancy only; overnight visitors limited to 48 hours with gate caretaker registration.',
      'Quiet hours strictly enforced between 10:00 PM and 6:00 AM across shared corridors.',
      'Biometric gate access keycard must be surrendered upon tenancy exit.',
      'Common stairwells and balconies must remain unobstructed at all times.',
    ],
  },
];

const EXTRA_PREFILL_PROPERTIES: PrefillPropertyOption[] = [
  {
    id: 'prop_sunrise',
    title: 'Sunrise Apartments',
    unitId: 'Unit A4',
    address: '14 Parklands Avenue',
    neighborhood: 'Parklands',
    city: 'Nairobi',
    propertyType: '1 Bedroom Apartment',
    rentMonthly: 18000,
    depositAmount: 18000,
    bedrooms: 1,
    bathrooms: 1,
    sqft: 540,
    amenities: ['Borehole Water', '24/7 Security', 'Dedicated Parking', 'CCTV'],
    landlordId: 'landlord_peter',
    landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
  },
  {
    id: 'prop_sunrise_b2',
    title: 'Sunrise Apartments',
    unitId: 'Unit B2',
    address: '14 Parklands Avenue',
    neighborhood: 'Parklands',
    city: 'Nairobi',
    propertyType: '2 Bedroom Apartment',
    rentMonthly: 22000,
    depositAmount: 22000,
    bedrooms: 2,
    bathrooms: 1,
    sqft: 780,
    amenities: ['Borehole Water', '24/7 Security', 'Dedicated Parking', 'Balcony'],
    landlordId: 'landlord_peter',
    landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
  },
  {
    id: 'prop_sunrise_c3',
    title: 'Sunrise Apartments',
    unitId: 'Unit C3',
    address: '14 Parklands Avenue',
    neighborhood: 'Parklands',
    city: 'Nairobi',
    propertyType: '1 Bedroom Apartment',
    rentMonthly: 20000,
    depositAmount: 20000,
    bedrooms: 1,
    bathrooms: 1,
    sqft: 560,
    amenities: ['Borehole Water', '24/7 Security', 'Dedicated Parking', 'Keyless Lock'],
    landlordId: 'landlord_peter',
    landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
  },
];

function maskNationalId(raw?: string | null): string {
  const clean = String(raw || '').replace(/\s+/g, '').trim();
  if (!clean) return 'Verified on File';
  if (clean.includes('•')) return clean;
  if (clean.length <= 4) return '••••';
  return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
}

function sanitizeLeaseField(val: unknown, fallback = ''): string {
  const clean = String(val ?? fallback)
    .replace(/[\r\n\0]+/g, ' ')
    .trim();
  return clean || fallback;
}

function addMonthsIso(startDateStr: string, months: number): string {
  const base = Date.parse(`${startDateStr.slice(0, 10)}T00:00:00.000Z`);
  if (!Number.isFinite(base)) {
    const fallbackStart = new Date();
    fallbackStart.setUTCMonth(fallbackStart.getUTCMonth() + months);
    fallbackStart.setUTCDate(fallbackStart.getUTCDate() - 1);
    return fallbackStart.toISOString().slice(0, 10);
  }
  const dt = new Date(base);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

class LeaseGeneratorService {
  getTemplates(): StandardizedLeaseTemplate[] {
    return STANDARD_LEASE_TEMPLATES;
  }

  getPrefillSources(actor?: { userId?: string; role?: string; fullName?: string; email?: string; phoneE164?: string }) {
    const propertiesFromCatalog: PrefillPropertyOption[] = MOCK_PROPERTIES.map((p) => ({
      id: p.id,
      title: p.title,
      unitId: p.unitNumber || 'Unit 1A',
      address: `${p.address}, ${p.neighborhood}, ${p.city}`,
      neighborhood: p.neighborhood,
      city: p.city,
      propertyType: p.propertyType || 'Residential Apartment',
      rentMonthly: Number(p.rentMonthly || 18000),
      depositAmount: Number(p.deposit || p.rentMonthly || 18000),
      bedrooms: Number(p.bedrooms || 0),
      bathrooms: Number(p.bathrooms || 1),
      sqft: Number(p.sqft || 400),
      amenities: Array.isArray(p.amenities) ? p.amenities : [],
      landlordId: 'landlord_peter',
      landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
    }));

    const seenPropKeys = new Set<string>();
    const properties: PrefillPropertyOption[] = [];
    for (const item of [...EXTRA_PREFILL_PROPERTIES, ...propertiesFromCatalog]) {
      const key = `${item.id}:${item.unitId}`;
      if (!seenPropKeys.has(key)) {
        seenPropKeys.add(key);
        properties.push(item);
      }
    }

    const tenantMap = new Map<string, PrefillTenantOption>();
    for (const u of authService.listUsers(undefined, { maskSensitiveContacts: true })) {
      const roles = authService.getGrantedRoles(u);
      if (roles.includes('TENANT') || roles.includes('HUNTER')) {
        tenantMap.set(u.id, {
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phone: u.phoneE164,
          idNumber: 'Verified KYC (Masked)',
          role: u.role,
        });
      }
    }

    // Merge known applicants from existing lease records cleanly with masked ID numbers
    for (const l of financeRepository.getAllLeases()) {
      if (!tenantMap.has(l.tenant_id)) {
        tenantMap.set(l.tenant_id, {
          id: l.tenant_id,
          fullName: l.tenant_name,
          email: l.tenant_email,
          phone: l.tenant_phone,
          idNumber: maskNationalId(l.tenant_id_number),
          role: 'TENANT',
        });
      }
    }

    const actorUser = actor?.userId ? authService.findById(actor.userId) : undefined;
    const landlordProfile = {
      id: actorUser?.id || actor?.userId || 'landlord_peter',
      fullName: actorUser?.fullName || actor?.fullName || 'Peter Mwangi',
      entityName: 'Peter Mwangi (Sunrise Properties Ltd)',
      email: actorUser?.email || actor?.email || 'peter.mwangi@roomee.co.ke',
      phone: actorUser?.phoneE164 || actor?.phoneE164 || '+254722112233',
      idNumber: '22••••11',
    };

    return {
      templates: this.getTemplates(),
      properties,
      tenants: Array.from(tenantMap.values()),
      landlord: landlordProfile,
    };
  }

  buildPreviewAndPayload(input: any, actor?: { userId?: string; role?: string; fullName?: string }) {
    const sources = this.getPrefillSources(actor);

    const template =
      STANDARD_LEASE_TEMPLATES.find((t) => t.id === input?.templateId) ||
      STANDARD_LEASE_TEMPLATES[0];

    const matchedProp = sources.properties.find(
      (p) =>
        p.id === input?.propertyId ||
        (input?.propertyTitle &&
          p.title.toLowerCase() === String(input.propertyTitle).toLowerCase() &&
          (!input?.unitId || p.unitId.toLowerCase() === String(input.unitId).toLowerCase()))
    );

    const matchedTenant = sources.tenants.find(
      (t) =>
        t.id === input?.tenantId ||
        (input?.tenantEmail && t.email.toLowerCase() === String(input.tenantEmail).toLowerCase())
    );

    const propertyId = sanitizeLeaseField(input?.propertyId, matchedProp?.id || 'prop_sunrise');
    const propertyTitle = sanitizeLeaseField(input?.propertyTitle, matchedProp?.title || 'Sunrise Apartments');
    const propertyAddress = sanitizeLeaseField(
      input?.propertyAddress,
      matchedProp?.address || '14 Parklands Avenue, Nairobi'
    );
    const propertyType = sanitizeLeaseField(
      input?.propertyType,
      matchedProp?.propertyType || 'Residential Apartment'
    );
    const unitId = sanitizeLeaseField(input?.unitId, matchedProp?.unitId || 'Unit A4');

    const landlordId =
      actor?.role === 'SUPER_ADMIN' || actor?.role === 'FINANCE_ADMIN'
        ? sanitizeLeaseField(input?.landlordId, sources.landlord.id)
        : sources.landlord.id;

    const landlordName = sanitizeLeaseField(
      input?.landlordName,
      sources.landlord.entityName || actor?.fullName || 'Peter Mwangi (Sunrise Properties Ltd)'
    );
    const landlordIdNumber = sanitizeLeaseField(
      input?.landlordIdNumber,
      sources.landlord.idNumber || 'Verified on File'
    );

    const tenantId = sanitizeLeaseField(input?.tenantId, matchedTenant?.id || 'user_mohammed');
    const tenantName = sanitizeLeaseField(input?.tenantName, matchedTenant?.fullName || '');
    const tenantEmail = sanitizeLeaseField(input?.tenantEmail, matchedTenant?.email || '');
    const tenantPhone = sanitizeLeaseField(input?.tenantPhone, matchedTenant?.phone || '');
    const tenantIdNumber = sanitizeLeaseField(
      input?.tenantIdNumber,
      matchedTenant?.idNumber || ''
    );

    const rentMonthly = Number(input?.rentMonthly ?? matchedProp?.rentMonthly ?? 18000);
    const depositAmount = Number(input?.depositAmount ?? matchedProp?.depositAmount ?? rentMonthly);
    const startDate = sanitizeLeaseField(
      input?.startDate,
      new Date().toISOString().slice(0, 10)
    );
    const endDate = sanitizeLeaseField(
      input?.endDate,
      addMonthsIso(startDate, template.defaultDurationMonths)
    );
    const paymentTerms = sanitizeLeaseField(
      input?.paymentTerms,
      template.defaultPaymentTerms
    );

    const additionalConditions: string[] = Array.isArray(input?.additionalConditions)
      ? input.additionalConditions.map((c: unknown) => sanitizeLeaseField(c)).filter(Boolean)
      : template.defaultConditions;

    const leaseRefId = sanitizeLeaseField(input?.previewId, `LEASE-STD-${Date.now()}`);

    const documentText = generateStandardAgreementDocument({
      id: leaseRefId,
      templateName: template.name,
      propertyTitle,
      propertyAddress,
      propertyType,
      unitId,
      landlordName,
      landlordIdNumber,
      tenantName: tenantName || 'Tenant Name Required',
      tenantPhone: tenantPhone || '+254700000000',
      tenantEmail: tenantEmail || 'tenant@example.com',
      tenantIdNumber: tenantIdNumber || 'Pending Verification',
      rentMonthly,
      depositAmount,
      startDate,
      endDate,
      paymentTerms,
      noticePeriodDays: template.noticePeriodDays,
      additionalConditions,
    });

    const documentDigest = createHash('sha256').update(documentText).digest('hex').toUpperCase();

    return {
      template,
      documentText,
      documentDigest,
      normalizedPayload: {
        templateId: template.id,
        templateName: template.name,
        noticePeriodDays: template.noticePeriodDays,
        propertyId,
        propertyTitle,
        propertyAddress,
        propertyType,
        unitId,
        landlordId,
        landlordName,
        landlordIdNumber,
        tenantId,
        tenantName,
        tenantEmail,
        tenantPhone,
        tenantIdNumber,
        rentMonthly,
        depositAmount,
        startDate,
        endDate,
        paymentTerms,
        additionalConditions,
      },
    };
  }
}

export const leaseGeneratorService = new LeaseGeneratorService();
