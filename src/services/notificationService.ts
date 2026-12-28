/**
 * Notification & Receipt Service
 * Manages in-app notifications, browser/simulated push notifications,
 * multichannel dispatch (In-app, Push, Email-ready, SMS-ready),
 * preferences management, and legal payment receipts.
 */

import type {
  RoomeeNotification,
  NotificationCategory,
  NotificationPreferences,
  NotificationChannel,
  EmailNotificationPreferences,
} from '../types/notifications.ts';
import { authClient } from './authClient.ts';
import {
  buildPaymentVerifyUrl,
  formatStampDate,
  generateReceiptQrSvgMarkup,
  getPaidStampSvgMarkup,
} from '../utils/receiptPdfGenerator.ts';

// Backward compatibility interfaces
export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'dispatch' | 'price' | 'escrow' | 'reservation';
  read: boolean;
  metadata?: Record<string, any>;
  category?: NotificationCategory;
  categoryEmoji?: string;
  categoryLabel?: string;
}

export interface PushBanner {
  id: string;
  title: string;
  body: string;
  timeText: string;
  appName?: string;
  category?: string;
  ctaText?: string;
  propertyId?: string;
  categoryEmoji?: string;
  deepLink?: string;
  actionType?: 'PAY_RENT' | 'VIEW_PROPERTY' | 'VIEW_LEASE' | string;
  metadata?: Record<string, any>;
}

export interface ReceiptData {
  reservationId: string;
  providerReference: string;
  propertyTitle: string;
  unitNumber: string;
  address: string;
  monthlyRent: number;
  reservationFee: number;
  securityDeposit: number;
  paymentMethod: string;
  payerName: string;
  payerPhone: string;
  landlordName: string;
  paidAt: string;
  status: 'PAID' | 'CONFIRMED';
}

const STORAGE_NOTIFS_KEY = 'roomee_notifications_v2';
const STORAGE_PREFS_KEY = 'roomee_notification_preferences_v1';

export const DEFAULT_EMAIL_PREFERENCES: EmailNotificationPreferences = {
  newListings: true,
  viewingReminders: true,
  paymentConfirmations: true,
  digestCadence: 'instant',
};

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  categories: {
    properties: { in_app: true, push: true, email: true, sms: false },
    viewings: { in_app: true, push: true, email: true, sms: true },
    reservations: { in_app: true, push: true, email: true, sms: true },
    payments: { in_app: true, push: true, email: true, sms: true },
    messages: { in_app: true, push: true, email: false, sms: false },
    account: { in_app: true, push: false, email: true, sms: true },
    safety: { in_app: true, push: true, email: true, sms: true },
  },
  emailAlerts: { ...DEFAULT_EMAIL_PREFERENCES },
  global: {
    quietHoursEnabled: true,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    instantSmsUrgent: true,
    marketingEmails: false,
    userPhoneMasked: '+254 7•• ••• 419',
    userEmailMasked: 'm•••••@gmail.com',
  },
};

