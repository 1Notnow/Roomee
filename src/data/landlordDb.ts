import {
  type LandlordProfile,
  type LandlordAccountStatus,
  type LandlordPropertyUnit,
  type LandlordViewing,
  type LandlordPerformanceMetrics,
  type LandlordMessage,
  type PropertyWizardDraft,
  type PropertyListingType,
  type ListingPurpose,
  type FurnishedStatus,
  type AmenityItem,
  type PropertyMediaItem,
  type BuildingUnitItem,
  type LandlordBuilding,
  type UnitAvailability,
  type VacancyControlStatus,
  type FreshnessCategory,
  type AvailabilityHistoryEntry,
  classifyVacancyFreshness,
  formatAvailabilityFreshness,
  type PropertyHostAssignment,
  type ViewingHostRole,
  type PropertyHostAssignmentStatus,
  type ViewingHostInvitePayload,
  type PropertyViewingSettings,
  type DayOfWeek,
  type DayAvailability,
  type BlockedDateEntry,
  type HolidayEntry,
  type CustomAvailabilityEntry,
  type ViewingSlotInfo,
  type PropertyVerificationStatus,
  type PropertyVerificationRole,
  type PropertyVerificationDocType,
  type ProtectedVerificationDocument,
  type LocationVerificationData,
  type PhotoVerificationData,
  type HostIdentityVerificationData,
  type PropertyVerificationRecord,
  type PropertyPublicationStatus,
  type PropertyVideoMedia,
} from '../types/landlord.ts';
import {
  DEFAULT_RELATIONAL_AMENITY_IDS,
  resolveAmenityNames,
} from './amenitiesCatalog.ts';
import { SavedSearchesDb } from './savedSearchesDb.ts';
import { authClient, type AuthSessionUser } from '../services/authClient.ts';

const STORAGE_KEY = 'roomee_landlord_profile_v2';
const PROPERTIES_KEY = 'roomee_landlord_properties_v2';
const BUILDINGS_KEY = 'roomee_landlord_buildings_v2';
const VIEWINGS_KEY = 'roomee_landlord_viewings_v2';
const MESSAGES_KEY = 'roomee_landlord_messages_v2';
const ALL_LANDLORDS_KEY = 'roomee_all_landlords_v2';
const PROPERTY_DRAFT_KEY = 'roomee_property_draft_v1';
const HOST_ASSIGNMENTS_KEY = 'roomee_property_host_assignments_v1';
const VIEWING_SETTINGS_KEY = 'roomee_property_viewing_settings_v1';
const PROPERTY_VERIFICATIONS_KEY = 'roomee_property_verifications_v1';

export const DEFAULT_PROPERTY_DRAFT: PropertyWizardDraft = {
  step: 1,
  lastSavedAt: new Date().toISOString(),
  isDraft: true,
  // Multi-unit property support
  hasMultipleUnits: false,
  buildingName: 'Sunrise Apartments',
  buildingFloors: 3,
  units: [],
  propertyType: 'Apartment',
  listingPurpose: 'FOR RENT',
  title: 'Modern 1 Bedroom Apartment',
  description: 'Spacious and well-lit modern apartment with high-speed fiber internet connection, borehole water backup, secure biometric entrance, balcony with panoramic views, and 24/7 security guard.',
  bedrooms: 1,
  bathrooms: 1,
  furnished: 'Unfurnished',
  floorArea: '650 sq ft',
  // Step 2: Property Location
  county: 'Nairobi',
  townCity: 'Nairobi',
  estateNeighborhood: 'Westlands',
  streetRoad: 'Rhapta Road',
  nearbyLandmark: 'Sarit Centre & Westgate Mall',
  neighborhood: 'Westlands',
  estateName: 'Al-Noor Residency',
  unitNumber: 'Unit B4',
  streetAddress: 'Rhapta Road, Westlands, Nairobi',
  lrNumber: 'LR 209/14902/Westlands',
  latitude: -1.2635,
  longitude: 36.8028,
  isLocationConfirmed: true,
  public_location: {
    approximateArea: 'Westlands, Nairobi (approx. 500m radius)',
    county: 'Nairobi',
    townCity: 'Nairobi',
    estateNeighborhood: 'Westlands',
    nearbyLandmark: 'Sarit Centre & Westgate Mall',
    fuzzedLat: -1.2650,
    fuzzedLng: 36.8040,
    radiusMeters: 500,
    isObfuscated: true,
  },
  precise_location: {
    latitude: -1.2635,
    longitude: 36.8028,
    buildingName: 'Al-Noor Residency',
    unitNumber: 'Unit B4',
    streetRoad: 'Rhapta Road',
    estateNeighborhood: 'Westlands',
    townCity: 'Nairobi',
    county: 'Nairobi',
    nearbyLandmark: 'Sarit Centre & Westgate Mall',
    accessNotes: 'Gate A, caretaker Francis Mwangi on-site with smart lock backup',
    requiresConfirmedViewing: true,
  },
  rentMonthly: 28000,
  deposit: 28000,
  serviceCharge: 2500,
  waterBilling: 'Borehole (Included in rent)',
  electricityBilling: 'Prepaid Token Sub-meter',
  amenityIds: DEFAULT_RELATIONAL_AMENITY_IDS,
  customAmenities: [],
  amenities: resolveAmenityNames(DEFAULT_RELATIONAL_AMENITY_IDS),
  images: [],
  primaryImage: '',
  tour360Url: '',
  video: undefined,
  viewingMode: 'instant',
  caretakerName: 'Francis Mwangi',
  caretakerPhone: '+254 711 204 883',
  viewingHours: 'Daily 9:00 AM - 6:00 PM',
  minLeaseMonths: 6,
  petPolicy: 'Small pets allowed',
  smokingPolicy: 'Non-smoking (Balcony permitted)',
  tenantPreference: 'Working professionals / Couples',
};

export const AHMED_LANDLORD_PROFILE: LandlordProfile = {
  id: 'll_ahmed_01',
  status: 'VERIFIED',
  currentStep: 6,
  personal: {
    firstName: 'Ahmed',
    middleName: '',
    lastName: 'Hassan',
    phone: '+254 712 904 882',
    email: 'ahmed.hassan@roomee.co.ke',
  },
  identity: {
    idType: 'National ID',
    idNumber: '28••••28',
    frontIdUrl: '',
    frontIdFileName: 'National_ID_Ahmed_Front.jpg',
    backIdUrl: '',
    backIdFileName: 'National_ID_Ahmed_Back.jpg',
    selfieUrl: '',
    selfieVerified: true,
    selfieConfidence: 99.4,
  },
  contact: {
    primaryPhone: '+254 712 904 882',
    alternativePhone: '+254 733 490 119',
    email: 'ahmed.hassan@roomee.co.ke',
    preferredContactMethod: 'phone',
  },
  propertyAuthority: {
    ownershipCapacity: 'Sole Property Owner',
    estateName: 'Al-Noor Residency & Heights',
    lrNumber: 'LR 209/••••',
    documentType: 'Title Deed',
    documentUrl: '',
    documentFileName: 'Title_Deed_LR209_14902.pdf',
    propertyAddress: 'Rhapta Road, Westlands, Nairobi',
    county: 'Nairobi',
    propertyType: 'Residential Apartment Complex',
    unitsCount: 12,
  },
  payout: {
    method: 'mpesa',
    mpesaType: 'Phone',
    mpesaPhone: '+254 712 ••• 882',
    mpesaAccountName: 'Ahmed Hassan',
    bankName: 'NCBA Bank Kenya',
    bankAccountNumber: '••••2910',
    bankAccountName: 'Ahmed Hassan Properties',
    bankBranch: 'Westlands Branch',
    payoutSchedule: 'Instant upon Escrow Release',
    kraPin: 'A00••••21Y',
  },
  legalAcceptance: {
    acceptedTerms: true,
    acceptedPrivacy: true,
    acceptedLandlordRules: true,
    acceptedAt: '2026-09-01T10:00:00.000Z',
  },
  verification: {
    isBadgeGranted: true,
    badgeCertificateId: 'VL-2026-92814',
    verifiedAt: '2026-09-01T11:30:00.000Z',
    verifiedBy: 'Roomee Trust & Safety Admin',
    adminNotes: 'National ID and Ministry of Lands title registry confirmed. Verified Landlord status granted.',
  },
  createdAt: '2026-09-01T09:00:00.000Z',
  updatedAt: new Date().toISOString(),
};

export const INITIAL_LANDLORD_BUILDINGS: LandlordBuilding[] = [
  {
    id: 'bld_al_noor',
    name: 'Al-Noor Residency',
    floorsCount: 4,
    totalUnitsCount: 12,
    vacantCount: 5,
    occupiedCount: 7,
    reservedCount: 0,
    address: 'Rhapta Road, Westlands, Nairobi',
    county: 'Nairobi',
    townCity: 'Nairobi',
    estateNeighborhood: 'Westlands',
    streetRoad: 'Rhapta Road',
    nearbyLandmark: 'Sarit Centre & Westgate Mall',
    amenities: ['Borehole Water Backup', '24/7 Security Guard', 'CCTV Surveillance', 'High-Speed Fiber Internet', 'Dedicated Parking', 'Biometric Smart Lock'],
    coverImage: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
    description: 'Premier residential complex on Rhapta Road featuring 12 contemporary units with dedicated caretaker and biometric security.',
    createdAt: '2026-09-01T09:00:00.000Z',
  },
  {
    id: 'bld_sunrise_apt',
    name: 'Sunrise Apartments',
    floorsCount: 3,
    totalUnitsCount: 5,
    vacantCount: 1,
    occupiedCount: 1,
    reservedCount: 1,
    status: 'PUBLISHED',
    isVerified: true,
    viewsCount: 1248,
    savesCount: 93,
    viewingRequestsCount: 31,
    completedViewingsCount: 18,
    reservationsCount: 4,
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    county: 'Nairobi',
    townCity: 'Nairobi',
    estateNeighborhood: 'Kileleshwa',
    streetRoad: 'Riverside Drive',
    nearbyLandmark: 'Riverside Square & Kileleshwa Police',
    amenities: ['Water', 'Electricity', 'Security Guard', 'CCTV', 'Balcony', 'Parking'],
    coverImage: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    description: 'Multi-unit property with a mixture of bedsitters and 1-bedroom apartments offering quiet neighborhood living.',
    createdAt: '2026-09-10T10:00:00.000Z',
  }
];

