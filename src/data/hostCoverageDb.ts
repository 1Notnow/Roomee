/**
 * Roomee Internal Marketplace Host Coverage Analytics Database
 * 
 * Tracks supply-demand dynamics for instant "View Now" physical tours:
 * - Properties offering View Now
 * - Online authorized hosts (caretakers & licensed agents)
 * - Average matching time (from hunter tap to host acceptance)
 * - Unfulfilled viewing requests (timeouts, host shortages, cancellations)
 * - High Property Demand vs Low Host Coverage gap detection to drive caretaker recruitment
 * 
 * STRICT CONFIDENTIALITY:
 * Internal Roomee Operations & Field Recruitment Intelligence only.
 */

export type CoverageHealth = 'CRITICAL_DEFICIT' | 'MODERATE_DEFICIT' | 'BALANCED' | 'OPTIMAL';
export type DemandTier = 'HIGH' | 'MEDIUM' | 'LOW';
export type HostSupplyTier = 'CRITICAL_LOW' | 'LOW' | 'MODERATE' | 'ADEQUATE' | 'SURPLUS';

export interface UnfulfilledViewingLog {
  id: string;
  requestedAt: string;
  propertyTitle: string;
  propertyUnit: string;
  neighborhood: string;
  rentKsh: number;
  hunterRef: string; // Protected reference
  timeoutMins: number;
  failureReason: 
    | 'NO_AUTHORIZED_HOST_ONLINE'
    | 'HOST_DISPATCH_TIMEOUT'
    | 'HOST_CAPACITY_EXCEEDED'
    | 'HUNTER_ABANDONED_WAIT';
  hunterOutcome: string;
}

export interface AreaHostRecord {
  hostId: string;
  name: string;
  role: 'Resident Caretaker' | 'Licensed Building Host' | 'Field Agent' | 'Roaming Host';
  status: 'ONLINE' | 'OFFLINE' | 'ON_VIEWING';
  assignedBuilding: string;
  rating: number;
  completedViewings30d: number;
  avgAcceptanceMins: number;
  phone: string;
}

export interface AreaHostCoverageRecord {
  areaId: string;
  areaName: string;
  county: string;
  subCounty: string;
  coordinates: { lat: number; lng: number };
  
  // Core Marketplace Metrics
  propertiesOfferingViewNow: number;
  totalVacantUnits: number;
  weeklyHunterSearches: number;
  weeklyViewNowRequests: number;
  onlineAuthorizedHosts: number;
  totalRegisteredHosts: number;
  avgMatchingTimeMins: number;
  unfulfilledRequestsCount: number; // In past 7 days
  unfulfilledRatePercent: number;
  
  // Categorical Classifications
  coverageHealth: CoverageHealth;
  propertyDemandStatus: DemandTier;
  hostCoverageStatus: HostSupplyTier;
  
  // Recruiter Action Metrics
  recruitmentPriorityScore: number; // 0 - 100
  recommendedRecruitmentCount: number; // Caretakers needed
  projectedMonthlyHostEarningsKsh: number; // Incentive for new signups
  primaryPropertyClusters: string[];
  topRequestedPropertyTypes: string[];
  
  // Detailed Logs
  recentUnfulfilledLogs: UnfulfilledViewingLog[];
  registeredHosts: AreaHostRecord[];
}

export interface HostCoverageAggregateKPIs {
  totalPropertiesOfferingViewNow: number;
  totalOnlineAuthorizedHosts: number;
  marketplaceAvgMatchingTimeMins: number;
  totalUnfulfilledViewingRequests: number;
  unfulfilledRequestRate: number; // percentage
  criticalDeficitAreasCount: number;
  moderateDeficitAreasCount: number;
  optimalCoverageAreasCount: number;
  estimatedLostGTVKsh: number; // Potential lost lease value from unfulfilled viewings
  caretakersNeededMarketplace: number;
}

