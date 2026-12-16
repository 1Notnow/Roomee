export type UserRole = 'guest' | 'hunter' | 'landlord' | 'host' | 'admin' | 'agent' | 'tenant';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  phone: string;
  avatar: string;
  rating: number;
  completedViewings: number;
  verificationStatus: 'verified' | 'pending' | 'unverified';
  location?: string;
}

export interface Caretaker {
  id: string;
  name: string;
  role: string;
  rating: number;
  reviewsCount: number;
  responseTime: string;
  avatar: string;
  phone: string;
  isOnline: boolean;
  distanceMins: number;
  verificationStatus?: 'verified' | 'pending' | 'unverified';
}

export interface Property {
  id: string;
  title: string;
  unitNumber: string;
  address: string;
  neighborhood: string;
  city: string;
  distanceMins: number;
  distanceMiles: number;
  lat: number;
  lng: number;
  xPercent: number; // for interactive SVG map positioning
  yPercent: number;
  rentMonthly: number;
  deposit: number;
  utilityEst: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  floor: number;
  status: 'vacant_now' | 'viewing_in_progress' | 'reserved' | 'occupied';
  instantTourAvailable: boolean;
  caretaker: Caretaker;
  images: string[];
  amenities: string[];
  smartLockId: string;
  lockPasscode: string;
  description: string;
  highlights: string[];
  availableDate: string;
  propertyType?: string;
  distanceKm?: number;
  isVerified?: boolean;
  isSponsored?: boolean;
  mode?: 'rent' | 'buy' | 'bnb' | 'commercial';
  commercialCategory?: 'shop' | 'kiosk' | 'office' | 'shelves';
  commercialSpecs?: {
    frontageType?: string;
    footTraffic?: 'High' | 'Medium' | 'Executive';
    powerSupply?: string;
    shelfCount?: number;
    deskCapacity?: number;
    permitReady?: boolean;
    leaseTerm?: string;
    targetUse?: string;
  };
  nightlyRate?: number;
  cleaningFee?: number;
  minNights?: number;
  maxGuests?: number;
  checkInTime?: string;
  checkOutTime?: string;
  instantBook?: boolean;
  weeklyDiscountPercent?: number;
  availability_status?: 'VACANT_NOW' | 'AVAILABLE_SOON' | 'RESERVED' | 'OCCUPIED' | 'OFF_MARKET';
  availability_confirmed_at?: string;
  availability_confirmed_by?: string;
  availability_updated_at?: string;
  freshness_category?: 'LIVE' | 'Recently Confirmed' | 'Needs Confirmation' | 'Stale';
  ranking_score?: number;
  video?: any;
  videoUrl?: string;
  videoThumbnail?: string;
  hasVideoTour?: boolean;
}

export type ViewingStep = 
  | 'idle'
  | 'searching_host'
  | 'host_matched'
  | 'host_accepted'
  | 'navigating'
  | 'arrived'
  | 'viewing_active'
  | 'viewing_completed'
  | 'checklist_complete'
  | 'reserving'
  | 'paying'
  | 'move_in_ready';

export interface ViewingSession {
  id: string;
  property: Property;
  hunter: UserProfile;
  caretaker: Caretaker;
  status: ViewingStep;
  createdAt: string;
  etaMins: number;
  checklist: {
    id: string;
    label: string;
    checked: boolean;
    area: string;
  }[];
  notes: string[];
  payment?: {
    rent: number;
    deposit: number;
    applicationFee: number;
    discount: number;
    total: number;
    method: 'mpesa' | 'apple_pay' | 'credit_card' | 'bank_transfer';
    transactionId: string;
    paidAt: string;
  };
  smartKeyIssued?: {
    code: string;
    validUntil: string;
    qrData: string;
  };
}
