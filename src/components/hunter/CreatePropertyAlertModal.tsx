import React, { useState, useEffect } from 'react';
import {
  X,
  Bell,
  MapPin,
  DollarSign,
  Home,
  BedDouble,
  Sparkles,
  Check,
  Calendar,
  Mail,
  BellRing,
  Plus,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import {
  SavedSearchesDb,
  SavedSearchRecord,
  AvailabilityRequirement,
} from '../../data/savedSearchesDb.ts';
import { authClient } from '../../services/authClient.ts';
import { notificationService } from '../../services/notificationService.ts';

interface CreatePropertyAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (record: SavedSearchRecord) => void;
  initialValues?: Partial<SavedSearchRecord>;
  editingRecord?: SavedSearchRecord | null;
}

const NAIROBI_LOCATIONS = [
  'All Nairobi',
  'Westlands',
  'Kilimani',
  'Parklands',
  'Ngara',
  'Lavington',
  'Kileleshwa',
  'Upper Hill',
  'Riverside Drive',
  'South B',
  'Ruaka',
  'Thika Road',
];

const PROPERTY_TYPES = [
  'Bedsitter',
  'Studio',
  '1 Bedroom Apartment',
  '2 Bedroom Apartment',
  '3 Bedroom Apartment',
  'Townhouse / Maisonette',
  'BNB / Short Stay',
];

const AMENITIES = [
  'Constant Water',
  'Borehole Backup',
  'High-Speed Wi-Fi',
  'Dedicated Parking',
  'CCTV Security',
  'Backup Generator',
  'Furnished',
];

