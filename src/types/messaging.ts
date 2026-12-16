export type MessageDeliveryStatus = 'sent' | 'delivered' | 'read';

export type MessageContentType = 
  | 'text' 
  | 'property_card' 
  | 'viewing_info' 
  | 'system' 
  | 'image' 
  | 'document';

export type ContextType = 'property' | 'viewing' | 'reservation';

export type UserRoleType = 'hunter' | 'host' | 'landlord' | 'admin' | 'system';

export interface MessageParticipant {
  id: string;
  name: string;
  role: UserRoleType;
  avatar: string;
  maskedPhone: string; // e.g. "+254 7•• ••• 123" (never exposes personal phone number)
  isVerified?: boolean;
}

export interface PropertyContextData {
  id: string;
  title: string;
  rentMonthly: number;
  priceFormatted: string; // "KSh 18,000/month"
  address: string;
  neighborhood: string;
  image: string;
  bedrooms: number;
  bathrooms: number;
  unitNumber?: string;
}

export interface ViewingContextData {
  id: string;
  scheduledDate: string;
  scheduledTime: string;
  hostName: string;
  hostRole?: string;
  status: 'requested' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  viewingAddress: string;
}

export interface ReservationContextData {
  id: string;
  holdId: string; // e.g. "RM-HOLD-SN3"
  depositAmount: number;
  status: 'locked_in_escrow' | 'lease_pending' | 'active' | 'released';
  unitTitle: string;
  expiresInHours?: number;
}

export interface ConversationContext {
  type: ContextType;
  property?: PropertyContextData;
  viewing?: ViewingContextData;
  reservation?: ReservationContextData;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRoleType;
  type: MessageContentType;
  text: string;
  status: MessageDeliveryStatus;
  timestamp: string;
  timeFormatted: string;
  deliveredAt?: string;
  readAt?: string;
  
  // Rich embedded payloads
  propertyCard?: PropertyContextData;
  viewingInfo?: ViewingContextData;
  reservationInfo?: ReservationContextData;
  attachment?: {
    type: 'image' | 'document';
    url: string;
    name: string;
    size?: string;
    mimeType?: string;
  };
  
  // Security & Audit
  isSafetyWarning?: boolean;
  isFlaggedForSafety?: boolean;
}

export interface ConversationThread {
  id: string;
  title: string; // e.g. "Mohammed ↔ James"
  participants: MessageParticipant[];
  currentUserId: string; // Who the active viewer is
  connectedContext: ConversationContext;
  lastMessage: string;
  lastMessageTimestamp: string;
  lastMessageStatus: MessageDeliveryStatus;
  unreadCount: number;
  
  // Safety, Blocking & Moderation
  isBlocked: boolean;
  blockedBy?: string;
  blockedAt?: string;
  
  isReported: boolean;
  reportReason?: string;
  reportedBy?: string;
  reportedAt?: string;
  reportDetails?: string;

  // Retention & Audit Rules
  retentionPolicy: 'STANDARD_90_DAYS' | 'INVESTIGATION_HOLD_7_YEARS';
  investigationCaseId?: string;
  auditLogCount?: number;

  // Peer WhatsApp direct dial targets (raw digits only exposed for authorized thread peers)
  peerWhatsAppTargets?: Record<string, string | null>;

  messages: MessageItem[];
}

export interface P2PPeerContact {
  id: string;
  name: string;
  role: UserRoleType;
  roleLabel: string;
  avatar: string;
  maskedPhone: string;
  whatsappDigits: string | null;
  isVerified: boolean;
  isOnline: boolean;
}

export interface AbuseReportSubmission {
  conversationId: string;
  reportedUserId: string;
  reportedUserName: string;
  reason: 
    | 'off_platform_payment' 
    | 'suspicious_deposit_request' 
    | 'harassment' 
    | 'false_listing_information' 
    | 'unresponsive_host' 
    | 'other';
  customNotes?: string;
  triggerAuditRetention: boolean; // Locks thread under statutory retention
}