export const INITIAL_LANDLORD_PROPERTIES: LandlordPropertyUnit[] = [
  // 1. Unit A4 - Bedsitter (Vacant Now - Confirmed 2 hours ago!)
  {
    id: 'prop_u_a4',
    title: 'Bedsitter — Unit A4',
    unitNumber: 'Unit A4',
    propertyType: 'Bedsitter',
    rentMonthly: 14000,
    deposit: 14000,
    status: 'vacant',
    vacancyStatus: 'VACANT_NOW',
    availability: 'VACANT',
    availability_updated_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), // Exactly 2 hours ago
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    floor: '2nd Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    videoThumbnail: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
    hasVideoTour: true,
    video: {
      id: 'vid_u_a4',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      name: 'AlNoor_Unit_A4_Tour.mp4',
      sizeBytes: 29500000,
      mimeType: 'video/mp4',
      securityStatus: 'CLEAN',
      uploadedAt: '2026-09-02T10:00:00Z',
      durationSeconds: 48,
      resolution: '1080p',
      thumbnailUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
      moderationStatus: 'APPROVED',
      moderationNotes: 'Clean, well-lit video walkthrough. Meets Roomee quality standards.',
      adaptiveStreams: [
        { quality: '1080p', label: '1080p Full HD', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', bitrateKbps: 4500 },
        { quality: '720p', label: '720p HD', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', bitrateKbps: 2200 },
        { quality: '480p', label: '480p SD Data Saver', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', bitrateKbps: 900 }
      ]
    },
    smartlockEnabled: true,
    viewsCount: 248,
    savedCount: 38,
    createdAt: '2026-09-02T10:00:00Z',
  },
  // 2. Unit B2 - 1 Bedroom (Occupied - KSh 22,000)
  {
    id: 'prop_u_b2',
    title: '1 Bedroom — Unit B2',
    unitNumber: 'Unit B2',
    propertyType: '1 Bedroom',
    rentMonthly: 22000,
    deposit: 22000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 14 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Brian Omondi',
    tenantPhone: '+254 722 918 233',
    floor: '1st Floor',
    bedrooms: 1,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 312,
    savedCount: 45,
    createdAt: '2026-09-02T10:00:00Z',
  },
  // 3. Unit A1 - 1 Bedroom (Occupied - KSh 24,000)
  {
    id: 'prop_u_a1',
    title: '1 Bedroom — Unit A1',
    unitNumber: 'Unit A1',
    propertyType: '1 Bedroom',
    rentMonthly: 24000,
    deposit: 24000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 20 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Peter Kimani',
    tenantPhone: '+254 711 882 109',
    floor: 'Ground Floor',
    bedrooms: 1,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 180,
    savedCount: 29,
    createdAt: '2026-09-03T10:00:00Z',
  },
  // 4. Unit A2 - Bedsitter (Vacant Now - Confirmed 40m ago)
  {
    id: 'prop_u_a2',
    title: 'Bedsitter — Unit A2',
    unitNumber: 'Unit A2',
    propertyType: 'Bedsitter',
    rentMonthly: 15000,
    deposit: 15000,
    status: 'vacant',
    vacancyStatus: 'VACANT_NOW',
    availability: 'VACANT',
    availability_updated_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(), // 40m ago
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 195,
    savedCount: 22,
    createdAt: '2026-09-04T10:00:00Z',
  },
  // 5. Unit A3 - Bedsitter (Occupied - KSh 14,000)
  {
    id: 'prop_u_a3',
    title: 'Bedsitter — Unit A3',
    unitNumber: 'Unit A3',
    propertyType: 'Bedsitter',
    rentMonthly: 14000,
    deposit: 14000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 15 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Faith Wambui',
    tenantPhone: '+254 700 123 998',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 145,
    savedCount: 19,
    createdAt: '2026-09-05T10:00:00Z',
  },
  // 6. Unit B1 - 2 Bedroom (Occupied - KSh 34,000)
  {
    id: 'prop_u_b1',
    title: '2 Bedroom — Unit B1',
    unitNumber: 'Unit B1',
    propertyType: '2 Bedroom',
    rentMonthly: 34000,
    deposit: 34000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 18 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Sarah Ochieng',
    tenantPhone: '+254 721 988 231',
    floor: '1st Floor',
    bedrooms: 2,
    bathrooms: 2,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 420,
    savedCount: 62,
    createdAt: '2026-09-06T10:00:00Z',
  },
  // 7. Unit B3 - 1 Bedroom (Available Soon - Available 2026-11-01)
  {
    id: 'prop_u_b3',
    title: '1 Bedroom — Unit B3',
    unitNumber: 'Unit B3',
    propertyType: '1 Bedroom',
    rentMonthly: 23000,
    deposit: 23000,
    status: 'vacant',
    vacancyStatus: 'AVAILABLE_SOON',
    availability: 'AVAILABLE_SOON',
    availableDate: '2026-11-01',
    availability_updated_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    floor: '1st Floor',
    bedrooms: 1,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 260,
    savedCount: 34,
    createdAt: '2026-09-07T10:00:00Z',
  },
  // 8. Unit C1 - 2 Bedroom (Stale Vacancy - Confirmed 76 hours ago! Needs Reconfirmation)
  {
    id: 'prop_u_c1',
    title: '2 Bedroom — Unit C1',
    unitNumber: 'Unit C1',
    propertyType: '2 Bedroom',
    rentMonthly: 36000,
    deposit: 36000,
    status: 'vacant',
    vacancyStatus: 'VACANT_NOW',
    availability: 'VACANT',
    availability_updated_at: new Date(Date.now() - 76 * 3600 * 1000).toISOString(), // > 48h STALE!
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    floor: '2nd Floor',
    bedrooms: 2,
    bathrooms: 2,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 380,
    savedCount: 51,
    createdAt: '2026-09-08T10:00:00Z',
  },
  // 9. Unit C2 - 3 Bedroom (Occupied - KSh 48,000)
  {
    id: 'prop_u_c2',
    title: '3 Bedroom — Unit C2',
    unitNumber: 'Unit C2',
    propertyType: '3 Bedroom',
    rentMonthly: 48000,
    deposit: 48000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 25 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Liam Kiprono',
    tenantPhone: '+254 734 551 229',
    floor: '2nd Floor',
    bedrooms: 3,
    bathrooms: 3,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 510,
    savedCount: 78,
    createdAt: '2026-09-09T10:00:00Z',
  },
  // 10. Unit C3 - 1 Bedroom Studio (Occupied - KSh 26,000)
  {
    id: 'prop_u_c3',
    title: '1 Bedroom Studio — Unit C3',
    unitNumber: 'Unit C3',
    propertyType: '1 Bedroom',
    rentMonthly: 26000,
    deposit: 26000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 30 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Dr. John Mutiso',
    tenantPhone: '+254 701 445 667',
    floor: '2nd Floor',
    bedrooms: 1,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 215,
    savedCount: 33,
    createdAt: '2026-09-10T10:00:00Z',
  },
  // 11. Unit D1 - Bedsitter (Occupied - KSh 18,000)
  {
    id: 'prop_u_d1',
    title: 'Bedsitter — Unit D1',
    unitNumber: 'Unit D1',
    propertyType: 'Bedsitter',
    rentMonthly: 18000,
    deposit: 18000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 40 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Grace Muthoni',
    tenantPhone: '+254 722 334 556',
    floor: '3rd Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 160,
    savedCount: 21,
    createdAt: '2026-09-11T10:00:00Z',
  },
  // 12. Unit D2 - Studio (Off Market - Routine Repaint & Deep Cleaning)
  {
    id: 'prop_u_d2',
    title: 'Studio — Unit D2',
    unitNumber: 'Unit D2',
    propertyType: 'Studio',
    rentMonthly: 19000,
    deposit: 19000,
    status: 'occupied',
    vacancyStatus: 'OFF_MARKET',
    availability: 'OFF_MARKET',
    availability_updated_at: new Date(Date.now() - 14 * 3600 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    unitNotes: 'Routine deep cleaning & interior paint touchup before relisting.',
    floor: '3rd Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Rhapta Road, Westlands, Nairobi',
    estateName: 'Al-Noor Residency',
    buildingId: 'bld_al_noor',
    buildingName: 'Al-Noor Residency',
    image: 'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 220,
    savedCount: 30,
    createdAt: '2026-09-12T10:00:00Z',
  },
  // 13. Sunrise Apartments Unit A1 - Bedsitter - VACANT (Confirmed 1 hr ago)
  {
    id: 'prop_sn_a1',
    title: 'Bedsitter — Unit A1',
    unitNumber: 'A1',
    propertyType: 'Bedsitter',
    rentMonthly: 10000,
    deposit: 10000,
    status: 'vacant',
    vacancyStatus: 'VACANT_NOW',
    availability: 'VACANT',
    availability_updated_at: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    estateName: 'Sunrise Apartments',
    buildingId: 'bld_sunrise_apt',
    buildingName: 'Sunrise Apartments',
    image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 420,
    savedCount: 38,
    createdAt: '2026-09-10T10:00:00Z',
  },
  // 14. Sunrise Apartments Unit A2 - Bedsitter - OCCUPIED
  {
    id: 'prop_sn_a2',
    title: 'Bedsitter — Unit A2',
    unitNumber: 'A2',
    propertyType: 'Bedsitter',
    rentMonthly: 10000,
    deposit: 10000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 25 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Hassan Juma',
    tenantPhone: '+254 718 229 001',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    estateName: 'Sunrise Apartments',
    buildingId: 'bld_sunrise_apt',
    buildingName: 'Sunrise Apartments',
    image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 380,
    savedCount: 26,
    createdAt: '2026-09-10T10:00:00Z',
  },
  // 15. Sunrise Apartments Unit A3 - Bedsitter - RESERVED (Escrow Locked Hold)
  {
    id: 'prop_sn_a3',
    title: 'Bedsitter — Unit A3',
    unitNumber: 'A3',
    propertyType: 'Bedsitter',
    rentMonthly: 11000,
    deposit: 11000,
    status: 'occupied',
    vacancyStatus: 'RESERVED',
    availability: 'RESERVED',
    isLockedByReservation: true,
    reservedBy: 'Faith Muthoni (Tenant)',
    reservationHoldId: 'RM-HOLD-SN3',
    availability_updated_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    availability_confirmed_by: 'Platform Escrow System',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    estateName: 'Sunrise Apartments',
    buildingId: 'bld_sunrise_apt',
    buildingName: 'Sunrise Apartments',
    image: 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 448,
    savedCount: 29,
    createdAt: '2026-09-10T10:00:00Z',
  },
  // 16. Sunrise Apartments Unit B1 - 1 Bedroom - OCCUPIED
  {
    id: 'prop_sn_b1',
    title: '1 Bedroom — Unit B1',
    unitNumber: 'Unit B1',
    propertyType: '1 Bedroom',
    rentMonthly: 15000,
    deposit: 15000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    availability_updated_at: new Date(Date.now() - 19 * 86400 * 1000).toISOString(),
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    tenantName: 'Amina Mohammed',
    tenantPhone: '+254 729 443 112',
    floor: '1st Floor',
    bedrooms: 1,
    bathrooms: 1,
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    estateName: 'Sunrise Apartments',
    buildingId: 'bld_sunrise_apt',
    buildingName: 'Sunrise Apartments',
    image: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 220,
    savedCount: 39,
    createdAt: '2026-09-10T10:00:00Z',
  },
  // 17. Sunrise Apartments Unit B2 - 1 Bedroom - VACANT NOW (Confirmed 18m ago)
  {
    id: 'prop_sn_b2',
    title: '1 Bedroom — Unit B2',
    unitNumber: 'Unit B2',
    propertyType: '1 Bedroom',
    rentMonthly: 15000,
    deposit: 15000,
    status: 'vacant',
    vacancyStatus: 'VACANT_NOW',
    availability: 'VACANT',
    availability_updated_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(), // 18m ago
    availability_confirmed_by: 'Ahmed Al-Mansoor (Verified Landlord)',
    floor: '1st Floor',
    bedrooms: 1,
    bathrooms: 1,
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    estateName: 'Sunrise Apartments',
    buildingId: 'bld_sunrise_apt',
    buildingName: 'Sunrise Apartments',
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
    smartlockEnabled: true,
    viewsCount: 275,
    savedCount: 44,
    createdAt: '2026-09-10T10:00:00Z',
  },
];

export const INITIAL_LANDLORD_VIEWINGS: LandlordViewing[] = [
  // 1. 10:30 AM Bedsitter — Unit A4 Confirmed (Requested)
  {
    id: 'vw_01',
    time: '10:30 AM',
    date: 'Today',
    isToday: true,
    propertyTitle: 'Bedsitter — Unit A4',
    unitNumber: 'Unit A4',
    propertyType: 'Bedsitter',
    status: 'Confirmed',
    hunterName: 'Maya Wanjiku',
    hunterPhone: '+254 712 345 678',
    hunterAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    caretakerName: 'Elena Kiprop',
    caretakerPhone: '+254 722 890 123',
    rentMonthly: 14000,
    pinCode: '7492',
    locationAddress: 'Rhapta Road, Westlands, Nairobi',
  },
  // 2. 2:00 PM 1 Bedroom — Unit B2 Confirmed (Requested)
  {
    id: 'vw_02',
    time: '2:00 PM',
    date: 'Today',
    isToday: true,
    propertyTitle: '1 Bedroom — Unit B2',
    unitNumber: 'Unit B2',
    propertyType: '1 Bedroom',
    status: 'Confirmed',
    hunterName: 'Brian Omondi',
    hunterPhone: '+254 722 918 233',
    hunterAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    caretakerName: 'Marcus Kamau',
    caretakerPhone: '+254 733 432 908',
    rentMonthly: 22000,
    pinCode: '3819',
    locationAddress: 'Rhapta Road, Westlands, Nairobi',
  },
  // Remaining viewing requests (Total: 8)
  {
    id: 'vw_03',
    time: '11:00 AM',
    date: 'Tomorrow',
    isToday: false,
    propertyTitle: 'Bedsitter — Unit A2',
    unitNumber: 'Unit A2',
    propertyType: 'Bedsitter',
    status: 'Confirmed',
    hunterName: 'Kevin Mwangi',
    hunterPhone: '+254 728 349 100',
    caretakerName: 'Elena Kiprop',
    caretakerPhone: '+254 722 890 123',
    rentMonthly: 15000,
    pinCode: '8910',
    locationAddress: 'Rhapta Road, Westlands',
  },
  {
    id: 'vw_04',
    time: '3:30 PM',
    date: 'Tomorrow',
    isToday: false,
    propertyTitle: '2 Bedroom — Unit C1',
    unitNumber: 'Unit C1',
    propertyType: '2 Bedroom',
    status: 'Confirmed',
    hunterName: 'Faith Njeri',
    hunterPhone: '+254 719 443 890',
    caretakerName: 'Sarah Mutua',
    caretakerPhone: '+254 720 119 448',
    rentMonthly: 36000,
    pinCode: '4481',
    locationAddress: 'Rhapta Road, Westlands',
  },
  {
    id: 'vw_05',
    time: '10:00 AM',
    date: 'Oct 17',
    isToday: false,
    propertyTitle: 'Studio — Unit D2',
    unitNumber: 'Unit D2',
    propertyType: 'Studio',
    status: 'Confirmed',
    hunterName: 'Dennis Kiprono',
    hunterPhone: '+254 735 901 223',
    caretakerName: 'Marcus Kamau',
    caretakerPhone: '+254 733 432 908',
    rentMonthly: 19000,
    pinCode: '6129',
    locationAddress: 'Rhapta Road, Westlands',
  },
  {
    id: 'vw_06',
    time: '1:15 PM',
    date: 'Oct 17',
    isToday: false,
    propertyTitle: '1 Bedroom — Unit B3',
    unitNumber: 'Unit B3',
    propertyType: '1 Bedroom',
    status: 'Pending',
    hunterName: 'Joyce Achieng',
    hunterPhone: '+254 722 184 902',
    caretakerName: 'Elena Kiprop',
    caretakerPhone: '+254 722 890 123',
    rentMonthly: 23000,
    pinCode: '9041',
    locationAddress: 'Rhapta Road, Westlands',
  },
  {
    id: 'vw_07',
    time: '2:30 PM',
    date: 'Oct 18',
    isToday: false,
    propertyTitle: 'Bedsitter — Unit A4',
    unitNumber: 'Unit A4',
    propertyType: 'Bedsitter',
    status: 'Pending',
    hunterName: 'Eric Mutiso',
    hunterPhone: '+254 710 449 812',
    caretakerName: 'Elena Kiprop',
    caretakerPhone: '+254 722 890 123',
    rentMonthly: 14000,
    pinCode: '5820',
    locationAddress: 'Rhapta Road, Westlands',
  },
  {
    id: 'vw_08',
    time: '4:45 PM',
    date: 'Oct 18',
    isToday: false,
    propertyTitle: '2 Bedroom — Unit C1',
    unitNumber: 'Unit C1',
    propertyType: '2 Bedroom',
    status: 'Confirmed',
    hunterName: 'Mercy Wambui',
    hunterPhone: '+254 729 881 204',
    caretakerName: 'Sarah Mutua',
    caretakerPhone: '+254 720 119 448',
    rentMonthly: 36000,
    pinCode: '1738',
    locationAddress: 'Rhapta Road, Westlands',
  },
];

export const INITIAL_LANDLORD_MESSAGES: LandlordMessage[] = [
  {
    id: 'msg_ops_vacancy_reminder',
    senderName: 'Roomee Quality Ops',
    senderRole: 'Admin',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    lastMessage: '⚠️ Action Required: Unit C1 vacancy has not been reconfirmed in over 48 hours. Please reconfirm vacancy in Vacancy Control.',
    timestamp: '1 hour ago',
    unread: true,
    unitReference: 'Unit C1 & Unit A3 (Stale Vacancy)',
    messages: [
      {
        id: 'm_ops_1',
        text: 'Automated Quality Audit: Unit C1 (Al-Noor Residency) and Unit A3 (Sunrise Apartments) have not had their vacancy status reconfirmed in >48 hours. Please open Vacancy Control to reconfirm availability so real-time instant viewing status remains active.',
        sender: 'other',
        timestamp: '1 hour ago',
      },
    ],
  },
  {
    id: 'msg_01',
    senderName: 'Maya Wanjiku',
    senderRole: 'Hunter',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    lastMessage: 'Good morning Ahmed! Heading over for the 10:30 AM viewing of Unit A4 with Elena. Does it have water borehole backup?',
    timestamp: '9:45 AM',
    unread: true,
    unitReference: 'Bedsitter — Unit A4',
    messages: [
      {
        id: 'm_1',
        text: 'Hello Ahmed! I scheduled a viewing for Unit A4 this morning at 10:30 AM.',
        sender: 'other',
        timestamp: '9:40 AM',
      },
      {
        id: 'm_2',
        text: 'Good morning Maya! Welcome. Elena will meet you at the gate and smart lock PIN is 7492.',
        sender: 'user',
        timestamp: '9:42 AM',
      },
      {
        id: 'm_3',
        text: 'Heading over now with Elena! Does the building have a 24/7 water borehole backup?',
        sender: 'other',
        timestamp: '9:45 AM',
      },
    ],
  },
  {
    id: 'msg_02',
    senderName: 'Elena Kiprop',
    senderRole: 'Caretaker',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
    lastMessage: 'Smart locks checked and ready for Unit A4 (10:30 AM) and Unit B2 (2:00 PM) today.',
    timestamp: '8:50 AM',
    unread: false,
    unitReference: 'Caretaker Operations',
    messages: [
      {
        id: 'm_4',
        text: 'Smart locks checked and ready for Unit A4 (10:30 AM) and Unit B2 (2:00 PM) today.',
        sender: 'other',
        timestamp: '8:50 AM',
      },
      {
        id: 'm_5',
        text: 'Great work Elena. Thanks for the quick update!',
        sender: 'user',
        timestamp: '9:00 AM',
      },
    ],
  },
  {
    id: 'msg_03',
    senderName: 'Brian Omondi',
    senderRole: 'Hunter',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    lastMessage: 'Looking forward to our 2:00 PM tour of Unit B2. Will have my deposit ready on M-Pesa.',
    timestamp: 'Yesterday',
    unread: false,
    unitReference: '1 Bedroom — Unit B2',
    messages: [
      {
        id: 'm_6',
        text: 'Looking forward to our 2:00 PM tour of Unit B2. Will have my deposit ready on M-Pesa.',
        sender: 'other',
        timestamp: 'Yesterday',
      },
    ],
  },
  {
    id: 'msg_04',
    senderName: 'Roomee Escrow & Safety',
    senderRole: 'Admin',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    lastMessage: 'Monthly escrow payout of KSh 186,000 processed to your M-Pesa account.',
    timestamp: 'Oct 14',
    unread: false,
    unitReference: 'Payout Release',
    messages: [
      {
        id: 'm_7',
        text: 'Monthly escrow payout of KSh 186,000 processed to your verified M-Pesa account (+254 712 904 882). Ref: MP-2026-89102.',
        sender: 'other',
        timestamp: 'Oct 14',
      },
    ],
  },
];

// ========================================================
// INITIAL PROPERTY HOST ASSIGNMENTS (VIEWING HOSTS)
// ========================================================

export const INITIAL_PROPERTY_HOST_ASSIGNMENTS: PropertyHostAssignment[] = [
  // 1. James Kamau — Caretaker, Verified, Online
  {
    id: 'pha_james_kamau',
    property_id: '*',
    property_title: 'All Estate Properties (Sunrise Apartments & The Obsidian Loft)',
    host_id: 'host_james',
    host_name: 'James Kamau',
    host_phone: '+254 720 112 334',
    host_email: 'james.kamau@caretakers.co.ke',
    host_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    can_accept_instant_viewings: true,
    can_manage_units: true,
    can_edit_property: false,
    can_manage_viewings: true,
    status: 'active',
    is_verified: true,
    is_online: true,
    invitation_code: 'INV-JK-2026',
    invitation_sent_at: '2026-09-01T08:30:00Z',
    invitation_accepted_at: '2026-09-01T09:15:00Z',
    verification_completed_at: '2026-09-01T10:00:00Z',
    verification_document_type: 'caretaker_contract',
    assigned_at: '2026-09-01T10:00:00Z',
    updated_at: new Date().toISOString(),
    notes: 'Resident on-site building caretaker for Sunrise Apartments. Authorized for keys, unit status reconfirmation, and instant walk-throughs.',
  },
  // 2. Mary Wanjiku — Agent, Verified, Offline
  {
    id: 'pha_mary_wanjiku',
    property_id: 'prop_18k',
    property_title: 'The Obsidian Loft (Westlands)',
    host_id: 'host_mary',
    host_name: 'Mary Wanjiku',
    host_phone: '+254 711 678 223',
    host_email: 'mary.wanjiku@premieragents.ke',
    host_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    role: 'Agent',
    can_accept_instant_viewings: false,
    can_manage_units: false,
    can_edit_property: false,
    can_manage_viewings: true,
    status: 'active',
    is_verified: true,
    is_online: false,
    invitation_code: 'INV-MW-8821',
    invitation_sent_at: '2026-09-12T11:00:00Z',
    invitation_accepted_at: '2026-09-12T11:45:00Z',
    verification_completed_at: '2026-09-12T14:20:00Z',
    verification_document_type: 'estate_agent_license',
    assigned_at: '2026-09-12T14:20:00Z',
    updated_at: new Date().toISOString(),
    notes: 'Licensed Estate Agent (EARB #7821) handling weekend premium client tours. Currently offline.',
  },
  // 3. Ahmed Hassan — Landlord, Verified, Online
  {
    id: 'pha_ahmed_hassan',
    property_id: '*',
    property_title: 'All Landlord Properties (Primary Title Deed Holder)',
    host_id: 'host_ahmed',
    host_name: 'Ahmed Hassan',
    host_phone: '+254 712 908 112',
    host_email: 'ahmed.hassan@almansoor.ke',
    host_avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=250&q=80',
    role: 'Landlord',
    can_accept_instant_viewings: true,
    can_manage_units: true,
    can_edit_property: true,
    can_manage_viewings: true,
    status: 'active',
    is_verified: true,
    is_online: true,
    invitation_code: 'INV-AH-0001',
    invitation_sent_at: '2026-08-01T00:00:00Z',
    invitation_accepted_at: '2026-08-01T00:00:00Z',
    verification_completed_at: '2026-08-01T00:00:00Z',
    verification_document_type: 'title_deed_authorization',
    assigned_at: '2026-08-01T00:00:00Z',
    updated_at: new Date().toISOString(),
    notes: 'Primary title owner and master administrator for the entire portfolio.',
  },
  // 4. David Omondi — Building Manager, Verified, Online
  {
    id: 'pha_david_omondi',
    property_id: 'bld_sunrise_01',
    property_title: 'Sunrise Apartments (12 Units)',
    host_id: 'host_david',
    host_name: 'David Omondi',
    host_phone: '+254 701 223 344',
    host_email: 'david.omondi@sunriseapts.ke',
    host_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    role: 'Building Manager',
    can_accept_instant_viewings: true,
    can_manage_units: true,
    can_edit_property: true,
    can_manage_viewings: true,
    status: 'active',
    is_verified: true,
    is_online: true,
    invitation_code: 'INV-DO-4421',
    invitation_sent_at: '2026-08-15T09:00:00Z',
    invitation_accepted_at: '2026-08-15T09:30:00Z',
    verification_completed_at: '2026-08-15T12:00:00Z',
    verification_document_type: 'caretaker_contract',
    assigned_at: '2026-08-15T12:00:00Z',
    updated_at: new Date().toISOString(),
    notes: 'Full facility management authority and on-site access control for Sunrise Apartments.',
  },
  // 5. Grace Nyambura — Property Manager, Pending Verification
  {
    id: 'pha_grace_nyambura',
    property_id: 'prop_01',
    property_title: 'Sunrise Apartments — Unit A1',
    host_id: 'host_grace',
    host_name: 'Grace Nyambura',
    host_phone: '+254 722 998 877',
    host_email: 'grace.nyambura@apexpm.ke',
    host_avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
    role: 'Property Manager',
    can_accept_instant_viewings: true,
    can_manage_units: true,
    can_edit_property: false,
    can_manage_viewings: true,
    status: 'pending_verification',
    is_verified: false,
    is_online: true,
    invitation_code: 'INV-GN-9032',
    invitation_sent_at: '2026-10-15T14:00:00Z',
    invitation_accepted_at: '2026-10-15T15:20:00Z',
    assigned_at: '2026-10-15T14:00:00Z',
    updated_at: new Date().toISOString(),
    notes: 'Invited as Property Manager. Accepted invitation; awaiting national ID & police clearance audit.',
  },
  // 6. Samuel Otieno — Caretaker, Pending Invitation
  {
    id: 'pha_samuel_otieno',
    property_id: 'prop_25k',
    property_title: '2-Bedroom Executive Suite (Kilimani)',
    host_id: 'host_samuel',
    host_name: 'Samuel Otieno',
    host_phone: '+254 733 884 102',
    host_email: 'samuel.otieno@gmail.com',
    host_avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    can_accept_instant_viewings: true,
    can_manage_units: false,
    can_edit_property: false,
    can_manage_viewings: true,
    status: 'pending_invitation',
    is_verified: false,
    is_online: false,
    invitation_code: 'INV-SO-1194',
    invitation_sent_at: '2026-10-17T09:00:00Z',
    assigned_at: '2026-10-17T09:00:00Z',
    updated_at: new Date().toISOString(),
    notes: 'Invitation dispatched via SMS. Awaiting invitee acceptance and digital onboarding.',
  },
];

// ========================================================
// DEFAULT VIEWING SETTINGS & CALENDAR PRESETS
// ========================================================

export const DEFAULT_KENYA_HOLIDAYS: HolidayEntry[] = [
  { id: 'hol_mashujaa', date: '2026-10-20', name: "Mashujaa Day (Heroes' Day)", blocked: true },
  { id: 'hol_jamhuri', date: '2026-12-12', name: "Jamhuri Day (Independence Day)", blocked: true },
  { id: 'hol_xmas', date: '2026-12-25', name: "Christmas Day", blocked: true },
  { id: 'hol_boxing', date: '2026-12-26', name: "Boxing Day", blocked: true },
  { id: 'hol_ny', date: '2027-01-01', name: "New Year's Day", blocked: true },
  { id: 'hol_easter', date: '2027-03-26', name: "Good Friday", blocked: true },
  { id: 'hol_labour', date: '2027-05-01', name: "Labour Day", blocked: false },
  { id: 'hol_madaraka', date: '2027-06-01', name: "Madaraka Day", blocked: true },
];

export const DEFAULT_WEEKLY_AVAILABILITY: Record<DayOfWeek, DayAvailability> = {
  Monday: { enabled: true, startTime: '08:00', endTime: '18:00' },
  Tuesday: { enabled: true, startTime: '08:00', endTime: '18:00' },
  Wednesday: { enabled: true, startTime: '08:00', endTime: '18:00' },
  Thursday: { enabled: true, startTime: '08:00', endTime: '18:00' },
  Friday: { enabled: true, startTime: '08:00', endTime: '18:00' },
  Saturday: { enabled: true, startTime: '09:00', endTime: '17:00' },
  Sunday: { enabled: false, startTime: '10:00', endTime: '16:00' },
};

export const DEFAULT_VIEWING_SETTINGS: PropertyViewingSettings = {
  propertyId: '*',
  propertyTitle: 'All Estate Properties (Master Settings)',
  allowInstantViewNow: true,
  scheduledViewingsEnabled: true,
  weeklyAvailability: DEFAULT_WEEKLY_AVAILABILITY,
  blockedDates: [
    {
      id: 'blk_01',
      date: '2026-10-25',
      reason: 'Scheduled building fumigation & water storage tank sanitization',
    },
  ],
  holidays: DEFAULT_KENYA_HOLIDAYS,
  customAvailability: [
    {
      id: 'cst_01',
      date: '2026-10-18', // Today
      startTime: '10:00',
      endTime: '17:00',
      note: 'Weekend Walk-in Open House with Caretaker on-site',
    },
  ],
  minimumNoticeHours: 2, // Minimum notice before booking
  maxFutureBookingDays: 14, // Maximum future booking window
  viewingDurationMinutes: 30, // Prompt example: 30 minutes
  bufferMinutes: 15,          // Prompt example: 15 minutes
  preventOverlappingHostAppointments: true, // Prevent overlapping confirmed appointments for the same host
  updatedAt: new Date().toISOString(),
};

export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 540;
  const clean = timeStr.trim();
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
  }
  const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (m12) {
    let hours = parseInt(m12[1], 10);
    const minutes = parseInt(m12[2], 10);
    const mod = m12[3]?.toUpperCase();
    if (mod === 'PM' && hours < 12) hours += 12;
    if (mod === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }
  return 540;
}

export function formatMinutesToTime(totalMinutes: number, format24 = false): string {
  const normalized = Math.max(0, Math.min(1439, totalMinutes));
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const minsStr = mins < 10 ? `0${mins}` : `${mins}`;
  if (format24) {
    const hoursStr = hours24 < 10 ? `0${hours24}` : `${hours24}`;
    return `${hoursStr}:${minsStr}`;
  }
  const modifier = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${minsStr} ${modifier}`;
}

type Listener = (profile?: LandlordProfile) => void;
const listeners: Set<Listener> = new Set();

// ========================================================
// INITIAL PROPERTY VERIFICATION DOSSIERS (6 Lifecycle States)
// ========================================================

export const INITIAL_PROPERTY_VERIFICATIONS: Record<string, PropertyVerificationRecord> = {
  // 1. VERIFIED: Unit A4 (All 4 pillars verified per platform policy)
  prop_u_a4: {
    propertyId: 'prop_u_a4',
    propertyTitle: 'Bedsitter — Unit A4',
    status: 'VERIFIED',
    submitterRole: 'Owner',
    listingType: 'Bedsitter',
    documents: [
      {
        id: 'doc_a4_title',
        documentType: 'title_deed',
        title: 'Registered Title Deed (Land Reference No. 209/14820)',
        category: 'Ownership evidence',
        fileName: 'Title_Deed_LR209_14820_AlNoor.pdf',
        fileSize: '3.4 MB',
        fileUrl: 'vault://encrypted/roomee-verification-bucket/docs/Title_Deed_LR209_14820_AlNoor.pdf',
        uploadedAt: '2026-09-02T10:30:00Z',
        is_private: true,
        storage_vault: 'vault://encrypted/roomee-verification-bucket',
        requires_authorization: true,
        accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
        mimeType: 'application/pdf',
        verificationNotes: 'Ministry of Lands official stamp verified. Match on registered owner Ahmed Hassan Al-Mansoor.',
      },
      {
        id: 'doc_a4_permit',
        documentType: 'building_occupation_permit',
        title: 'Nairobi City County Certificate of Occupation',
        category: 'Relevant property documentation',
        fileName: 'Nairobi_City_County_Occupancy_Cert_AlNoor.pdf',
        fileSize: '1.8 MB',
        fileUrl: 'vault://encrypted/roomee-verification-bucket/docs/Nairobi_City_County_Occupancy_Cert_AlNoor.pdf',
        uploadedAt: '2026-09-02T10:35:00Z',
        is_private: true,
        storage_vault: 'vault://encrypted/roomee-verification-bucket',
        requires_authorization: true,
        accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
        mimeType: 'application/pdf',
        verificationNotes: 'City structural and fire compliance clearance passed.',
      },
    ],
    locationVerification: {
      status: 'verified',
      latitude: -1.2642,
      longitude: 36.7925,
      pinnedAddress: 'Rhapta Road, Westlands, Nairobi',
      nearbyLandmark: 'Opposite Sarit Centre / St. Michael School',
      gpsMatchScore: 99,
      geofenceRadiusMeters: 25,
      utilityAddressMatch: true,
      verifiedAt: '2026-09-03T11:00:00Z',
      notes: 'GPS pin and satellite cadastral boundary match LR 209/14820 survey diagram.',
    },
    photoVerification: {
      status: 'verified',
      totalPhotosCount: 8,
      originalUploadCount: 8,
      exifMetadataPresent: true,
      reverseImageSearchClean: true,
      geoTagConsistent: true,
      duplicateHashDetected: false,
      verifiedAt: '2026-09-03T11:05:00Z',
      notes: 'Photos taken with iPhone 15 Pro, geo-tags match Rhapta Road coordinates within 8m. No duplicate or stock photos found.',
    },
    hostVerification: {
      status: 'verified',
      hostId: 'host_james',
      hostName: 'James Kamau',
      hostRole: 'Caretaker',
      idNumberVerified: true,
      selfieMatchVerified: true,
      authorizationAssignmentValid: true,
      verifiedAt: '2026-09-03T11:10:00Z',
      notes: 'National ID 24918233 verified. Facial match score 98.4%. Assigned under valid property host assignment.',
    },
    submittedAt: '2026-09-02T10:35:00Z',
    reviewedAt: '2026-09-03T11:15:00Z',
    reviewedBy: 'Wanjira Muthoni (Senior Compliance Auditor)',
    adminNotes: 'All 4 verification pillars confirmed (Ownership, Location, Photos, Host Identity). Approved per Roomee Trust Policy v2.',
    policyComplianceScore: 98,
    trustBadgeGranted: true,
    badgeCertificateId: 'VRF-KE-2026-90412',
  },

  // 2. PENDING: Unit B2 (Documents submitted, awaiting compliance review)
  prop_u_b2: {
    propertyId: 'prop_u_b2',
    propertyTitle: '1 Bedroom — Unit B2',
    status: 'PENDING',
    submitterRole: 'Licensed Agent',
    listingType: '1 Bedroom',
    documents: [
      {
        id: 'doc_b2_mandate',
        documentType: 'agent_mandate_agreement',
        title: 'Exclusive Agency Mandate Agreement',
        category: 'Agent authorization',
        fileName: 'Mandate_Agreement_AlNoor_UnitB2.pdf',
        fileSize: '2.1 MB',
        fileUrl: 'vault://encrypted/roomee-verification-bucket/docs/Mandate_Agreement_AlNoor_UnitB2.pdf',
        uploadedAt: '2026-10-18T14:20:00Z',
        is_private: true,
        storage_vault: 'vault://encrypted/roomee-verification-bucket',
        requires_authorization: true,
        accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
        mimeType: 'application/pdf',
      },
      {
        id: 'doc_b2_earb',
        documentType: 'estate_agent_license',
        title: 'Estate Agents Registration Board (EARB) Practicing License',
        category: 'Agent authorization',
        fileName: 'EARB_Practicing_License_Mary_Wanjiku.pdf',
        fileSize: '1.4 MB',
        fileUrl: 'vault://encrypted/roomee-verification-bucket/docs/EARB_Practicing_License_Mary_Wanjiku.pdf',
        uploadedAt: '2026-10-18T14:22:00Z',
        is_private: true,
        storage_vault: 'vault://encrypted/roomee-verification-bucket',
        requires_authorization: true,
        accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
        mimeType: 'application/pdf',
      },
    ],
    locationVerification: {
      status: 'pending',
      latitude: -1.2642,
      longitude: 36.7925,
      pinnedAddress: 'Rhapta Road, Westlands, Nairobi',
      nearbyLandmark: 'Al-Noor Residency, 1st Floor',
      gpsMatchScore: 95,
      geofenceRadiusMeters: 30,
      utilityAddressMatch: true,
      notes: 'Pending cadastral surveyor cross-check.',
    },
    photoVerification: {
      status: 'verified',
      totalPhotosCount: 6,
      originalUploadCount: 6,
      exifMetadataPresent: true,
      reverseImageSearchClean: true,
      geoTagConsistent: true,
      duplicateHashDetected: false,
      notes: 'Interior and balcony angles verified authentic.',
    },
    hostVerification: {
      status: 'verified',
      hostId: 'host_mary',
      hostName: 'Mary Wanjiku',
      hostRole: 'Agent',
      idNumberVerified: true,
      selfieMatchVerified: true,
      authorizationAssignmentValid: true,
      notes: 'Agent accreditation verified on EARB online portal.',
    },
    submittedAt: '2026-10-18T14:25:00Z',
    adminNotes: 'In compliance review queue. Admin must manually review mandate prior to granting trust badge.',
    policyComplianceScore: 78,
    trustBadgeGranted: false, // Never award verification solely because a document was uploaded!
  },

  // 3. MORE_INFORMATION_REQUIRED: Unit A1
  prop_u_a1: {
    propertyId: 'prop_u_a1',
    propertyTitle: '1 Bedroom — Unit A1',
    status: 'MORE_INFORMATION_REQUIRED',
    submitterRole: 'Property Manager',
    listingType: '1 Bedroom',
    documents: [
      {
        id: 'doc_a1_pmc',
        documentType: 'property_management_contract',
        title: 'Property Management Service Agreement',
        category: 'Property management authority',
        fileName: 'PMC_Agreement_UnitA1.pdf',
        fileSize: '4.2 MB',
        fileUrl: 'vault://encrypted/roomee-verification-bucket/docs/PMC_Agreement_UnitA1.pdf',
        uploadedAt: '2026-10-15T09:00:00Z',
        is_private: true,
        storage_vault: 'vault://encrypted/roomee-verification-bucket',
        requires_authorization: true,
        accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
        mimeType: 'application/pdf',
      },
    ],
    locationVerification: {
      status: 'verified',
      latitude: -1.2642,
      longitude: 36.7925,
      pinnedAddress: 'Rhapta Road, Westlands, Nairobi',
      nearbyLandmark: 'Ground Floor, Al-Noor Residency',
      gpsMatchScore: 98,
      geofenceRadiusMeters: 20,
      utilityAddressMatch: true,
    },
    photoVerification: {
      status: 'verified',
      totalPhotosCount: 5,
      originalUploadCount: 5,
      exifMetadataPresent: true,
      reverseImageSearchClean: true,
      geoTagConsistent: true,
      duplicateHashDetected: false,
    },
    hostVerification: {
      status: 'verified',
      hostId: 'host_james',
      hostName: 'James Kamau',
      hostRole: 'Caretaker',
      idNumberVerified: true,
      selfieMatchVerified: true,
      authorizationAssignmentValid: true,
    },
    submittedAt: '2026-10-15T09:10:00Z',
    reviewedAt: '2026-10-16T14:00:00Z',
    reviewedBy: 'Omari Mwangi (Trust & Safety Reviewer)',
    moreInfoRequestedNote: 'The submitted Management Contract expired in August 2026. Please upload the current 2026/2027 renewal annex or landlord authorization letter.',
    policyComplianceScore: 50,
    trustBadgeGranted: false,
  },

  // 4. NOT_SUBMITTED: Unit A2 (Listing completed, ready for VERIFY THIS PROPERTY)
  prop_u_a2: {
    propertyId: 'prop_u_a2',
    propertyTitle: 'Bedsitter — Unit A2',
    status: 'NOT_SUBMITTED',
    submitterRole: 'Landlord',
    listingType: 'Bedsitter',
    documents: [],
    locationVerification: {
      status: 'unverified',
      latitude: -1.2642,
      longitude: 36.7925,
      pinnedAddress: 'Rhapta Road, Westlands, Nairobi',
      nearbyLandmark: 'Al-Noor Residency',
      gpsMatchScore: 0,
      geofenceRadiusMeters: 50,
      utilityAddressMatch: false,
    },
    photoVerification: {
      status: 'unverified',
      totalPhotosCount: 4,
      originalUploadCount: 4,
      exifMetadataPresent: false,
      reverseImageSearchClean: false,
      geoTagConsistent: false,
      duplicateHashDetected: false,
    },
    hostVerification: {
      status: 'unverified',
      hostId: 'host_james',
      hostName: 'James Kamau',
      hostRole: 'Caretaker',
      idNumberVerified: true,
      selfieMatchVerified: true,
      authorizationAssignmentValid: true,
    },
    trustBadgeGranted: false,
  },

  // 5. REJECTED: Unit A3 (Failed document & location boundary check)
  prop_u_a3: {
    propertyId: 'prop_u_a3',
    propertyTitle: 'Bedsitter — Unit A3',
    status: 'REJECTED',
    submitterRole: 'Landlord',
    listingType: 'Bedsitter',
    documents: [
      {
        id: 'doc_a3_title',
        documentType: 'title_deed',
        title: 'Title Deed Scan (LR 209/9812)',
        category: 'Ownership evidence',
        fileName: 'Blurry_Title_Deed_Scan.pdf',
        fileSize: '620 KB',
        fileUrl: 'vault://encrypted/roomee-verification-bucket/docs/Blurry_Title_Deed_Scan.pdf',
        uploadedAt: '2026-10-10T08:00:00Z',
        is_private: true,
        storage_vault: 'vault://encrypted/roomee-verification-bucket',
        requires_authorization: true,
        accessRestrictedTo: ['landlord_submitter', 'compliance_admin', 'platform_auditor'],
        mimeType: 'application/pdf',
      },
    ],
    locationVerification: {
      status: 'failed',
      latitude: -1.2642,
      longitude: 36.7925,
      pinnedAddress: 'Rhapta Road, Westlands, Nairobi',
      nearbyLandmark: 'Al-Noor Residency',
      gpsMatchScore: 42,
      geofenceRadiusMeters: 100,
      utilityAddressMatch: false,
      notes: 'LR number on scan does not correspond with registered parcel registry.',
    },
    photoVerification: {
      status: 'unverified',
      totalPhotosCount: 3,
      originalUploadCount: 3,
      exifMetadataPresent: false,
      reverseImageSearchClean: true,
      geoTagConsistent: false,
      duplicateHashDetected: false,
    },
    hostVerification: {
      status: 'unverified',
      hostId: 'host_james',
      hostName: 'James Kamau',
      hostRole: 'Caretaker',
      idNumberVerified: true,
      selfieMatchVerified: true,
      authorizationAssignmentValid: true,
    },
    submittedAt: '2026-10-10T08:15:00Z',
    reviewedAt: '2026-10-11T12:00:00Z',
    reviewedBy: 'Omari Mwangi (Trust & Safety Reviewer)',
    rejectionReason: 'Uploaded title deed document was unreadable and LR number failed registry search. Resubmit with clear certified copies.',
    policyComplianceScore: 20,
    trustBadgeGranted: false,
  },

  // 6. SUSPENDED: Unit C1 (Boundary dispute inquiry hold)
  prop_u_c1: {
    propertyId: 'prop_u_c1',
    propertyTitle: 'Studio — Unit C1',
    status: 'SUSPENDED',
    submitterRole: 'Landlord',
    listingType: 'Studio',
    documents: [],
    locationVerification: {
      status: 'pending',
      latitude: -1.2833,
      longitude: 36.8167,
      pinnedAddress: 'Sunrise Apartments, Kilimani, Nairobi',
      nearbyLandmark: 'Yaya Centre',
      gpsMatchScore: 60,
      geofenceRadiusMeters: 50,
      utilityAddressMatch: false,
    },
    photoVerification: {
      status: 'pending',
      totalPhotosCount: 4,
      originalUploadCount: 4,
      exifMetadataPresent: false,
      reverseImageSearchClean: false,
      geoTagConsistent: false,
      duplicateHashDetected: false,
    },
    hostVerification: {
      status: 'pending',
      hostId: 'host_james',
      hostName: 'James Kamau',
      hostRole: 'Caretaker',
      idNumberVerified: true,
      selfieMatchVerified: true,
      authorizationAssignmentValid: true,
    },
    submittedAt: '2026-09-15T09:00:00Z',
    reviewedAt: '2026-10-17T16:00:00Z',
    reviewedBy: 'Wanjira Muthoni (Senior Compliance Auditor)',
    rejectionReason: 'Listing suspended pending verification of title ownership following boundary survey inquiry.',
    policyComplianceScore: 35,
    trustBadgeGranted: false,
  },
};

class LandlordDatabase {
  private activeSessionUserId: string | null = null;
  private isDemoSession: boolean = true;
  private profile: LandlordProfile;
  private buildings: LandlordBuilding[];
  private properties: LandlordPropertyUnit[];
  private viewings: LandlordViewing[];
  private messages: LandlordMessage[];
  private hostAssignments: PropertyHostAssignment[];
  private viewingSettings: Record<string, PropertyViewingSettings>;
  private verifications: Record<string, PropertyVerificationRecord>;

  constructor() {
    this.profile = this.loadProfile();
    this.buildings = this.loadBuildings();
    this.properties = this.loadProperties();
    this.viewings = this.loadViewings();
    this.messages = this.loadMessages();
    this.hostAssignments = this.loadHostAssignments();
    this.viewingSettings = this.loadViewingSettings();
    this.verifications = this.loadVerifications();
    const storedUser = authClient.getStoredUser();
    if (storedUser) {
      this.syncWithSessionUser(storedUser);
    }
  }

  private isDemoVerifiedAccount(user: AuthSessionUser): boolean {
    const email = (user.email || '').toLowerCase();
    return (
      !user.id.startsWith('usr_') &&
      (user.id === 'landlord_peter' ||
        email === 'peter@sunriseproperties.co.ke' ||
        user.id === 'admin_super' ||
        user.id === 'user_mohammed')
    );
  }

  private hasBrowserStorage(): boolean {
    return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
  }

  private getScopedKey(baseKey: string): string {
    if (!this.isDemoSession && this.activeSessionUserId) {
      return `${baseKey}_${this.activeSessionUserId}`;
    }
    return baseKey;
  }

  private buildInitialProfileForUser(user: AuthSessionUser): LandlordProfile {
    const parts = (user.fullName || '').trim().split(/\s+/);
    const firstName = parts[0] || '';
    const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
    const now = new Date().toISOString();

    const mappedStatus: LandlordAccountStatus =
      user.verificationStatus === 'verified'
        ? 'VERIFIED'
        : user.verificationStatus === 'pending'
        ? 'PENDING_VERIFICATION'
        : user.kycStatus === 'REJECTED'
        ? 'REJECTED'
        : 'INCOMPLETE';

    return {
      id: `ll_${user.id}`,
      status: mappedStatus,
      currentStep: mappedStatus === 'VERIFIED' ? 6 : 1,
      personal: {
        firstName,
        middleName: '',
        lastName,
        phone: user.phoneE164 || '',
        email: user.email || '',
      },
      identity: {
        idType: 'National ID',
        idNumber: '',
        frontIdUrl: '',
        frontIdFileName: '',
        backIdUrl: '',
        backIdFileName: '',
        selfieUrl: '',
        selfieVerified: false,
      },
      contact: {
        primaryPhone: user.phoneE164 || '',
        alternativePhone: '',
        email: user.email || '',
        preferredContactMethod: 'phone',
      },
      propertyAuthority: {
        ownershipCapacity: 'Owner',
        estateName: '',
        lrNumber: '',
        documentType: 'Title Deed',
        documentUrl: '',
        documentFileName: '',
        propertyAddress: '',
        county: 'Nairobi',
        propertyType: 'Apartment',
        unitsCount: 1,
      },
      payout: {
        method: 'mpesa',
        mpesaType: 'Phone',
        mpesaPhone: user.phoneE164 || '',
        mpesaAccountName: user.fullName || '',
        bankName: 'NCBA Bank Kenya',
        bankAccountNumber: '',
        bankAccountName: user.fullName || '',
        bankBranch: '',
        payoutSchedule: 'Instant upon Escrow Release',
        kraPin: '',
      },
      legalAcceptance: {
        acceptedTerms: false,
        acceptedPrivacy: false,
        acceptedLandlordRules: false,
      },
      verification:
        mappedStatus === 'VERIFIED'
          ? {
              isBadgeGranted: true,
              badgeCertificateId: `VL-${new Date().getFullYear()}-${user.id.slice(-5).toUpperCase()}`,
              verifiedAt: now,
              verifiedBy: 'Roomee Compliance Admin',
            }
          : { isBadgeGranted: false },
      createdAt: user.createdAt || now,
      updatedAt: now,
    };
  }

  public syncWithSessionUser(user: AuthSessionUser | null): LandlordProfile {
    if (!user) {
      this.activeSessionUserId = null;
      this.isDemoSession = true;
      return this.profile;
    }

    const demoAccount = this.isDemoVerifiedAccount(user);
    this.isDemoSession = demoAccount;
    this.activeSessionUserId = demoAccount ? null : user.id;

    if (demoAccount) {
      this.profile = this.loadProfile();
      if (user.verificationStatus === 'verified' && this.profile.status !== 'VERIFIED') {
        this.profile = { ...AHMED_LANDLORD_PROFILE };
      }
      this.buildings = this.loadBuildings();
      this.properties = this.loadProperties();
      this.notify();
      return this.profile;
    }

    // Isolated non-demo / newly registered user portfolio & verification profile
    let loadedProfile: LandlordProfile | null = null;
    if (this.hasBrowserStorage()) {
      try {
        const raw = localStorage.getItem(this.getScopedKey(STORAGE_KEY));
        if (raw) {
          loadedProfile = JSON.parse(raw);
        }
      } catch {
        loadedProfile = null;
      }
    }

    if (!loadedProfile) {
      loadedProfile = this.buildInitialProfileForUser(user);
    }

    // Reconcile server verificationStatus with local profile
    if (user.verificationStatus === 'verified') {
      loadedProfile = {
        ...loadedProfile,
        status: 'VERIFIED',
        verification: {
          ...loadedProfile.verification,
          isBadgeGranted: true,
          badgeCertificateId:
            loadedProfile.verification?.badgeCertificateId ||
            `VL-${new Date().getFullYear()}-${user.id.slice(-5).toUpperCase()}`,
          verifiedAt: loadedProfile.verification?.verifiedAt || new Date().toISOString(),
          verifiedBy: loadedProfile.verification?.verifiedBy || 'Roomee Compliance Admin',
        },
      };
    } else if (user.verificationStatus === 'pending') {
      loadedProfile = {
        ...loadedProfile,
        status: 'PENDING_VERIFICATION',
        verification: {
          ...loadedProfile.verification,
          isBadgeGranted: false,
        },
      };
    } else if (user.kycStatus === 'REJECTED') {
      loadedProfile = {
        ...loadedProfile,
        status: 'REJECTED',
        verification: {
          ...loadedProfile.verification,
          isBadgeGranted: false,
        },
      };
    } else {
      loadedProfile = {
        ...loadedProfile,
        status: 'INCOMPLETE',
        verification: {
          isBadgeGranted: false,
        },
      };
    }

    let loadedBuildings: LandlordBuilding[] = [];
    if (this.hasBrowserStorage()) {
      try {
        const bRaw = localStorage.getItem(this.getScopedKey(BUILDINGS_KEY));
        if (bRaw) loadedBuildings = JSON.parse(bRaw);
      } catch {
        loadedBuildings = [];
      }
    }

    let loadedProperties: LandlordPropertyUnit[] = [];
    if (this.hasBrowserStorage()) {
      try {
        const pRaw = localStorage.getItem(this.getScopedKey(PROPERTIES_KEY));
        if (pRaw) loadedProperties = JSON.parse(pRaw);
      } catch {
        loadedProperties = [];
      }
    }

    this.profile = loadedProfile;
    this.buildings = loadedBuildings;
    this.properties = loadedProperties;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(
          this.getScopedKey(STORAGE_KEY),
          JSON.stringify(this.sanitizeProfileForStorage(loadedProfile))
        );
      } catch {
        // ignore storage errors
      }
    }
    this.notify();
    return this.profile;
  }

  public canAccountListProperties(): {
    allowed: boolean;
    status: string;
    reason: string;
  } {
    const sessionUser = authClient.getStoredUser();
    if (sessionUser && !this.isDemoVerifiedAccount(sessionUser)) {
      if (sessionUser.verificationStatus === 'pending') {
        return {
          allowed: false,
          status: 'PENDING_VERIFICATION',
          reason:
            'Your account verification dossier is awaiting Super Admin approval. Property and unit listings unlock once verified.',
        };
      }
      if (sessionUser.verificationStatus !== 'verified') {
        return {
          allowed: false,
          status: sessionUser.kycStatus === 'REJECTED' ? 'REJECTED' : 'INCOMPLETE',
          reason:
            'Account & ownership verification must be completed after registration before you can list properties or add units.',
        };
      }
    }

    if (this.profile.status !== 'VERIFIED' || !this.profile.verification?.isBadgeGranted) {
      return {
        allowed: false,
        status: this.profile.status,
        reason:
          this.profile.status === 'PENDING_VERIFICATION'
            ? 'Your verification application is currently under review. Listings unlock automatically once approved.'
            : this.profile.status === 'REJECTED'
            ? 'Your previous verification application was rejected. Update and resubmit your documents before listing.'
            : 'Complete account & ownership verification before you can list any property or add units.',
      };
    }

    return {
      allowed: true,
      status: 'VERIFIED',
      reason: 'Account verified',
    };
  }

  private assertCanList(): void {
    const check = this.canAccountListProperties();
    if (!check.allowed) {
      throw new Error(`VERIFICATION_REQUIRED: ${check.reason}`);
    }
  }

  public async refreshVerificationFromServer(): Promise<LandlordProfile> {
    const res = await authClient.getMyKycStatus();
    if (res.ok && res.user) {
      return this.syncWithSessionUser(res.user);
    }
    return this.profile;
  }

  private loadBuildings(): LandlordBuilding[] {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(this.getScopedKey(BUILDINGS_KEY));
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Failed to read buildings from localStorage', e);
      }
    }
    return this.isDemoSession ? [...INITIAL_LANDLORD_BUILDINGS] : [];
  }

  private maskKycValue(raw?: string, keepTail = 2, keepHead = 2): string {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    if (clean.includes('•')) return clean;
    if (clean.length <= keepHead + keepTail) return '••••';
    return `${clean.slice(0, keepHead)}••••${clean.slice(-keepTail)}`;
  }

  private sanitizeProfileForStorage(profile: LandlordProfile): LandlordProfile {
    return {
      ...profile,
      identity: {
        ...profile.identity,
        idNumber: this.maskKycValue(profile.identity?.idNumber, 2, 2),
        frontIdUrl: '',
        backIdUrl: '',
        selfieUrl: '',
      },
      propertyAuthority: {
        ...profile.propertyAuthority,
        lrNumber: this.maskKycValue(profile.propertyAuthority?.lrNumber, 2, 3),
        documentUrl: '',
      },
      payout: {
        ...profile.payout,
        bankAccountNumber: this.maskKycValue(profile.payout?.bankAccountNumber, 4, 0),
        kraPin: this.maskKycValue(profile.payout?.kraPin, 2, 3),
        mpesaPhone: this.maskKycValue(profile.payout?.mpesaPhone, 3, 4),
      },
    };
  }

  private loadProfile(): LandlordProfile {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(this.getScopedKey(STORAGE_KEY));
        if (stored) {
          const parsed = JSON.parse(stored) as LandlordProfile;
          const sanitized = this.sanitizeProfileForStorage(parsed);
          localStorage.setItem(this.getScopedKey(STORAGE_KEY), JSON.stringify(sanitized));
          return sanitized;
        }
      } catch (e) {
        console.warn('Failed to read landlord profile from localStorage', e);
      }
    }
    // Default to Ahmed Hassan (Verified Demo Landlord)
    return { ...AHMED_LANDLORD_PROFILE };
  }

  private loadProperties(): LandlordPropertyUnit[] {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(PROPERTIES_KEY);
        if (stored) {
          const parsed: LandlordPropertyUnit[] = JSON.parse(stored);
          return parsed.map((p, idx) => {
            let vStatus: VacancyControlStatus = p.availability_status || p.vacancyStatus || (p.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW');
            if (p.isLockedByReservation) vStatus = 'RESERVED';
            let updated = p.availability_confirmed_at || p.availability_updated_at;
            if (!updated) {
              if (p.id === 'prop_u_c1' || p.unitNumber === 'Unit C1') {
                updated = new Date(Date.now() - 76 * 3600 * 1000).toISOString(); // Stale (> 48h) for demo
              } else if (p.id === 'prop_u_a4' || p.unitNumber === 'Unit A4') {
                updated = new Date(Date.now() - 35 * 60 * 1000).toISOString(); // Confirmed 35 minutes ago (LIVE)
              } else {
                updated = new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString();
              }
            }
            const manager = p.availability_confirmed_by || 'Ahmed Al-Mansoor (Authorized Property Manager)';
            const classification = classifyVacancyFreshness(updated);
            
            const defaultHistory: AvailabilityHistoryEntry[] = (p.availability_history && p.availability_history.length > 0)
              ? p.availability_history
              : [
                  {
                    id: `hist_${p.id}_init`,
                    unitId: p.id,
                    unitNumber: p.unitNumber,
                    timestamp: updated,
                    previousStatus: vStatus === 'VACANT_NOW' ? 'OCCUPIED' : 'VACANT_NOW',
                    newStatus: vStatus,
                    category: classification.category,
                    confirmedBy: manager,
                    actionType: vStatus === 'VACANT_NOW' ? 'MANUAL_VACANT_NOW' : vStatus === 'OCCUPIED' ? 'MARKED_OCCUPIED' : 'AVAILABLE_SOON_SET',
                    confidenceScore: classification.confidenceScore,
                    note: vStatus === 'VACANT_NOW' ? 'Verified genuinely available for new tenant' : `Unit set to ${vStatus}`,
                  }
                ];

            return {
              ...p,
              vacancyStatus: vStatus,
              availability_status: vStatus,
              availability_confirmed_at: updated,
              availability_updated_at: updated,
              availability_confirmed_by: manager,
              freshnessCategory: classification.category,
              rankingScore: classification.confidenceScore * classification.rankingMultiplier,
              availability_history: defaultHistory,
              verificationStatus: this.verifications?.[p.id]?.status || p.verificationStatus || 'NOT_SUBMITTED',
            };
          });
        }
      } catch (e) {
        console.warn('Failed to read properties from localStorage', e);
      }
    }
    return [...INITIAL_LANDLORD_PROPERTIES];
  }

  private loadViewings(): LandlordViewing[] {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(VIEWINGS_KEY);
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Failed to read viewings from localStorage', e);
      }
    }
    return [...INITIAL_LANDLORD_VIEWINGS];
  }

  private loadMessages(): LandlordMessage[] {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(MESSAGES_KEY);
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Failed to read messages from localStorage', e);
      }
    }
    return [...INITIAL_LANDLORD_MESSAGES];
  }

  private loadHostAssignments(): PropertyHostAssignment[] {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(HOST_ASSIGNMENTS_KEY);
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Failed to read host assignments from localStorage', e);
      }
    }
    return [...INITIAL_PROPERTY_HOST_ASSIGNMENTS];
  }

  private saveBuildings(blds: LandlordBuilding[]) {
    this.buildings = blds;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(this.getScopedKey(BUILDINGS_KEY), JSON.stringify(blds));
      } catch (e) {
        console.warn(e);
      }
    }
    this.notify();
  }

  private saveProfile(profile: LandlordProfile) {
    this.profile = profile;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(
          this.getScopedKey(STORAGE_KEY),
          JSON.stringify(this.sanitizeProfileForStorage(profile))
        );
      } catch (e) {
        console.warn(e);
      }
    }
    this.notify();
  }

  private saveProperties(props: LandlordPropertyUnit[]) {
    this.properties = props;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(this.getScopedKey(PROPERTIES_KEY), JSON.stringify(props));
      } catch (e) {
        console.warn(e);
      }
    }
    this.notify();
  }

  private saveViewings(vws: LandlordViewing[]) {
    this.viewings = vws;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(VIEWINGS_KEY, JSON.stringify(vws));
      } catch (e) {
        console.warn(e);
      }
    }
    this.notify();
  }

  private saveMessages(msgs: LandlordMessage[]) {
    this.messages = msgs;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(MESSAGES_KEY, JSON.stringify(msgs));
      } catch (e) {
        console.warn(e);
      }
    }
    this.notify();
  }

  private saveHostAssignments(assignments: PropertyHostAssignment[]) {
    this.hostAssignments = assignments;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(HOST_ASSIGNMENTS_KEY, JSON.stringify(assignments));
      } catch (e) {
        console.warn('Failed to save host assignments', e);
      }
    }
    this.notify();
  }

  private loadViewingSettings(): Record<string, PropertyViewingSettings> {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(VIEWING_SETTINGS_KEY);
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Failed to read viewing settings from localStorage', e);
      }
    }
    return {
      '*': { ...DEFAULT_VIEWING_SETTINGS },
    };
  }

  private saveAllViewingSettings(settingsMap: Record<string, PropertyViewingSettings>) {
    this.viewingSettings = settingsMap;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(VIEWING_SETTINGS_KEY, JSON.stringify(settingsMap));
      } catch (e) {
        console.warn('Failed to save viewing settings', e);
      }
    }
    this.notify();
  }

  private loadVerifications(): Record<string, PropertyVerificationRecord> {
    if (this.hasBrowserStorage()) {
      try {
        const stored = localStorage.getItem(PROPERTY_VERIFICATIONS_KEY);
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Failed to read property verifications from localStorage', e);
      }
    }
    return { ...INITIAL_PROPERTY_VERIFICATIONS };
  }

  private saveAllVerifications(verifsMap: Record<string, PropertyVerificationRecord>) {
    this.verifications = verifsMap;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(PROPERTY_VERIFICATIONS_KEY, JSON.stringify(verifsMap));
      } catch (e) {
        console.warn('Failed to save property verifications', e);
      }
    }
    this.notify();
  }

  // ========================================================
  // PROPERTY VIEWING SETTINGS PUBLIC API
  // ========================================================

  public getViewingSettings(propertyId: string = '*'): PropertyViewingSettings {
    const specific = this.viewingSettings[propertyId];
    if (specific) return { ...specific };
    const globalDefault = this.viewingSettings['*'];
    if (globalDefault) {
      return {
        ...globalDefault,
        propertyId,
        propertyTitle: propertyId === '*' ? 'All Estate Properties (Master Settings)' : (this.properties.find(p => p.id === propertyId)?.title || 'Selected Property'),
      };
    }
    return { ...DEFAULT_VIEWING_SETTINGS, propertyId };
  }

  /**
   * Save property viewing settings with strict validation:
   * "If Instant Viewings (Allow View Now) is enabled: Require at least one eligible viewing host."
   */
  public saveViewingSettings(settings: PropertyViewingSettings): {
    success: boolean;
    settings: PropertyViewingSettings;
    warning?: string;
  } {
    const propId = settings.propertyId || '*';
    const validation = this.validateInstantViewingToggle(propId, settings.allowInstantViewNow);
    
    let warning: string | undefined;
    let finalSettings = { ...settings, updatedAt: new Date().toISOString() };

    if (!validation.canEnable && settings.allowInstantViewNow) {
      // Force toggle off and set warning
      finalSettings.allowInstantViewNow = false;
      warning = validation.error;
    }

    const updatedMap = {
      ...this.viewingSettings,
      [propId]: finalSettings,
    };

    // Synchronize viewingMode on affected properties
    if (propId === '*') {
      this.properties = this.properties.map((p) => ({
        ...p,
        smartlockEnabled: finalSettings.allowInstantViewNow,
        viewingMode: finalSettings.allowInstantViewNow ? 'instant' : 'scheduled',
      }));
    } else {
      this.properties = this.properties.map((p) => {
        if (p.id === propId) {
          return {
            ...p,
            smartlockEnabled: finalSettings.allowInstantViewNow,
            viewingMode: finalSettings.allowInstantViewNow ? 'instant' : 'scheduled',
          };
        }
        return p;
      });
    }
    this.saveProperties(this.properties);
    this.saveAllViewingSettings(updatedMap);

    return {
      success: true,
      settings: finalSettings,
      warning,
    };
  }

  /**
   * Find eligible hosts for instant viewings:
   * - Must be assigned to property (or '*')
   * - Must be active
   * - Must be verified (✓ Verified)
   * - Must be currently Online
   * - Must have can_accept_instant_viewings === true
   */
  public getEligibleInstantViewingHosts(propertyId: string = '*'): PropertyHostAssignment[] {
    return this.hostAssignments.filter((a) => {
      const propMatch = a.property_id === '*' || propertyId === '*' || a.property_id === propertyId;
      return (
        propMatch &&
        a.status === 'active' &&
        a.is_verified &&
        a.is_online &&
        a.can_accept_instant_viewings
      );
    });
  }

  /**
   * Enforces: "If enabled: Require at least one eligible viewing host."
   */
  public validateInstantViewingToggle(
    propertyId: string = '*',
    enable: boolean
  ): { canEnable: boolean; eligibleHostsCount: number; eligibleHosts: PropertyHostAssignment[]; error?: string } {
    const eligible = this.getEligibleInstantViewingHosts(propertyId);
    if (enable && eligible.length === 0) {
      return {
        canEnable: false,
        eligibleHostsCount: 0,
        eligibleHosts: [],
        error: 'Cannot enable "View Now": At least one eligible viewing host is required. No active, verified host with "can_accept_instant_viewings" who is currently Online is available.',
      };
    }
    return {
      canEnable: true,
      eligibleHostsCount: eligible.length,
      eligibleHosts: eligible,
    };
  }

  /**
   * Prevent overlapping confirmed appointments for the same host when impossible to fulfill
   */
  public checkAppointmentSlotConflict(params: {
    propertyId: string;
    hostId?: string;
    date: string; // "YYYY-MM-DD" or "Today" or "Tomorrow"
    startMinutes: number; // e.g. 10:30 AM = 630
    durationMinutes?: number; // e.g. 30
    bufferMinutes?: number;   // e.g. 15
  }): { isBlocked: boolean; conflictReason?: string; conflictingViewing?: LandlordViewing } {
    const duration = params.durationMinutes || 30;
    const buffer = params.bufferMinutes || 15;
    const slotStart = params.startMinutes;
    const slotEnd = slotStart + duration;

    // Filter confirmed viewings
    const confirmedViewings = this.viewings.filter((v) => v.status === 'Confirmed');

    for (const v of confirmedViewings) {
      // Date match check
      const isDateMatch = 
        (params.date.toLowerCase() === 'today' && v.isToday) ||
        (params.date.toLowerCase() === 'tomorrow' && !v.isToday && v.date.toLowerCase() === 'tomorrow') ||
        v.date.toLowerCase().includes(params.date.toLowerCase()) ||
        params.date.toLowerCase().includes(v.date.toLowerCase());

      if (!isDateMatch) continue;

      // Host match check (if host specified)
      if (params.hostId) {
        const hostAssn = this.hostAssignments.find((a) => a.host_id === params.hostId);
        const hostName = hostAssn?.host_name || params.hostId;
        const matchesHost = 
          v.caretakerName.toLowerCase().includes(hostName.toLowerCase()) ||
          hostName.toLowerCase().includes(v.caretakerName.toLowerCase());
        if (!matchesHost) continue;
      }

      // Compute appointment interval with buffer
      const vStart = parseTimeToMinutes(v.time);
      const vEnd = vStart + duration;
      const vBufferedStart = vStart - buffer;
      const vBufferedEnd = vEnd + buffer;

      // Check interval intersection: [slotStart, slotEnd] overlaps with [vBufferedStart, vBufferedEnd]
      const hasOverlap = slotStart < vBufferedEnd && slotEnd > vBufferedStart;

      if (hasOverlap) {
        return {
          isBlocked: true,
          conflictReason: `Host ${v.caretakerName} already has confirmed viewing at ${v.time} for ${v.propertyTitle} (${v.unitNumber}). Minimum ${duration}m tour duration + ${buffer}m travel buffer prevents overlapping booking.`,
          conflictingViewing: v,
        };
      }
    }

    return { isBlocked: false };
  }

  /**
   * Generates discrete viewing slots across a day according to settings & checks conflicts
   */
  public generateAvailableViewingSlots(
    propertyId: string = '*',
    dateIso: string,
    hostId?: string
  ): ViewingSlotInfo[] {
    const settings = this.getViewingSettings(propertyId);
    const duration = settings.viewingDurationMinutes || 30;
    const buffer = settings.bufferMinutes || 15;

    // 1. Check if date is blocked
    const blockedEntry = settings.blockedDates.find((b) => b.date === dateIso);
    if (blockedEntry) {
      return [
        {
          time: 'All Day',
          startTimeFormatted: '00:00',
          endTimeFormatted: '23:59',
          startMinutes: 0,
          endMinutes: 1440,
          bufferEndMinutes: 1440,
          isAvailable: false,
          isOverlapping: false,
          conflictReason: `Date is blocked: ${blockedEntry.reason}`,
        },
      ];
    }

    // 2. Check holidays
    const holidayEntry = settings.holidays.find((h) => h.date === dateIso && h.blocked);
    if (holidayEntry) {
      return [
        {
          time: 'All Day',
          startTimeFormatted: '00:00',
          endTimeFormatted: '23:59',
          startMinutes: 0,
          endMinutes: 1440,
          bufferEndMinutes: 1440,
          isAvailable: false,
          isOverlapping: false,
          conflictReason: `Public Holiday: ${holidayEntry.name} (Viewings closed)`,
        },
      ];
    }

    // 3. Determine start & end time
    let dayStartMinutes = 8 * 60; // 08:00
    let dayEndMinutes = 18 * 60;  // 18:00

    // Check custom availability override
    const customEntry = settings.customAvailability.find((c) => c.date === dateIso);
    if (customEntry) {
      dayStartMinutes = parseTimeToMinutes(customEntry.startTime);
      dayEndMinutes = parseTimeToMinutes(customEntry.endTime);
    } else {
      // Day of week
      const d = new Date(dateIso);
      const days: DayOfWeek[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayName = isNaN(d.getTime()) ? 'Monday' : days[d.getDay()];
      const dayConfig = settings.weeklyAvailability[dayName];
      if (!dayConfig || !dayConfig.enabled) {
        return [
          {
            time: 'All Day',
            startTimeFormatted: '00:00',
            endTimeFormatted: '23:59',
            startMinutes: 0,
            endMinutes: 1440,
            bufferEndMinutes: 1440,
            isAvailable: false,
            isOverlapping: false,
            conflictReason: `Scheduled viewings are closed on ${dayName}s in property settings`,
          },
        ];
      }
      dayStartMinutes = parseTimeToMinutes(dayConfig.startTime);
      dayEndMinutes = parseTimeToMinutes(dayConfig.endTime);
    }

    // 4. Generate slots in increments of (duration + buffer)
    const slots: ViewingSlotInfo[] = [];
    const step = duration + buffer;
    const nowTime = Date.now();

    for (let m = dayStartMinutes; m + duration <= dayEndMinutes; m += step) {
      const slotStart = m;
      const slotEnd = m + duration;
      const bufferEnd = slotEnd + buffer;
      const timeStr = formatMinutesToTime(slotStart);
      const startTimeFormatted = formatMinutesToTime(slotStart, true);
      const endTimeFormatted = formatMinutesToTime(slotEnd, true);

      // Advance notice check
      let isAvailable = true;
      let conflictReason: string | undefined;
      let isOverlapping = false;

      // Check slot conflict with host's confirmed appointments
      const conflict = this.checkAppointmentSlotConflict({
        propertyId,
        hostId,
        date: dateIso,
        startMinutes: slotStart,
        durationMinutes: duration,
        bufferMinutes: buffer,
      });

      if (conflict.isBlocked) {
        isAvailable = false;
        isOverlapping = true;
        conflictReason = conflict.conflictReason;
      }

      slots.push({
        time: timeStr,
        startTimeFormatted,
        endTimeFormatted,
        startMinutes: slotStart,
        endMinutes: slotEnd,
        bufferEndMinutes: bufferEnd,
        isAvailable,
        isOverlapping,
        conflictReason,
        assignedHostName: conflict.conflictingViewing?.caretakerName,
      });
    }

    return slots;
  }

  // ========================================================
  // VIEWING HOSTS & PROPERTY_HOST_ASSIGNMENTS PUBLIC API
  // ========================================================

  public getHostAssignments(propertyId?: string): PropertyHostAssignment[] {
    if (!propertyId || propertyId === 'all') {
      return [...this.hostAssignments];
    }
    return this.hostAssignments.filter(
      (a) => a.property_id === propertyId || a.property_id === '*'
    );
  }

  public getHostAssignmentById(assignmentId: string): PropertyHostAssignment | undefined {
    return this.hostAssignments.find((a) => a.id === assignmentId);
  }

  /**
   * Landlord invites a new viewing host with granular permissions
   */
  public addViewingHost(payload: ViewingHostInvitePayload): PropertyHostAssignment {
    const rolePrefix = payload.role.substring(0, 2).toUpperCase();
    const inviteCode = `INV-${rolePrefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();
    
    // Resolve property title
    let pTitle = 'All Estate Properties';
    if (payload.property_id !== '*') {
      const match = this.properties.find((p) => p.id === payload.property_id);
      if (match) {
        pTitle = `${match.title} (${match.unitNumber})`;
      } else {
        const bld = this.buildings.find((b) => b.id === payload.property_id);
        pTitle = bld ? bld.name : 'Specified Property';
      }
    }

    const hostSlug = payload.name.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newAssignment: PropertyHostAssignment = {
      id: `pha_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      property_id: payload.property_id,
      property_title: pTitle,
      host_id: `host_${hostSlug}`,
      host_name: payload.name.trim(),
      host_phone: payload.phone.trim(),
      host_email: payload.email.trim(),
      host_avatar: `https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80`,
      role: payload.role,
      can_accept_instant_viewings: Boolean(payload.can_accept_instant_viewings),
      can_manage_units: Boolean(payload.can_manage_units),
      can_edit_property: Boolean(payload.can_edit_property),
      can_manage_viewings: Boolean(payload.can_manage_viewings),
      status: 'pending_invitation',
      is_verified: false,
      is_online: false,
      invitation_code: inviteCode,
      invitation_sent_at: nowIso,
      assigned_at: nowIso,
      updated_at: nowIso,
      notes: payload.invitation_note || `Invited by Landlord as ${payload.role}.`,
    };

    const updated = [newAssignment, ...this.hostAssignments];
    this.saveHostAssignments(updated);
    return newAssignment;
  }

  /**
   * Invitee accepts the assignment invitation
   */
  public acceptHostInvitation(assignmentId: string): PropertyHostAssignment {
    const nowIso = new Date().toISOString();
    let updatedTarget: PropertyHostAssignment | undefined;
    const updated = this.hostAssignments.map((a) => {
      if (a.id === assignmentId) {
        updatedTarget = {
          ...a,
          status: 'pending_verification',
          invitation_accepted_at: nowIso,
          updated_at: nowIso,
          notes: `${a.notes || ''} Invitee accepted invitation. Verification required.`.trim(),
        };
        return updatedTarget;
      }
      return a;
    });

    if (!updatedTarget) throw new Error('Host assignment not found');
    this.saveHostAssignments(updated);
    return updatedTarget;
  }

  /**
   * Invitee completes required verification (ID, selfie, police clearance / license)
   */
  public completeHostVerification(
    assignmentId: string,
    documentType: 'national_id' | 'estate_agent_license' | 'caretaker_contract' | 'title_deed_authorization' = 'national_id',
    notes?: string
  ): PropertyHostAssignment {
    const nowIso = new Date().toISOString();
    let updatedTarget: PropertyHostAssignment | undefined;
    const updated = this.hostAssignments.map((a) => {
      if (a.id === assignmentId) {
        updatedTarget = {
          ...a,
          status: 'active',
          is_verified: true,
          verification_completed_at: nowIso,
          verification_document_type: documentType,
          verification_notes: notes || 'Verified with Roomee Host Trust & Safety clearance.',
          updated_at: nowIso,
        };
        return updatedTarget;
      }
      return a;
    });

    if (!updatedTarget) throw new Error('Host assignment not found');
    this.saveHostAssignments(updated);
    return updatedTarget;
  }

  /**
   * Update granular permissions for an existing host
   */
  public updateHostPermissions(
    assignmentId: string,
    updates: Partial<Pick<PropertyHostAssignment, 'can_accept_instant_viewings' | 'can_manage_units' | 'can_edit_property' | 'can_manage_viewings' | 'status' | 'role' | 'property_id'>>
  ): PropertyHostAssignment {
    const nowIso = new Date().toISOString();
    let updatedTarget: PropertyHostAssignment | undefined;
    const updated = this.hostAssignments.map((a) => {
      if (a.id === assignmentId) {
        updatedTarget = {
          ...a,
          ...updates,
          updated_at: nowIso,
        };
        return updatedTarget;
      }
      return a;
    });

    if (!updatedTarget) throw new Error('Host assignment not found');
    this.saveHostAssignments(updated);
    return updatedTarget;
  }

  /**
   * Toggle host presence status (Online vs Offline)
   */
  public toggleHostPresence(assignmentId: string): PropertyHostAssignment {
    const nowIso = new Date().toISOString();
    let updatedTarget: PropertyHostAssignment | undefined;
    const updated = this.hostAssignments.map((a) => {
      if (a.id === assignmentId) {
        updatedTarget = {
          ...a,
          is_online: !a.is_online,
          updated_at: nowIso,
        };
        return updatedTarget;
      }
      return a;
    });

    if (!updatedTarget) throw new Error('Host assignment not found');
    this.saveHostAssignments(updated);
    return updatedTarget;
  }

  /**
   * Revoke host authorization
   */
  public revokeHostAssignment(assignmentId: string, reason?: string): PropertyHostAssignment {
    const nowIso = new Date().toISOString();
    let updatedTarget: PropertyHostAssignment | undefined;
    const updated = this.hostAssignments.map((a) => {
      if (a.id === assignmentId) {
        updatedTarget = {
          ...a,
          status: 'revoked',
          is_verified: false,
          notes: `${a.notes || ''} [REVOKED: ${reason || 'Authorization withdrawn by landlord'}]`.trim(),
          updated_at: nowIso,
        };
        return updatedTarget;
      }
      return a;
    });

    if (!updatedTarget) throw new Error('Host assignment not found');
    this.saveHostAssignments(updated);
    return updatedTarget;
  }

  /**
   * Delete host assignment
   */
  public deleteHostAssignment(assignmentId: string): void {
    const updated = this.hostAssignments.filter((a) => a.id !== assignmentId);
    this.saveHostAssignments(updated);
  }

  /**
   * CRITICAL SECURITY GATE:
   * "A host cannot conduct a viewing for a property without valid authorization."
   */
  public canHostConductViewing(
    propertyId: string,
    hostId: string,
    viewingType: 'instant' | 'scheduled' = 'instant'
  ): {
    authorized: boolean;
    reason?: string;
    assignment?: PropertyHostAssignment;
  } {
    const assignment = this.hostAssignments.find(
      (a) => a.host_id === hostId && (a.property_id === propertyId || a.property_id === '*')
    );

    if (!assignment) {
      return {
        authorized: false,
        reason: `No property host authorization record found for host "${hostId}" on property "${propertyId}".`,
      };
    }

    if (assignment.status !== 'active') {
      return {
        authorized: false,
        reason: `Host authorization status is "${assignment.status.toUpperCase()}". Must be ACTIVE to conduct viewings.`,
        assignment,
      };
    }

    if (!assignment.is_verified) {
      return {
        authorized: false,
        reason: 'Host has not completed required verification (✓ Verified badge missing).',
        assignment,
      };
    }

    if (viewingType === 'instant' && !assignment.can_accept_instant_viewings) {
      return {
        authorized: false,
        reason: 'Granular permission denied: "can_accept_instant_viewings" is disabled for this host.',
        assignment,
      };
    }

    if (viewingType === 'scheduled' && !assignment.can_manage_viewings) {
      return {
        authorized: false,
        reason: 'Granular permission denied: "can_manage_viewings" is disabled for this host.',
        assignment,
      };
    }

    return {
      authorized: true,
      assignment,
    };
  }

  // ========================================================
  // PROPERTY VERIFICATION & EVIDENCE PUBLIC API
  // ========================================================

  public getPropertyVerification(propertyId: string): PropertyVerificationRecord {
    const existing = this.verifications[propertyId];
    if (existing) return { ...existing };

    const targetProp = this.properties.find((p) => p.id === propertyId);
    const assignedHost = this.hostAssignments.find(
      (a) => a.property_id === propertyId || a.property_id === '*'
    );

    return {
      propertyId,
      propertyTitle: targetProp?.title || 'Property Unit',
      status: 'NOT_SUBMITTED',
      submitterRole: 'Landlord',
      listingType: targetProp?.propertyType || 'Apartment',
      documents: [],
      locationVerification: {
        status: 'unverified',
        latitude: targetProp?.latitude || -1.2642,
        longitude: targetProp?.longitude || 36.7925,
        pinnedAddress: targetProp?.address || 'Nairobi, Kenya',
        nearbyLandmark: targetProp?.nearbyLandmark || targetProp?.estateName || '',
        gpsMatchScore: 0,
        geofenceRadiusMeters: 50,
        utilityAddressMatch: false,
      },
      photoVerification: {
        status: 'unverified',
        totalPhotosCount: targetProp?.images?.length || 1,
        originalUploadCount: targetProp?.images?.length || 1,
        exifMetadataPresent: false,
        reverseImageSearchClean: false,
        geoTagConsistent: false,
        duplicateHashDetected: false,
      },
      hostVerification: {
        status: assignedHost ? 'verified' : 'unverified',
        hostId: assignedHost?.host_id || 'unassigned',
        hostName: assignedHost?.host_name || 'No Host Assigned',
        hostRole: assignedHost?.role || 'Caretaker',
        idNumberVerified: assignedHost?.is_verified ?? false,
        selfieMatchVerified: assignedHost?.is_verified ?? false,
        authorizationAssignmentValid: !!assignedHost,
      },
      trustBadgeGranted: false,
    };
  }

  public getAllPropertyVerifications(): PropertyVerificationRecord[] {
    return Object.values(this.verifications);
  }

  /**
   * Submit property verification evidence.
   * STRICT PLATFORM RULE: "Never award verification solely because a document was uploaded."
   * Always sets status = 'PENDING' for platform admin/automated policy compliance audit.
   */
  public submitPropertyVerification(
    propertyId: string,
    payload: {
      submitterRole: PropertyVerificationRole;
      listingType?: string;
      documents: ProtectedVerificationDocument[];
      locationNotes?: string;
      hostId?: string;
    }
  ): PropertyVerificationRecord {
    const prop = this.properties.find((p) => p.id === propertyId);
    const current = this.getPropertyVerification(propertyId);
    const targetHost =
      this.hostAssignments.find((a) => a.host_id === payload.hostId) ||
      this.hostAssignments.find((a) => a.property_id === propertyId || a.property_id === '*');

    const updatedRecord: PropertyVerificationRecord = {
      ...current,
      propertyId,
      propertyTitle: prop?.title || current.propertyTitle,
      status: 'PENDING', // Always PENDING! Never auto-verified solely upon upload
      submitterRole: payload.submitterRole,
      listingType: payload.listingType || prop?.propertyType || current.listingType,
      documents: payload.documents,
      locationVerification: {
        ...current.locationVerification,
        status: 'pending',
        notes: payload.locationNotes || 'Submitted for cadastral & GPS survey verification.',
        latitude: prop?.latitude || current.locationVerification.latitude,
        longitude: prop?.longitude || current.locationVerification.longitude,
        pinnedAddress: prop?.address || current.locationVerification.pinnedAddress,
        gpsMatchScore: 92,
      },
      photoVerification: {
        ...current.photoVerification,
        status: 'pending',
        totalPhotosCount: prop?.images?.length || current.photoVerification.totalPhotosCount,
        originalUploadCount: prop?.images?.length || current.photoVerification.originalUploadCount,
        exifMetadataPresent: true,
        reverseImageSearchClean: true,
        geoTagConsistent: true,
        notes: 'Photo EXIF authenticity scan queued.',
      },
      hostVerification: {
        ...current.hostVerification,
        status: targetHost ? 'verified' : 'pending',
        hostId: targetHost?.host_id || current.hostVerification.hostId,
        hostName: targetHost?.host_name || current.hostVerification.hostName,
        hostRole: targetHost?.role || current.hostVerification.hostRole,
        authorizationAssignmentValid: !!targetHost,
      },
      submittedAt: new Date().toISOString(),
      adminNotes: 'Evidence submitted by landlord. Scheduled for platform policy compliance audit.',
      rejectionReason: undefined,
      moreInfoRequestedNote: undefined,
      policyComplianceScore: 75,
      trustBadgeGranted: false, // Rule: Never award verification solely because a document was uploaded
    };

    const newMap = {
      ...this.verifications,
      [propertyId]: updatedRecord,
    };
    this.saveAllVerifications(newMap);

    // Synchronize property unit verificationStatus
    this.properties = this.properties.map((p) =>
      p.id === propertyId ? { ...p, verificationStatus: 'PENDING' } : p
    );
    this.saveProperties(this.properties);

    return updatedRecord;
  }

  /**
   * Admin Review Desk according to platform policy:
   * Rule: Admin must manually or programmatically review verification according to platform policy.
   * Never award verification solely because a document was uploaded.
   */
  public reviewPropertyVerification(
    propertyId: string,
    action: 'VERIFY' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND',
    details: {
      adminNotes?: string;
      reviewerName?: string;
      rejectionReason?: string;
      moreInfoNote?: string;
      checklist?: {
        ownershipValid: boolean;
        locationValid: boolean;
        photosValid: boolean;
        hostValid: boolean;
      };
    }
  ): { success: boolean; record: PropertyVerificationRecord; error?: string } {
    const current = this.getPropertyVerification(propertyId);
    const reviewer = details.reviewerName || 'Roomee Trust & Safety Admin';
    const nowIso = new Date().toISOString();

    if (action === 'VERIFY') {
      const check = details.checklist || {
        ownershipValid: true,
        locationValid: true,
        photosValid: true,
        hostValid: true,
      };

      if (!check.ownershipValid || !check.locationValid || !check.photosValid || !check.hostValid) {
        return {
          success: false,
          record: current,
          error: 'Platform Policy Violation: Cannot grant verification without all 4 pillars verified (Ownership Evidence, Location Match, Photo Authenticity, Host Identity).',
        };
      }

      const verifiedRecord: PropertyVerificationRecord = {
        ...current,
        status: 'VERIFIED',
        reviewedAt: nowIso,
        reviewedBy: reviewer,
        adminNotes: details.adminNotes || 'All 4 verification pillars confirmed valid under Roomee Trust Policy.',
        rejectionReason: undefined,
        moreInfoRequestedNote: undefined,
        policyComplianceScore: 98,
        trustBadgeGranted: true,
        badgeCertificateId: current.badgeCertificateId || `VRF-KE-2026-${Math.floor(10000 + Math.random() * 90000)}`,
        locationVerification: { ...current.locationVerification, status: 'verified', verifiedAt: nowIso },
        photoVerification: { ...current.photoVerification, status: 'verified', verifiedAt: nowIso },
        hostVerification: { ...current.hostVerification, status: 'verified', verifiedAt: nowIso },
      };

      const newMap = { ...this.verifications, [propertyId]: verifiedRecord };
      this.saveAllVerifications(newMap);

      this.properties = this.properties.map((p) =>
        p.id === propertyId ? { ...p, verificationStatus: 'VERIFIED' } : p
      );
      this.saveProperties(this.properties);

      return { success: true, record: verifiedRecord };
    }

    if (action === 'REJECT') {
      const rejectedRecord: PropertyVerificationRecord = {
        ...current,
        status: 'REJECTED',
        reviewedAt: nowIso,
        reviewedBy: reviewer,
        rejectionReason: details.rejectionReason || 'Uploaded documentation failed platform authenticity verification.',
        adminNotes: details.adminNotes,
        trustBadgeGranted: false,
        policyComplianceScore: 25,
      };

      const newMap = { ...this.verifications, [propertyId]: rejectedRecord };
      this.saveAllVerifications(newMap);

      this.properties = this.properties.map((p) =>
        p.id === propertyId ? { ...p, verificationStatus: 'REJECTED' } : p
      );
      this.saveProperties(this.properties);

      return { success: true, record: rejectedRecord };
    }

    if (action === 'REQUEST_INFO') {
      const moreInfoRecord: PropertyVerificationRecord = {
        ...current,
        status: 'MORE_INFORMATION_REQUIRED',
        reviewedAt: nowIso,
        reviewedBy: reviewer,
        moreInfoRequestedNote: details.moreInfoNote || 'Additional verification documentation required.',
        adminNotes: details.adminNotes,
        trustBadgeGranted: false,
        policyComplianceScore: 50,
      };

      const newMap = { ...this.verifications, [propertyId]: moreInfoRecord };
      this.saveAllVerifications(newMap);

      this.properties = this.properties.map((p) =>
        p.id === propertyId ? { ...p, verificationStatus: 'MORE_INFORMATION_REQUIRED' } : p
      );
      this.saveProperties(this.properties);

      return { success: true, record: moreInfoRecord };
    }

    // SUSPEND
    const suspendedRecord: PropertyVerificationRecord = {
      ...current,
      status: 'SUSPENDED',
      reviewedAt: nowIso,
      reviewedBy: reviewer,
      adminNotes: details.adminNotes || 'Verification suspended pending compliance audit.',
      rejectionReason: details.rejectionReason || 'Listing suspended pending compliance audit.',
      trustBadgeGranted: false,
      policyComplianceScore: 30,
    };

    const newMap = { ...this.verifications, [propertyId]: suspendedRecord };
    this.saveAllVerifications(newMap);

    this.properties = this.properties.map((p) =>
      p.id === propertyId ? { ...p, verificationStatus: 'SUSPENDED' } : p
    );
    this.saveProperties(this.properties);

    return { success: true, record: suspendedRecord };
  }

  /**
   * Sanitized public property view for prospective tenants / marketplace.
   * RULE: "Private documents must use protected storage, require authorization,
   * and NEVER appear on public listing pages."
   */
  public getPublicPropertyVerificationDisplay(propertyId: string) {
    const verif = this.getPropertyVerification(propertyId);
    return {
      isVerified: verif.status === 'VERIFIED' && verif.trustBadgeGranted,
      verificationStatus: verif.status,
      trustBadgeGranted: verif.trustBadgeGranted,
      badgeCertificateId: verif.badgeCertificateId,
      verifiedPillars:
        verif.status === 'VERIFIED'
          ? [
              'Government Title / Landlord Ownership Authority Verified',
              'Physical Cadastral Location & Pinned GPS Cross-Checked',
              'Original Un-watermarked Photo Authenticity Verified',
              'Authorized Host & Caretaker Identity Verified',
            ]
          : [],
      // SENSITIVE PRIVATE DOCUMENTS ARE DELIBERATELY EXCLUDED FROM PUBLIC PAGES
    };
  }

  public getProfile(): LandlordProfile {
    return { ...this.profile };
  }

  public getProperties(): LandlordPropertyUnit[] {
    return [...this.properties];
  }

  public getViewings(): LandlordViewing[] {
    return [...this.viewings];
  }

  public getMessages(): LandlordMessage[] {
    return [...this.messages];
  }

  public getBuildings(): LandlordBuilding[] {
    return this.buildings.map(b => {
      const bUnits = this.properties.filter(p => p.buildingId === b.id || p.estateName === b.name || p.buildingName === b.name);
      const vacantCount = bUnits.filter(u => u.status === 'vacant' && !u.isLockedByReservation).length;
      const occupiedCount = bUnits.filter(u => u.status === 'occupied').length;
      const reservedCount = bUnits.filter(u => u.isLockedByReservation || u.availability === 'RESERVED').length;
      return {
        ...b,
        status: b.status || 'PUBLISHED',
        isVerified: b.isVerified ?? true,
        viewsCount: b.viewsCount || 1248,
        savesCount: b.savesCount || 93,
        viewingRequestsCount: b.viewingRequestsCount || 31,
        completedViewingsCount: b.completedViewingsCount || 18,
        reservationsCount: b.reservationsCount || 4,
        totalUnitsCount: bUnits.length > 0 ? bUnits.length : b.totalUnitsCount,
        vacantCount: bUnits.length > 0 ? vacantCount : b.vacantCount,
        occupiedCount: bUnits.length > 0 ? occupiedCount : b.occupiedCount,
        reservedCount: bUnits.length > 0 ? reservedCount : b.reservedCount,
      };
    });
  }

  public getBuildingById(id: string): LandlordBuilding | undefined {
    return this.getBuildings().find(b => b.id === id || b.name.toLowerCase() === id.toLowerCase());
  }

  public updateBuildingStatus(buildingId: string, status: 'PUBLISHED' | 'PAUSED' | 'DRAFT' | 'PENDING_REVIEW'): { success: boolean; building?: LandlordBuilding } {
    const b = this.buildings.find(item => item.id === buildingId || item.name.toLowerCase() === buildingId.toLowerCase());
    if (!b) return { success: false };
    b.status = status;
    this.saveBuildings(this.buildings);
    return { success: true, building: b };
  }

  public addUnitToBuilding(buildingId: string, unitData: {
    unitNumber: string;
    propertyType: string;
    rentMonthly: number;
    deposit?: number;
    status?: 'vacant' | 'occupied';
    floor?: string;
  }): LandlordPropertyUnit {
    this.assertCanList();
    const building = this.buildings.find(b => b.id === buildingId || b.name.toLowerCase() === buildingId.toLowerCase()) || this.buildings[0];
    if (!building) {
      throw new Error('Create a verified property building before adding units.');
    }
    const newUnit: LandlordPropertyUnit = {
      id: `prop_u_${Date.now()}`,
      title: `${unitData.propertyType} — Unit ${unitData.unitNumber}`,
      unitNumber: unitData.unitNumber,
      propertyType: unitData.propertyType as any,
      rentMonthly: unitData.rentMonthly,
      deposit: unitData.deposit || unitData.rentMonthly,
      status: unitData.status || 'vacant',
      vacancyStatus: unitData.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW',
      availability: unitData.status === 'occupied' ? 'OCCUPIED' : 'VACANT',
      floor: unitData.floor || '1st Floor',
      bedrooms: unitData.propertyType === 'Bedsitter' ? 0 : 1,
      bathrooms: 1,
      address: building.address,
      estateName: building.name,
      buildingId: building.id,
      buildingName: building.name,
      image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
      smartlockEnabled: true,
      viewsCount: 0,
      savedCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.properties = [newUnit, ...this.properties];
    this.saveProperties(this.properties);
    if (newUnit.status === 'vacant') {
      this.triggerAlertsForUnit(newUnit);
    }
    return newUnit;
  }

  /**
   * Unit-Level Reservation Lock Guarantee:
   * When a tenant reserves a unit (e.g. Unit A1), ONLY that individual unit is locked.
   * The parent building and all remaining units remain active and bookable!
   */
  public lockUnitReservation(unitId: string, hunterName: string = 'Maya Wanjiku'): { success: boolean; message: string; unit?: LandlordPropertyUnit } {
    const unit = this.properties.find(p => p.id === unitId);
    if (!unit) return { success: false, message: 'Unit not found' };

    const reservationCode = `RM-RES-${Math.floor(10000 + Math.random() * 90000)}`;
    const nowIso = new Date().toISOString();
    const updated = this.properties.map(p => {
      if (p.id === unitId) {
        const historyEntry: AvailabilityHistoryEntry = {
          id: `hist_${unitId}_${Date.now()}`,
          unitId: p.id,
          unitNumber: p.unitNumber,
          timestamp: nowIso,
          previousStatus: p.availability_status || p.vacancyStatus || 'VACANT_NOW',
          newStatus: 'RESERVED',
          category: 'LIVE',
          confirmedBy: 'Roomee Automated Reservation Engine',
          actionType: 'RESERVATION_COMPLETED',
          confidenceScore: 100,
          note: `Reservation locked by ${hunterName} (Hold Ref: ${reservationCode})`,
        };

        return {
          ...p,
          isLockedByReservation: true,
          reservationHoldId: reservationCode,
          reservedBy: hunterName,
          reservedAt: nowIso,
          availability: 'RESERVED' as const,
          vacancyStatus: 'RESERVED' as const,
          availability_status: 'RESERVED' as const,
          availability_confirmed_at: nowIso,
          availability_updated_at: nowIso,
          availability_confirmed_by: 'Roomee Automated Reservation Engine',
          freshnessCategory: 'LIVE' as const,
          rankingScore: 100,
          availability_history: [historyEntry, ...(p.availability_history || [])],
        };
      }
      return p;
    });

    this.saveProperties(updated);
    const parentBuildingName = unit.estateName || unit.buildingName || 'Building';
    return {
      success: true,
      message: `🔒 Unit ${unit.unitNumber} (${unit.propertyType}) locked by ${hunterName} (Ref: ${reservationCode}). Parent building "${parentBuildingName}" and remaining units remain unlocked.`,
      unit: updated.find(p => p.id === unitId)
    };
  }

  public unlockUnitReservation(unitId: string): { success: boolean; message: string } {
    const unit = this.properties.find(p => p.id === unitId);
    if (!unit) return { success: false, message: 'Unit not found' };

    const nowIso = new Date().toISOString();
    const updated = this.properties.map(p => {
      if (p.id === unitId) {
        const historyEntry: AvailabilityHistoryEntry = {
          id: `hist_${unitId}_${Date.now()}`,
          unitId: p.id,
          unitNumber: p.unitNumber,
          timestamp: nowIso,
          previousStatus: 'RESERVED',
          newStatus: p.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW',
          category: 'LIVE',
          confirmedBy: 'Ahmed Al-Mansoor (Authorized Property Manager)',
          actionType: 'HOLD_RELEASED',
          confidenceScore: 100,
          note: `Reservation hold released. Unit restored to real-time available inventory.`,
        };

        return {
          ...p,
          isLockedByReservation: false,
          reservationHoldId: undefined,
          reservedBy: undefined,
          reservedAt: undefined,
          availability: (p.status === 'occupied' ? 'OCCUPIED' : 'VACANT') as UnitAvailability,
          vacancyStatus: (p.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW') as VacancyControlStatus,
          availability_status: (p.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW') as VacancyControlStatus,
          availability_confirmed_at: nowIso,
          availability_updated_at: nowIso,
          availability_confirmed_by: 'Ahmed Al-Mansoor (Authorized Property Manager)',
          freshnessCategory: 'LIVE' as const,
          rankingScore: 125,
          availability_history: [historyEntry, ...(p.availability_history || [])],
        };
      }
      return p;
    });

    this.saveProperties(updated);
    return {
      success: true,
      message: `🔓 Reservation hold released for Unit ${unit.unitNumber}. Unit is now available for viewings.`
    };
  }

  public getMetrics(): {
    properties: number;
    vacantUnits: number;
    occupiedUnits: number;
    viewingRequests: number;
    reservations: number;
    monthlyRevenue: number;
    monthlyRevenueFormatted: string;
  } {
    const totalProps = this.properties.length;
    const vacant = this.properties.filter((p) => p.status === 'vacant').length;
    const occupied = this.properties.filter((p) => p.status === 'occupied').length;
    const rev = this.properties
      .filter((p) => p.status === 'occupied')
      .reduce((sum, p) => sum + p.rentMonthly, 0);

    return {
      properties: totalProps,
      vacantUnits: vacant,
      occupiedUnits: occupied,
      viewingRequests: this.viewings.length,
      reservations: 3, // 3 locked reservations
      monthlyRevenue: rev,
      monthlyRevenueFormatted: `KSh ${rev.toLocaleString()}`,
    };
  }

  public getPerformanceMetrics(): LandlordPerformanceMetrics {
    const totalViews = this.properties.reduce((sum, p) => sum + p.viewsCount, 0);
    const totalSaved = this.properties.reduce((sum, p) => sum + p.savedCount, 0);
    const totalRequests = this.viewings.length;
    const completed = 19;
    const reservations = 3;
    const conversion = parseFloat(((reservations / completed) * 100).toFixed(1));

    return {
      views: totalViews,
      saved: totalSaved,
      viewingRequests: totalRequests,
      completedViewings: completed,
      reservations: reservations,
      conversionRate: conversion,
    };
  }

  public addProperty(newUnit: Omit<LandlordPropertyUnit, 'id' | 'createdAt' | 'viewsCount' | 'savedCount'>): LandlordPropertyUnit {
    const property: LandlordPropertyUnit = {
      ...newUnit,
      id: `prop_u_${Date.now()}`,
      viewsCount: 12,
      savedCount: 2,
      createdAt: new Date().toISOString(),
    };

    const updated = [property, ...this.properties];
    this.saveProperties(updated);

    // Also update unitsCount in profile
    this.profile.propertyAuthority.unitsCount = updated.length;
    this.saveProfile({ ...this.profile });

    if (
      property.status !== 'occupied' &&
      property.publicationStatus !== 'PENDING_REVIEW' &&
      property.publicationStatus !== 'DRAFT'
    ) {
      this.triggerAlertsForUnit(property);
    }

    return property;
  }

  public getPropertyDraft(): PropertyWizardDraft | null {
    if (!this.hasBrowserStorage()) {
      return null;
    }
    try {
      const saved = localStorage.getItem(PROPERTY_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PropertyWizardDraft;
        const seededIds = new Set([
          'img_cover_01',
          'img_living_01',
          'img_bed_01',
          'img_bath_01',
          'img_kitchen_01',
          'img_ext_01',
          'img_comp_01',
          'img_other_01',
        ]);
        const cleanedImages = (parsed.images || []).filter(
          (img) => !seededIds.has(img.id) && !img.id?.startsWith('sample_')
        );
        const hadSeededImages = cleanedImages.length !== (parsed.images || []).length;
        const cleanedPrimary = hadSeededImages
          ? (cleanedImages.find((img) => img.isCover)?.url || cleanedImages[0]?.url || '')
          : (parsed.primaryImage || '');
        const cleanedVideo =
          parsed.video &&
          (parsed.video.id === 'vid_demo_01' || parsed.video.id?.startsWith('vid_sample_'))
            ? undefined
            : parsed.video;
        const cleanedTourUrl =
          parsed.tour360Url === 'https://my.matterport.com/show/?m=roomee_demo_unit_rhapta'
            ? ''
            : parsed.tour360Url;

        return {
          ...parsed,
          images: cleanedImages,
          primaryImage: cleanedPrimary,
          video: cleanedVideo,
          tour360Url: cleanedTourUrl,
        };
      }
    } catch (e) {
      console.warn('Could not read property draft from localStorage', e);
    }
    return null;
  }

  public savePropertyDraft(draft: PropertyWizardDraft): void {
    if (!this.hasBrowserStorage()) return;
    try {
      localStorage.setItem(PROPERTY_DRAFT_KEY, JSON.stringify({
        ...draft,
        lastSavedAt: new Date().toISOString(),
      }));
      this.notify();
    } catch (e) {
      console.warn('Could not save property draft to localStorage', e);
    }
  }

  public clearPropertyDraft(): void {
    if (!this.hasBrowserStorage()) return;
    try {
      localStorage.removeItem(PROPERTY_DRAFT_KEY);
      this.notify();
    } catch (e) {
      console.warn('Could not clear property draft', e);
    }
  }

  public publishWizardListing(draft: PropertyWizardDraft): LandlordPropertyUnit {
    this.assertCanList();
    const sharedAddress = draft.streetRoad ? `${draft.streetRoad}, ${draft.estateNeighborhood || draft.neighborhood}, ${draft.townCity || draft.county}` : (draft.streetAddress || `${draft.neighborhood}, ${draft.county}`);
    const resolvedAmenities = draft.amenities || resolveAmenityNames(draft.amenityIds || [], draft.customAmenities || []);

    // MULTI-UNIT PROPERTY / BUILDING PUBLISH (Exact User Spec)
    if (draft.hasMultipleUnits && draft.units && draft.units.length > 0) {
      const buildingId = `bld_${Date.now()}`;
      const buildingName = draft.buildingName?.trim() || 'Sunrise Apartments';

      const newBuilding: LandlordBuilding = {
        id: buildingId,
        name: buildingName,
        floorsCount: draft.buildingFloors || 3,
        totalUnitsCount: draft.units.length,
        vacantCount: draft.units.filter(u => u.availability === 'VACANT').length,
        occupiedCount: draft.units.filter(u => u.availability === 'OCCUPIED').length,
        reservedCount: draft.units.filter(u => u.availability === 'RESERVED' || u.isLockedByReservation).length,
        address: sharedAddress,
        county: draft.county,
        townCity: draft.townCity,
        estateNeighborhood: draft.estateNeighborhood || draft.neighborhood,
        streetRoad: draft.streetRoad || draft.streetAddress,
        nearbyLandmark: draft.nearbyLandmark,
        amenities: resolvedAmenities,
        coverImage: draft.primaryImage || (draft.images[0]?.url ?? 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'),
        description: draft.description || `Multi-unit complex: ${buildingName}`,
        createdAt: new Date().toISOString(),
      };

      const createdUnits: LandlordPropertyUnit[] = draft.units.map((u, idx) => ({
        id: `prop_u_${Date.now()}_${idx}`,
        title: `${u.type} — Unit ${u.unitNumber}`,
        unitNumber: `Unit ${u.unitNumber}`,
        propertyType: u.type,
        listingPurpose: draft.listingPurpose,
        rentMonthly: u.rent,
        deposit: u.deposit,
        serviceCharge: draft.serviceCharge,
        nightlyRate: draft.nightlyRate,
        cleaningFee: draft.cleaningFee,
        minNights: draft.minNights,
        maxGuests: draft.maxGuests,
        checkInTime: draft.checkInTime,
        checkOutTime: draft.checkOutTime,
        instantBook: draft.instantBook,
        status: u.availability === 'OCCUPIED' ? 'occupied' : 'vacant',
        availability: u.availability,
        availableDate: u.availableDate || 'Immediately',
        unitNotes: u.notes,
        unitPhotos: u.photos,
        isLockedByReservation: u.isLockedByReservation || false,
        reservationHoldId: u.reservationHoldId,
        reservedBy: u.reservedBy,
        buildingId: newBuilding.id,
        buildingName: newBuilding.name,
        floor: u.floor,
        bedrooms: u.bedrooms,
        bathrooms: u.bathrooms,
        furnished: draft.furnished,
        address: sharedAddress,
        estateName: newBuilding.name,
        county: draft.county,
        townCity: draft.townCity,
        estateNeighborhood: draft.estateNeighborhood || draft.neighborhood,
        streetRoad: draft.streetRoad || draft.streetAddress,
        nearbyLandmark: draft.nearbyLandmark,
        latitude: draft.latitude,
        longitude: draft.longitude,
        public_location: draft.public_location,
        precise_location: draft.precise_location,
        image: (u.photos && u.photos.length > 0) ? u.photos[0] : (draft.primaryImage || draft.images[0]?.url || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80'),
        images: (u.photos && u.photos.length > 0) ? u.photos : draft.images.map(img => img.url),
        mediaItems: draft.images,
        video: draft.video,
        videoUrl: draft.video?.url,
        tour360Url: draft.tour360Url,
        amenityIds: draft.amenityIds || [],
        customAmenities: draft.customAmenities || [],
        amenities: resolvedAmenities,
        smartlockEnabled: draft.viewingMode === 'smartlock',
        caretakerName: draft.caretakerName,
        caretakerPhone: draft.caretakerPhone,
        viewsCount: 1,
        savedCount: 0,
        createdAt: new Date().toISOString(),
      }));

      this.saveBuildings([newBuilding, ...this.buildings]);
      const updated = [...createdUnits, ...this.properties];
      this.saveProperties(updated);

      this.profile.propertyAuthority.unitsCount = updated.length;
      this.saveProfile({ ...this.profile });
      this.clearPropertyDraft();
      createdUnits
        .filter((u) => u.availability === 'VACANT' || u.status === 'vacant')
        .forEach((u) => this.triggerAlertsForUnit(u));
      return createdUnits[0];
    }

    // SINGLE UNIT PUBLISH
    const property: LandlordPropertyUnit = {
      id: `prop_u_${Date.now()}`,
      title: draft.title || `${draft.propertyType} — ${draft.unitNumber || 'Unit'}`,
      unitNumber: draft.unitNumber || 'Unit New',
      propertyType: draft.propertyType,
      listingPurpose: draft.listingPurpose,
      rentMonthly: draft.rentMonthly,
      deposit: draft.deposit,
      serviceCharge: draft.serviceCharge,
      nightlyRate: draft.nightlyRate,
      cleaningFee: draft.cleaningFee,
      minNights: draft.minNights,
      maxGuests: draft.maxGuests,
      checkInTime: draft.checkInTime,
      checkOutTime: draft.checkOutTime,
      instantBook: draft.instantBook,
      status: 'vacant',
      availability: 'VACANT',
      address: sharedAddress,
      estateName: draft.estateName || 'Al-Noor Residency',
      county: draft.county,
      townCity: draft.townCity,
      estateNeighborhood: draft.estateNeighborhood || draft.neighborhood,
      streetRoad: draft.streetRoad || draft.streetAddress,
      nearbyLandmark: draft.nearbyLandmark,
      latitude: draft.latitude,
      longitude: draft.longitude,
      public_location: draft.public_location,
      precise_location: draft.precise_location,
      image: draft.primaryImage || (draft.images[0]?.url ?? 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80'),
      images: draft.images.map(img => img.url),
      mediaItems: draft.images,
      video: draft.video,
      videoUrl: draft.video?.url,
      tour360Url: draft.tour360Url,
      bedrooms: draft.bedrooms,
      bathrooms: draft.bathrooms,
      furnished: draft.furnished,
      floorArea: draft.floorArea,
      description: draft.description,
      amenityIds: draft.amenityIds || [],
      customAmenities: draft.customAmenities || [],
      amenities: resolvedAmenities,
      smartlockEnabled: draft.viewingMode === 'smartlock',
      caretakerName: draft.caretakerName,
      caretakerPhone: draft.caretakerPhone,
      viewsCount: 1,
      savedCount: 0,
      verificationStatus: 'NOT_SUBMITTED',
      createdAt: new Date().toISOString(),
    };

    const updated = [property, ...this.properties];
    this.saveProperties(updated);

    // Initialize verification record
    this.verifications[property.id] = {
      propertyId: property.id,
      propertyTitle: property.title,
      status: 'NOT_SUBMITTED',
      submitterRole: 'Landlord',
      listingType: property.propertyType,
      documents: [],
      locationVerification: {
        status: 'unverified',
        latitude: property.latitude || -1.2642,
        longitude: property.longitude || 36.7925,
        pinnedAddress: property.address,
        nearbyLandmark: property.nearbyLandmark,
        gpsMatchScore: 0,
        geofenceRadiusMeters: 50,
        utilityAddressMatch: false,
      },
      photoVerification: {
        status: 'unverified',
        totalPhotosCount: property.images?.length || 1,
        originalUploadCount: property.images?.length || 1,
        exifMetadataPresent: false,
        reverseImageSearchClean: false,
        geoTagConsistent: false,
        duplicateHashDetected: false,
      },
      hostVerification: {
        status: 'unverified',
        hostId: 'host_james',
        hostName: 'James Kamau',
        hostRole: 'Caretaker',
        idNumberVerified: true,
        selfieMatchVerified: true,
        authorizationAssignmentValid: true,
      },
      trustBadgeGranted: false,
    };
    this.saveAllVerifications(this.verifications);

    // Also update unitsCount in profile
    this.profile.propertyAuthority.unitsCount = updated.length;
    this.saveProfile({ ...this.profile });

    // Clear the saved draft once published
    this.clearPropertyDraft();
    this.triggerAlertsForUnit(property);

    return property;
  }

  /**
   * Final Listing Review: Submit listing for compliance review.
   * "After submission: property.status = PENDING_REVIEW"
   */
  public submitListingForReview(draft: PropertyWizardDraft): LandlordPropertyUnit {
    this.assertCanList();
    const sharedAddress = draft.streetRoad ? `${draft.streetRoad}, ${draft.estateNeighborhood || draft.neighborhood}, ${draft.townCity || draft.county}` : (draft.streetAddress || `${draft.neighborhood}, ${draft.county}`);
    const resolvedAmenities = draft.amenities || resolveAmenityNames(draft.amenityIds || [], draft.customAmenities || []);
    const nowIso = new Date().toISOString();

    const property: LandlordPropertyUnit = {
      id: `prop_u_${Date.now()}`,
      title: draft.title || `${draft.propertyType} — ${draft.unitNumber || 'Unit'}`,
      unitNumber: draft.unitNumber || 'Unit 1',
      propertyType: draft.propertyType,
      listingPurpose: draft.listingPurpose,
      rentMonthly: draft.rentMonthly,
      deposit: draft.deposit,
      serviceCharge: draft.serviceCharge,
      nightlyRate: draft.nightlyRate,
      cleaningFee: draft.cleaningFee,
      minNights: draft.minNights,
      maxGuests: draft.maxGuests,
      checkInTime: draft.checkInTime,
      checkOutTime: draft.checkOutTime,
      instantBook: draft.instantBook,
      status: 'PENDING_REVIEW', // Prompt requirement: property.status = PENDING_REVIEW
      publicationStatus: 'PENDING_REVIEW',
      occupancyStatus: 'vacant',
      availability: 'VACANT',
      submittedForReviewAt: nowIso,
      address: sharedAddress,
      estateName: draft.estateName || 'Al-Noor Residency',
      county: draft.county,
      townCity: draft.townCity,
      estateNeighborhood: draft.estateNeighborhood || draft.neighborhood,
      streetRoad: draft.streetRoad || draft.streetAddress,
      nearbyLandmark: draft.nearbyLandmark,
      latitude: draft.latitude,
      longitude: draft.longitude,
      public_location: draft.public_location,
      precise_location: draft.precise_location,
      image: draft.primaryImage || (draft.images[0]?.url ?? 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80'),
      images: draft.images.map(img => img.url),
      mediaItems: draft.images,
      video: draft.video,
      videoUrl: draft.video?.url,
      tour360Url: draft.tour360Url,
      bedrooms: draft.bedrooms,
      bathrooms: draft.bathrooms,
      furnished: draft.furnished,
      floorArea: draft.floorArea,
      description: draft.description,
      amenityIds: draft.amenityIds || [],
      customAmenities: draft.customAmenities || [],
      amenities: resolvedAmenities,
      smartlockEnabled: draft.viewingMode === 'smartlock',
      caretakerName: draft.caretakerName,
      caretakerPhone: draft.caretakerPhone,
      viewsCount: 0,
      savedCount: 0,
      verificationStatus: 'NOT_SUBMITTED',
      createdAt: nowIso,
    };

    const updated = [property, ...this.properties];
    this.saveProperties(updated);

    // Initialize verification record
    this.verifications[property.id] = {
      propertyId: property.id,
      propertyTitle: property.title,
      status: 'NOT_SUBMITTED',
      submitterRole: 'Landlord',
      listingType: property.propertyType,
      documents: [],
      locationVerification: {
        status: 'unverified',
        latitude: property.latitude || -1.2642,
        longitude: property.longitude || 36.7925,
        pinnedAddress: property.address,
        nearbyLandmark: property.nearbyLandmark,
        gpsMatchScore: 0,
        geofenceRadiusMeters: 50,
        utilityAddressMatch: false,
      },
      photoVerification: {
        status: 'unverified',
        totalPhotosCount: property.images?.length || 1,
        originalUploadCount: property.images?.length || 1,
        exifMetadataPresent: false,
        reverseImageSearchClean: false,
        geoTagConsistent: false,
        duplicateHashDetected: false,
      },
      hostVerification: {
        status: 'unverified',
        hostId: 'host_james',
        hostName: draft.caretakerName || 'James Kamau',
        hostRole: 'Caretaker',
        idNumberVerified: true,
        selfieMatchVerified: true,
        authorizationAssignmentValid: true,
      },
      trustBadgeGranted: false,
    };
    this.saveAllVerifications(this.verifications);

    this.profile.propertyAuthority.unitsCount = updated.length;
    this.saveProfile({ ...this.profile });

    this.clearPropertyDraft();
    return property;
  }

  /**
   * Final Listing Review: Save listing as draft in portfolio.
   * property.status = 'DRAFT'
   */
  public saveListingAsDraft(draft: PropertyWizardDraft): LandlordPropertyUnit {
    this.assertCanList();
    const sharedAddress = draft.streetRoad ? `${draft.streetRoad}, ${draft.estateNeighborhood || draft.neighborhood}, ${draft.townCity || draft.county}` : (draft.streetAddress || `${draft.neighborhood}, ${draft.county}`);
    const resolvedAmenities = draft.amenities || resolveAmenityNames(draft.amenityIds || [], draft.customAmenities || []);
    const nowIso = new Date().toISOString();

    const existingDraftProp = this.properties.find(p => p.status === 'DRAFT' && p.title === draft.title);
    const draftId = existingDraftProp?.id || `draft_prop_${Date.now()}`;

    const property: LandlordPropertyUnit = {
      id: draftId,
      title: draft.title || `${draft.propertyType} — Draft Listing`,
      unitNumber: draft.unitNumber || 'Unit Draft',
      propertyType: draft.propertyType,
      listingPurpose: draft.listingPurpose,
      rentMonthly: draft.rentMonthly,
      deposit: draft.deposit,
      serviceCharge: draft.serviceCharge,
      nightlyRate: draft.nightlyRate,
      cleaningFee: draft.cleaningFee,
      minNights: draft.minNights,
      maxGuests: draft.maxGuests,
      checkInTime: draft.checkInTime,
      checkOutTime: draft.checkOutTime,
      instantBook: draft.instantBook,
      status: 'DRAFT',
      publicationStatus: 'DRAFT',
      occupancyStatus: 'vacant',
      availability: 'VACANT',
      address: sharedAddress,
      estateName: draft.estateName || 'Al-Noor Residency',
      county: draft.county,
      townCity: draft.townCity,
      estateNeighborhood: draft.estateNeighborhood || draft.neighborhood,
      streetRoad: draft.streetRoad || draft.streetAddress,
      nearbyLandmark: draft.nearbyLandmark,
      latitude: draft.latitude,
      longitude: draft.longitude,
      public_location: draft.public_location,
      precise_location: draft.precise_location,
      image: draft.primaryImage || (draft.images[0]?.url ?? 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80'),
      images: draft.images.map(img => img.url),
      mediaItems: draft.images,
      video: draft.video,
      videoUrl: draft.video?.url,
      tour360Url: draft.tour360Url,
      bedrooms: draft.bedrooms,
      bathrooms: draft.bathrooms,
      furnished: draft.furnished,
      floorArea: draft.floorArea,
      description: draft.description,
      amenityIds: draft.amenityIds || [],
      customAmenities: draft.customAmenities || [],
      amenities: resolvedAmenities,
      smartlockEnabled: draft.viewingMode === 'smartlock',
      caretakerName: draft.caretakerName,
      caretakerPhone: draft.caretakerPhone,
      viewsCount: 0,
      savedCount: 0,
      verificationStatus: 'NOT_SUBMITTED',
      createdAt: nowIso,
    };

    // Also persist wizard draft state in localStorage
    this.savePropertyDraft(draft);

    const filtered = this.properties.filter(p => p.id !== draftId);
    const updated = [property, ...filtered];
    this.saveProperties(updated);

    return property;
  }

  /**
   * Final Listing Review: Approve listing after compliance inspection.
   * "After approval: property.status = PUBLISHED"
   * "Only appropriate approved/published properties should appear publicly."
   */
  public approveListing(propertyId: string, reviewerName: string = 'Roomee Compliance Desk'): { success: boolean; property: LandlordPropertyUnit } {
    const property = this.properties.find(p => p.id === propertyId);
    if (!property) {
      throw new Error(`Property ${propertyId} not found`);
    }

    const nowIso = new Date().toISOString();
    const updatedProperty: LandlordPropertyUnit = {
      ...property,
      status: 'PUBLISHED', // Prompt requirement: property.status = PUBLISHED
      publicationStatus: 'PUBLISHED',
      publishedAt: nowIso,
      approvedBy: reviewerName,
    };

    this.properties = this.properties.map(p => p.id === propertyId ? updatedProperty : p);
    this.saveProperties(this.properties);
    this.triggerAlertsForUnit(updatedProperty);
    return { success: true, property: updatedProperty };
  }

  private triggerAlertsForUnit(unit: LandlordPropertyUnit): void {
    const mode =
      unit.listingPurpose === 'BNB'
        ? 'bnb'
        : unit.listingPurpose === 'FOR SALE'
        ? 'buy'
        : unit.listingPurpose === 'COMMERCIAL' ||
          ['Shop', 'Kiosk', 'Office', 'Shelves', 'Warehouse'].includes(String(unit.propertyType || ''))
        ? 'commercial'
        : 'rent';

    const propForAlert: any = {
      id: unit.id,
      title: unit.title,
      unitNumber: unit.unitNumber,
      address: unit.address,
      neighborhood: unit.estateNeighborhood || unit.estateName || 'Westlands',
      city: unit.townCity || 'Nairobi',
      rentMonthly: unit.listingPurpose === 'BNB' ? (unit.nightlyRate || unit.rentMonthly) : unit.rentMonthly,
      nightlyRate: unit.listingPurpose === 'BNB' ? (unit.nightlyRate || unit.rentMonthly) : undefined,
      mode,
      bedrooms: unit.bedrooms ?? 1,
      bathrooms: unit.bathrooms ?? 1,
      propertyType: unit.propertyType,
      status: 'vacant_now',
      availability_status: 'VACANT_NOW',
      images: unit.images && unit.images.length > 0 ? unit.images : [unit.image],
      amenities: unit.amenities || ['Constant Water', 'Security', 'Wi-Fi'],
    };
    SavedSearchesDb.checkAndNotifyMatchingSearches(propForAlert);
  }

  /**
   * Final Listing Review: Reject listing with reason.
   */
  public rejectListing(propertyId: string, reason: string = 'Listing details require revision.'): { success: boolean; property: LandlordPropertyUnit } {
    const property = this.properties.find(p => p.id === propertyId);
    if (!property) {
      throw new Error(`Property ${propertyId} not found`);
    }

    const updatedProperty: LandlordPropertyUnit = {
      ...property,
      status: 'REJECTED',
      publicationStatus: 'REJECTED',
      rejectionReason: reason,
    };

    this.properties = this.properties.map(p => p.id === propertyId ? updatedProperty : p);
    this.saveProperties(this.properties);
    return { success: true, property: updatedProperty };
  }

  /**
   * Rule: "Only appropriate approved/published properties should appear publicly."
   * Filters out any draft, pending review, or rejected listings.
   */
  public getPublicPublishedProperties(): LandlordPropertyUnit[] {
    return this.properties.filter(p => {
      if (p.status === 'DRAFT' || p.status === 'PENDING_REVIEW' || p.status === 'REJECTED') {
        return false;
      }
      if (p.publicationStatus && p.publicationStatus !== 'PUBLISHED') {
        return false;
      }
      return true;
    });
  }

  public updatePropertyStatus(id: string, status: 'vacant' | 'occupied'): void {
    const vStatus: VacancyControlStatus = status === 'vacant' ? 'VACANT_NOW' : 'OCCUPIED';
    this.updateUnitVacancy(id, vStatus);
  }

  /**
   * Vacancy Control Core Method
   * Updates unit vacancy state, stores availability_confirmed_at & availability_updated_at timestamps,
   * sets verification authority, computes freshness category and search ranking multiplier,
   * and appends a structured entry to availability_history.
   */
  public updateUnitVacancy(
    id: string, 
    vacancyStatus: VacancyControlStatus, 
    options?: {
      confirmedBy?: string;
      availableDate?: string;
      notes?: string;
      actionType?: AvailabilityHistoryEntry['actionType'];
      previousStatus?: string;
    }
  ): LandlordPropertyUnit | undefined {
    const property = this.properties.find(p => p.id === id);
    if (!property) return undefined;

    const nowIso = new Date().toISOString();
    const confirmedBy = options?.confirmedBy || 'Ahmed Al-Mansoor (Authorized Property Manager)';

    let generalStatus: 'vacant' | 'occupied' = 'vacant';
    let availability: UnitAvailability = 'VACANT';
    let isLocked = property.isLockedByReservation;

    if (vacancyStatus === 'VACANT_NOW') {
      generalStatus = 'vacant';
      availability = 'VACANT';
      isLocked = false;
    } else if (vacancyStatus === 'AVAILABLE_SOON') {
      generalStatus = 'vacant';
      availability = 'AVAILABLE_SOON';
    } else if (vacancyStatus === 'RESERVED') {
      generalStatus = 'vacant';
      availability = 'RESERVED';
      isLocked = true;
    } else if (vacancyStatus === 'OCCUPIED') {
      generalStatus = 'occupied';
      availability = 'OCCUPIED';
      isLocked = false;
    } else if (vacancyStatus === 'OFF_MARKET') {
      generalStatus = 'occupied';
      availability = 'OFF_MARKET';
      isLocked = false;
    }

    const freshness = classifyVacancyFreshness(nowIso);
    const prevStatus = options?.previousStatus || property.availability_status || property.vacancyStatus || (property.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW');
    
    const actionType: AvailabilityHistoryEntry['actionType'] = 
      options?.actionType || 
      (vacancyStatus === 'VACANT_NOW' ? 'MANUAL_VACANT_NOW' :
       vacancyStatus === 'OCCUPIED' ? 'MARKED_OCCUPIED' :
       vacancyStatus === 'AVAILABLE_SOON' ? 'AVAILABLE_SOON_SET' :
       vacancyStatus === 'RESERVED' ? 'RESERVATION_COMPLETED' : 'OFF_MARKET_MAINTENANCE');

    const historyEntry: AvailabilityHistoryEntry = {
      id: `hist_${id}_${Date.now()}`,
      unitId: id,
      unitNumber: property.unitNumber,
      timestamp: nowIso,
      previousStatus: prevStatus,
      newStatus: vacancyStatus,
      category: freshness.category,
      confirmedBy,
      actionType,
      confidenceScore: freshness.confidenceScore,
      note: options?.notes || (
        vacancyStatus === 'VACANT_NOW' 
          ? 'Confirmed genuinely available for new tenant' 
          : vacancyStatus === 'AVAILABLE_SOON'
          ? `Expected readiness: ${options?.availableDate || property.availableDate || 'Upcoming'}`
          : vacancyStatus === 'OCCUPIED'
          ? 'Unit marked occupied'
          : vacancyStatus === 'RESERVED'
          ? 'Unit marked reserved'
          : 'Unit taken off market for maintenance'
      ),
    };

    const updated = this.properties.map(p => {
      if (p.id === id) {
        return {
          ...p,
          status: generalStatus,
          availability,
          vacancyStatus,
          availability_status: vacancyStatus,
          availability_confirmed_at: nowIso,
          availability_updated_at: nowIso,
          availability_confirmed_by: confirmedBy,
          freshnessCategory: freshness.category,
          rankingScore: freshness.confidenceScore * freshness.rankingMultiplier,
          availableDate: options?.availableDate || (vacancyStatus === 'VACANT_NOW' ? 'Immediate' : p.availableDate),
          unitNotes: options?.notes !== undefined ? options.notes : p.unitNotes,
          isLockedByReservation: isLocked,
          reservationHoldId: isLocked ? (p.reservationHoldId || `RM-RES-${Math.floor(10000 + Math.random() * 90000)}`) : undefined,
          staleNoticeDismissed: false,
          availability_history: [historyEntry, ...(p.availability_history || [])],
        };
      }
      return p;
    });

    this.saveProperties(updated);
    const resultUnit = updated.find(p => p.id === id);

    // Trigger smart property alerts when unit becomes VACANT_NOW (Scene 92)
    if (vacancyStatus === 'VACANT_NOW' && resultUnit) {
      const propForAlert: any = {
        id: resultUnit.id,
        title: resultUnit.title,
        unitNumber: resultUnit.unitNumber,
        address: resultUnit.address,
        neighborhood: resultUnit.estateNeighborhood || resultUnit.estateName || 'Westlands',
        city: resultUnit.townCity || 'Nairobi',
        rentMonthly: resultUnit.rentMonthly,
        bedrooms: resultUnit.bedrooms ?? 1,
        bathrooms: resultUnit.bathrooms ?? 1,
        propertyType: resultUnit.propertyType,
        status: 'vacant_now',
        availability_status: 'VACANT_NOW',
        images: resultUnit.images && resultUnit.images.length > 0 ? resultUnit.images : [resultUnit.image],
        amenities: resultUnit.amenities || ['Constant Water', 'Security', 'Wi-Fi'],
      };
      SavedSearchesDb.checkAndNotifyMatchingSearches(propForAlert);
    }

    return resultUnit;
  }

  /**
   * One-Tap Manager Reconfirmation:
   * Prompt: "Is Unit {unitNumber} still vacant?"
   * Buttons:
   *  - YES, STILL VACANT -> updates to VACANT_NOW with live freshness timestamp
   *  - NO, OCCUPIED -> updates to OCCUPIED with live freshness timestamp
   */
  public oneTapReconfirm(
    id: string, 
    isStillVacant: boolean, 
    confirmedBy?: string
  ): { success: boolean; message: string; unit?: LandlordPropertyUnit } {
    const property = this.properties.find(p => p.id === id);
    if (!property) return { success: false, message: 'Unit not found' };

    const manager = confirmedBy || 'Ahmed Al-Mansoor (Authorized Property Manager)';

    if (isStillVacant) {
      const updatedUnit = this.updateUnitVacancy(id, 'VACANT_NOW', {
        confirmedBy: manager,
        actionType: 'ONE_TAP_RECONFIRM',
        notes: `One-tap confirmed STILL VACANT by authorized manager. Real-time availability refreshed to LIVE.`,
      });
      return {
        success: true,
        message: `🟢 Unit ${property.unitNumber} confirmed STILL VACANT. Availability category refreshed to LIVE (Confidence: 100%).`,
        unit: updatedUnit,
      };
    } else {
      const updatedUnit = this.updateUnitVacancy(id, 'OCCUPIED', {
        confirmedBy: manager,
        actionType: 'MARKED_OCCUPIED',
        notes: `One-tap confirmed NO LONGER VACANT (OCCUPIED) by authorized manager.`,
      });
      return {
        success: true,
        message: `🔴 Unit ${property.unitNumber} marked OCCUPIED. Real-time availability synchronized across platform.`,
        unit: updatedUnit,
      };
    }
  }

  /**
   * Automatic availability update when a customer completes a reservation or rental move-in.
   * Tracks full audit history.
   */
  public completeReservation(
    idOrCode: string, 
    details?: { 
      hunterName?: string; 
      reservationCode?: string; 
      isMoveIn?: boolean;
    }
  ): LandlordPropertyUnit | undefined {
    const property = this.properties.find(
      p => p.id === idOrCode || p.unitNumber.toLowerCase() === idOrCode.toLowerCase() || p.id === `prop_${idOrCode}`
    ) || this.properties[0]; // fallback to first property if demo

    if (!property) return undefined;

    const nowIso = new Date().toISOString();
    const hunter = details?.hunterName || 'Maya Wanjiku';
    const code = details?.reservationCode || `RM-RES-${Math.floor(10000 + Math.random() * 90000)}`;
    const isMoveIn = !!details?.isMoveIn;

    const newStatus: VacancyControlStatus = isMoveIn ? 'OCCUPIED' : 'RESERVED';
    const actionType: AvailabilityHistoryEntry['actionType'] = isMoveIn ? 'RENTAL_MOVE_IN' : 'RESERVATION_COMPLETED';
    const note = isMoveIn 
      ? `Rental lease finalized. Keys/smartlock issued to ${hunter}. Unit status automatically updated to OCCUPIED.`
      : `Reservation successfully completed by ${hunter} (Hold Code: ${code}). Unit automatically locked.`;

    const historyEntry: AvailabilityHistoryEntry = {
      id: `hist_${property.id}_${Date.now()}`,
      unitId: property.id,
      unitNumber: property.unitNumber,
      timestamp: nowIso,
      previousStatus: property.availability_status || property.vacancyStatus || 'VACANT_NOW',
      newStatus,
      category: 'LIVE',
      confirmedBy: 'Roomee Automated Reservation Engine',
      actionType,
      confidenceScore: 100,
      note,
    };

    const updated = this.properties.map(p => {
      if (p.id === property.id) {
        return {
          ...p,
          status: isMoveIn ? ('occupied' as const) : ('vacant' as const),
          availability: (isMoveIn ? 'OCCUPIED' : 'RESERVED') as UnitAvailability,
          vacancyStatus: newStatus,
          availability_status: newStatus,
          availability_confirmed_at: nowIso,
          availability_updated_at: nowIso,
          availability_confirmed_by: 'Roomee Automated Reservation Engine',
          freshnessCategory: 'LIVE' as const,
          rankingScore: 100,
          isLockedByReservation: !isMoveIn,
          reservationHoldId: code,
          reservedBy: hunter,
          reservedAt: nowIso,
          tenantName: isMoveIn ? hunter : p.tenantName,
          availability_history: [historyEntry, ...(p.availability_history || [])],
        };
      }
      return p;
    });

    this.saveProperties(updated);
    return updated.find(p => p.id === property.id);
  }

  /**
   * Helper for demonstration / testing:
   * Sets a unit's availability confirmation to 76 hours ago so it becomes stale,
   * reducing its confidence/ranking and triggering the property manager reconfirmation prompt.
   */
  public simulateStaleUnit(id: string, hoursAgo: number = 76): LandlordPropertyUnit | undefined {
    const property = this.properties.find(p => p.id === id);
    if (!property) return undefined;

    const staleIso = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
    const staleFreshness = classifyVacancyFreshness(staleIso);

    const historyEntry: AvailabilityHistoryEntry = {
      id: `hist_${id}_${Date.now()}`,
      unitId: id,
      unitNumber: property.unitNumber,
      timestamp: staleIso,
      previousStatus: property.availability_status || 'VACANT_NOW',
      newStatus: 'VACANT_NOW',
      category: 'Stale',
      confirmedBy: 'Simulated Historical Record',
      actionType: 'MANUAL_VACANT_NOW',
      confidenceScore: 15,
      note: `Simulated vacancy confirmation aged to ${hoursAgo} hours ago to test stale threshold & ranking reduction.`,
    };

    const updated = this.properties.map(p => {
      if (p.id === id) {
        return {
          ...p,
          status: 'vacant' as const,
          availability: 'VACANT' as UnitAvailability,
          vacancyStatus: 'VACANT_NOW' as VacancyControlStatus,
          availability_status: 'VACANT_NOW' as VacancyControlStatus,
          availability_confirmed_at: staleIso,
          availability_updated_at: staleIso,
          freshnessCategory: 'Stale' as const,
          rankingScore: staleFreshness.confidenceScore * staleFreshness.rankingMultiplier,
          staleNoticeDismissed: false,
          availability_history: [historyEntry, ...(p.availability_history || [])],
        };
      }
      return p;
    });

    this.saveProperties(updated);
    return updated.find(p => p.id === id);
  }

  /**
   * Reconfirm that a unit is genuinely vacant for a new tenant right now.
   * Updates availability_confirmed_at & availability_updated_at to current timestamp.
   */
  public reconfirmUnitVacancy(id: string, confirmedBy?: string): LandlordPropertyUnit | undefined {
    return this.updateUnitVacancy(id, 'VACANT_NOW', { 
      confirmedBy: confirmedBy || 'Ahmed Al-Mansoor (Authorized Property Manager)',
      actionType: 'ONE_TAP_RECONFIRM',
      notes: 'Vacancy reconfirmed by authorized property manager.',
    });
  }

  /**
   * Reconfirms all stale vacant units in batch.
   */
  public reconfirmAllStaleVacancies(confirmedBy?: string): number {
    const nowIso = new Date().toISOString();
    const manager = confirmedBy || 'Ahmed Al-Mansoor (Authorized Property Manager)';
    let count = 0;

    const updated = this.properties.map(p => {
      const isVacant = p.vacancyStatus === 'VACANT_NOW' || (p.status === 'vacant' && p.vacancyStatus !== 'OCCUPIED' && p.vacancyStatus !== 'OFF_MARKET');
      const confirmedTime = p.availability_confirmed_at || p.availability_updated_at;
      const isStale = !confirmedTime || (Date.now() - new Date(confirmedTime).getTime()) >= 48 * 3600 * 1000;

      if (isVacant && isStale) {
        count++;
        const historyEntry: AvailabilityHistoryEntry = {
          id: `hist_${p.id}_${Date.now()}_${count}`,
          unitId: p.id,
          unitNumber: p.unitNumber,
          timestamp: nowIso,
          previousStatus: p.availability_status || 'VACANT_NOW',
          newStatus: 'VACANT_NOW',
          category: 'LIVE',
          confirmedBy: manager,
          actionType: 'ONE_TAP_RECONFIRM',
          confidenceScore: 100,
          note: `Batch reconfirmation: Verified still vacant & ready for inspection.`,
        };

        return {
          ...p,
          status: 'vacant' as const,
          availability: 'VACANT' as UnitAvailability,
          vacancyStatus: 'VACANT_NOW' as VacancyControlStatus,
          availability_status: 'VACANT_NOW' as VacancyControlStatus,
          availability_confirmed_at: nowIso,
          availability_updated_at: nowIso,
          availability_confirmed_by: manager,
          freshnessCategory: 'LIVE' as const,
          rankingScore: 125, // 100 * 1.25
          staleNoticeDismissed: false,
          availability_history: [historyEntry, ...(p.availability_history || [])],
        };
      }
      return p;
    });

    if (count > 0) {
      this.saveProperties(updated);
    }
    return count;
  }

  public getStaleVacancies(): LandlordPropertyUnit[] {
    return this.properties.filter(p => {
      const isVacant = p.vacancyStatus === 'VACANT_NOW' || (p.status === 'vacant' && p.vacancyStatus !== 'OCCUPIED' && p.vacancyStatus !== 'OFF_MARKET');
      if (!isVacant) return false;
      const confirmedTime = p.availability_confirmed_at || p.availability_updated_at;
      if (!confirmedTime) return true;
      const hoursAgo = (Date.now() - new Date(confirmedTime).getTime()) / (3600 * 1000);
      return hoursAgo >= 48;
    });
  }

  public getNeedsConfirmationVacancies(): LandlordPropertyUnit[] {
    return this.properties.filter(p => {
      const isVacant = p.vacancyStatus === 'VACANT_NOW' || (p.status === 'vacant' && p.vacancyStatus !== 'OCCUPIED' && p.vacancyStatus !== 'OFF_MARKET');
      if (!isVacant) return false;
      const confirmedTime = p.availability_confirmed_at || p.availability_updated_at;
      if (!confirmedTime) return true;
      const hoursAgo = (Date.now() - new Date(confirmedTime).getTime()) / (3600 * 1000);
      return hoursAgo >= 24; // Needs Confirmation (24-48h) or Stale (>48h)
    });
  }

  public getStaleVacanciesCount(): number {
    return this.getStaleVacancies().length;
  }

  public getAvailabilityHistory(unitId: string): AvailabilityHistoryEntry[] {
    const property = this.properties.find(p => p.id === unitId);
    return property?.availability_history || [];
  }

  public deleteProperty(id: string): void {
    const updated = this.properties.filter((p) => p.id !== id);
    this.saveProperties(updated);
  }

  public updatePropertyVideo(propertyId: string, video: PropertyVideoMedia | undefined): LandlordPropertyUnit | undefined {
    let updatedProperty: LandlordPropertyUnit | undefined;
    this.properties = this.properties.map((p) => {
      if (p.id === propertyId) {
        updatedProperty = {
          ...p,
          video,
          videoUrl: video?.url,
          videoThumbnail: video?.thumbnailUrl,
          hasVideoTour: !!video,
          updatedAt: new Date().toISOString(),
        };
        return updatedProperty;
      }
      return p;
    });
    this.saveProperties(this.properties);
    return updatedProperty;
  }

  public addViewing(viewing: Omit<LandlordViewing, 'id'>): LandlordViewing {
    const newViewing: LandlordViewing = {
      ...viewing,
      id: `vw_${Date.now()}`,
    };
    const updated = [newViewing, ...this.viewings];
    this.saveViewings(updated);
    return newViewing;
  }

  public sendMessage(threadId: string, text: string): void {
    const updated = this.messages.map((thread) => {
      if (thread.id === threadId) {
        return {
          ...thread,
          lastMessage: text,
          timestamp: 'Just now',
          messages: [
            ...thread.messages,
            {
              id: `msg_${Date.now()}`,
              text,
              sender: 'user' as const,
              timestamp: 'Just now',
            },
          ],
        };
      }
      return thread;
    });
    this.saveMessages(updated);
  }

  public setAdminVerificationStatus(status: LandlordAccountStatus, options?: { rejectionReason?: string; adminNotes?: string; verifiedBy?: string }): LandlordProfile {
    const isVerified = status === 'VERIFIED';
    const updated: LandlordProfile = {
      ...this.profile,
      status,
      verification: {
        ...this.profile.verification,
        isBadgeGranted: isVerified,
        badgeCertificateId: isVerified ? (this.profile.verification.badgeCertificateId || 'VL-2026-92814') : undefined,
        verifiedAt: isVerified ? new Date().toISOString() : undefined,
        verifiedBy: options?.verifiedBy || (isVerified ? 'Roomee Trust & Safety Admin' : undefined),
        rejectionReason: status === 'REJECTED' ? (options?.rejectionReason || 'Uploaded ID document was blurry.') : undefined,
        adminNotes: options?.adminNotes,
        lastReviewedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public updatePersonal(personal: LandlordProfile['personal']): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      personal,
      contact: {
        ...this.profile.contact,
        primaryPhone: this.profile.contact.primaryPhone || personal.phone,
        email: this.profile.contact.email || personal.email,
      },
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public updateIdentity(identity: LandlordProfile['identity']): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      identity,
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public updateContact(contact: LandlordProfile['contact']): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      contact,
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public updatePropertyAuthority(propertyAuthority: LandlordProfile['propertyAuthority']): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      propertyAuthority,
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public updatePayout(payout: LandlordProfile['payout']): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      payout,
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public updateLegalAcceptance(legalAcceptance: LandlordProfile['legalAcceptance']): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      legalAcceptance,
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public setStep(step: number): LandlordProfile {
    const updated: LandlordProfile = {
      ...this.profile,
      currentStep: step,
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(updated);
    return updated;
  }

  public fillSampleData(): LandlordProfile {
    const preservedStatus =
      this.profile.status === 'VERIFIED' ? 'VERIFIED' : 'INCOMPLETE';
    const preservedBadge =
      preservedStatus === 'VERIFIED' && Boolean(this.profile.verification?.isBadgeGranted);
    this.profile = {
      ...AHMED_LANDLORD_PROFILE,
      id: this.profile.id || AHMED_LANDLORD_PROFILE.id,
      status: preservedStatus,
      currentStep: 6,
      personal: {
        ...AHMED_LANDLORD_PROFILE.personal,
        firstName: this.profile.personal.firstName || AHMED_LANDLORD_PROFILE.personal.firstName,
        lastName: this.profile.personal.lastName || AHMED_LANDLORD_PROFILE.personal.lastName,
        phone: this.profile.personal.phone || AHMED_LANDLORD_PROFILE.personal.phone,
        email: this.profile.personal.email || AHMED_LANDLORD_PROFILE.personal.email,
      },
      contact: {
        ...AHMED_LANDLORD_PROFILE.contact,
        primaryPhone: this.profile.personal.phone || AHMED_LANDLORD_PROFILE.contact.primaryPhone,
        email: this.profile.personal.email || AHMED_LANDLORD_PROFILE.contact.email,
      },
      verification: preservedBadge
        ? this.profile.verification
        : { isBadgeGranted: false },
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(this.profile);
    return this.profile;
  }

  public submitForVerification(): LandlordProfile {
    const sanitized = this.sanitizeProfileForStorage({
      ...this.profile,
      status: 'PENDING_VERIFICATION',
      legalAcceptance: {
        ...this.profile.legalAcceptance,
        acceptedAt: new Date().toISOString(),
      },
      verification: {
        ...this.profile.verification,
        isBadgeGranted: false,
      },
      updatedAt: new Date().toISOString(),
    });
    this.saveProfile(sanitized);
    return sanitized;
  }

  public resetOnboarding(): LandlordProfile {
    const fresh: LandlordProfile = {
      ...AHMED_LANDLORD_PROFILE,
      status: 'INCOMPLETE',
      currentStep: 1,
      personal: { firstName: '', middleName: '', lastName: '', phone: '', email: '' },
      identity: { idType: 'National ID', idNumber: '', frontIdUrl: '', backIdUrl: '', selfieUrl: '', selfieVerified: false },
      verification: { isBadgeGranted: false },
      updatedAt: new Date().toISOString(),
    };
    this.saveProfile(fresh);
    return fresh;
  }

  public resetToSample(): void {
    this.profile = { ...AHMED_LANDLORD_PROFILE };
    this.properties = [...INITIAL_LANDLORD_PROPERTIES];
    this.viewings = [...INITIAL_LANDLORD_VIEWINGS];
    this.messages = [...INITIAL_LANDLORD_MESSAGES];
    this.hostAssignments = [...INITIAL_PROPERTY_HOST_ASSIGNMENTS];
    this.viewingSettings = { '*': { ...DEFAULT_VIEWING_SETTINGS } };
    this.verifications = { ...INITIAL_PROPERTY_VERIFICATIONS };
    this.saveProfile(this.profile);
    this.saveProperties(this.properties);
    this.saveViewings(this.viewings);
    this.saveMessages(this.messages);
    this.saveHostAssignments(this.hostAssignments);
    this.saveAllViewingSettings(this.viewingSettings);
    this.saveAllVerifications(this.verifications);
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  private notify() {
    listeners.forEach((fn) => {
      try {
        fn(this.profile);
      } catch (err) {
        console.error('Error in landlordDb listener', err);
      }
    });
  }
}

export const LandlordDb = new LandlordDatabase();