export interface RecruitmentCampaign {
  id: string;
  areaId: string;
  areaName: string;
  targetCount: number;
  roleType: 'Caretaker' | 'Agent' | 'Roaming Host';
  estimatedEarnings: number;
  leadTargetClusters: string[];
  status: 'ACTIVE' | 'DRAFT' | 'COMPLETED';
  createdAt: string;
  assignedOpsLead: string;
  notes: string;
}

// -------------------------------------------------------------
// Seed Data
// -------------------------------------------------------------

export const SEED_COVERAGE_AREAS: AreaHostCoverageRecord[] = [
  {
    areaId: 'nbo_roysambu',
    areaName: 'Roysambu / Zimmerman',
    county: 'Nairobi',
    subCounty: 'Kasarani',
    coordinates: { lat: -1.2185, lng: 36.8884 },
    propertiesOfferingViewNow: 84,
    totalVacantUnits: 118,
    weeklyHunterSearches: 1420,
    weeklyViewNowRequests: 68,
    onlineAuthorizedHosts: 1,
    totalRegisteredHosts: 3,
    avgMatchingTimeMins: 8.5,
    unfulfilledRequestsCount: 19,
    unfulfilledRatePercent: 27.9,
    coverageHealth: 'CRITICAL_DEFICIT',
    propertyDemandStatus: 'HIGH',
    hostCoverageStatus: 'CRITICAL_LOW',
    recruitmentPriorityScore: 98,
    recommendedRecruitmentCount: 4,
    projectedMonthlyHostEarningsKsh: 42000,
    primaryPropertyClusters: ['Lumumba Drive', 'TRM Drive', 'Kasarani Seasons', 'Zimmerman Base'],
    topRequestedPropertyTypes: ['1 Bedroom', 'Bedsitter', 'Studio'],
    recentUnfulfilledLogs: [
      {
        id: 'UNF-8910',
        requestedAt: '2026-10-24 14:15',
        propertyTitle: 'Zimmerman Executive 1-Bed',
        propertyUnit: 'Unit B4',
        neighborhood: 'Zimmerman Base',
        rentKsh: 16500,
        hunterRef: 'Hunter #HNT-4821',
        timeoutMins: 7,
        failureReason: 'NO_AUTHORIZED_HOST_ONLINE',
        hunterOutcome: 'Abandoned viewing after 7 minutes timeout',
      },
      {
        id: 'UNF-8914',
        requestedAt: '2026-10-24 11:30',
        propertyTitle: 'Lumumba Heights Residency',
        propertyUnit: 'Unit 201',
        neighborhood: 'Lumumba Drive',
        rentKsh: 22000,
        hunterRef: 'Hunter #HNT-4109',
        timeoutMins: 8,
        failureReason: 'HOST_CAPACITY_EXCEEDED',
        hunterOutcome: 'Sole online host Marcus was already conducting a tour 2.4km away',
      },
      {
        id: 'UNF-8890',
        requestedAt: '2026-10-23 17:40',
        propertyTitle: 'TRM View Studio Suites',
        propertyUnit: 'Unit S-12',
        neighborhood: 'TRM Drive',
        rentKsh: 15000,
        hunterRef: 'Hunter #HNT-3920',
        timeoutMins: 6,
        failureReason: 'HOST_DISPATCH_TIMEOUT',
        hunterOutcome: 'Hunter cancelled; scheduled traditional weekend tour instead',
      },
    ],
    registeredHosts: [
      {
        hostId: 'ct_04',
        name: 'Benson Mwangi',
        role: 'Resident Caretaker',
        status: 'ONLINE',
        assignedBuilding: 'Lumumba Heights',
        rating: 4.82,
        completedViewings30d: 46,
        avgAcceptanceMins: 4.2,
        phone: '+254 722 *** 410',
      },
      {
        hostId: 'ct_08',
        name: 'Samson Otieno',
        role: 'Resident Caretaker',
        status: 'OFFLINE',
        assignedBuilding: 'TRM Ridge Apartments',
        rating: 4.65,
        completedViewings30d: 18,
        avgAcceptanceMins: 7.9,
        phone: '+254 733 *** 902',
      },
      {
        hostId: 'ct_12',
        name: 'Grace Wambui',
        role: 'Field Agent',
        status: 'OFFLINE',
        assignedBuilding: 'Zimmerman Central',
        rating: 4.90,
        completedViewings30d: 31,
        avgAcceptanceMins: 5.1,
        phone: '+254 710 *** 819',
      },
    ],
  },
  {
    areaId: 'nbo_ruaka',
    areaName: 'Ruaka / Two Rivers / Rosslyn',
    county: 'Kiambu / Nairobi',
    subCounty: 'Kiambaa',
    coordinates: { lat: -1.2055, lng: 36.7788 },
    propertiesOfferingViewNow: 64,
    totalVacantUnits: 88,
    weeklyHunterSearches: 1120,
    weeklyViewNowRequests: 54,
    onlineAuthorizedHosts: 2,
    totalRegisteredHosts: 4,
    avgMatchingTimeMins: 6.8,
    unfulfilledRequestsCount: 14,
    unfulfilledRatePercent: 25.9,
    coverageHealth: 'CRITICAL_DEFICIT',
    propertyDemandStatus: 'HIGH',
    hostCoverageStatus: 'LOW',
    recruitmentPriorityScore: 92,
    recommendedRecruitmentCount: 3,
    projectedMonthlyHostEarningsKsh: 48000,
    primaryPropertyClusters: ['Ruaka Bypass', 'Limuru Road', 'Clerkson Ridge', 'Joyland Close'],
    topRequestedPropertyTypes: ['1 Bedroom', '2 Bedroom', 'Studio'],
    recentUnfulfilledLogs: [
      {
        id: 'UNF-8902',
        requestedAt: '2026-10-24 16:05',
        propertyTitle: 'Two Rivers Vista Haven',
        propertyUnit: 'Unit 4C',
        neighborhood: 'Ruaka Bypass',
        rentKsh: 32000,
        hunterRef: 'Hunter #HNT-4912',
        timeoutMins: 6,
        failureReason: 'HOST_DISPATCH_TIMEOUT',
        hunterOutcome: 'Both online hosts beyond 5km traffic perimeter',
      },
      {
        id: 'UNF-8874',
        requestedAt: '2026-10-23 12:10',
        propertyTitle: 'Joyland Modern 2-Bed',
        propertyUnit: 'Unit A2',
        neighborhood: 'Joyland Close',
        rentKsh: 28000,
        hunterRef: 'Hunter #HNT-3651',
        timeoutMins: 7,
        failureReason: 'NO_AUTHORIZED_HOST_ONLINE',
        hunterOutcome: 'Hunter left without tour; called competitor agent',
      },
    ],
    registeredHosts: [
      {
        hostId: 'ct_15',
        name: 'David Njoroge',
        role: 'Licensed Building Host',
        status: 'ONLINE',
        assignedBuilding: 'Ruaka Premier Suites',
        rating: 4.88,
        completedViewings30d: 39,
        avgAcceptanceMins: 3.5,
        phone: '+254 721 *** 623',
      },
      {
        hostId: 'ct_16',
        name: 'Catherine Njeri',
        role: 'Field Agent',
        status: 'ONLINE',
        assignedBuilding: 'Two Rivers Gates',
        rating: 4.92,
        completedViewings30d: 52,
        avgAcceptanceMins: 3.1,
        phone: '+254 700 *** 154',
      },
    ],
  },
  {
    areaId: 'nbo_south_bc',
    areaName: 'South B / South C / Nairobi West',
    county: 'Nairobi',
    subCounty: 'Starehe / Langata',
    coordinates: { lat: -1.3122, lng: 36.8322 },
    propertiesOfferingViewNow: 52,
    totalVacantUnits: 74,
    weeklyHunterSearches: 980,
    weeklyViewNowRequests: 48,
    onlineAuthorizedHosts: 1,
    totalRegisteredHosts: 3,
    avgMatchingTimeMins: 7.2,
    unfulfilledRequestsCount: 11,
    unfulfilledRatePercent: 22.9,
    coverageHealth: 'CRITICAL_DEFICIT',
    propertyDemandStatus: 'HIGH',
    hostCoverageStatus: 'CRITICAL_LOW',
    recruitmentPriorityScore: 89,
    recommendedRecruitmentCount: 3,
    projectedMonthlyHostEarningsKsh: 36000,
    primaryPropertyClusters: ['Kapiti Road', 'Bellevue', 'Mugoya Estate', 'Madaraka Stage'],
    topRequestedPropertyTypes: ['1 Bedroom', '2 Bedroom'],
    recentUnfulfilledLogs: [
      {
        id: 'UNF-8898',
        requestedAt: '2026-10-24 10:20',
        propertyTitle: 'Bellevue View Court',
        propertyUnit: 'Unit G1',
        neighborhood: 'Bellevue',
        rentKsh: 25000,
        hunterRef: 'Hunter #HNT-4281',
        timeoutMins: 7,
        failureReason: 'NO_AUTHORIZED_HOST_ONLINE',
        hunterOutcome: 'Host went offline during request broadcast',
      },
    ],
    registeredHosts: [
      {
        hostId: 'ct_18',
        name: 'Patrick Mwalo',
        role: 'Resident Caretaker',
        status: 'ONLINE',
        assignedBuilding: 'South B Golden Crest',
        rating: 4.79,
        completedViewings30d: 34,
        avgAcceptanceMins: 5.4,
        phone: '+254 728 *** 771',
      },
    ],
  },
  {
    areaId: 'nbo_kahawa',
    areaName: 'Kahawa Sukari / Wendani',
    county: 'Kiambu / Nairobi',
    subCounty: 'Ruiru / Kasarani',
    coordinates: { lat: -1.1892, lng: 36.9321 },
    propertiesOfferingViewNow: 45,
    totalVacantUnits: 62,
    weeklyHunterSearches: 890,
    weeklyViewNowRequests: 42,
    onlineAuthorizedHosts: 0,
    totalRegisteredHosts: 2,
    avgMatchingTimeMins: 11.4,
    unfulfilledRequestsCount: 16,
    unfulfilledRatePercent: 38.1,
    coverageHealth: 'CRITICAL_DEFICIT',
    propertyDemandStatus: 'HIGH',
    hostCoverageStatus: 'CRITICAL_LOW',
    recruitmentPriorityScore: 96,
    recommendedRecruitmentCount: 3,
    projectedMonthlyHostEarningsKsh: 39000,
    primaryPropertyClusters: ['Balozi Road', 'Wendani Stage', 'Sukari Avenue', 'KU Perimeter'],
    topRequestedPropertyTypes: ['Bedsitter', '1 Bedroom', 'Studio'],
    recentUnfulfilledLogs: [
      {
        id: 'UNF-8905',
        requestedAt: '2026-10-24 15:45',
        propertyTitle: 'Sukari Executive Studios',
        propertyUnit: 'Unit 3A',
        neighborhood: 'Sukari Avenue',
        rentKsh: 14000,
        hunterRef: 'Hunter #HNT-4501',
        timeoutMins: 10,
        failureReason: 'NO_AUTHORIZED_HOST_ONLINE',
        hunterOutcome: 'Zero hosts online in zone; request expired',
      },
    ],
    registeredHosts: [
      {
        hostId: 'ct_21',
        name: 'Kelvin Kariuki',
        role: 'Resident Caretaker',
        status: 'OFFLINE',
        assignedBuilding: 'Wendani Palms',
        rating: 4.60,
        completedViewings30d: 12,
        avgAcceptanceMins: 8.9,
        phone: '+254 712 *** 332',
      },
    ],
  },
  {
    areaId: 'nbo_ngong_rd',
    areaName: 'Ngong Road / Adams Arcade',
    county: 'Nairobi',
    subCounty: 'Dagoretti North',
    coordinates: { lat: -1.3012, lng: 36.7794 },
    propertiesOfferingViewNow: 38,
    totalVacantUnits: 50,
    weeklyHunterSearches: 740,
    weeklyViewNowRequests: 32,
    onlineAuthorizedHosts: 1,
    totalRegisteredHosts: 3,
    avgMatchingTimeMins: 5.4,
    unfulfilledRequestsCount: 6,
    unfulfilledRatePercent: 18.7,
    coverageHealth: 'MODERATE_DEFICIT',
    propertyDemandStatus: 'MEDIUM',
    hostCoverageStatus: 'LOW',
    recruitmentPriorityScore: 74,
    recommendedRecruitmentCount: 2,
    projectedMonthlyHostEarningsKsh: 34000,
    primaryPropertyClusters: ['Adams Arcade', 'Jamhuri Phase 1', 'Impala Club Close', 'Riara Road'],
    topRequestedPropertyTypes: ['1 Bedroom', '2 Bedroom'],
    recentUnfulfilledLogs: [],
    registeredHosts: [
      {
        hostId: 'ct_24',
        name: 'Victor Maina',
        role: 'Licensed Building Host',
        status: 'ONLINE',
        assignedBuilding: 'Adams Central Suites',
        rating: 4.91,
        completedViewings30d: 28,
        avgAcceptanceMins: 3.8,
        phone: '+254 724 *** 901',
      },
    ],
  },
  {
    areaId: 'nbo_syokimau',
    areaName: 'Syokimau / Gateway Mall',
    county: 'Machakos',
    subCounty: 'Mavoko',
    coordinates: { lat: -1.3541, lng: 36.9182 },
    propertiesOfferingViewNow: 32,
    totalVacantUnits: 46,
    weeklyHunterSearches: 620,
    weeklyViewNowRequests: 28,
    onlineAuthorizedHosts: 1,
    totalRegisteredHosts: 2,
    avgMatchingTimeMins: 6.1,
    unfulfilledRequestsCount: 7,
    unfulfilledRatePercent: 25.0,
    coverageHealth: 'MODERATE_DEFICIT',
    propertyDemandStatus: 'MEDIUM',
    hostCoverageStatus: 'LOW',
    recruitmentPriorityScore: 72,
    recommendedRecruitmentCount: 2,
    projectedMonthlyHostEarningsKsh: 31000,
    primaryPropertyClusters: ['Airport Road', 'Gateway Close', 'Community Road', 'Katani Link'],
    topRequestedPropertyTypes: ['2 Bedroom', '3 Bedroom', '1 Bedroom'],
    recentUnfulfilledLogs: [],
    registeredHosts: [],
  },
  {
    areaId: 'nbo_westlands',
    areaName: 'Westlands / Parklands',
    county: 'Nairobi',
    subCounty: 'Westlands',
    coordinates: { lat: -1.2635, lng: 36.8028 },
    propertiesOfferingViewNow: 112,
    totalVacantUnits: 145,
    weeklyHunterSearches: 2150,
    weeklyViewNowRequests: 134,
    onlineAuthorizedHosts: 8,
    totalRegisteredHosts: 12,
    avgMatchingTimeMins: 1.4,
    unfulfilledRequestsCount: 0,
    unfulfilledRatePercent: 0.0,
    coverageHealth: 'OPTIMAL',
    propertyDemandStatus: 'HIGH',
    hostCoverageStatus: 'ADEQUATE',
    recruitmentPriorityScore: 20,
    recommendedRecruitmentCount: 0,
    projectedMonthlyHostEarningsKsh: 56000,
    primaryPropertyClusters: ['Rhapta Road', 'General Mathenge', 'Parklands 3rd Ave', 'Waiyaki Way'],
    topRequestedPropertyTypes: ['1 Bedroom', '2 Bedroom', 'Studio', '3 Bedroom'],
    recentUnfulfilledLogs: [],
    registeredHosts: [
      {
        hostId: 'ct_01',
        name: 'Elena Kiprop',
        role: 'Licensed Building Host',
        status: 'ONLINE',
        assignedBuilding: 'Sunrise Apartments',
        rating: 4.98,
        completedViewings30d: 142,
        avgAcceptanceMins: 1.2,
        phone: '+254 722 *** 123',
      },
      {
        hostId: 'ct_02',
        name: 'Marcus Kamau',
        role: 'Resident Caretaker',
        status: 'ONLINE',
        assignedBuilding: 'Westlands Pride',
        rating: 4.95,
        completedViewings30d: 88,
        avgAcceptanceMins: 1.8,
        phone: '+254 733 *** 908',
      },
    ],
  },
  {
    areaId: 'nbo_kilimani',
    areaName: 'Kilimani / Kileleshwa',
    county: 'Nairobi',
    subCounty: 'Dagoretti North',
    coordinates: { lat: -1.2884, lng: 36.7831 },
    propertiesOfferingViewNow: 96,
    totalVacantUnits: 124,
    weeklyHunterSearches: 1890,
    weeklyViewNowRequests: 118,
    onlineAuthorizedHosts: 6,
    totalRegisteredHosts: 9,
    avgMatchingTimeMins: 1.7,
    unfulfilledRequestsCount: 1,
    unfulfilledRatePercent: 0.8,
    coverageHealth: 'OPTIMAL',
    propertyDemandStatus: 'HIGH',
    hostCoverageStatus: 'ADEQUATE',
    recruitmentPriorityScore: 24,
    recommendedRecruitmentCount: 0,
    projectedMonthlyHostEarningsKsh: 52000,
    primaryPropertyClusters: ['Argwings Kodhek', 'Dennis Pritt', 'Kandara Road', 'Chania Avenue'],
    topRequestedPropertyTypes: ['1 Bedroom', '2 Bedroom', '3 Bedroom'],
    recentUnfulfilledLogs: [],
    registeredHosts: [],
  },
  {
    areaId: 'nbo_lavington',
    areaName: 'Lavington / Riverside',
    county: 'Nairobi',
    subCounty: 'Westlands / Dagoretti',
    coordinates: { lat: -1.2789, lng: 36.7689 },
    propertiesOfferingViewNow: 48,
    totalVacantUnits: 65,
    weeklyHunterSearches: 820,
    weeklyViewNowRequests: 44,
    onlineAuthorizedHosts: 4,
    totalRegisteredHosts: 6,
    avgMatchingTimeMins: 2.8,
    unfulfilledRequestsCount: 1,
    unfulfilledRatePercent: 2.3,
    coverageHealth: 'BALANCED',
    propertyDemandStatus: 'MEDIUM',
    hostCoverageStatus: 'ADEQUATE',
    recruitmentPriorityScore: 32,
    recommendedRecruitmentCount: 1,
    projectedMonthlyHostEarningsKsh: 44000,
    primaryPropertyClusters: ['James Gichuru', 'Riverside Drive', 'Muthangari Road'],
    topRequestedPropertyTypes: ['2 Bedroom', '3 Bedroom', 'Penthouse'],
    recentUnfulfilledLogs: [],
    registeredHosts: [],
  },
  {
    areaId: 'nbo_thika_rd',
    areaName: 'Thika Road / Garden Estate',
    county: 'Nairobi',
    subCounty: 'Ruaraka',
    coordinates: { lat: -1.2312, lng: 36.8712 },
    propertiesOfferingViewNow: 40,
    totalVacantUnits: 55,
    weeklyHunterSearches: 680,
    weeklyViewNowRequests: 36,
    onlineAuthorizedHosts: 3,
    totalRegisteredHosts: 5,
    avgMatchingTimeMins: 3.2,
    unfulfilledRequestsCount: 2,
    unfulfilledRatePercent: 5.5,
    coverageHealth: 'BALANCED',
    propertyDemandStatus: 'MEDIUM',
    hostCoverageStatus: 'ADEQUATE',
    recruitmentPriorityScore: 36,
    recommendedRecruitmentCount: 1,
    projectedMonthlyHostEarningsKsh: 38000,
    primaryPropertyClusters: ['Garden City Mall', 'Mountain Mall Exit', 'Sunton Links'],
    topRequestedPropertyTypes: ['1 Bedroom', '2 Bedroom'],
    recentUnfulfilledLogs: [],
    registeredHosts: [],
  },
];

