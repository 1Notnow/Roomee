/**
 * Saved Searches Database & Live Property Alert Engine
 * Manages multi-neighborhood & multi-property-type alert subscriptions
 * with per-subscription Email & Push delivery channels, deduplication,
 * rate-limiting, and backend /api/property-alerts sync.
 */

import { notificationService } from '../services/notificationService.ts';
import { authClient } from '../services/authClient.ts';
import type { Property } from '../types/index.ts';

export type AvailabilityRequirement =
  | 'VACANT_NOW'
  | 'IMMEDIATE'
  | 'NEXT_14_DAYS'
  | 'NEXT_MONTH'
  | 'ANY';

export interface AlertChannels {
  email: boolean;
  push: boolean;
}

export interface SavedSearchRecord {
  id: string;
  title: string;
  location: string;
  neighborhoods: string[];
  minBudget: number;
  maxBudget: number;
  propertyTypes: string[];
  bedrooms: 'Any' | '0' | '1' | '2' | '3' | '4+';
  amenities: string[];
  availabilityRequirement: AvailabilityRequirement;
  alertsEnabled: boolean;
  alertChannel: 'PUSH' | 'IN_APP' | 'SMS' | 'EMAIL';
  channels: AlertChannels;
  subscriberEmail?: string;
  serverSubscriptionId?: string;
  lastDeliverySummary?: string;
  active: boolean;
  createdAt: string;
  lastNotifiedAt?: string;
  notifiedPropertyIds: string[];
  matchCount?: number;
}

const STORAGE_KEY = 'roomee_saved_searches_v2';
const GLOBAL_ALERTS_KEY = 'roomee_global_property_alerts_enabled_v1';

// In-memory store for guest subscription management tokens (never stored in URLs)
const guestTokensByLocalId = new Map<string, string>();

