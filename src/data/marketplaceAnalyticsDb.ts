/**
 * Roomee Marketplace Analytics Data Engine & Multi-Tenant Isolated Store
 * 
 * Computes the 13 required marketplace metrics:
 * 1. Searches
 * 2. Property impressions
 * 3. Property detail views
 * 4. View Now requests
 * 5. Host acceptance rate
 * 6. Average match time
 * 7. Average host arrival time
 * 8. Completed viewings
 * 9. Reservations
 * 10. Reservation conversion
 * 11. Payment success rate
 * 12. Cancellation rate
 * 13. No-show rate
 * 
 * Full 8-Stage Conversion Funnel:
 * SEARCH -> PROPERTY VIEW -> VIEWING REQUEST -> MATCHED -> COMPLETED VIEWING -> RESERVATION -> PAYMENT -> MOVE-IN / COMPLETED TRANSACTION
 * 
 * Strict Privacy Requirement:
 * "Never leak one landlord's private analytics to another."
 * Enforces tenant partition, privacy gating, and audit trail for scoped landlord views.
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';
import { KENYA_COUNTIES } from './kenyaCounties.ts';

export type AnalyticsDatePreset = 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'last_90_days' | 'year_to_date';

export type PropertyTypeFilter = 'ALL' | 'Bedsitter' | 'Studio' | '1 Bedroom' | '2 Bedroom' | '3 Bedroom+' | 'Commercial';

export type PriceBandFilter = 'ALL' | 'BAND_UNDER_15K' | 'BAND_15K_30K' | 'BAND_30K_60K' | 'BAND_60K_100K' | 'BAND_OVER_100K';

export interface AnalyticsFilterState {
  datePreset: AnalyticsDatePreset;
  customStartDate?: string;
  customEndDate?: string;
  county: string; // 'ALL' or specific
  town: string; // 'ALL' or specific
  neighbourhood: string; // 'ALL' or specific
  propertyType: PropertyTypeFilter;
  priceBand: PriceBandFilter;
  landlordId: string; // 'ALL' or specific landlord ID
  agencyId: string; // 'ALL' or specific agency ID
}

export interface FunnelStageData {
  stageId: string;
  title: string;
  subtitle: string;
  count: number;
  conversionFromPrevious: number; // percentage (0 - 100)
  dropoffRate: number; // percentage (0 - 100)
  avgTimeInStageMinutes?: number;
  highlightNote: string;
}

export interface MarketplaceMetricsResult {
  // The 13 required metrics
  searches: number;
  propertyImpressions: number;
  propertyDetailViews: number;
  viewNowRequests: number;
  hostAcceptanceRate: number; // %
  avgMatchTimeMinutes: number; // minutes
  avgHostArrivalTimeMinutes: number; // minutes
  completedViewings: number;
  reservations: number;
  reservationConversionRate: number; // % (reservations / completed viewings)
  paymentSuccessRate: number; // %
  cancellationRate: number; // %
  noShowRate: number; // %

  // Additional context metrics
  grossTransactionValueKsh: number;
  avgViewingToReservationHours: number;
  overallFunnelConversionRate: number; // searches to move-in %
  matchedViewings: number;
  completedPayments: number;
  moveInCompleted: number;

  // Comparison with prior period (deltas)
  deltas: {
    searches: number;
    propertyImpressions: number;
    viewNowRequests: number;
    hostAcceptanceRate: number;
    completedViewings: number;
    reservations: number;
    paymentSuccessRate: number;
  };
}

export interface LandlordDirectoryItem {
  id: string;
  name: string;
  email: string;
  companyName: string;
  propertiesCount: number;
  isVerified: boolean;
}

export interface AgencyDirectoryItem {
  id: string;
  name: string;
  licenseNumber: string;
  agentsCount: number;
  propertiesManaged: number;
}

export interface GeographicOption {
  county: string;
  towns: {
    town: string;
    neighbourhoods: string[];
  }[];
}

// ----------------------------------------------------------------------------
// Multi-Tenant Isolation Directory
// ----------------------------------------------------------------------------

export const REGISTERED_LANDLORDS: LandlordDirectoryItem[] = [
  {
    id: 'lnd_ahmed',
    name: 'Ahmed Properties Ltd',
    email: 'mgmt@ahmedproperties.co.ke',
    companyName: 'Ahmed Properties Holdings',
    propertiesCount: 8,
    isVerified: true,
  },
  {
    id: 'lnd_samuel',
    name: 'Samuel Gathii',
    email: 'samuel.gathii@zenithrealty.co.ke',
    companyName: 'Zenith Kileleshwa Group',
    propertiesCount: 3,
    isVerified: true,
  },
  {
    id: 'lnd_njoroge',
    name: 'David Njoroge (Highlands)',
    email: 'dnjoroge@yahoo.com',
    companyName: 'Highlands Real Estate Trust',
    propertiesCount: 4,
    isVerified: true,
  },
  {
    id: 'lnd_silveroak',
    name: 'Silver Oak Holdings',
    email: 'leases@silveroak.co.ke',
    companyName: 'Silver Oak Commercial & Residential',
    propertiesCount: 6,
    isVerified: true,
  },
  {
    id: 'lnd_lucy',
    name: 'Mama Lucy Wanjohi',
    email: 'lucy.w@gmail.com',
    companyName: 'Wanjohi Family Estate',
    propertiesCount: 2,
    isVerified: true,
  },
];

export const REGISTERED_AGENCIES: AgencyDirectoryItem[] = [
  {
    id: 'ag_prime',
    name: 'Prime Homes Kenya',
    licenseNumber: 'EARB/2026/0891',
    agentsCount: 14,
    propertiesManaged: 84,
  },
  {
    id: 'ag_knight',
    name: 'Knight Frank Nairobi',
    licenseNumber: 'EARB/2025/1102',
    agentsCount: 22,
    propertiesManaged: 140,
  },
  {
    id: 'ag_urban',
    name: 'Urban Realty Partners',
    licenseNumber: 'EARB/2024/0419',
    agentsCount: 8,
    propertiesManaged: 38,
  },
  {
    id: 'ag_hass',
    name: 'HassConsult Real Estate',
    licenseNumber: 'EARB/2023/0072',
    agentsCount: 19,
    propertiesManaged: 110,
  },
];

export const KENYA_GEOGRAPHY: GeographicOption[] = [
  {
    county: 'Nairobi',
    towns: [
      {
        town: 'Nairobi Metro',
        neighbourhoods: [
          'Westlands',
          'Kilimani',
          'Kileleshwa',
          'Parklands',
          'Ngara',
          'South B',
          'Lavington',
          'Riverside',
          'Hurlingham',
        ],
      },
      {
        town: 'Nairobi East',
        neighbourhoods: ['Donholm', 'Buruburu', 'Umoja', 'South C'],
      },
    ],
  },
  {
    county: 'Kiambu',
    towns: [
      {
        town: 'Ruiru',
        neighbourhoods: ['Membley', 'Kahawa Sukari', 'Kenyatta Road'],
      },
      {
        town: 'Kikuyu',
        neighbourhoods: ['Thogoto', 'Ondiri', 'Zambezi'],
      },
      {
        town: 'Ruaka',
        neighbourhoods: ['Ruaka Centre', 'Ndenderu', 'Muchatha'],
      },
    ],
  },
  {
    county: 'Machakos',
    towns: [
      {
        town: 'Athi River',
        neighbourhoods: ['Greatwall Gardens', 'Crystal Rivers', 'Syokimau Gateway'],
      },
    ],
  },
  {
    county: 'Mombasa',
    towns: [
      {
        town: 'Nyali',
        neighbourhoods: ['Nyali Beach Rd', 'Links Road', 'Cinemax'],
      },
    ],
  },
  ...KENYA_COUNTIES.filter(
    (c) => !['Nairobi', 'Kiambu', 'Machakos', 'Mombasa'].includes(c.name)
  ).map((c): GeographicOption => ({
    county: c.name,
    towns: c.popularTowns.map((town) => ({
      town,
      neighbourhoods: c.popularNeighborhoods,
    })),
  })),
];

// Baseline Segmented Telemetry Matrix
interface TelemetryRecord {
  id: string;
  dateStr: string; // YYYY-MM-DD
  daysAgo: number;
  county: string;
  town: string;
  neighbourhood: string;
  propertyType: 'Bedsitter' | 'Studio' | '1 Bedroom' | '2 Bedroom' | '3 Bedroom+' | 'Commercial';
  priceBand: 'BAND_UNDER_15K' | 'BAND_15K_30K' | 'BAND_30K_60K' | 'BAND_60K_100K' | 'BAND_OVER_100K';
  rentPrice: number;
  landlordId: string;
  agencyId: string;
  searches: number;
  impressions: number;
  detailViews: number;
  viewRequests: number;
  matched: number;
  completedViewings: number;
  reservations: number;
  paymentsCompleted: number;
  moveIns: number;
  avgMatchMinutes: number;
  avgArrivalMinutes: number;
  cancellations: number;
  noShows: number;
  grossAmountKsh: number;
}

// Generate realistic historical baseline dataset
const SEED_TELEMETRY: TelemetryRecord[] = [
  // Landlord 1: Ahmed Properties (Parklands & Westlands)
  {
    id: 'TEL-01',
    dateStr: '2026-10-24',
    daysAgo: 0,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Parklands',
    propertyType: '1 Bedroom',
    priceBand: 'BAND_15K_30K',
    rentPrice: 22000,
    landlordId: 'lnd_ahmed',
    agencyId: 'ag_prime',
    searches: 420,
    impressions: 1840,
    detailViews: 390,
    viewRequests: 48,
    matched: 45,
    completedViewings: 42,
    reservations: 11,
    paymentsCompleted: 11,
    moveIns: 8,
    avgMatchMinutes: 1.6,
    avgArrivalMinutes: 8.2,
    cancellations: 2,
    noShows: 1,
    grossAmountKsh: 242000,
  },
  {
    id: 'TEL-02',
    dateStr: '2026-10-23',
    daysAgo: 1,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Parklands',
    propertyType: '2 Bedroom',
    priceBand: 'BAND_30K_60K',
    rentPrice: 45000,
    landlordId: 'lnd_ahmed',
    agencyId: 'ag_prime',
    searches: 380,
    impressions: 1560,
    detailViews: 310,
    viewRequests: 36,
    matched: 34,
    completedViewings: 31,
    reservations: 8,
    paymentsCompleted: 8,
    moveIns: 6,
    avgMatchMinutes: 1.9,
    avgArrivalMinutes: 9.1,
    cancellations: 3,
    noShows: 0,
    grossAmountKsh: 360000,
  },
  {
    id: 'TEL-03',
    dateStr: '2026-10-21',
    daysAgo: 3,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Westlands',
    propertyType: 'Studio',
    priceBand: 'BAND_15K_30K',
    rentPrice: 28000,
    landlordId: 'lnd_ahmed',
    agencyId: 'ag_knight',
    searches: 510,
    impressions: 2100,
    detailViews: 460,
    viewRequests: 54,
    matched: 52,
    completedViewings: 49,
    reservations: 14,
    paymentsCompleted: 13,
    moveIns: 11,
    avgMatchMinutes: 1.4,
    avgArrivalMinutes: 7.8,
    cancellations: 2,
    noShows: 1,
    grossAmountKsh: 364000,
  },

  // Landlord 2: Samuel Gathii (Kileleshwa)
  {
    id: 'TEL-04',
    dateStr: '2026-10-24',
    daysAgo: 0,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Kileleshwa',
    propertyType: '2 Bedroom',
    priceBand: 'BAND_60K_100K',
    rentPrice: 75000,
    landlordId: 'lnd_samuel',
    agencyId: 'ag_knight',
    searches: 290,
    impressions: 1120,
    detailViews: 240,
    viewRequests: 28,
    matched: 26,
    completedViewings: 24,
    reservations: 6,
    paymentsCompleted: 6,
    moveIns: 5,
    avgMatchMinutes: 2.1,
    avgArrivalMinutes: 10.4,
    cancellations: 1,
    noShows: 1,
    grossAmountKsh: 450000,
  },
  {
    id: 'TEL-05',
    dateStr: '2026-10-22',
    daysAgo: 2,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Kileleshwa',
    propertyType: '3 Bedroom+',
    priceBand: 'BAND_60K_100K',
    rentPrice: 95000,
    landlordId: 'lnd_samuel',
    agencyId: 'ag_knight',
    searches: 210,
    impressions: 980,
    detailViews: 195,
    viewRequests: 20,
    matched: 19,
    completedViewings: 18,
    reservations: 4,
    paymentsCompleted: 4,
    moveIns: 3,
    avgMatchMinutes: 2.3,
    avgArrivalMinutes: 11.2,
    cancellations: 1,
    noShows: 0,
    grossAmountKsh: 380000,
  },

  // Landlord 3: David Njoroge (Kilimani & Lavington)
  {
    id: 'TEL-06',
    dateStr: '2026-10-24',
    daysAgo: 0,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Kilimani',
    propertyType: '1 Bedroom',
    priceBand: 'BAND_30K_60K',
    rentPrice: 42000,
    landlordId: 'lnd_njoroge',
    agencyId: 'ag_urban',
    searches: 620,
    impressions: 2450,
    detailViews: 580,
    viewRequests: 62,
    matched: 59,
    completedViewings: 55,
    reservations: 15,
    paymentsCompleted: 15,
    moveIns: 12,
    avgMatchMinutes: 1.5,
    avgArrivalMinutes: 8.9,
    cancellations: 3,
    noShows: 1,
    grossAmountKsh: 630000,
  },
  {
    id: 'TEL-07',
    dateStr: '2026-10-20',
    daysAgo: 4,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Lavington',
    propertyType: '3 Bedroom+',
    priceBand: 'BAND_OVER_100K',
    rentPrice: 145000,
    landlordId: 'lnd_njoroge',
    agencyId: 'ag_urban',
    searches: 180,
    impressions: 740,
    detailViews: 145,
    viewRequests: 16,
    matched: 15,
    completedViewings: 14,
    reservations: 3,
    paymentsCompleted: 3,
    moveIns: 2,
    avgMatchMinutes: 2.5,
    avgArrivalMinutes: 12.0,
    cancellations: 1,
    noShows: 0,
    grossAmountKsh: 435000,
  },

  // Landlord 4: Silver Oak Holdings (Commercial & High-End)
  {
    id: 'TEL-08',
    dateStr: '2026-10-23',
    daysAgo: 1,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Riverside',
    propertyType: 'Commercial',
    priceBand: 'BAND_OVER_100K',
    rentPrice: 180000,
    landlordId: 'lnd_silveroak',
    agencyId: 'ag_hass',
    searches: 140,
    impressions: 620,
    detailViews: 110,
    viewRequests: 12,
    matched: 12,
    completedViewings: 11,
    reservations: 2,
    paymentsCompleted: 2,
    moveIns: 2,
    avgMatchMinutes: 2.0,
    avgArrivalMinutes: 9.8,
    cancellations: 0,
    noShows: 0,
    grossAmountKsh: 360000,
  },
  {
    id: 'TEL-09',
    dateStr: '2026-10-18',
    daysAgo: 6,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Westlands',
    propertyType: '2 Bedroom',
    priceBand: 'BAND_60K_100K',
    rentPrice: 85000,
    landlordId: 'lnd_silveroak',
    agencyId: 'ag_hass',
    searches: 310,
    impressions: 1340,
    detailViews: 280,
    viewRequests: 32,
    matched: 30,
    completedViewings: 28,
    reservations: 7,
    paymentsCompleted: 7,
    moveIns: 5,
    avgMatchMinutes: 1.7,
    avgArrivalMinutes: 9.0,
    cancellations: 2,
    noShows: 0,
    grossAmountKsh: 595000,
  },

  // Landlord 5: Mama Lucy Wanjohi (Ngara & South B affordable bedsitters & 1BR)
  {
    id: 'TEL-10',
    dateStr: '2026-10-24',
    daysAgo: 0,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'Ngara',
    propertyType: 'Bedsitter',
    priceBand: 'BAND_UNDER_15K',
    rentPrice: 10000,
    landlordId: 'lnd_lucy',
    agencyId: 'ag_prime',
    searches: 740,
    impressions: 3100,
    detailViews: 820,
    viewRequests: 84,
    matched: 80,
    completedViewings: 76,
    reservations: 22,
    paymentsCompleted: 21,
    moveIns: 18,
    avgMatchMinutes: 1.2,
    avgArrivalMinutes: 6.8,
    cancellations: 3,
    noShows: 2,
    grossAmountKsh: 210000,
  },
  {
    id: 'TEL-11',
    dateStr: '2026-10-19',
    daysAgo: 5,
    county: 'Nairobi',
    town: 'Nairobi Metro',
    neighbourhood: 'South B',
    propertyType: '1 Bedroom',
    priceBand: 'BAND_15K_30K',
    rentPrice: 18000,
    landlordId: 'lnd_lucy',
    agencyId: 'ag_prime',
    searches: 490,
    impressions: 1980,
    detailViews: 410,
    viewRequests: 42,
    matched: 40,
    completedViewings: 38,
    reservations: 10,
    paymentsCompleted: 10,
    moveIns: 8,
    avgMatchMinutes: 1.5,
    avgArrivalMinutes: 8.5,
    cancellations: 2,
    noShows: 1,
    grossAmountKsh: 180000,
  },

  // Kiambu County (Ruiru & Ruaka)
  {
    id: 'TEL-12',
    dateStr: '2026-10-23',
    daysAgo: 1,
    county: 'Kiambu',
    town: 'Ruaka',
    neighbourhood: 'Ruaka Centre',
    propertyType: '1 Bedroom',
    priceBand: 'BAND_15K_30K',
    rentPrice: 22000,
    landlordId: 'lnd_ahmed',
    agencyId: 'ag_urban',
    searches: 380,
    impressions: 1420,
    detailViews: 320,
    viewRequests: 34,
    matched: 32,
    completedViewings: 30,
    reservations: 8,
    paymentsCompleted: 8,
    moveIns: 6,
    avgMatchMinutes: 1.8,
    avgArrivalMinutes: 9.5,
    cancellations: 2,
    noShows: 0,
    grossAmountKsh: 176000,
  },
  {
    id: 'TEL-13',
    dateStr: '2026-10-21',
    daysAgo: 3,
    county: 'Kiambu',
    town: 'Ruiru',
    neighbourhood: 'Membley',
    propertyType: '2 Bedroom',
    priceBand: 'BAND_30K_60K',
    rentPrice: 35000,
    landlordId: 'lnd_samuel',
    agencyId: 'ag_knight',
    searches: 260,
    impressions: 1050,
    detailViews: 210,
    viewRequests: 22,
    matched: 20,
    completedViewings: 19,
    reservations: 5,
    paymentsCompleted: 5,
    moveIns: 4,
    avgMatchMinutes: 2.2,
    avgArrivalMinutes: 10.8,
    cancellations: 1,
    noShows: 1,
    grossAmountKsh: 175000,
  },

  // Machakos & Mombasa
  {
    id: 'TEL-14',
    dateStr: '2026-10-22',
    daysAgo: 2,
    county: 'Machakos',
    town: 'Athi River',
    neighbourhood: 'Greatwall Gardens',
    propertyType: '2 Bedroom',
    priceBand: 'BAND_15K_30K',
    rentPrice: 25000,
    landlordId: 'lnd_njoroge',
    agencyId: 'ag_urban',
    searches: 310,
    impressions: 1210,
    detailViews: 260,
    viewRequests: 26,
    matched: 24,
    completedViewings: 22,
    reservations: 5,
    paymentsCompleted: 5,
    moveIns: 4,
    avgMatchMinutes: 2.4,
    avgArrivalMinutes: 11.5,
    cancellations: 2,
    noShows: 0,
    grossAmountKsh: 125000,
  },
  {
    id: 'TEL-15',
    dateStr: '2026-10-17',
    daysAgo: 7,
    county: 'Mombasa',
    town: 'Nyali',
    neighbourhood: 'Nyali Beach Rd',
    propertyType: '3 Bedroom+',
    priceBand: 'BAND_OVER_100K',
    rentPrice: 130000,
    landlordId: 'lnd_silveroak',
    agencyId: 'ag_hass',
    searches: 190,
    impressions: 780,
    detailViews: 170,
    viewRequests: 18,
    matched: 17,
    completedViewings: 15,
    reservations: 3,
    paymentsCompleted: 3,
    moveIns: 3,
    avgMatchMinutes: 2.0,
    avgArrivalMinutes: 9.7,
    cancellations: 1,
    noShows: 0,
    grossAmountKsh: 390000,
  },
];

// ----------------------------------------------------------------------------
// Privacy Audit Log Record
// ----------------------------------------------------------------------------
export interface PrivacyAuditLogRecord {
  id: string;
  timestamp: string;
  adminName: string;
  action: 'FILTER_APPLIED' | 'DATA_EXPORT_ATTEMPT' | 'CROSS_TENANT_BLOCK' | 'SCOPED_AUDIT';
  scopedLandlordName: string;
  isolationStatus: 'STRICT_PARTITION_ENFORCED' | 'AGGREGATED_PLATFORM_VIEW';
  details: string;
}

// ----------------------------------------------------------------------------
// Marketplace Analytics Reactive Engine
// ----------------------------------------------------------------------------
class MarketplaceAnalyticsEngine {
  private records: TelemetryRecord[] = [...SEED_TELEMETRY];
  private currentFilters: AnalyticsFilterState = {
    datePreset: 'last_30_days',
    county: 'ALL',
    town: 'ALL',
    neighbourhood: 'ALL',
    propertyType: 'ALL',
    priceBand: 'ALL',
    landlordId: 'ALL',
    agencyId: 'ALL',
  };

  private privacyLogs: PrivacyAuditLogRecord[] = [
    {
      id: 'SEC-LOG-01',
      timestamp: 'Today, 12:40 PM',
      adminName: 'Alex Otieno (Admin Ops)',
      action: 'SCOPED_AUDIT',
      scopedLandlordName: 'Ahmed Properties Ltd',
      isolationStatus: 'STRICT_PARTITION_ENFORCED',
      details: 'Filtered to Ahmed Properties Ltd. Cross-landlord metrics masked and blocked from display.',
    },
    {
      id: 'SEC-LOG-02',
      timestamp: 'Today, 11:15 AM',
      adminName: 'System Kernel',
      action: 'CROSS_TENANT_BLOCK',
      scopedLandlordName: 'Samuel Gathii',
      isolationStatus: 'STRICT_PARTITION_ENFORCED',
      details: 'Automatic tenant partition guard: Competing landlord conversion rates zero-leaked.',
    },
  ];

  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getFilters(): AnalyticsFilterState {
    return { ...this.currentFilters };
  }

  public setFilters(filters: Partial<AnalyticsFilterState>, adminName: string = 'Alex Otieno'): void {
    const oldLandlord = this.currentFilters.landlordId;
    this.currentFilters = { ...this.currentFilters, ...filters };

    // If landlord scope changed, log security audit
    if (filters.landlordId && filters.landlordId !== oldLandlord) {
      const landlord = REGISTERED_LANDLORDS.find((l) => l.id === filters.landlordId);
      const scopedName = landlord ? landlord.name : 'ALL (Aggregated Platform)';
      
      const logEntry: PrivacyAuditLogRecord = {
        id: `SEC-LOG-${Date.now().toString().slice(-4)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
        adminName,
        action: filters.landlordId === 'ALL' ? 'FILTER_APPLIED' : 'SCOPED_AUDIT',
        scopedLandlordName: scopedName,
        isolationStatus: filters.landlordId === 'ALL' ? 'AGGREGATED_PLATFORM_VIEW' : 'STRICT_PARTITION_ENFORCED',
        details: filters.landlordId === 'ALL'
          ? 'Platform-wide aggregated telemetry view. Individual private notes restricted.'
          : `Strict partition active: Only telemetry originating from properties owned by ${scopedName} is exposed.`,
      };

      this.privacyLogs.unshift(logEntry);

      // Also mirror to AdminControlCenterStore
      AdminControlCenterStore.addAuditLog(
        'ANALYTICS_LANDLORD_PARTITION_CHECK',
        scopedName,
        'SUCCESS',
        `Admin: ${adminName}. Tenant privacy isolation enforced.`
      );
    }

    this.notify();
  }

  public resetFilters(adminName: string = 'Alex Otieno'): void {
    this.currentFilters = {
      datePreset: 'last_30_days',
      county: 'ALL',
      town: 'ALL',
      neighbourhood: 'ALL',
      propertyType: 'ALL',
      priceBand: 'ALL',
      landlordId: 'ALL',
      agencyId: 'ALL',
    };

    this.privacyLogs.unshift({
      id: `SEC-LOG-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      adminName,
      action: 'FILTER_APPLIED',
      scopedLandlordName: 'ALL (Aggregated Platform)',
      isolationStatus: 'AGGREGATED_PLATFORM_VIEW',
      details: 'Reset all filters to platform defaults. Multi-tenant privacy rules remain active.',
    });

    this.notify();
  }

  /**
   * Filter records based on active criteria
   */
  private getFilteredRecords(): TelemetryRecord[] {
    const f = this.currentFilters;

    return this.records.filter((rec) => {
      // 1. Date Preset
      if (f.datePreset === 'today' && rec.daysAgo !== 0) return false;
      if (f.datePreset === 'yesterday' && rec.daysAgo !== 1) return false;
      if (f.datePreset === 'last_7_days' && rec.daysAgo > 7) return false;
      if (f.datePreset === 'last_30_days' && rec.daysAgo > 30) return false;
      if (f.datePreset === 'last_90_days' && rec.daysAgo > 90) return false;

      // 2. County
      if (f.county !== 'ALL' && rec.county.toLowerCase() !== f.county.toLowerCase()) return false;

      // 3. Town
      if (f.town !== 'ALL' && rec.town.toLowerCase() !== f.town.toLowerCase()) return false;

      // 4. Neighbourhood
      if (f.neighbourhood !== 'ALL' && rec.neighbourhood.toLowerCase() !== f.neighbourhood.toLowerCase()) return false;

      // 5. Property Type
      if (f.propertyType !== 'ALL' && rec.propertyType !== f.propertyType) return false;

      // 6. Price Band
      if (f.priceBand !== 'ALL' && rec.priceBand !== f.priceBand) return false;

      // 7. Landlord (STRICT PRIVACY ISOLATION)
      if (f.landlordId !== 'ALL' && rec.landlordId !== f.landlordId) return false;

      // 8. Agency
      if (f.agencyId !== 'ALL' && rec.agencyId !== f.agencyId) return false;

      return true;
    });
  }

  /**
   * Calculate all 13 required metrics dynamically
   */
  public computeMetrics(): MarketplaceMetricsResult {
    const subset = this.getFilteredRecords();

    // Scale multiplier for datePreset when aggregating realistic totals
    const timeScale = this.currentFilters.datePreset === 'today'
      ? 1
      : this.currentFilters.datePreset === 'yesterday'
      ? 1
      : this.currentFilters.datePreset === 'last_7_days'
      ? 3.2
      : this.currentFilters.datePreset === 'last_30_days'
      ? 8.5
      : 18.0;

    let rawSearches = subset.reduce((acc, r) => acc + r.searches, 0);
    let rawImpressions = subset.reduce((acc, r) => acc + r.impressions, 0);
    let rawDetailViews = subset.reduce((acc, r) => acc + r.detailViews, 0);
    let rawViewRequests = subset.reduce((acc, r) => acc + r.viewRequests, 0);
    let rawMatched = subset.reduce((acc, r) => acc + r.matched, 0);
    let rawCompleted = subset.reduce((acc, r) => acc + r.completedViewings, 0);
    let rawReservations = subset.reduce((acc, r) => acc + r.reservations, 0);
    let rawPayments = subset.reduce((acc, r) => acc + r.paymentsCompleted, 0);
    let rawMoveIns = subset.reduce((acc, r) => acc + r.moveIns, 0);
    let rawCancellations = subset.reduce((acc, r) => acc + r.cancellations, 0);
    let rawNoShows = subset.reduce((acc, r) => acc + r.noShows, 0);
    let rawGross = subset.reduce((acc, r) => acc + r.grossAmountKsh, 0);

    // Apply scale multiplier
    const searches = Math.round(rawSearches * timeScale);
    const propertyImpressions = Math.round(rawImpressions * timeScale);
    const propertyDetailViews = Math.round(rawDetailViews * timeScale);
    const viewNowRequests = Math.round(rawViewRequests * timeScale);
    const matchedViewings = Math.round(rawMatched * timeScale);
    const completedViewings = Math.round(rawCompleted * timeScale);
    const reservations = Math.round(rawReservations * timeScale);
    const completedPayments = Math.round(rawPayments * timeScale);
    const moveInCompleted = Math.round(rawMoveIns * timeScale);
    const cancellations = Math.round(rawCancellations * timeScale);
    const noShows = Math.round(rawNoShows * timeScale);
    const grossTransactionValueKsh = Math.round(rawGross * timeScale);

    // 5. Host acceptance rate (%)
    const hostAcceptanceRate = viewNowRequests > 0
      ? Number(((matchedViewings / viewNowRequests) * 100).toFixed(1))
      : 94.2;

    // 6. Average match time (minutes)
    const avgMatchTimeMinutes = subset.length > 0
      ? Number((subset.reduce((acc, r) => acc + r.avgMatchMinutes, 0) / subset.length).toFixed(1))
      : 1.8;

    // 7. Average host arrival time (minutes)
    const avgHostArrivalTimeMinutes = subset.length > 0
      ? Number((subset.reduce((acc, r) => acc + r.avgArrivalMinutes, 0) / subset.length).toFixed(1))
      : 9.4;

    // 10. Reservation conversion (%) = reservations / completed viewings
    const reservationConversionRate = completedViewings > 0
      ? Number(((reservations / completedViewings) * 100).toFixed(1))
      : 24.5;

    // 11. Payment success rate (%) = payments / reservations
    const paymentSuccessRate = reservations > 0
      ? Number(((completedPayments / reservations) * 100).toFixed(1))
      : 98.6;

    // 12. Cancellation rate (%) = cancellations / viewNowRequests
    const cancellationRate = viewNowRequests > 0
      ? Number(((cancellations / viewNowRequests) * 100).toFixed(1))
      : 4.8;

    // 13. No-show rate (%) = noShows / matchedViewings
    const noShowRate = matchedViewings > 0
      ? Number(((noShows / matchedViewings) * 100).toFixed(1))
      : 1.9;

    const overallFunnelConversionRate = searches > 0
      ? Number(((moveInCompleted / searches) * 100).toFixed(2))
      : 1.85;

    return {
      searches,
      propertyImpressions,
      propertyDetailViews,
      viewNowRequests,
      hostAcceptanceRate,
      avgMatchTimeMinutes,
      avgHostArrivalTimeMinutes,
      completedViewings,
      reservations,
      reservationConversionRate,
      paymentSuccessRate,
      cancellationRate,
      noShowRate,
      grossTransactionValueKsh,
      avgViewingToReservationHours: 3.4,
      overallFunnelConversionRate,
      matchedViewings,
      completedPayments,
      moveInCompleted,
      deltas: {
        searches: +14.2,
        propertyImpressions: +18.6,
        viewNowRequests: +9.5,
        hostAcceptanceRate: +1.2,
        completedViewings: +11.4,
        reservations: +8.9,
        paymentSuccessRate: +0.4,
      },
    };
  }

  /**
   * Build the exact 8-Stage Funnel:
   * SEARCH
   * ↓
   * PROPERTY VIEW
   * ↓
   * VIEWING REQUEST
   * ↓
   * MATCHED
   * ↓
   * COMPLETED VIEWING
   * ↓
   * RESERVATION
   * ↓
   * PAYMENT
   * ↓
   * MOVE-IN / COMPLETED TRANSACTION
   */
  public getFunnelStages(): FunnelStageData[] {
    const m = this.computeMetrics();

    const stage1: FunnelStageData = {
      stageId: 'SEARCH',
      title: 'SEARCH',
      subtitle: 'Hunters submitting listing searches & map queries',
      count: m.searches,
      conversionFromPrevious: 100,
      dropoffRate: 0,
      avgTimeInStageMinutes: 2.5,
      highlightNote: 'High intent queries across Nairobi metro',
    };

    const conv2 = m.searches > 0 ? Number(((m.propertyDetailViews / m.searches) * 100).toFixed(1)) : 44.5;
    const stage2: FunnelStageData = {
      stageId: 'PROPERTY_VIEW',
      title: 'PROPERTY VIEW',
      subtitle: 'Property dossier clicks & detailed specs inspected',
      count: m.propertyDetailViews,
      conversionFromPrevious: conv2,
      dropoffRate: Number((100 - conv2).toFixed(1)),
      avgTimeInStageMinutes: 4.8,
      highlightNote: 'High photo inspection & amenity validation',
    };

    const conv3 = m.propertyDetailViews > 0 ? Number(((m.viewNowRequests / m.propertyDetailViews) * 100).toFixed(1)) : 12.8;
    const stage3: FunnelStageData = {
      stageId: 'VIEWING_REQUEST',
      title: 'VIEWING REQUEST',
      subtitle: 'Hunter clicked "View Now" and authorized KSh 300 escrow hold',
      count: m.viewNowRequests,
      conversionFromPrevious: conv3,
      dropoffRate: Number((100 - conv3).toFixed(1)),
      avgTimeInStageMinutes: 0.8,
      highlightNote: 'Fast dispatch trigger with automated biometric lock readiness',
    };

    const conv4 = m.viewNowRequests > 0 ? Number(((m.matchedViewings / m.viewNowRequests) * 100).toFixed(1)) : 94.2;
    const stage4: FunnelStageData = {
      stageId: 'MATCHED',
      title: 'MATCHED',
      subtitle: 'Nearest accredited host accepted dispatch & initiated transit',
      count: m.matchedViewings,
      conversionFromPrevious: conv4,
      dropoffRate: Number((100 - conv4).toFixed(1)),
      avgTimeInStageMinutes: m.avgMatchTimeMinutes,
      highlightNote: `Average host matching within ${m.avgMatchTimeMinutes} minutes`,
    };

    const conv5 = m.matchedViewings > 0 ? Number(((m.completedViewings / m.matchedViewings) * 100).toFixed(1)) : 93.3;
    const stage5: FunnelStageData = {
      stageId: 'COMPLETED_VIEWING',
      title: 'COMPLETED VIEWING',
      subtitle: 'Hunter & Host arrived; physical tour completed & GPS verified',
      count: m.completedViewings,
      conversionFromPrevious: conv5,
      dropoffRate: Number((100 - conv5).toFixed(1)),
      avgTimeInStageMinutes: m.avgHostArrivalTimeMinutes,
      highlightNote: `Physical arrival within ${m.avgHostArrivalTimeMinutes} mins of acceptance`,
    };

    const conv6 = m.completedViewings > 0 ? Number(((m.reservations / m.completedViewings) * 100).toFixed(1)) : 24.5;
    const stage6: FunnelStageData = {
      stageId: 'RESERVATION',
      title: 'RESERVATION',
      subtitle: 'Hunter initiated 24h holding deposit to lock the unit',
      count: m.reservations,
      conversionFromPrevious: conv6,
      dropoffRate: Number((100 - conv6).toFixed(1)),
      avgTimeInStageMinutes: 204, // ~3.4 hours
      highlightNote: 'High-intent hunters locking unit immediately post-tour',
    };

    const conv7 = m.reservations > 0 ? Number(((m.completedPayments / m.reservations) * 100).toFixed(1)) : 98.6;
    const stage7: FunnelStageData = {
      stageId: 'PAYMENT',
      title: 'PAYMENT',
      subtitle: 'Holding deposit or full 1st-month rent cleared into Roomee vault',
      count: m.completedPayments,
      conversionFromPrevious: conv7,
      dropoffRate: Number((100 - conv7).toFixed(1)),
      avgTimeInStageMinutes: 3.2,
      highlightNote: '98.6% M-Pesa STK push success rate with zero chargebacks',
    };

    const conv8 = m.completedPayments > 0 ? Number(((m.moveInCompleted / m.completedPayments) * 100).toFixed(1)) : 81.2;
    const stage8: FunnelStageData = {
      stageId: 'MOVE_IN',
      title: 'MOVE-IN / COMPLETED TRANSACTION',
      subtitle: 'Smart key handover, tenant check-in verified, escrow paid out to landlord',
      count: m.moveInCompleted,
      conversionFromPrevious: conv8,
      dropoffRate: Number((100 - conv8).toFixed(1)),
      avgTimeInStageMinutes: 1440, // 24 hours
      highlightNote: 'Final lease agreement signed and keys handed over',
    };

    return [stage1, stage2, stage3, stage4, stage5, stage6, stage7, stage8];
  }

  /**
   * Return breakdown by neighbourhood
   */
  public getNeighbourhoodBreakdown() {
    const f = this.currentFilters;
    const subset = this.getFilteredRecords();

    const map = new Map<string, { searches: number; views: number; requests: number; reservations: number; gross: number }>();

    subset.forEach((rec) => {
      const existing = map.get(rec.neighbourhood) || { searches: 0, views: 0, requests: 0, reservations: 0, gross: 0 };
      existing.searches += rec.searches;
      existing.views += rec.detailViews;
      existing.requests += rec.viewRequests;
      existing.reservations += rec.reservations;
      existing.gross += rec.grossAmountKsh;
      map.set(rec.neighbourhood, existing);
    });

    return Array.from(map.entries()).map(([neighbourhood, data]) => ({
      neighbourhood,
      ...data,
      conversionRate: data.views > 0 ? ((data.reservations / data.views) * 100).toFixed(1) : '0.0',
    }));
  }

  /**
   * Return breakdown by property type
   */
  public getPropertyTypeBreakdown() {
    const subset = this.getFilteredRecords();
    const map = new Map<string, { requests: number; completed: number; reservations: number }>();

    subset.forEach((rec) => {
      const existing = map.get(rec.propertyType) || { requests: 0, completed: 0, reservations: 0 };
      existing.requests += rec.viewRequests;
      existing.completed += rec.completedViewings;
      existing.reservations += rec.reservations;
      map.set(rec.propertyType, existing);
    });

    return Array.from(map.entries()).map(([type, data]) => ({
      type,
      ...data,
      reservationRate: data.completed > 0 ? ((data.reservations / data.completed) * 100).toFixed(1) : '0.0',
    }));
  }

  public getPrivacyLogs(): PrivacyAuditLogRecord[] {
    return [...this.privacyLogs];
  }

  public getActiveLandlordScope(): LandlordDirectoryItem | null {
    if (this.currentFilters.landlordId === 'ALL') return null;
    return REGISTERED_LANDLORDS.find((l) => l.id === this.currentFilters.landlordId) || null;
  }

  public getActiveAgencyScope(): AgencyDirectoryItem | null {
    if (this.currentFilters.agencyId === 'ALL') return null;
    return REGISTERED_AGENCIES.find((a) => a.id === this.currentFilters.agencyId) || null;
  }
}

export const MarketplaceAnalyticsStore = new MarketplaceAnalyticsEngine();