// Active recruitment campaigns initiated by Roomee Field Ops
export const SEED_RECRUITMENT_CAMPAIGNS: RecruitmentCampaign[] = [
  {
    id: 'REC-2026-081',
    areaId: 'nbo_roysambu',
    areaName: 'Roysambu / Zimmerman',
    targetCount: 4,
    roleType: 'Caretaker',
    estimatedEarnings: 42000,
    leadTargetClusters: ['Lumumba Drive', 'TRM Drive', 'Kasarani Seasons'],
    status: 'ACTIVE',
    createdAt: '2026-10-23',
    assignedOpsLead: 'Kariuki Evans (Field Lead)',
    notes: 'Canvassing 14 large apartment complexes with unmanaged smart locks. Caretaker commission KSh 450 per verified viewing.',
  },
  {
    id: 'REC-2026-082',
    areaId: 'nbo_kahawa',
    areaName: 'Kahawa Sukari / Wendani',
    targetCount: 3,
    roleType: 'Roaming Host',
    estimatedEarnings: 39000,
    leadTargetClusters: ['Sukari Avenue', 'Wendani Stage'],
    status: 'ACTIVE',
    createdAt: '2026-10-24',
    assignedOpsLead: 'Amina Ndege (Nairobi North Ops)',
    notes: 'Urgent zero-host coverage. Deploying 1 mobile roaming motorcycle host starting Monday 8am while onboarding building caretakers.',
  },
];