// Seed exact examples requested by user prompt
export const INITIAL_ROOMEE_NOTIFICATIONS: RoomeeNotification[] = [
  // 1. 🏠 NEW MATCH (Properties)
  {
    id: 'notif_new_match',
    category: 'properties',
    categoryEmoji: '🏠',
    categoryLabel: 'NEW MATCH',
    title: 'New Matches in Westlands',
    message: '3 new bedsitters match your saved search.',
    timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    timeAgo: '12m ago',
    read: false,
    channels: { in_app: true, push: true, email: true, sms: false },
    actionLabel: 'VIEW LISTINGS',
    propertyId: 'prop_sn_a3',
    smsTemplate: {
      senderId: 'ROOMEE',
      recipientMasked: '+254 7•• ••• 419',
      text: 'Roomee Alert: 3 new bedsitters matching your search "Westlands under KSh 12K" are now live. Tap: https://roomee.co.ke/s/wst',
      characterCount: 116,
      segmentCount: 1,
      gateway: 'Safaricom Daraja',
    },
    emailTemplate: {
      subject: '🏠 3 New Bedsitters Match Your Search in Westlands',
      recipient: 'mohammed.k@example.com',
      previewText: 'Fresh vacancies in Westlands under KSh 12,000/mo just published on Roomee.',
      ctaText: 'Explore New Matches',
      ctaUrl: 'https://roomee.co.ke/explore?q=Westlands',
      htmlBody: `
        <h2>New Matches for Your Saved Search</h2>
        <p>Hi Mohammed,</p>
        <p>We found 3 newly approved units matching your preferences in <strong>Westlands</strong>:</p>
        <ul>
          <li>Sunrise Apartments — Unit A1 (KSh 10,000/mo)</li>
          <li>Riverside Studio — Unit B2 (KSh 11,500/mo)</li>
          <li>Parklands View — Unit 4C (KSh 12,000/mo)</li>
        </ul>
        <p>Book an instant physical viewing anytime today!</p>
      `,
    },
  },
  // 2. ⚡ VIEWING ACCEPTED (Viewings)
  {
    id: 'notif_viewing_accepted',
    category: 'viewings',
    categoryEmoji: '⚡',
    categoryLabel: 'VIEWING ACCEPTED',
    title: 'Viewing Request Confirmed',
    message: 'James accepted your viewing request.',
    timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    timeAgo: '45m ago',
    read: false,
    channels: { in_app: true, push: true, email: true, sms: true },
    actionLabel: 'VIEW ROUTE',
    viewingId: 'vw_sn_18k',
    propertyId: 'prop_18k',
    smsTemplate: {
      senderId: 'ROOMEE',
      recipientMasked: '+254 7•• ••• 419',
      text: 'Roomee: James accepted your viewing tour for 1 Bedroom Apartment today at 2:30 PM. Live map: https://roomee.co.ke/v/sn18k',
      characterCount: 122,
      segmentCount: 1,
      gateway: 'Safaricom Daraja',
    },
    emailTemplate: {
      subject: '⚡ Viewing Accepted: Caretaker James is Assigned',
      recipient: 'mohammed.k@example.com',
      previewText: 'Your tour of 1 Bedroom Apartment, Parklands has been accepted.',
      ctaText: 'View Caretaker Directions',
      ctaUrl: 'https://roomee.co.ke/viewings',
      htmlBody: `
        <h2>Tour Confirmed!</h2>
        <p>Verified host <strong>James K.</strong> accepted your request. Keys are ready at the site.</p>
        <p>Time: <strong>Today • 2:30 PM</strong><br>Location: 14 Parklands Avenue, Westlands</p>
      `,
    },
  },
  // 3. 📍 HOST ARRIVED (Viewings)
  {
    id: 'notif_host_arrived',
    category: 'viewings',
    categoryEmoji: '📍',
    categoryLabel: 'HOST ARRIVED',
    title: 'Host On Premises',
    message: 'Your host has arrived at the property.',
    timestamp: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    timeAgo: '1h ago',
    read: false,
    channels: { in_app: true, push: true, email: false, sms: true },
    actionLabel: 'OPEN LOBBY PASS',
    viewingId: 'vw_sn_18k',
    smsTemplate: {
      senderId: 'ROOMEE',
      recipientMasked: '+254 7•• ••• 419',
      text: 'Roomee Alert: Host Elena Kiprop has arrived at Al-Noor Residency gate lobby. Meet at main entrance.',
      characterCount: 104,
      segmentCount: 1,
      gateway: 'Safaricom Daraja',
    },
  },
  // 4. 💰 PAYMENT CONFIRMED (Payments)
  {
    id: 'notif_payment_confirmed',
    category: 'payments',
    categoryEmoji: '💰',
    categoryLabel: 'PAYMENT CONFIRMED',
    title: 'M-Pesa Receipt Generated',
    message: 'KSh 1,000 payment received.',
    timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    timeAgo: '3h ago',
    read: true,
    channels: { in_app: true, push: true, email: true, sms: true },
    actionLabel: 'DOWNLOAD RECEIPT',
    reservationId: 'RM-HOLD-SN3',
    smsTemplate: {
      senderId: 'ROOMEE',
      recipientMasked: '+254 7•• ••• 419',
      text: 'Roomee Escrow: Confirmed. KSh 1,000 holding deposit received via M-Pesa Ref QK918290. Held in CBK regulated escrow.',
      characterCount: 119,
      segmentCount: 1,
      gateway: 'Safaricom Daraja',
    },
    emailTemplate: {
      subject: '💰 Receipt: KSh 1,000 Escrow Payment Confirmed',
      recipient: 'mohammed.k@example.com',
      previewText: 'Official receipt for your Roomee unit reservation deposit.',
      ctaText: 'View Escrow Receipt',
      ctaUrl: 'https://roomee.co.ke/receipts/RM-HOLD-SN3',
      htmlBody: `
        <h2>Payment Received & Guaranteed</h2>
        <p>Dear Mohammed,</p>
        <p>Your payment of <strong>KSh 1,000</strong> has been confirmed under Central Bank of Kenya financial guidelines.</p>
        <p><strong>M-Pesa Ref:</strong> QK918290<br><strong>Status:</strong> Held in Secure Escrow</p>
      `,
    },
  },
  // 5. ✓ PROPERTY RESERVED (Reservations)
  {
    id: 'notif_property_reserved',
    category: 'reservations',
    categoryEmoji: '✓',
    categoryLabel: 'PROPERTY RESERVED',
    title: 'Unit Exclusivity Lock Active',
    message: 'Your reservation has been confirmed.',
    timestamp: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    timeAgo: '4h ago',
    read: true,
    channels: { in_app: true, push: true, email: true, sms: true },
    actionLabel: 'VIEW AGREEMENT',
    reservationId: 'RM-HOLD-SN3',
    propertyId: 'prop_sn_a3',
    smsTemplate: {
      senderId: 'ROOMEE',
      recipientMasked: '+254 7•• ••• 419',
      text: 'Roomee: Unit A3 at Sunrise Apartments is now exclusively locked for you for 24 hours. Tenancy agreement ready in app.',
      characterCount: 120,
      segmentCount: 1,
      gateway: 'Safaricom Daraja',
    },
    emailTemplate: {
      subject: '✓ Unit Exclusivity Active: Sunrise Apartments #A3',
      recipient: 'mohammed.k@example.com',
      previewText: 'Your 24-hour exclusive hold on Unit A3 is confirmed.',
      ctaText: 'Complete Move-In Onboarding',
      ctaUrl: 'https://roomee.co.ke/reservations',
      htmlBody: `
        <h2>Your Unit is Locked!</h2>
        <p>All other inquiries on Unit A3 have been paused. You now have exclusive tenancy rights during agreement signing.</p>
      `,
    },
  },
  // 6. ⚠ AVAILABILITY (Properties / Landlord Desk)
  {
    id: 'notif_availability_check',
    category: 'properties',
    categoryEmoji: '⚠',
    categoryLabel: 'AVAILABILITY',
    title: 'Vacancy Freshness Check',
    message: 'Please confirm whether Unit A4 is still vacant.',
    timestamp: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
    timeAgo: '6h ago',
    read: false,
    channels: { in_app: true, push: true, email: true, sms: true },
    actionLabel: 'CONFIRM VACANCY',
    propertyId: 'prop_u_a4',
    smsTemplate: {
      senderId: 'ROOMEE',
      recipientMasked: '+254 7•• ••• 882',
      text: 'Roomee Freshness Check: Please confirm whether Unit A4 is still vacant to maintain Top Search Ranking. Reply YES or tap https://roomee.co.ke/l/a4',
      characterCount: 147,
      segmentCount: 1,
      gateway: 'Safaricom Daraja',
    },
    emailTemplate: {
      subject: '⚠ Action Required: Confirm Availability for Unit A4',
      recipient: 'james.caretaker@example.com',
      previewText: 'Keep your listing active and boosted in search results.',
      ctaText: 'Confirm Vacancy Now',
      ctaUrl: 'https://roomee.co.ke/landlord',
      htmlBody: `
        <h2>Keep Your Vacancy Fresh!</h2>
        <p>Roomee prioritizes units verified within the last 24 hours. Tap below to confirm Unit A4 is ready for tours.</p>
      `,
    },
  },
  // 7. ✉️ NEW MESSAGE (Messages)
  {
    id: 'notif_new_message',
    category: 'messages',
    categoryEmoji: '✉️',
    categoryLabel: 'NEW MESSAGE',
    title: 'Secure Chat Notification',
    message: 'James: "Yes. You can request a viewing."',
    timestamp: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    timeAgo: '20m ago',
    read: false,
    channels: { in_app: true, push: true, email: false, sms: false },
    actionLabel: 'REPLY IN CHAT',
    conversationId: 'conv_mohammed_james',
  },
  // 8. 🛡️ SAFETY (Safety)
  {
    id: 'notif_safety_shield',
    category: 'safety',
    categoryEmoji: '🛡️',
    categoryLabel: 'SAFETY SHIELD',
    title: 'Masked Identity Active',
    message: 'Personal phone numbers and contact details are masked to prevent deposit scams.',
    timestamp: new Date(Date.now() - 1000 * 60 * 480).toISOString(),
    timeAgo: '8h ago',
    read: true,
    channels: { in_app: true, push: false, email: true, sms: false },
  },
  // 9. 👤 ACCOUNT (Account)
  {
    id: 'notif_account_verified',
    category: 'account',
    categoryEmoji: '👤',
    categoryLabel: 'ACCOUNT',
    title: 'Identity Verification Approved',
    message: 'Your National ID & selfie verification has been approved for instant tours.',
    timestamp: new Date(Date.now() - 1000 * 60 * 1440).toISOString(),
    timeAgo: '1d ago',
    read: true,
    channels: { in_app: true, push: false, email: true, sms: true },
  },
];