const AVAILABILITY_OPTIONS: { id: AvailabilityRequirement; label: string; desc: string }[] = [
  { id: 'VACANT_NOW', label: 'Vacant Now', desc: 'Ready for immediate move-in' },
  { id: 'NEXT_14_DAYS', label: 'Next 14 Days', desc: 'Becoming vacant this fortnight' },
  { id: 'ANY', label: 'Any Availability', desc: 'Notify on all matching listings' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const CreatePropertyAlertModal: React.FC<CreatePropertyAlertModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  initialValues,
  editingRecord,
}) => {
  if (!isOpen) return null;

  const source = editingRecord || initialValues;
  const signedInEmail = authClient.getStoredUser()?.email || '';

  const initialNeighborhoods = (() => {
    if (source?.neighborhoods && source.neighborhoods.length > 0) {
      return source.neighborhoods;
    }
    if (source?.location) {
      const parsed = source.location
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsed.length > 0) return parsed;
    }
    return ['Westlands'];
  })();

  const [title, setTitle] = useState(source?.title || '');
  const [neighborhoods, setNeighborhoods] = useState<string[]>(initialNeighborhoods);
  const [customNeighborhood, setCustomNeighborhood] = useState('');
  const [minBudget, setMinBudget] = useState<number>(source?.minBudget ?? 0);
  const [maxBudget, setMaxBudget] = useState<number>(source?.maxBudget ?? 45000);
  const [propertyTypes, setPropertyTypes] = useState<string[]>(
    source?.propertyTypes && source.propertyTypes.length > 0
      ? source.propertyTypes
      : ['1 Bedroom Apartment']
  );
  const [bedrooms, setBedrooms] = useState<'Any' | '0' | '1' | '2' | '3' | '4+'>(
    source?.bedrooms || 'Any'
  );
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    source?.amenities || []
  );
  const [availability, setAvailability] = useState<AvailabilityRequirement>(
    source?.availabilityRequirement || 'VACANT_NOW'
  );
  const [emailEnabled, setEmailEnabled] = useState<boolean>(
    source?.channels?.email ?? true
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(
    source?.channels?.push ?? true
  );
  const [subscriberEmail, setSubscriberEmail] = useState<string>(
    source?.subscriberEmail || signedInEmail
  );
  const [browserPushPermission, setBrowserPushPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });
  const [globalNewListingsEmailOn, setGlobalNewListingsEmailOn] = useState<boolean>(
    () => notificationService.getEmailPreferences().newListings
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      setGlobalNewListingsEmailOn(notificationService.getEmailPreferences().newListings);
    });
    return () => unsub();
  }, []);

  const toggleNeighborhood = (loc: string) => {
    setErrorMsg(null);
    if (loc === 'All Nairobi') {
      setNeighborhoods(['All Nairobi']);
      return;
    }
    setNeighborhoods((prev) => {
      const withoutAll = prev.filter((item) => item !== 'All Nairobi');
      if (withoutAll.some((item) => item.toLowerCase() === loc.toLowerCase())) {
        const next = withoutAll.filter((item) => item.toLowerCase() !== loc.toLowerCase());
        return next.length > 0 ? next : withoutAll;
      }
      return [...withoutAll, loc];
    });
  };

  const handleAddCustomNeighborhood = () => {
    const clean = customNeighborhood.trim();
    if (!clean) return;
    setErrorMsg(null);
    setNeighborhoods((prev) => {
      const withoutAll = prev.filter((item) => item !== 'All Nairobi');
      if (withoutAll.some((item) => item.toLowerCase() === clean.toLowerCase())) {
        return withoutAll;
      }
      return [...withoutAll, clean];
    });
    setCustomNeighborhood('');
  };

  const togglePropertyType = (type: string) => {
    setErrorMsg(null);
    setPropertyTypes((prev) => {
      if (prev.includes(type)) {
        const next = prev.filter((t) => t !== type);
        return next.length > 0 ? next : prev;
      }
      return [...prev, type];
    });
  };

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const handleRequestBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const permission = await Notification.requestPermission();
      setBrowserPushPermission(permission);
    } catch {
      // ignore iframe restrictions
    }
  };

  const handleEnableGlobalNewListingEmails = async () => {
    await notificationService.updateEmailPreferences({ newListings: true });
    setGlobalNewListingsEmailOn(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (neighborhoods.length === 0) {
      setErrorMsg('Please select at least one neighborhood.');
      return;
    }
    if (propertyTypes.length === 0) {
      setErrorMsg('Please select at least one property type.');
      return;
    }
    if (!emailEnabled && !pushEnabled) {
      setErrorMsg('Choose at least one delivery channel (Email or Push Notifications).');
      return;
    }
    const cleanEmail = subscriberEmail.trim();
    if (emailEnabled && (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail))) {
      setErrorMsg('Please enter a valid email address to receive Email property alerts.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingRecord) {
        const updated = SavedSearchesDb.update(editingRecord.id, {
          title: title.trim() || editingRecord.title,
          neighborhoods,
          location: neighborhoods.join(', '),
          minBudget,
          maxBudget,
          propertyTypes,
          bedrooms,
          amenities: selectedAmenities,
          availabilityRequirement: availability,
          channels: { email: emailEnabled, push: pushEnabled },
          alertChannel: pushEnabled ? 'PUSH' : 'EMAIL',
          subscriberEmail: cleanEmail || undefined,
          alertsEnabled: true,
        });
        if (updated && onSaved) onSaved(updated);
      } else {
        const { record } = await SavedSearchesDb.createAndSync({
          title: title.trim() || undefined,
          neighborhoods,
          location: neighborhoods.join(', '),
          minBudget,
          maxBudget,
          propertyTypes,
          bedrooms,
          amenities: selectedAmenities,
          availabilityRequirement: availability,
          channels: { email: emailEnabled, push: pushEnabled },
          subscriberEmail: cleanEmail || undefined,
          alertsEnabled: true,
        });
        if (onSaved) onSaved(record);
      }
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="property-alert-modal-title"
    >
      <div className="bg-white dark:bg-[#172033] rounded-3xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-scale-up text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#0B1220]/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-[#0F766E] dark:text-teal-300 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="property-alert-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white truncate"
              >
                {editingRecord ? 'Edit Property Alert Subscription' : 'Subscribe to Listing Alerts'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Get email or push notifications when matching homes go live.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-slate-200/80 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 no-scrollbar text-xs">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Notification Channels (Email & Push) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Notification Delivery Channels
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Choose Email, Push, or both
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Email Channel Card */}
              <button
                type="button"
                role="switch"
                aria-checked={emailEnabled}
                onClick={() => {
                  setErrorMsg(null);
                  setEmailEnabled((v) => !v);
                }}
                className={`min-h-[56px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                  emailEnabled
                    ? 'border-[#0F766E] dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220]/70 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      emailEnabled
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      Email Alerts
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {emailEnabled ? 'Instant listing digest' : 'Paused'}
                    </span>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    emailEnabled
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {emailEnabled && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
              </button>

              {/* Push Notification Channel Card */}
              <button
                type="button"
                role="switch"
                aria-checked={pushEnabled}
                onClick={() => {
                  setErrorMsg(null);
                  setPushEnabled((v) => !v);
                }}
                className={`min-h-[56px] p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                  pushEnabled
                    ? 'border-[#0F766E] dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220]/70 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      pushEnabled
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      Push Notifications
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {pushEnabled ? 'Browser & in-app banner' : 'Paused'}
                    </span>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    pushEnabled
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {pushEnabled && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
              </button>
            </div>

            {/* Conditional Email Input */}
            {emailEnabled && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220]/80 border border-slate-200 dark:border-slate-700 space-y-2">
                <label
                  htmlFor="alert-subscriber-email"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                >
                  Delivery Email Address
                </label>
                <input
                  id="alert-subscriber-email"
                  type="email"
                  value={subscriberEmail}
                  onChange={(e) => setSubscriberEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:border-[#0F766E] dark:focus:border-teal-400"
                />
                {!globalNewListingsEmailOn && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-amber-700 dark:text-amber-300 pt-0.5">
                    <span>Global "New Listings" emails are currently muted in your settings.</span>
                    <button
                      type="button"
                      onClick={handleEnableGlobalNewListingEmails}
                      className="font-bold underline cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Enable now
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Browser Web Push Permission Status */}
            {pushEnabled && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B1220]/60 border border-slate-200 dark:border-slate-800 text-[11px]">
                <span className="text-slate-600 dark:text-slate-300">
                  {browserPushPermission === 'granted'
                    ? 'Browser push notifications are permitted on this device.'
                    : browserPushPermission === 'denied'
                    ? 'Browser push is blocked in browser settings; live in-app push banners will still appear.'
                    : 'Allow browser notifications to receive alerts even when this tab is in the background.'}
                </span>
                {browserPushPermission === 'default' && (
                  <button
                    type="button"
                    onClick={handleRequestBrowserPush}
                    className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Allow Browser Push
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 2. Target Neighborhoods (Multi-select) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                <span>Neighborhoods ({neighborhoods.length})</span>
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Select one or more
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {NAIROBI_LOCATIONS.map((loc) => {
                const isSelected = neighborhoods.some(
                  (n) => n.toLowerCase() === loc.toLowerCase()
                );
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => toggleNeighborhood(loc)}
                    aria-pressed={isSelected}
                    className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                      isSelected
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 shrink-0" />}
                    <span>{loc}</span>
                  </button>
                );
              })}

              {/* Display any custom neighborhoods not in preset list */}
              {neighborhoods
                .filter(
                  (n) => !NAIROBI_LOCATIONS.some((preset) => preset.toLowerCase() === n.toLowerCase())
                )
                .map((customLoc) => (
                  <button
                    key={customLoc}
                    type="button"
                    onClick={() => toggleNeighborhood(customLoc)}
                    aria-pressed="true"
                    className="min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0F766E] text-white border border-[#0F766E] cursor-pointer whitespace-nowrap flex items-center gap-1"
                  >
                    <Check className="w-3 h-3 shrink-0" />
                    <span>{customLoc}</span>
                  </button>
                ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customNeighborhood}
                onChange={(e) => setCustomNeighborhood(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomNeighborhood();
                  }
                }}
                placeholder="Add another neighborhood (e.g. Syokimau, Langata)"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F766E] dark:focus:border-teal-400"
              />
              <button
                type="button"
                onClick={handleAddCustomNeighborhood}
                className="min-h-[36px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </section>

          {/* 3. Property Types (Multi-select) */}
          <section className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Home className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
              <span>Property Types ({propertyTypes.length})</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PROPERTY_TYPES.map((pt) => {
                const isSelected = propertyTypes.includes(pt);
                return (
                  <button
                    key={pt}
                    type="button"
                    onClick={() => togglePropertyType(pt)}
                    aria-pressed={isSelected}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0F766E] dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220]/70 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span className="truncate">{pt}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Budget & Bedrooms */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                <span>Budget Range (KSh)</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                    MIN
                  </span>
                  <input
                    type="number"
                    step={1000}
                    min={0}
                    value={minBudget}
                    onChange={(e) => setMinBudget(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white font-semibold text-xs tabular-nums"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                    MAX
                  </span>
                  <input
                    type="number"
                    step={1000}
                    min={0}
                    value={maxBudget}
                    onChange={(e) =>
                      setMaxBudget(Math.max(minBudget, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white font-semibold text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMinBudget(0);
                    setMaxBudget(15000);
                  }}
                  className="py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  ≤ 15K
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMinBudget(15000);
                    setMaxBudget(40000);
                  }}
                  className="py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  15K–40K
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMinBudget(40000);
                    setMaxBudget(200000);
                  }}
                  className="py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  40K+
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <BedDouble className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                <span>Bedrooms</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Any', '0', '1', '2', '3', '4+'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBedrooms(b)}
                    className={`min-h-[36px] py-1.5 rounded-xl text-center text-xs font-semibold border transition-all cursor-pointer ${
                      bedrooms === b
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {b === '0' ? 'Studio' : b}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 5. Availability & Amenities */}
          <section className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
              <span>When to Alert You</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {AVAILABILITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAvailability(opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    availability === opt.id
                      ? 'border-[#0F766E] dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220]/70 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="block font-bold text-xs text-slate-900 dark:text-white">
                    {opt.label}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {opt.desc}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
              <span>Optional Must-Have Amenities</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {AMENITIES.map((amenity) => {
                const isChecked = selectedAmenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    className={`min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isChecked
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3 shrink-0" />}
                    <span>{amenity}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Optional Custom Name */}
          <section className="space-y-1.5">
            <label
              htmlFor="alert-custom-title"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
            >
              Custom Alert Label (Optional)
            </label>
            <input
              id="alert-custom-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="e.g. Kilimani 2-Bedroom Move-In Watch"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white text-xs placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F766E] dark:focus:border-teal-400"
            />
          </section>

          {/* Submit Footer */}
          <div className="pt-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] flex-[2] py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors whitespace-nowrap"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
              <span>
                {editingRecord ? 'Update Alert Subscription' : 'Subscribe to Listing Alerts'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