// -------------------------------------------------------------
// Observable Store Class
// -------------------------------------------------------------

type Listener = () => void;

class HostCoverageDatabase {
  private areas: AreaHostCoverageRecord[] = [...SEED_COVERAGE_AREAS];
  private campaigns: RecruitmentCampaign[] = [...SEED_RECRUITMENT_CAMPAIGNS];
  private listeners: Listener[] = [];

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  public getAreas(): AreaHostCoverageRecord[] {
    return [...this.areas];
  }

  public getAreaById(areaId: string): AreaHostCoverageRecord | undefined {
    return this.areas.find((a) => a.areaId === areaId);
  }

  public getCampaigns(): RecruitmentCampaign[] {
    return [...this.campaigns];
  }

  public getKPIs(): HostCoverageAggregateKPIs {
    const totalProps = this.areas.reduce((sum, a) => sum + a.propertiesOfferingViewNow, 0);
    const onlineHosts = this.areas.reduce((sum, a) => sum + a.onlineAuthorizedHosts, 0);
    const totalUnfulfilled = this.areas.reduce((sum, a) => sum + a.unfulfilledRequestsCount, 0);
    const totalRequests = this.areas.reduce((sum, a) => sum + a.weeklyViewNowRequests, 0);

    const weightedMatchSum = this.areas.reduce(
      (sum, a) => sum + a.avgMatchingTimeMins * a.weeklyViewNowRequests,
      0
    );
    const avgMatchTime = totalRequests > 0 ? Number((weightedMatchSum / totalRequests).toFixed(1)) : 2.8;
    const unfulfilledRate = totalRequests > 0 ? Number(((totalUnfulfilled / totalRequests) * 100).toFixed(1)) : 11.2;

    const criticalCount = this.areas.filter((a) => a.coverageHealth === 'CRITICAL_DEFICIT').length;
    const moderateCount = this.areas.filter((a) => a.coverageHealth === 'MODERATE_DEFICIT').length;
    const optimalCount = this.areas.filter((a) => a.coverageHealth === 'OPTIMAL' || a.coverageHealth === 'BALANCED').length;
    
    // Average rent KSh 22,000 * 76 unfulfilled viewings * 15% conversion = estimated lost lease volume
    const estimatedLostGTV = totalUnfulfilled * 22000 * 0.15;
    const caretakersNeeded = this.areas.reduce((sum, a) => sum + a.recommendedRecruitmentCount, 0);

    return {
      totalPropertiesOfferingViewNow: totalProps,
      totalOnlineAuthorizedHosts: onlineHosts,
      marketplaceAvgMatchingTimeMins: avgMatchTime,
      totalUnfulfilledViewingRequests: totalUnfulfilled,
      unfulfilledRequestRate: unfulfilledRate,
      criticalDeficitAreasCount: criticalCount,
      moderateDeficitAreasCount: moderateCount,
      optimalCoverageAreasCount: optimalCount,
      estimatedLostGTVKsh: Math.round(estimatedLostGTV),
      caretakersNeededMarketplace: caretakersNeeded,
    };
  }