class NotificationManager {
  private notifications: RoomeeNotification[];
  private preferences: NotificationPreferences;
  private listeners: Set<() => void> = new Set();
  private pushBannerListeners: Set<(banner: PushBanner | null) => void> = new Set();
  private activeBanner: PushBanner | null = null;
  private bannerTimeout: any = null;

  constructor() {
    this.notifications = this.loadNotifications();
    this.preferences = this.loadPreferences();
  }

  private hasBrowserStorage(): boolean {
    return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
  }

  private loadNotifications(): RoomeeNotification[] {
    if (!this.hasBrowserStorage()) {
      return INITIAL_ROOMEE_NOTIFICATIONS;
    }
    try {
      const stored = localStorage.getItem(STORAGE_NOTIFS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load notifications from storage', e);
    }
    return INITIAL_ROOMEE_NOTIFICATIONS;
  }

  private saveNotifications(notifs: RoomeeNotification[]) {
    this.notifications = notifs;
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(STORAGE_NOTIFS_KEY, JSON.stringify(notifs));
      } catch (e) {
        console.warn('Failed to save notifications', e);
      }
    }
    this.notify();
  }

  private normalizePreferences(raw: Partial<NotificationPreferences> | null | undefined): NotificationPreferences {
    const categories = {
      properties: { ...DEFAULT_PREFERENCES.categories.properties, ...(raw?.categories?.properties || {}) },
      viewings: { ...DEFAULT_PREFERENCES.categories.viewings, ...(raw?.categories?.viewings || {}) },
      reservations: { ...DEFAULT_PREFERENCES.categories.reservations, ...(raw?.categories?.reservations || {}) },
      payments: { ...DEFAULT_PREFERENCES.categories.payments, ...(raw?.categories?.payments || {}) },
      messages: { ...DEFAULT_PREFERENCES.categories.messages, ...(raw?.categories?.messages || {}) },
      account: { ...DEFAULT_PREFERENCES.categories.account, ...(raw?.categories?.account || {}) },
      safety: { ...DEFAULT_PREFERENCES.categories.safety, ...(raw?.categories?.safety || {}) },
    };

    const emailAlerts: EmailNotificationPreferences = {
      newListings: raw?.emailAlerts?.newListings ?? categories.properties.email,
      viewingReminders: raw?.emailAlerts?.viewingReminders ?? categories.viewings.email,
      paymentConfirmations: raw?.emailAlerts?.paymentConfirmations ?? categories.payments.email,
      digestCadence: raw?.emailAlerts?.digestCadence ?? DEFAULT_EMAIL_PREFERENCES.digestCadence,
      updatedAt: raw?.emailAlerts?.updatedAt,
    };

    // Ensure categories stay aligned with emailAlerts
    categories.properties.email = emailAlerts.newListings;
    categories.viewings.email = emailAlerts.viewingReminders;
    categories.payments.email = emailAlerts.paymentConfirmations;

    return {
      categories,
      emailAlerts,
      global: {
        ...DEFAULT_PREFERENCES.global,
        ...(raw?.global || {}),
      },
    };
  }

  private loadPreferences(): NotificationPreferences {
    if (!this.hasBrowserStorage()) {
      return this.normalizePreferences(DEFAULT_PREFERENCES);
    }
    try {
      const stored = localStorage.getItem(STORAGE_PREFS_KEY);
      if (stored) {
        return this.normalizePreferences(JSON.parse(stored));
      }
    } catch (e) {
      console.warn('Failed to load preferences from storage', e);
    }
    return this.normalizePreferences(DEFAULT_PREFERENCES);
  }

  public savePreferences(prefs: NotificationPreferences, syncEmailToServer: boolean = true) {
    const emailAlerts: EmailNotificationPreferences = {
      newListings: prefs.categories.properties.email,
      viewingReminders: prefs.categories.viewings.email,
      paymentConfirmations: prefs.categories.payments.email,
      digestCadence: prefs.emailAlerts?.digestCadence ?? this.preferences.emailAlerts?.digestCadence ?? 'instant',
      updatedAt: new Date().toISOString(),
    };
    this.preferences = this.normalizePreferences({ ...prefs, emailAlerts });
    if (this.hasBrowserStorage()) {
      try {
        localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(this.preferences));
      } catch (e) {
        console.warn('Failed to save preferences', e);
      }
    }
    this.notify();

    if (syncEmailToServer && typeof window !== 'undefined' && authClient.getStoredToken()) {
      void authClient
        .updateEmailPreferences({
          newListings: emailAlerts.newListings,
          viewingReminders: emailAlerts.viewingReminders,
          paymentConfirmations: emailAlerts.paymentConfirmations,
          digestCadence: emailAlerts.digestCadence,
        })
        .catch(() => {});
    }
  }

  public getPreferences(): NotificationPreferences {
    return this.normalizePreferences(this.preferences);
  }

  public getEmailPreferences(): EmailNotificationPreferences {
    const normalized = this.normalizePreferences(this.preferences);
    return {
      ...(normalized.emailAlerts || DEFAULT_EMAIL_PREFERENCES),
    };
  }

  public async updateEmailPreferences(
    patch: Partial<EmailNotificationPreferences>
  ): Promise<{
    ok: boolean;
    syncedToServer: boolean;
    preferences: EmailNotificationPreferences;
    error?: string;
  }> {
    const current = this.getEmailPreferences();
    const nextEmail: EmailNotificationPreferences = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    const nextPrefs: NotificationPreferences = {
      ...this.preferences,
      categories: {
        ...this.preferences.categories,
        properties: {
          ...this.preferences.categories.properties,
          email: nextEmail.newListings,
        },
        viewings: {
          ...this.preferences.categories.viewings,
          email: nextEmail.viewingReminders,
        },
        payments: {
          ...this.preferences.categories.payments,
          email: nextEmail.paymentConfirmations,
        },
      },
      emailAlerts: nextEmail,
    };

    this.savePreferences(nextPrefs, false);

    if (typeof window !== 'undefined' && authClient.getStoredToken()) {
      try {
        const res = await authClient.updateEmailPreferences({
          newListings: nextEmail.newListings,
          viewingReminders: nextEmail.viewingReminders,
          paymentConfirmations: nextEmail.paymentConfirmations,
          digestCadence: nextEmail.digestCadence,
        });
        if (res.ok && res.success && res.preferences) {
          const serverSynced: NotificationPreferences = {
            ...this.preferences,
            categories: {
              ...this.preferences.categories,
              properties: {
                ...this.preferences.categories.properties,
                email: res.preferences.newListings,
              },
              viewings: {
                ...this.preferences.categories.viewings,
                email: res.preferences.viewingReminders,
              },
              payments: {
                ...this.preferences.categories.payments,
                email: res.preferences.paymentConfirmations,
              },
            },
            emailAlerts: res.preferences,
          };
          this.savePreferences(serverSynced, false);
          return {
            ok: true,
            syncedToServer: true,
            preferences: res.preferences,
          };
        }
        return {
          ok: false,
          syncedToServer: false,
          preferences: nextEmail,
          error: res.error || 'Could not save email preferences to your account.',
        };
      } catch {
        return {
          ok: false,
          syncedToServer: false,
          preferences: nextEmail,
          error: 'Saved locally. Network error syncing to your account.',
        };
      }
    }

    return {
      ok: true,
      syncedToServer: false,
      preferences: nextEmail,
    };
  }

  public async syncEmailPreferencesFromServer(): Promise<EmailNotificationPreferences | null> {
    if (typeof window === 'undefined' || !authClient.getStoredToken()) {
      return null;
    }
    try {
      const res = await authClient.getEmailPreferences();
      if (res.ok && res.success && res.preferences) {
        const nextPrefs: NotificationPreferences = {
          ...this.preferences,
          categories: {
            ...this.preferences.categories,
            properties: {
              ...this.preferences.categories.properties,
              email: res.preferences.newListings,
            },
            viewings: {
              ...this.preferences.categories.viewings,
              email: res.preferences.viewingReminders,
            },
            payments: {
              ...this.preferences.categories.payments,
              email: res.preferences.paymentConfirmations,
            },
          },
          emailAlerts: res.preferences,
        };
        this.savePreferences(nextPrefs, false);
        return res.preferences;
      }
    } catch {
      // non-blocking fallback to cached preferences
    }
    return null;
  }

  public getRoomeeNotifications(): RoomeeNotification[] {
    return [...this.notifications];
  }

  /**
   * Backward-compatible getter for legacy callers
   */
  public getNotifications(): NotificationItem[] {
    return this.notifications.map((n) => ({
      id: n.id,
      title: `${n.categoryEmoji} ${n.categoryLabel}: ${n.title}`,
      message: n.message,
      time: n.timeAgo,
      type: n.category === 'reservations' ? 'reservation' : n.category === 'viewings' ? 'dispatch' : 'escrow',
      read: n.read,
      category: n.category,
      categoryEmoji: n.categoryEmoji,
      categoryLabel: n.categoryLabel,
      metadata: {
        propertyId: n.propertyId,
        viewingId: n.viewingId,
        reservationId: n.reservationId,
        actionLabel: n.actionLabel,
        ctaText: n.actionLabel,
      },
    }));
  }

  public getUnreadCount(category?: NotificationCategory): number {
    if (category) {
      return this.notifications.filter((n) => !n.read && n.category === category).length;
    }
    return this.notifications.filter((n) => !n.read).length;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public subscribePushBanner(listener: (banner: PushBanner | null) => void): () => void {
    this.pushBannerListeners.add(listener);
    listener(this.activeBanner);
    return () => this.pushBannerListeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  private notifyPushBanner(banner: PushBanner | null) {
    this.activeBanner = banner;
    this.pushBannerListeners.forEach((fn) => fn(banner));
  }

  public markAllAsRead(): void {
    const updated = this.notifications.map((n) => ({ ...n, read: true }));
    this.saveNotifications(updated);
  }

  public markAsRead(id: string): void {
    const updated = this.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    this.saveNotifications(updated);
  }

  public toggleRead(id: string): void {
    const updated = this.notifications.map((n) => (n.id === id ? { ...n, read: !n.read } : n));
    this.saveNotifications(updated);
  }

  public resetToDefaults(): void {
    if (this.hasBrowserStorage()) {
      localStorage.removeItem(STORAGE_NOTIFS_KEY);
      localStorage.removeItem(STORAGE_PREFS_KEY);
    }
    this.notifications = [...INITIAL_ROOMEE_NOTIFICATIONS];
    this.preferences = { ...DEFAULT_PREFERENCES };
    this.saveNotifications(this.notifications);
  }

  private isWithinQuietHours(): boolean {
    if (!this.preferences.global.quietHoursEnabled) return false;
    const start = this.preferences.global.quietHoursStart || '22:00';
    const end = this.preferences.global.quietHoursEnd || '07:00';
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (start <= end) {
      return hhmm >= start && hhmm <= end;
    }
    return hhmm >= start || hhmm <= end;
  }

  private resolveSmsAlertType(item: RoomeeNotification): {
    alertType: 'VIEWING_REMINDER' | 'HOST_ARRIVED' | 'PAYMENT_CONFIRMATION' | 'RESERVATION_CONFIRMED' | 'RENT_DUE_REMINDER';
    urgent: boolean;
  } {
    const label = (item.categoryLabel || '').toUpperCase();
    if (label.includes('HOST ARRIVED') || label.includes('ARRIVED')) {
      return { alertType: 'HOST_ARRIVED', urgent: true };
    }
    if (label.includes('RENT REMINDER') || label.includes('RENT DUE')) {
      return { alertType: 'RENT_DUE_REMINDER', urgent: false };
    }
    if (item.category === 'payments' || label.includes('PAYMENT')) {
      return { alertType: 'PAYMENT_CONFIRMATION', urgent: true };
    }
    if (item.category === 'reservations' || label.includes('RESERV')) {
      return { alertType: 'RESERVATION_CONFIRMED', urgent: false };
    }
    return { alertType: 'VIEWING_REMINDER', urgent: true };
  }

  private dispatchSmsViaBackend(notif: RoomeeNotification): void {
    if (typeof window === 'undefined' || !authClient.getStoredToken()) {
      return;
    }
    const { alertType, urgent } = this.resolveSmsAlertType(notif);
    if (!urgent && !this.preferences.global.instantSmsUrgent && this.isWithinQuietHours()) {
      return;
    }

    const smsBody = (notif.smsTemplate?.text || `Roomee Alert: ${notif.title} - ${notif.message}`).slice(0, 320);

    void authClient
      .authFetch('/api/notifications/sms-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertType,
          customMessage: smsBody,
          variables: {
            viewingId: notif.viewingId,
            reservationId: notif.reservationId,
            propertyTitle: notif.title,
          },
        }),
      })
      .catch(() => {
        // Non-blocking background sync; UI notifications remain responsive offline
      });
  }

  /**
   * Add high-level Roomee Notification with multichannel dispatch
   */
  public addRoomeeNotification(item: Omit<RoomeeNotification, 'id' | 'timestamp' | 'timeAgo' | 'read'>): RoomeeNotification {
    const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const smsText = item.smsTemplate?.text || `Roomee: ${item.title} - ${item.message}`;
    const populatedSmsTemplate =
      item.smsTemplate ||
      (item.channels.sms
        ? {
            senderId: 'ROOMEE',
            recipientMasked: this.preferences.global.userPhoneMasked || '+254 7•• ••• 419',
            text: smsText,
            characterCount: smsText.length,
            segmentCount: Math.max(1, Math.ceil(smsText.length / 160)),
            gateway: 'TalkSasa API v3' as const,
          }
        : undefined);

    const catPref = this.preferences.categories[item.category];
    const allowEmailChannel = catPref ? Boolean(catPref.email) : true;
    const newNotif: RoomeeNotification = {
      ...item,
      channels: {
        ...item.channels,
        email: Boolean(item.channels.email && allowEmailChannel),
      },
      smsTemplate: populatedSmsTemplate,
      id,
      timestamp: new Date().toISOString(),
      timeAgo: 'Just now',
      read: false,
    };

    const updated = [newNotif, ...this.notifications];
    this.saveNotifications(updated);

    // If push channel is enabled in user preferences, trigger push banner
    if (catPref?.push && item.channels.push) {
      this.triggerPushNotification(
        `${item.categoryEmoji} ${item.categoryLabel}`,
        item.message,
        item.category.toUpperCase(),
        item.actionLabel,
        item.propertyId,
        item.categoryEmoji
      );
    }

    // Dispatch real-time TalkSasa SMS alert when category SMS preference and channel permit
    if (catPref?.sms && item.channels.sms) {
      this.dispatchSmsViaBackend(newNotif);
    }

    return newNotif;
  }

  /**
   * Add legacy in-app notification
   */
  public addInAppNotification(notification: Omit<NotificationItem, 'id' | 'read' | 'time'> & { time?: string }): NotificationItem {
    const category: NotificationCategory = 
      notification.type === 'reservation' ? 'reservations' 
      : notification.type === 'dispatch' ? 'viewings' 
      : 'properties';

    const roomeeItem = this.addRoomeeNotification({
      category,
      categoryEmoji: category === 'reservations' ? '✓' : category === 'viewings' ? '⚡' : '🏠',
      categoryLabel: category.toUpperCase(),
      title: notification.title,
      message: notification.message,
      channels: { in_app: true, push: true, email: false, sms: false },
      propertyId: notification.metadata?.propertyId,
      actionLabel: notification.metadata?.ctaText,
    });

    return {
      id: roomeeItem.id,
      title: roomeeItem.title,
      message: roomeeItem.message,
      time: roomeeItem.timeAgo,
      type: notification.type,
      read: false,
      metadata: notification.metadata,
    };
  }

  /**
   * Trigger Push Notification (both browser system notification + mobile push banner)
   */
  public triggerPushNotification(
    title: string, 
    body: string, 
    category = 'NOTIFICATIONS',
    ctaText?: string,
    propertyId?: string,
    categoryEmoji = '⚡',
    deepLink?: string,
    actionType?: string,
    metadata?: Record<string, any>
  ): void {
    // 1. Browser Native Notification if granted
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification(title, {
            body,
            icon: '/vite.svg',
            badge: '/vite.svg',
          });
        } catch {
          // ignore notification api restrictions in iframe
        }
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            try {
              new Notification(title, { body });
            } catch {
              // ignore
            }
          }
        }).catch(() => {});
      }
    }

    // 2. High-fidelity in-app system push banner (visible across viewport)
    const banner: PushBanner = {
      id: `push_${Date.now()}`,
      title,
      body,
      timeText: 'Just now',
      appName: 'ROOMEE NAIROBI',
      category,
      ctaText,
      propertyId,
      categoryEmoji,
      deepLink,
      actionType,
      metadata,
    };

    if (this.bannerTimeout) {
      clearTimeout(this.bannerTimeout);
    }

    this.notifyPushBanner(banner);

    this.bannerTimeout = setTimeout(() => {
      this.notifyPushBanner(null);
    }, 7500);
  }

  public dismissPushBanner(): void {
    if (this.bannerTimeout) {
      clearTimeout(this.bannerTimeout);
    }
    this.notifyPushBanner(null);
  }

  /**
   * Automated Rent Payment Reminder System
   * Dispatches push notification and email 3 days before due date with 'Pay Now' deep link
   */
  public triggerRentPaymentReminder(params: {
    invoiceId: string;
    amount: number;
    dueDate: string;
    propertyName: string;
    unitNumber: string;
    tenantEmail: string;
    tenantName: string;
    daysRemaining?: number;
  }): { notificationId: string; pushDispatched: boolean; emailDispatched: boolean; deepLink: string } {
    const days = params.daysRemaining ?? 3;
    const deepLink = `#pay-rent?invoiceId=${params.invoiceId}&amount=${params.amount}`;
    const formattedAmount = `KSh ${params.amount.toLocaleString()}`;

    // 1. Dispatch Push Notification with "Pay Now" CTA and deep link
    const pushTitle = `⏰ Rent Due in ${days} Days: ${params.propertyName} ${params.unitNumber}`;
    const pushBody = `Your monthly rent of ${formattedAmount} is due on ${params.dueDate}. Avoid late penalties by clearing your balance today.`;

    this.triggerPushNotification(
      pushTitle,
      pushBody,
      'PAYMENT_REMINDER',
      'Pay Now',
      params.invoiceId,
      '⏰',
      deepLink,
      'PAY_RENT',
      {
        invoiceId: params.invoiceId,
        amount: params.amount,
        dueDate: params.dueDate,
        propertyName: params.propertyName,
        unitNumber: params.unitNumber,
      }
    );

    // 2. Dispatch Email-Ready notification with HTML template and styled Pay Now CTA
    const emailSubject = `⏰ Upcoming Rent Reminder: ${formattedAmount} Due in ${days} Days - ${params.propertyName} ${params.unitNumber}`;
    const emailHtmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0F766E 0%, #115E59 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Roomee Nairobi</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #ccfbf1; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">Automated Rent Reminder · 3 Days Notice</p>
        </div>
        <div style="padding: 32px 24px;">
          <p style="font-size: 15px; color: #1e293b; margin: 0 0 16px;">Dear <strong>${params.tenantName}</strong>,</p>
          <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 24px;">
            This is a friendly automated reminder that your rent for <strong>${params.propertyName} (${params.unitNumber})</strong> is due in <strong>${days} days</strong> on <strong>${params.dueDate}</strong>.
          </p>
          
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b; font-size: 13px;">Property & Unit:</span>
              <strong style="color: #0f172a; font-size: 13px;">${params.propertyName} — ${params.unitNumber}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b; font-size: 13px;">Due Date:</span>
              <strong style="color: #0f172a; font-size: 13px;">${params.dueDate} (${days} days remaining)</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
              <span style="color: #0f172a; font-weight: 700; font-size: 14px;">Total Amount Due:</span>
              <strong style="color: #0f766e; font-size: 18px; font-weight: 800;">${formattedAmount}</strong>
            </div>
          </div>

          <div style="text-align: center; margin: 32px 0;">
            <a href="${deepLink}" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 14px 32px; font-size: 15px; font-weight: 700; text-decoration: none; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(15, 118, 110, 0.3);">
              Pay Now (M-Pesa · Card · DPO) →
            </a>
            <p style="font-size: 11px; color: #94a3b8; margin-top: 10px;">
              Instant automated receipt generation & ledger confirmation upon payment.
            </p>
          </div>

          <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
            Roomee Real Estate Technologies Ltd · Secure Rent Collection & Escrow Engine<br/>
            Nairobi, Kenya · Need support? Contact caretaker or management in the Roomee app.
          </p>
        </div>
      </div>
    `;

    const smsEnabledForPayments = Boolean(this.preferences.categories.payments?.sms);
    const emailEnabledForPayments = Boolean(this.preferences.categories.payments?.email);
    const rentSmsText = `Roomee Rent Reminder: Monthly rent of ${formattedAmount} for ${params.propertyName} (${params.unitNumber}) is due on ${params.dueDate}. Pay in app to auto-clear ledger.`;

    const roomeeNotif = this.addRoomeeNotification({
      category: 'payments',
      categoryEmoji: '⏰',
      categoryLabel: 'RENT REMINDER',
      title: pushTitle,
      message: pushBody,
      channels: { in_app: true, push: true, email: emailEnabledForPayments, sms: smsEnabledForPayments },
      actionLabel: 'Pay Now',
      actionUrl: deepLink,
      smsTemplate: {
        senderId: 'ROOMEE',
        recipientMasked: this.preferences.global.userPhoneMasked || '+254 7•• ••• 419',
        text: rentSmsText,
        characterCount: rentSmsText.length,
        segmentCount: Math.max(1, Math.ceil(rentSmsText.length / 160)),
        gateway: 'TalkSasa API v3',
      },
      emailTemplate: emailEnabledForPayments
        ? {
            subject: emailSubject,
            recipient: params.tenantEmail,
            previewText: `Your rent of ${formattedAmount} for ${params.propertyName} is due in ${days} days.`,
            ctaText: 'Pay Now',
            ctaUrl: deepLink,
            htmlBody: emailHtmlBody,
          }
        : undefined,
    });

    return {
      notificationId: roomeeNotif.id,
      pushDispatched: true,
      emailDispatched: emailEnabledForPayments,
      deepLink,
    };
  }

  /**
   * Generate and download legal payment receipt
   */
  public async downloadReceipt(data: ReceiptData): Promise<void> {
    const formattedDate = new Date(data.paidAt).toLocaleDateString('en-KE', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const officialStampSvg = getPaidStampSvgMarkup({
      status: 'PAID',
      dateText: formatStampDate(data.paidAt),
      serial: data.reservationId,
      size: 104,
    });
    const verifyIdentifier = data.providerReference || data.reservationId;
    const verifyUrl = buildPaymentVerifyUrl(verifyIdentifier);
    const qrSvg = await generateReceiptQrSvgMarkup(verifyIdentifier, 112);

    const safeHtml = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const receiptHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Roomee Payment Receipt - ${safeHtml(data.reservationId)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 40px; color: #1e293b; background: #fff; }
    .receipt-card { max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
    .header { border-bottom: 2px dashed #cbd5e1; padding-bottom: 24px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; }
    .brand { font-size: 24px; font-weight: 900; letter-spacing: -0.5px; color: #0f172a; }
    .badge { background: #dcfce7; color: #15803d; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
    .title { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 16px; margin-bottom: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 700; }
    .value { font-size: 14px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    .table th { text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b; padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
    .table td { padding: 12px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
    .total-row { font-size: 16px; font-weight: 800; color: #0f172a; }
    .paid-stamp { display: inline-block; border: 2px solid #16a34a; color: #16a34a; font-size: 14px; font-weight: 900; padding: 4px 12px; border-radius: 6px; transform: rotate(-5deg); margin-top: 8px; }
    .verify-box { display: flex; align-items: center; gap: 14px; margin-top: 20px; padding: 14px 16px; border: 1px solid #cbd5e1; border-radius: 12px; background: #f8fafc; }
    .verify-qr { width: 84px; height: 84px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 4px; flex-shrink: 0; }
    .verify-qr svg { width: 100%; height: 100%; display: block; }
    .footer { font-size: 11px; color: #94a3b8; text-align: center; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; }
    @media print { body { margin: 0; } .receipt-card { border: none; box-shadow: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="receipt-card">
    <div class="header">
      <div>
        <div class="brand">Roomee Nairobi</div>
        <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Verified Property Reservation Receipt</div>
      </div>
      <div>
        <span class="badge">✓ PAID</span>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">Reservation ID</div>
        <div class="value">${safeHtml(data.reservationId)}</div>
      </div>
      <div>
        <div class="label">Date & Time</div>
        <div class="value">${safeHtml(formattedDate)}</div>
      </div>
      <div>
        <div class="label">M-Pesa Reference</div>
        <div class="value" style="font-family: monospace; color: #047857;">${safeHtml(data.providerReference)}</div>
      </div>
      <div>
        <div class="label">Payment Status</div>
        <div class="value" style="margin-top:6px;">${officialStampSvg}</div>
      </div>
    </div>

    <div style="margin-bottom: 24px; padding: 12px 16px; background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
      <div class="label">Reserved Property</div>
      <div class="value" style="font-size: 15px;">${safeHtml(data.propertyTitle)} (${safeHtml(data.unitNumber)})</div>
      <div style="font-size: 12px; color: #64748b; margin-top: 2px;">${safeHtml(data.address)}</div>
      <div style="font-size: 12px; color: #475569; margin-top: 4px;">Landlord / Caretaker: <strong>${safeHtml(data.landlordName)}</strong></div>
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>Line Item</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>Roomee Property Reservation Fee</strong><br>
            <span style="font-size: 11px; color: #64748b;">Secures 24-hr exclusive tenancy lock and initiates tenant onboarding.</span>
          </td>
          <td style="text-align: right; font-weight: 700; color: #047857;">KSh ${data.reservationFee.toLocaleString()}</td>
        </tr>
        <tr>
          <td>
            Monthly Rent (Payable later prior to move-in)
          </td>
          <td style="text-align: right; color: #64748b;">KSh ${data.monthlyRent.toLocaleString()}</td>
        </tr>
        <tr>
          <td>
            Security Deposit (Payable later prior to move-in)
          </td>
          <td style="text-align: right; color: #64748b;">KSh ${data.securityDeposit.toLocaleString()}</td>
        </tr>
        <tr class="total-row">
          <td style="padding-top: 16px;">AMOUNT PAID NOW (M-Pesa)</td>
          <td style="text-align: right; padding-top: 16px; font-size: 18px; color: #047857;">KSh ${data.reservationFee.toLocaleString()}</td>
        </tr>
      </tbody>
    </table>

    <div style="font-size: 12px; color: #475569; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 12px 16px;">
      <strong>Reservation Terms:</strong> This reservation holds Unit 3B exclusively. Your payment of KSh ${data.reservationFee.toLocaleString()} is safeguarded in the Roomee Escrow account in accordance with Central Bank of Kenya financial regulations.
    </div>

    <div class="verify-box">
      <div class="verify-qr">${qrSvg}</div>
      <div style="font-size: 12px; line-height: 1.45; min-width: 0;">
        <div style="font-weight: 700; color: #0f766e;">Scan QR Code to Authenticate Payment</div>
        <div style="color: #475569; margin-top: 2px;">Ref: <strong style="font-family: monospace;">${safeHtml(verifyIdentifier)}</strong></div>
        <a href="${safeHtml(verifyUrl)}" style="color: #0f766e; font-size: 11px; word-break: break-all;">${safeHtml(verifyUrl)}</a>
      </div>
    </div>

    <div class="footer">
      Roomee Real Estate Technologies Ltd · Westlands, Nairobi, Kenya · support@roomee.co.ke<br>
      Printed on ${new Date().toISOString()} · Safaricom Daraja Lipa Na M-Pesa Online
    </div>
  </div>
  <script>
    window.onload = function() {
      if (window.location.search.includes('print=true')) {
        window.print();
      }
    };
  </script>
</body>
</html>
    `;

    const blob = new Blob([receiptHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Roomee_Receipt_${data.reservationId}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export const notificationService = new NotificationManager();
