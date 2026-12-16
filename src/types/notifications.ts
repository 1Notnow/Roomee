export type NotificationCategory = 
  | 'properties' 
  | 'viewings' 
  | 'reservations' 
  | 'payments' 
  | 'messages' 
  | 'account' 
  | 'safety';

export type NotificationChannel = 'in_app' | 'push' | 'email' | 'sms';

export interface ChannelDispatchStatus {
  in_app: boolean;
  push: boolean;
  email: boolean;
  sms: boolean;
}

export interface EmailReadyTemplate {
  subject: string;
  previewText: string;
  recipient: string;
  ctaText?: string;
  ctaUrl?: string;
  htmlBody: string;
}

export interface SmsReadyTemplate {
  senderId: string; // e.g. "ROOMEE"
  recipientMasked: string; // e.g. "+254 7•• ••• 419"
  text: string;
  characterCount: number;
  segmentCount: number; // Standard 160-char SMS segments
  gateway: 'TalkSasa API v3' | 'Safaricom Daraja' | 'Airtel Africa' | 'AfricasTalking';
}

export interface RoomeeNotification {
  id: string;
  category: NotificationCategory;
  categoryEmoji: string; // 🏠, ⚡, 📍, 💰, ✓, ⚠, 🛡️, ✉️
  categoryLabel: string; // "NEW MATCH", "VIEWING ACCEPTED", "HOST ARRIVED", "PAYMENT CONFIRMED", etc.
  title: string;
  message: string;
  timestamp: string;
  timeAgo: string;
  read: boolean;
  
  // Multichannel support: In-app, Push, Email-ready, SMS-ready
  channels: ChannelDispatchStatus;
  
  // Rich Context & Actions
  actionLabel?: string;
  actionUrl?: string;
  propertyId?: string;
  viewingId?: string;
  reservationId?: string;
  conversationId?: string;
  
  // Ready templates
  emailTemplate?: EmailReadyTemplate;
  smsTemplate?: SmsReadyTemplate;
}

export interface CategoryPreference {
  in_app: boolean;
  push: boolean;
  email: boolean;
  sms: boolean;
}

export type EmailAlertDigestCadence = 'instant' | 'daily_digest' | 'weekly_digest';

export interface EmailNotificationPreferences {
  newListings: boolean;
  viewingReminders: boolean;
  paymentConfirmations: boolean;
  digestCadence: EmailAlertDigestCadence;
  updatedAt?: string;
}

export interface NotificationPreferences {
  categories: {
    properties: CategoryPreference;
    viewings: CategoryPreference;
    reservations: CategoryPreference;
    payments: CategoryPreference;
    messages: CategoryPreference;
    account: CategoryPreference;
    safety: CategoryPreference;
  };
  emailAlerts?: EmailNotificationPreferences;
  global: {
    quietHoursEnabled: boolean;
    quietHoursStart: string; // "22:00"
    quietHoursEnd: string;   // "07:00"
    instantSmsUrgent: boolean;
    marketingEmails: boolean;
    userPhoneMasked: string;
    userEmailMasked: string;
  };
}