  public createRecruitmentCampaign(
    areaId: string,
    targetCount: number,
    roleType: 'Caretaker' | 'Agent' | 'Roaming Host',
    notes: string,
    assignedLead: string = 'Roomee Field Operations Team'
  ): RecruitmentCampaign {
    const area = this.getAreaById(areaId);
    const newCampaign: RecruitmentCampaign = {
      id: `REC-2026-0${Math.floor(80 + Math.random() * 800)}`,
      areaId,
      areaName: area ? area.areaName : 'Selected Area',
      targetCount,
      roleType,
      estimatedEarnings: area ? area.projectedMonthlyHostEarningsKsh : 35000,
      leadTargetClusters: area ? area.primaryPropertyClusters : [],
      status: 'ACTIVE',
      createdAt: new Date().toISOString().split('T')[0],
      assignedOpsLead: assignedLead,
      notes,
    };

    this.campaigns.unshift(newCampaign);
    this.notify();
    return newCampaign;
  }

  public dispatchRoamingHost(areaId: string, hostName: string = 'Roaming Host Mobile Unit #1') {
    const area = this.areas.find((a) => a.areaId === areaId);
    if (area) {
      area.onlineAuthorizedHosts += 1;
      area.avgMatchingTimeMins = Math.max(2.1, Number((area.avgMatchingTimeMins * 0.65).toFixed(1)));
      if (area.onlineAuthorizedHosts >= 3) {
        area.coverageHealth = 'BALANCED';
        area.hostCoverageStatus = 'MODERATE';
      }
      this.notify();
    }
  }

  public markHostStatus(areaId: string, hostId: string, status: 'ONLINE' | 'OFFLINE' | 'ON_VIEWING') {
    const area = this.areas.find((a) => a.areaId === areaId);
    if (area) {
      const host = area.registeredHosts.find((h) => h.hostId === hostId);
      if (host) {
        const wasOnline = host.status === 'ONLINE';
        host.status = status;
        const isOnline = status === 'ONLINE';
        if (wasOnline && !isOnline) area.onlineAuthorizedHosts = Math.max(0, area.onlineAuthorizedHosts - 1);
        if (!wasOnline && isOnline) area.onlineAuthorizedHosts += 1;
        this.notify();
      }
    }
  }
}

export const HostCoverageStore = new HostCoverageDatabase();
