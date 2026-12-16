export interface HostPerformanceMetrics {
  successfulViewingsRate: number; // e.g. 96 for 96%
  acceptanceReliabilityRate: number; // e.g. 92 for 92%
  avgResponseTime: string; // e.g. "2 mins"
  punctualityRate: number; // e.g. 98%
  completedViewings: number; // 124 Viewings
}

export interface HostVerificationBadges {
  identityVerified: boolean; // "✓ Identity Verified"
  identityVerifiedDate: string;
  propertyHostVerified: boolean; // "✓ Property Host Verified"
  propertyHostVerifiedDate: string;
  accreditationAuthority: string;
}

export interface HostServiceGuide {
  viewingHours: string;
  checkInSupport: string;
  languages: string[];
  meetingProtocol: string;
  escrowRefundWindowHours: number;
}

export interface PublicTrustProfile {
  id: string;
  name: string; // e.g. "James K."
  role: string; // e.g. "Verified Property Host"
  agencyOrBuilding: string; // e.g. "Sunrise Apartments · Westlands"
  avatar: string;
  rating: number; // e.g. 4.8
  viewingsCount: number; // 124 Viewings
  memberSince: string; // "2026"
  isOnline: boolean;
  responseTime: string;
  verificationStatus?: 'verified' | 'pending' | 'unverified';

  // Verification Badges
  badges: HostVerificationBadges;

  // Performance (e.g. 96% successful viewings, 92% acceptance reliability)
  performance: HostPerformanceMetrics;

  // Bio & Jurisdictions
  bio: string;
  coverageAreas: string[];
  assignedProperties: {
    id: string;
    name: string;
    unitCount: number;
  }[];

  // Renter Viewing & Check-In Guide
  serviceGuide?: HostServiceGuide;

  // Safety & Code of Conduct
  roomeeAccreditationNumber: string; // e.g. "RM-HST-2026-084"
  backgroundCheckStatus: 'PASSED' | 'CLEAR';
}