function escapeHtmlText(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeNeighborhoods(neighborhoods?: string[], location?: string): string[] {
  if (Array.isArray(neighborhoods) && neighborhoods.length > 0) {
    const cleaned = Array.from(new Set(neighborhoods.map((n) => n.trim()).filter(Boolean)));
    if (cleaned.length > 0) return cleaned;
  }
  if (location && location.trim()) {
    const split = location
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (split.length > 0) return Array.from(new Set(split));
  }
  return ['Westlands'];
}

function normalizeChannels(channels?: Partial<AlertChannels>, alertChannel?: SavedSearchRecord['alertChannel']): AlertChannels {
  if (channels && (typeof channels.email === 'boolean' || typeof channels.push === 'boolean')) {
    const email = Boolean(channels.email);
    const push = channels.push !== undefined ? Boolean(channels.push) : true;
    return email || push ? { email, push } : { email: false, push: true };
  }
  if (alertChannel === 'EMAIL') {
    return { email: true, push: false };
  }
  return { email: false, push: true };
}

function normalizeRecord(item: any): SavedSearchRecord {
  const neighborhoods = normalizeNeighborhoods(item.neighborhoods, item.location);
  const channels = normalizeChannels(item.channels, item.alertChannel);
  return {
    ...item,
    location: item.location || neighborhoods.join(', '),
    neighborhoods,
    channels,
    alertChannel: channels.push ? 'PUSH' : 'EMAIL',
    notifiedPropertyIds: Array.isArray(item.notifiedPropertyIds) ? item.notifiedPropertyIds : [],
    alertsEnabled: item.alertsEnabled ?? true,
    bedrooms: item.bedrooms || 'Any',
    propertyTypes: Array.isArray(item.propertyTypes) && item.propertyTypes.length > 0 ? item.propertyTypes : ['1 Bedroom Apartment'],
    amenities: Array.isArray(item.amenities) ? item.amenities : [],
    availabilityRequirement: item.availabilityRequirement || 'VACANT_NOW',
    active: item.active ?? true,
  };
}

export const INITIAL_SAVED_SEARCHES: SavedSearchRecord[] = [
  {
    id: 'ss_westlands_1bed',
    title: 'Westlands 1-Bedroom under 25K',
    location: 'Westlands',
    neighborhoods: ['Westlands'],
    minBudget: 15000,
    maxBudget: 25000,
    propertyTypes: ['1 Bedroom Apartment'],
    bedrooms: '1',
    amenities: ['Constant Water', 'Security', 'Wi-Fi'],
    availabilityRequirement: 'VACANT_NOW',
    alertsEnabled: true,
    alertChannel: 'PUSH',
    channels: { email: true, push: true },
    subscriberEmail: 'mohammed.hunter@roomee.co.ke',
    active: true,
    createdAt: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
    notifiedPropertyIds: [],
    matchCount: 2,
  },
  {
    id: 'ss_ngara_bedsitter',
    title: 'Ngara Bedsitter with Constant Water',
    location: 'Ngara',
    neighborhoods: ['Ngara'],
    minBudget: 8000,
    maxBudget: 14000,
    propertyTypes: ['Bedsitter', 'Studio'],
    bedrooms: '0',
    amenities: ['Constant Water', 'Security'],
    availabilityRequirement: 'IMMEDIATE',
    alertsEnabled: true,
    alertChannel: 'PUSH',
    channels: { email: false, push: true },
    active: true,
    createdAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    notifiedPropertyIds: [],
    matchCount: 1,
  },
  {
    id: 'ss_parklands_2bed',
    title: 'Parklands 2-Bedroom with Parking & Wi-Fi',
    location: 'Parklands',
    neighborhoods: ['Parklands'],
    minBudget: 30000,
    maxBudget: 60000,
    propertyTypes: ['2 Bedroom Apartment'],
    bedrooms: '2',
    amenities: ['Parking', 'Wi-Fi', 'Security'],
    availabilityRequirement: 'ANY',
    alertsEnabled: false,
    alertChannel: 'PUSH',
    channels: { email: true, push: true },
    subscriberEmail: 'mohammed.hunter@roomee.co.ke',
    active: true,
    createdAt: new Date(Date.now() - 10 * 86400 * 1000).toISOString(),
    notifiedPropertyIds: [],
    matchCount: 3,
  },
];

let savedSearchesCache: SavedSearchRecord[] = [];
let globalAlertsEnabled = true;
let isStoreInitialized = false;
let storageListenerAttached = false;

type Listener = (searches: SavedSearchRecord[]) => void;
const listeners = new Set<Listener>();

function hasBrowserStorage(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function attachStorageListener(): void {
  if (storageListenerAttached || typeof window === 'undefined') return;
  storageListenerAttached = true;
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY || e.key === GLOBAL_ALERTS_KEY) {
      isStoreInitialized = false;
      initStore();
      const snapshot = [...savedSearchesCache];
      listeners.forEach((fn) => {
        try {
          fn(snapshot);
        } catch (err) {
          console.error(err);
        }
      });
    }
  });
}

function initStore(): SavedSearchRecord[] {
  isStoreInitialized = true;
  if (!hasBrowserStorage()) {
    savedSearchesCache = INITIAL_SAVED_SEARCHES.map(normalizeRecord);
    return savedSearchesCache;
  }
  attachStorageListener();
  try {
    const rawGlobal = localStorage.getItem(GLOBAL_ALERTS_KEY);
    if (rawGlobal !== null) {
      globalAlertsEnabled = rawGlobal === 'true';
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        savedSearchesCache = parsed.map(normalizeRecord);
        return savedSearchesCache;
      }
    }
  } catch (e) {
    console.warn('Failed to load saved searches from storage', e);
  }

  savedSearchesCache = INITIAL_SAVED_SEARCHES.map(normalizeRecord);
  saveToStorage();
  return savedSearchesCache;
}

function saveToStorage() {
  if (!hasBrowserStorage()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSearchesCache));
    localStorage.setItem(GLOBAL_ALERTS_KEY, String(globalAlertsEnabled));
  } catch (e) {
    console.warn('Failed to persist saved searches', e);
  }
}

