export type ReviewCategory =
  | 'PROPERTY'
  | 'HOST'
  | 'LANDLORD'
  | 'AGENT'
  | 'VIEWING EXPERIENCE'
  | 'BNB STAY';

export type ReviewStatus = 'PUBLISHED' | 'REPORTED' | 'HIDDEN' | 'REMOVED';

export interface ReviewReport {
  id: string;
  reporterId?: string;
  reporterName: string;
  reporterRole: string;
  reason:
    | 'Inappropriate or abusive language'
    | 'Suspected fraud or fake review'
    | 'Conflict of interest or extortion'
    | 'Defamation or false factual claim'
    | 'Personal private phone/identity exposed'
    | 'Other community guidelines violation';
  details?: string;
  reportedAt: string;
  status: 'PENDING_REVIEW' | 'DISMISSED' | 'ACTIONED';
}

export interface ReviewResponse {
  authorId?: string;
  authorName: string;
  role: 'Landlord' | 'Host' | 'Agent' | 'Admin';
  text: string;
  respondedAt: string;
}

export interface ReviewComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: 'Hunter' | 'Tenant' | 'Host' | 'Landlord' | 'Agent' | 'Admin';
  authorAvatar?: string;
  text: string;
  createdAt: string;
  timeAgo: string;
}

export interface AdminModerationLog {
  action: 'REVIEWED' | 'HIDDEN' | 'REMOVED' | 'RESTORED';
  moderatorName: string;
  reason: string;
  timestamp: string;
}

export interface BnbStaySubRatings {
  cleanliness: number;
  accuracy: number;
  checkIn: number;
  communication: number;
}

export interface ReviewItem {
  id: string;
  category: ReviewCategory;
  targetId: string;
  targetName: string; // e.g. "Sunrise Apartments", "Elena Kiprop (Caretaker)", "Westlands Skyline Executive BNB"
  targetType: 'property' | 'host' | 'landlord' | 'agent' | 'viewing' | 'bnb';
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRoleLabel?: string; // e.g. "Verified Renter", "Verified Guest", "Roomee Member"
  rating: number; // e.g. 4.8
  content: string; // e.g. "Property matched the photos and the caretaker was helpful."
  createdAt: string;
  timeAgo: string;

  // Strict verified interaction requirement:
  // Only verified interactions may receive a "Verified Viewing" or "Verified Stay" badge
  isVerifiedViewing: boolean;
  verificationDetail?: string; // e.g. "Physical viewing verified on 18 Oct via smart lock & GPS"

  status: ReviewStatus;
  reports: ReviewReport[];
  hostResponse?: ReviewResponse;
  comments?: ReviewComment[];
  adminModeration?: AdminModerationLog;

  // Authoritative per-user like tracking (helpfulCount === likedByUserIds.length)
  likedByUserIds: string[];
  likedByNames?: string[];
  helpfulCount: number;
  unitNumber?: string;

  // BNB Stay & Host Experience fields
  propertyId?: string;
  hostId?: string;
  hostName?: string;
  hostRating?: number;
  hostHighlights?: string[];
  stayBookingId?: string;
  stayDatesLabel?: string;
  subRatings?: BnbStaySubRatings;
}
