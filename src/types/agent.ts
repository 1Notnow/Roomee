export interface AgentProfile {
  id: string;
  name: string;
  firstName: string;
  title: string;
  agencyName: string;
  isVerified: boolean;
  licenseNumber: string;
  avatar: string;
  phoneMasked: string;
  email: string;
  rating: number;
  reviewCount: number;
  memberSince: string;
}

export interface AgentMetrics {
  activeListings: number;
  vacantUnits: number;
  newLeads: number;
  todaysViewings: number;
  reservations: number;
  conversionRate: number; // percentage, e.g. 18
  commission: number; // in KSh, e.g. 84500
  commissionFormatted: string;
}

export interface AgentScheduleItem {
  id: string;
  time: string;
  title: string;
  clientName: string;
  clientPhoneMasked: string;
  clientAvatar: string;
  propertyTitle: string;
  unitNumber: string;
  address: string;
  type: 'viewing' | 'handover' | 'lease_signing' | 'inspection';
  status: 'upcoming' | 'in_progress' | 'completed' | 'cancelled';
  durationMins: number;
}

export type LeadPipelineStage =
  | 'NEW'
  | 'CONTACTED'
  | 'VIEWING REQUESTED'
  | 'VIEWING COMPLETED'
  | 'INTERESTED'
  | 'RESERVATION'
  | 'CONVERTED'
  | 'LOST';

export interface LeadActivityItem {
  id: string;
  timestamp: string;
  timeAgo: string;
  type: 
    | 'viewed_property'
    | 'search_match'
    | 'message_sent'
    | 'viewing_requested'
    | 'viewing_completed'
    | 'recommendation_sent'
    | 'note_added'
    | 'stage_changed'
    | 'reservation_created';
  title: string; // e.g. "Viewed Sunrise Apartments"
  description?: string;
  actor: string;
  badge?: string;
}

export interface PrivateInternalNote {
  id: string;
  author: string;
  text: string;
  timestamp: string;
  timeFormatted: string;
  isConfidential: true; // Strictly private to agent & agency team, never visible to clients
}

export interface AgentLead {
  id: string;
  clientName: string; // e.g. "Mohammed Ali"
  lookingFor: string; // e.g. "1 Bedroom"
  budgetFormatted: string; // e.g. "KSh 15K–20K"
  preferredArea: string; // e.g. "Westlands / Parklands"
  lastActivity: string; // e.g. "Viewed Sunrise Apartments"
  stage: LeadPipelineStage;
  status: LeadPipelineStage; // alias for compatibility
  
  clientPhoneMasked: string;
  avatar: string;
  timeAgo: string;
  source: string;
  unread?: boolean;

  // Private internal agent notes (not shared with client)
  privateNotes: PrivateInternalNote[];

  // Detailed chronological activity audit trail
  activityHistory: LeadActivityItem[];

  // Properties recommended by agent
  recommendedPropertyIds?: string[];
  
  // Scheduled viewing detail if applicable
  scheduledViewing?: {
    date: string;
    time: string;
    propertyTitle: string;
    hostName: string;
  };
}

export interface AgentPropertyItem {
  id: string;
  title: string;
  unitNumber: string;
  neighborhood: string;
  address: string;
  rentMonthly: number;
  rentFormatted: string;
  bedrooms: number;
  bathrooms: number;
  image: string;
  status: 'VACANT' | 'OCCUPIED' | 'RESERVED';
  viewsCount: number;
  viewingRequestsCount: number;
  inquiriesCount: number;
  daysOnMarket: number;
  performanceTag?: 'Top Performer' | 'Fast Mover' | 'High Demand' | 'Price Drop';
}

export interface AgentReservation {
  id: string;
  reservationCode: string; // e.g. "RM-RES-8841"
  unitTitle: string;
  unitNumber: string;
  propertyAddress: string;
  tenantName: string;
  tenantAvatar: string;
  depositAmount: number;
  depositFormatted: string;
  commissionEarned: number;
  commissionFormatted: string;
  date: string;
  status: 'LOCKED_IN_ESCROW' | 'LEASE_PENDING' | 'MOVE_IN_READY' | 'COMPLETED';
}

export type AgentBottomNavTab = 'dashboard' | 'properties' | 'promotions' | 'leads' | 'calendar' | 'more';

export type PortfolioUnitStatus = 
  | 'VACANT' 
  | 'OCCUPIED' 
  | 'RESERVED' 
  | 'PENDING_VERIFICATION' 
  | 'NEEDS_ATTENTION';

export type PortfolioFilter = 
  | 'All' 
  | 'Vacant' 
  | 'Occupied' 
  | 'Reserved' 
  | 'Pending Verification' 
  | 'Needs Attention';

export type PortfolioGroupBy = 'Landlord' | 'Building' | 'Location';

export interface PortfolioUnit {
  id: string;
  unitNumber: string; // e.g. "A1", "A2", "A3"
  unitType: 'Bedsitter' | '1 Bedroom' | 'Studio' | '2 Bedroom' | 'Executive Suite' | 'Penthouse' | 'Shop' | 'Kiosk' | 'Office' | 'Shelves';
  rentMonthly: number;
  rentFormatted: string; // e.g. "KSh 10,000"
  depositMonthly: number;
  depositFormatted: string;
  floor: number;
  status: PortfolioUnitStatus;
  furnishing?: 'Unfurnished' | 'Semi-Furnished' | 'Fully Furnished';
  bedrooms: number;
  bathrooms: number;
  tenantName?: string;
  tenantPhoneMasked?: string;
  leaseExpires?: string;
  attentionReason?: string; // e.g. "Move-out inspection required in 4 days"
  pendingVerificationDetail?: string; // e.g. "Structural compliance audit with Roomee trust team"
}

export interface PortfolioAuthorizationAgreement {
  code: string; // e.g. "AUTH-AP-2026-09"
  assignedAgentId: string;
  assignedAgentName: string; // e.g. "Sarah Chebet"
  agencyName: string; // e.g. "Prime Homes Kenya"
  grantedDate: string;
  expiresDate: string;
  commissionShare: string;
  scopes: string[];
}

export interface PortfolioBuilding {
  id: string;
  name: string; // e.g. "Sunrise Apartments", "Green Court"
  landlordId: string;
  landlordName: string; // e.g. "Ahmed Properties"
  landlordPhoneMasked: string;
  landlordEmailMasked: string;
  location: string; // e.g. "Riverside Drive, Kileleshwa"
  neighborhood: string; // e.g. "Kileleshwa", "Westlands"
  image: string;
  totalUnits: number;
  isAuthorized: boolean; // True if agent Sarah is explicitly authorized to manage
  authorizationAgreement?: PortfolioAuthorizationAgreement;
  isPublished: boolean;
  isVerified: boolean;
  viewsCount: number;
  savesCount: number;
  viewingRequestsCount: number;
  completedViewingsCount: number;
  reservationsCount: number;
  units: PortfolioUnit[];
}