async function syncCreateToServer(record: SavedSearchRecord): Promise<{
  ok: boolean;
  serverSubscriptionId?: string;
  error?: string;
}> {
  if (typeof window === 'undefined') return { ok: false };
  try {
    const res = await authClient.authFetch('/api/property-alerts/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: record.title,
        neighborhoods: record.neighborhoods,
        propertyTypes: record.propertyTypes,
        minBudget: record.minBudget,
        maxBudget: record.maxBudget,
        bedrooms: record.bedrooms,
        amenities: record.amenities,
        availabilityRequirement: record.availabilityRequirement,
        channels: record.channels,
        subscriberEmail: record.subscriberEmail,
        alertsEnabled: record.alertsEnabled,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.subscription?.id) {
      if (data.guestToken) {
        guestTokensByLocalId.set(record.id, data.guestToken);
      }
      SavedSearchesDb.update(
        record.id,
        {
          serverSubscriptionId: data.subscription.id,
          subscriberEmail: data.subscription.subscriberEmail || record.subscriberEmail,
        },
        false
      );
      return { ok: true, serverSubscriptionId: data.subscription.id };
    }
    return { ok: false, error: data.error };
  } catch {
    return { ok: false };
  }
}

async function syncPatchToServer(record: SavedSearchRecord): Promise<void> {
  if (typeof window === 'undefined' || !record.serverSubscriptionId) return;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const guestToken = guestTokensByLocalId.get(record.id);
  if (guestToken) {
    headers['x-alert-token'] = guestToken;
  }
  try {
    await authClient.authFetch(`/api/property-alerts/subscriptions/${encodeURIComponent(record.serverSubscriptionId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        title: record.title,
        neighborhoods: record.neighborhoods,
        propertyTypes: record.propertyTypes,
        minBudget: record.minBudget,
        maxBudget: record.maxBudget,
        bedrooms: record.bedrooms,
        amenities: record.amenities,
        availabilityRequirement: record.availabilityRequirement,
        channels: record.channels,
        subscriberEmail: record.subscriberEmail,
        alertsEnabled: record.alertsEnabled,
      }),
    });
  } catch {
    // Non-blocking sync
  }
}

async function syncDeleteToServer(record: SavedSearchRecord): Promise<void> {
  if (typeof window === 'undefined') return;
  const guestToken = guestTokensByLocalId.get(record.id);
  const targetId =
    record.serverSubscriptionId ||
    (authClient.getStoredUser() || guestToken ? record.id : undefined);
  if (!targetId) return;
  const headers: Record<string, string> = {};
  if (guestToken) {
    headers['x-alert-token'] = guestToken;
  }
  try {
    await authClient.authFetch(`/api/property-alerts/subscriptions/${encodeURIComponent(targetId)}`, {
      method: 'DELETE',
      headers,
    });
    guestTokensByLocalId.delete(record.id);
  } catch {
    // Non-blocking
  }
}

async function dispatchServerNotification(
  record: SavedSearchRecord,
  property: Property
): Promise<{
  emailSent: boolean;
  emailStatusNote?: string;
} | null> {
  if (typeof window === 'undefined') return null;

  let serverId = record.serverSubscriptionId;
  if (!serverId) {
    const synced = await syncCreateToServer(record);
    serverId = synced.serverSubscriptionId;
  }
  if (!serverId) return null;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const guestToken = guestTokensByLocalId.get(record.id);
  if (guestToken) {
    headers['x-alert-token'] = guestToken;
  }

  try {
    const res = await authClient.authFetch(
      `/api/property-alerts/subscriptions/${encodeURIComponent(serverId)}/dispatch`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          property: {
            id: property.id,
            title: property.title,
            neighborhood: property.neighborhood,
            propertyType: property.propertyType || 'Apartment',
            bedrooms: property.bedrooms ?? 1,
            rentMonthly: property.rentMonthly,
            nightlyRate: property.nightlyRate,
            mode: property.mode || 'rent',
          },
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.delivery) {
      SavedSearchesDb.update(
        record.id,
        { lastDeliverySummary: data.delivery.emailStatusNote },
        false
      );
      return {
        emailSent: Boolean(data.delivery.emailSent),
        emailStatusNote: data.delivery.emailStatusNote,
      };
    }
  } catch {
    // Non-blocking fallback to in-app alert
  }
  return null;
}

export interface CreateSavedSearchCriteria {
  title?: string;
  location?: string;
  neighborhoods?: string[];
  minBudget: number;
  maxBudget: number;
  propertyTypes?: string[];
  bedrooms?: 'Any' | '0' | '1' | '2' | '3' | '4+';
  amenities?: string[];
  requirements?: string[];
  searchRadiusKm?: number;
  moveIn?: string;
  availabilityRequirement?: AvailabilityRequirement;
  alertsEnabled?: boolean;
  alertChannel?: 'PUSH' | 'IN_APP' | 'SMS' | 'EMAIL';
  channels?: Partial<AlertChannels>;
  subscriberEmail?: string;
}

export const SavedSearchesDb = {
  getAll(): SavedSearchRecord[] {
    if (!isStoreInitialized) {
      initStore();
    }
    return [...savedSearchesCache];
  },

  getById(id: string): SavedSearchRecord | undefined {
    return this.getAll().find((s) => s.id === id);
  },

  isGlobalAlertsEnabled(): boolean {
    if (!isStoreInitialized) {
      initStore();
    }
    return globalAlertsEnabled;
  },

  setGlobalAlerts(enabled: boolean): void {
    if (!isStoreInitialized) {
      initStore();
    }
    globalAlertsEnabled = enabled;
    saveToStorage();
    this.notify();
  },

  create(criteria: CreateSavedSearchCriteria): SavedSearchRecord {
    if (!isStoreInitialized) {
      initStore();
    }

    const neighborhoods = normalizeNeighborhoods(criteria.neighborhoods, criteria.location);
    const loc = neighborhoods.join(', ');
    const types =
      criteria.propertyTypes && criteria.propertyTypes.length > 0
        ? Array.from(new Set(criteria.propertyTypes.map((t) => t.trim()).filter(Boolean)))
        : ['1 Bedroom Apartment'];

    const bedrooms = criteria.bedrooms || 'Any';
    const channels = normalizeChannels(criteria.channels, criteria.alertChannel);
    const storedEmail = authClient.getStoredUser()?.email;
    const subscriberEmail = (criteria.subscriberEmail || storedEmail || '').trim() || undefined;

    const locShort =
      neighborhoods.slice(0, 2).join(', ') +
      (neighborhoods.length > 2 ? ` +${neighborhoods.length - 2}` : '');
    const budgetText =
      criteria.maxBudget >= 200000
        ? criteria.minBudget > 0
          ? `KSh ${criteria.minBudget.toLocaleString()}+`
          : 'Any budget'
        : `KSh ${criteria.minBudget.toLocaleString()}–${criteria.maxBudget.toLocaleString()}`;
    const defaultTitle = `${locShort} ${
      bedrooms !== 'Any' ? (bedrooms === '0' ? 'Bedsitter' : `${bedrooms}-Bed`) : types[0]
    } (${budgetText})`;

    const newRecord: SavedSearchRecord = {
      id: `ss_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: criteria.title?.trim() || defaultTitle,
      location: loc,
      neighborhoods,
      minBudget: criteria.minBudget || 0,
      maxBudget: criteria.maxBudget || 200000,
      propertyTypes: types,
      bedrooms,
      amenities: criteria.amenities || [],
      availabilityRequirement: criteria.availabilityRequirement || 'VACANT_NOW',
      alertsEnabled: criteria.alertsEnabled ?? true,
      alertChannel: channels.push ? 'PUSH' : 'EMAIL',
      channels,
      subscriberEmail,
      active: true,
      createdAt: new Date().toISOString(),
      notifiedPropertyIds: [],
      matchCount: 0,
    };

    savedSearchesCache = [newRecord, ...savedSearchesCache];
    saveToStorage();
    this.notify();

    void syncCreateToServer(newRecord);
    return newRecord;
  },

  async createAndSync(criteria: CreateSavedSearchCriteria): Promise<{
    record: SavedSearchRecord;
    serverSynced: boolean;
    error?: string;
  }> {
    const record = this.create(criteria);
    const syncRes = await syncCreateToServer(record);
    return {
      record: this.getById(record.id) || record,
      serverSynced: syncRes.ok,
      error: syncRes.error,
    };
  },

  update(
    id: string,
    patch: Partial<SavedSearchRecord>,
    syncServer: boolean = true
  ): SavedSearchRecord | undefined {
    if (!isStoreInitialized) {
      initStore();
    }
    let updated: SavedSearchRecord | undefined;
    savedSearchesCache = savedSearchesCache.map((s) => {
      if (s.id === id) {
        const merged = { ...s, ...patch };
        updated = normalizeRecord(merged);
        return updated;
      }
      return s;
    });
    if (updated) {
      saveToStorage();
      this.notify();
      if (syncServer) {
        void syncPatchToServer(updated);
      }
    }
    return updated;
  },

  toggleAlerts(id: string, enabled?: boolean): boolean {
    const target = this.getById(id);
    if (!target) return false;
    const nextVal = enabled !== undefined ? enabled : !target.alertsEnabled;
    this.update(id, { alertsEnabled: nextVal });
    return nextVal;
  },

  toggleChannel(id: string, channel: 'email' | 'push'): AlertChannels | undefined {
    const target = this.getById(id);
    if (!target) return undefined;
    const current = normalizeChannels(target.channels, target.alertChannel);
    const next: AlertChannels = {
      ...current,
      [channel]: !current[channel],
    };
    if (!next.email && !next.push) {
      // Prevent turning off both channels at once; keep the other channel on
      return current;
    }
    this.update(id, {
      channels: next,
      alertChannel: next.push ? 'PUSH' : 'EMAIL',
    });
    return next;
  },

  remove(id: string): boolean {
    if (!isStoreInitialized) {
      initStore();
    }
    const target = this.getById(id);
    const prevLen = savedSearchesCache.length;
    savedSearchesCache = savedSearchesCache.filter((s) => s.id !== id);
    if (savedSearchesCache.length !== prevLen) {
      saveToStorage();
      this.notify();
      if (target) {
        void syncDeleteToServer(target);
      }
      return true;
    }
    return false;
  },

  matchesProperty(search: SavedSearchRecord, property: Property): boolean {
    if (!search.active) return false;

    const neighborhoods = normalizeNeighborhoods(search.neighborhoods, search.location);
    const isAnyNeighborhood = neighborhoods.some((n) => {
      const lower = n.toLowerCase();
      return lower === 'any' || lower === 'all' || lower === 'all nairobi';
    });

    if (!isAnyNeighborhood) {
      const hay = `${property.neighborhood || ''} ${property.address || ''} ${property.city || ''}`.toLowerCase();
      const matchedAnyHood = neighborhoods.some((n) => hay.includes(n.toLowerCase()));
      if (!matchedAnyHood) {
        return false;
      }
    }

    const effectiveRate =
      property.mode === 'bnb' ? property.nightlyRate || property.rentMonthly : property.rentMonthly;
    if (search.minBudget > 0 && effectiveRate < search.minBudget) {
      return false;
    }
    if (search.maxBudget > 0 && search.maxBudget < 200000 && effectiveRate > search.maxBudget) {
      return false;
    }

    if (search.bedrooms && search.bedrooms !== 'Any') {
      const targetBeds = parseInt(search.bedrooms, 10);
      if (!isNaN(targetBeds)) {
        if (targetBeds === 4) {
          if ((property.bedrooms ?? 0) < 4) return false;
        } else if ((property.bedrooms ?? 0) !== targetBeds) {
          return false;
        }
      }
    }

    if (search.propertyTypes && search.propertyTypes.length > 0) {
      const propType = (property.propertyType || '').toLowerCase();
      const propTitle = (property.title || '').toLowerCase();
      const matchesAnyType = search.propertyTypes.some((t) => {
        const typeStr = t.toLowerCase();
        if (typeStr.includes('bnb') || typeStr.includes('short stay')) {
          return property.mode === 'bnb' || propType.includes('bnb') || propTitle.includes('bnb');
        }
        if (typeStr.includes('commercial')) {
          return (
            property.mode === 'commercial' ||
            propType.includes('shop') ||
            propType.includes('kiosk') ||
            propType.includes('office') ||
            propType.includes('shel')
          );
        }
        return (
          propType.includes(typeStr) ||
          propTitle.includes(typeStr) ||
          (typeStr.includes('1 bedroom') && property.bedrooms === 1) ||
          (typeStr.includes('2 bedroom') && property.bedrooms === 2) ||
          (typeStr.includes('3 bedroom') && property.bedrooms === 3) ||
          ((typeStr.includes('bedsitter') || typeStr.includes('studio')) &&
            property.mode !== 'commercial' &&
            property.bedrooms === 0)
        );
      });
      if (!matchesAnyType) {
        return false;
      }
    }

    if (search.amenities && search.amenities.length > 0) {
      const propAmenities = (property.amenities || []).map((a) => a.toLowerCase());
      const hasAllRequired = search.amenities.every((req) => {
        const reqLower = req.toLowerCase();
        return propAmenities.some((pa) => pa.includes(reqLower) || reqLower.includes(pa));
      });
      if (!hasAllRequired) {
        return false;
      }
    }

    if (search.availabilityRequirement === 'VACANT_NOW' || search.availabilityRequirement === 'IMMEDIATE') {
      const isVacant =
        property.status === 'vacant_now' ||
        property.availability_status === 'VACANT_NOW' ||
        (property.status as string) === 'vacant' ||
        property.availableDate?.toLowerCase().includes('immediate') ||
        property.availableDate?.toLowerCase().includes('tonight');
      if (!isVacant) {
        return false;
      }
    }

    return true;
  },

  checkAndNotifyMatchingSearches(property: Property): number {
    if (!this.isGlobalAlertsEnabled()) {
      return 0;
    }

    const searches = this.getAll();
    let notifiedCount = 0;
    const nowIso = new Date().toISOString();

    searches.forEach((search) => {
      if (!search.alertsEnabled) return;
      if (search.notifiedPropertyIds && search.notifiedPropertyIds.includes(property.id)) {
        return;
      }
      if (!this.matchesProperty(search, property)) {
        return;
      }

      if (search.lastNotifiedAt) {
        const elapsedSecs = (Date.now() - new Date(search.lastNotifiedAt).getTime()) / 1000;
        if (elapsedSecs < 60) {
          return;
        }
      }

      const updatedIds = [...(search.notifiedPropertyIds || []), property.id];
      this.update(
        search.id,
        {
          notifiedPropertyIds: updatedIds,
          lastNotifiedAt: nowIso,
          matchCount: (search.matchCount || 0) + 1,
        },
        false
      );

      this.dispatchPropertyAlert(property, search);
      notifiedCount++;
    });

    return notifiedCount;
  },

  dispatchPropertyAlert(property: Property, savedSearch: SavedSearchRecord): void {
    const channels = normalizeChannels(savedSearch.channels, savedSearch.alertChannel);
    const effectiveRate =
      property.mode === 'bnb' ? property.nightlyRate || property.rentMonthly : property.rentMonthly;
    const priceLabel = `KSh ${Number(effectiveRate || 0).toLocaleString()}${
      property.mode === 'bnb' ? '/night' : '/mo'
    }`;
    const typeLabel =
      property.mode === 'bnb'
        ? 'BNB stay'
        : property.mode === 'commercial'
        ? property.propertyType || 'commercial space'
        : property.propertyType ||
          (property.bedrooms === 0
            ? 'bedsitter'
            : property.bedrooms === 1
            ? '1-bedroom apartment'
            : `${property.bedrooms}-bedroom apartment`);

    const title =
      property.mode === 'commercial'
        ? `New commercial space available in ${property.neighborhood || 'Nairobi'}!`
        : `New home available in ${property.neighborhood || 'Nairobi'}!`;
    const message = `${typeLabel} (${priceLabel}) matching "${savedSearch.title}" is now available.`;

    // 1. Push Notification Banner + Browser Notification API if Push enabled
    if (channels.push) {
      notificationService.triggerPushNotification(
        title,
        message,
        'NEW_PROPERTY_ALERT',
        'View Property',
        property.id,
        '🏠',
        `#property-${property.id}`,
        'VIEW_PROPERTY',
        {
          searchId: savedSearch.id,
          searchTitle: savedSearch.title,
          propertyId: property.id,
          propertyTitle: property.title,
          unitNumber: property.unitNumber,
          rentMonthly: effectiveRate,
          neighborhood: property.neighborhood,
          ctaPrimary: 'View Property',
          ctaSecondary: 'View Now',
        }
      );
    }

    // 2. Email Notification check & escaped HTML email preview template
    const emailPrefAllowed = notificationService.getEmailPreferences().newListings !== false;
    const recipientEmail =
      savedSearch.subscriberEmail || authClient.getStoredUser()?.email || 'subscriber@roomee.co.ke';
    const emailEnabled = Boolean(channels.email && emailPrefAllowed);

    const safeTitle = escapeHtmlText(property.title);
    const safeNeighborhood = escapeHtmlText(property.neighborhood || 'Nairobi');
    const safeType = escapeHtmlText(typeLabel);
    const safeSearchTitle = escapeHtmlText(savedSearch.title);
    const safePrice = escapeHtmlText(priceLabel);

    notificationService.addRoomeeNotification({
      category: 'properties',
      categoryEmoji: '🏠',
      categoryLabel: 'NEW MATCH',
      title,
      message,
      propertyId: property.id,
      actionLabel: 'VIEW PROPERTY',
      channels: {
        in_app: true,
        push: channels.push,
        email: emailEnabled,
        sms: false,
      },
      emailTemplate: emailEnabled
        ? {
            subject: `New Listing Alert: ${typeLabel} in ${property.neighborhood || 'Nairobi'} (${priceLabel})`,
            recipient: recipientEmail,
            previewText: message,
            ctaText: 'View Listing Details',
            ctaUrl: `#property-${encodeURIComponent(property.id)}`,
            htmlBody: `
              <h2>New Listing Match: ${safeTitle}</h2>
              <p>A <strong>${safeType}</strong> in <strong>${safeNeighborhood}</strong> (${safePrice}) matches your alert <strong>${safeSearchTitle}</strong>.</p>
            `,
          }
        : undefined,
    });

    // 3. Fire real server email / delivery audit in background
    if (emailEnabled || channels.push) {
      void dispatchServerNotification(savedSearch, property);
    }
  },

  notifyMatchingPropertyAvailable(property: Property, savedSearch?: SavedSearchRecord): void {
    if (savedSearch) {
      this.dispatchPropertyAlert(property, savedSearch);
    } else {
      this.checkAndNotifyMatchingSearches(property);
    }
  },

  async triggerTestAlert(
    searchId: string,
    property: Property
  ): Promise<{ pushTriggered: boolean; emailTriggered: boolean; note: string }> {
    const search = this.getById(searchId);
    if (!search) {
      return { pushTriggered: false, emailTriggered: false, note: 'Subscription not found.' };
    }

    const filtered = (search.notifiedPropertyIds || []).filter((id) => id !== property.id);
    this.update(search.id, { notifiedPropertyIds: filtered }, false);

    const channels = normalizeChannels(search.channels, search.alertChannel);
    this.dispatchPropertyAlert(property, search);

    const serverRes = await dispatchServerNotification(search, property);
    const parts: string[] = [];
    if (channels.push) parts.push('Push alert triggered');
    if (channels.email) {
      parts.push(
        serverRes?.emailSent
          ? 'Email sent via SMTP'
          : serverRes?.emailStatusNote || 'Email alert prepared'
      );
    }

    return {
      pushTriggered: channels.push,
      emailTriggered: channels.email,
      note: parts.join(' & ') || 'Alert dispatched',
    };
  },

  resetDeduplication(searchId: string): void {
    this.update(searchId, { notifiedPropertyIds: [] }, false);
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  notify() {
    const all = this.getAll();
    listeners.forEach((fn) => {
      try {
        fn(all);
      } catch (e) {
        console.error(e);
      }
    });
  },
};
