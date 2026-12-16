import React, { useState, useEffect } from 'react';
import { Property } from '../../types/index.ts';
import {
  Bookmark,
  Heart,
  Zap,
  MapPin,
  Bell,
  BellOff,
  Plus,
  Trash2,
  CheckCircle2,
  Scale,
  Check,
  Mail,
  BellRing,
  Pencil,
} from 'lucide-react';
import {
  SavedSearchesDb,
  SavedSearchRecord,
} from '../../data/savedSearchesDb.ts';
import { CreatePropertyAlertModal } from './CreatePropertyAlertModal.tsx';
import {
  isCommercialProperty,
  getListingUnitLabel,
  formatListingPrimarySpec,
  getPriceSuffix,
} from '../../utils/propertyLabels.ts';

interface SavedTabProps {
  savedProperties: Property[];
  onSelectProperty: (property: Property) => void;
  onStartTour: (property: Property) => void;
  onRemoveSavedProperty?: (propertyId: string, e?: React.MouseEvent) => void;
  comparedPropertyIds?: string[];
  onToggleCompare?: (property: Property, e?: React.MouseEvent) => void;
  onOpenComparisonDrawer?: () => void;
}

export const SavedTab: React.FC<SavedTabProps> = ({
  savedProperties,
  onSelectProperty,
  onStartTour,
  onRemoveSavedProperty,
  comparedPropertyIds = [],
  onToggleCompare,
  onOpenComparisonDrawer,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'properties' | 'alerts'>('alerts');
  const [savedSearches, setSavedSearches] = useState<SavedSearchRecord[]>(() =>
    SavedSearchesDb.getAll()
  );
  const [globalAlerts, setGlobalAlerts] = useState<boolean>(() =>
    SavedSearchesDb.isGlobalAlertsEnabled()
  );
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [editingSearch, setEditingSearch] = useState<SavedSearchRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  useEffect(() => {
    const unsub = SavedSearchesDb.subscribe((updated) => {
      setSavedSearches(updated);
      setGlobalAlerts(SavedSearchesDb.isGlobalAlertsEnabled());
    });
    return () => unsub();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleRequestBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
      if (result === 'granted') {
        showToast('Browser push notifications enabled for your alerts.');
      }
    } catch {
      // ignore iframe restrictions
    }
  };

  const handleToggleGlobalAlerts = () => {
    const next = !globalAlerts;
    SavedSearchesDb.setGlobalAlerts(next);
    setGlobalAlerts(next);
    showToast(next ? 'All property alert subscriptions resumed.' : 'All property alerts paused.');
  };

  const handleToggleSearchAlert = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = SavedSearchesDb.toggleAlerts(id);
    showToast(next ? 'Alerts enabled for this subscription.' : 'Alerts paused for this subscription.');
  };

  const handleToggleChannel = (
    search: SavedSearchRecord,
    channel: 'email' | 'push',
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    const current = search.channels || { email: false, push: true };
    if (current[channel] && !current[channel === 'email' ? 'push' : 'email']) {
      showToast('Keep at least one notification channel (Email or Push) enabled.');
      return;
    }
    if (channel === 'email' && !current.email && !search.subscriberEmail) {
      setEditingSearch(search);
      return;
    }
    const next = SavedSearchesDb.toggleChannel(search.id, channel);
    if (next) {
      showToast(
        `${channel === 'email' ? 'Email' : 'Push'} notifications ${
          next[channel] ? 'enabled' : 'turned off'
        }.`
      );
    }
  };

  const handleDeleteSearch = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    SavedSearchesDb.remove(id);
    showToast('Alert subscription removed.');
  };

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-4 space-y-4 no-scrollbar bg-transparent pb-6">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Toast Banner */}
        {toastMessage && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 roomee-glass-modal bg-slate-900/90 text-white text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F766E] dark:text-teal-400 uppercase tracking-wider">
              <Bell className="w-4 h-4" />
              <span>Hunter Match Center</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              Saved &amp; Property Alerts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Subscribe to email or push alerts for specific neighborhoods and property types.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenComparisonDrawer && comparedPropertyIds.length > 0 && (
              <button
                type="button"
                onClick={onOpenComparisonDrawer}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                <Scale className="w-3.5 h-3.5" />
                <span className="tabular-nums">Compare ({comparedPropertyIds.length}/3)</span>
              </button>
            )}
            {activeSubTab === 'alerts' && (
              <button
                type="button"
                onClick={() => {
                  setEditingSearch(null);
                  setShowCreateModal(true);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Subscribe to Alert</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Tab Bar */}
        <div className="p-1 rounded-2xl bg-slate-200/70 dark:bg-white/5 backdrop-blur-md border border-slate-200/70 dark:border-white/10 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('alerts')}
            className={`min-h-[40px] flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeSubTab === 'alerts'
                ? 'bg-white/95 dark:bg-[#0F766E] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bell className={`w-3.5 h-3.5 ${activeSubTab === 'alerts' ? 'text-[#0F766E] dark:text-teal-200' : 'text-[#0F766E] dark:text-teal-400'}`} />
            <span className="tabular-nums">Alert Subscriptions ({savedSearches.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('properties')}
            className={`min-h-[40px] flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeSubTab === 'properties'
                ? 'bg-white/95 dark:bg-[#0F766E] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${activeSubTab === 'properties' ? 'text-sky-600 dark:text-sky-200' : 'text-sky-600 dark:text-sky-400'}`} />
            <span className="tabular-nums">Shortlisted ({savedProperties.length})</span>
          </button>
        </div>

        {/* SUB-TAB 1: PROPERTY ALERT SUBSCRIPTIONS */}
        {activeSubTab === 'alerts' && (
          <div className="space-y-3.5">
            {/* Master Alerts Switch */}
            <div className="p-4 rounded-2xl roomee-glass-card flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white text-xs">
                    Real-Time Listing Subscriptions
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      globalAlerts
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    · {globalAlerts ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Notifies you via your selected Email or Push channels when matching properties go live.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={globalAlerts}
                  onChange={handleToggleGlobalAlerts}
                  aria-label="Toggle all property alerts"
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0F766E]" />
              </label>
            </div>

            {/* Browser Push Permission Prompt */}
            {pushPermission === 'default' && (
              <div className="p-3.5 rounded-2xl bg-teal-50/80 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BellRing className="w-4 h-4 text-[#0F766E] dark:text-teal-300 shrink-0" />
                  <p className="text-xs text-slate-700 dark:text-slate-200">
                    Allow browser notifications to receive instant push alerts for new vacancies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRequestBrowserPush}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Enable Browser Push
                </button>
              </div>
            )}

            {/* Subscriptions List */}
            {savedSearches.length === 0 ? (
              <div className="py-12 text-center roomee-glass-card rounded-3xl p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-[#0F766E] dark:text-teal-300 mx-auto">
                  <Bell className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-white">
                  No Alert Subscriptions Yet
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Choose your target neighborhoods and property types to receive Email or Push alerts the moment new listings open up.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSearch(null);
                    setShowCreateModal(true);
                  }}
                  className="mt-2 min-h-[40px] px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
                >
                  + Create Your First Subscription
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {savedSearches.map((search) => {
                  const neighborhoods =
                    search.neighborhoods && search.neighborhoods.length > 0
                      ? search.neighborhoods
                      : [search.location];
                  const channels = search.channels || { email: false, push: true };
                  const budgetLabel =
                    search.maxBudget >= 200000
                      ? search.minBudget > 0
                        ? `KSh ${search.minBudget.toLocaleString()}+`
                        : 'Any budget'
                      : `KSh ${search.minBudget.toLocaleString()} – ${search.maxBudget.toLocaleString()}`;

                  return (
                    <div
                      key={search.id}
                      className={`roomee-glass-card rounded-2xl p-4 transition-[box-shadow,border-color] duration-200 hover:shadow-lg dark:hover:shadow-black/40 space-y-3 ${
                        search.alertsEnabled && globalAlerts
                          ? 'border-teal-500/35 dark:border-teal-400/25 hover:border-teal-400'
                          : 'opacity-75'
                      }`}
                    >
                      {/* Top Row: Location, Budget & Action Buttons */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            <span className="inline-flex items-center gap-1 font-bold text-[#0F766E] dark:text-teal-300">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span>{neighborhoods.join(', ')}</span>
                            </span>
                            <span className="text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                              {budgetLabel}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {search.title}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {search.propertyTypes.join(' · ')}
                            {search.bedrooms !== 'Any'
                              ? ` · ${search.bedrooms === '0' ? 'Studio' : `${search.bedrooms} Bed`}`
                              : ''}
                            {search.subscriberEmail && channels.email
                              ? ` · Email: ${search.subscriberEmail}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingSearch(search)}
                            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            title="Edit alert criteria"
                            aria-label={`Edit ${search.title}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleToggleSearchAlert(search.id, e)}
                            className={`h-8 px-2.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                              search.alertsEnabled
                                ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-800 text-[#0F766E] dark:text-teal-300'
                                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                            }`}
                            title={search.alertsEnabled ? 'Pause alert' : 'Resume alert'}
                          >
                            {search.alertsEnabled ? (
                              <>
                                <Bell className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Active</span>
                              </>
                            ) : (
                              <>
                                <BellOff className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Paused</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSearch(search.id, e)}
                            className="w-8 h-8 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                            title="Unsubscribe & delete alert"
                            aria-label={`Delete ${search.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Delivery Channels Toggle Strip */}
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            aria-pressed={channels.email}
                            onClick={(e) => handleToggleChannel(search, 'email', e)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              channels.email
                                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Email {channels.email ? 'On' : 'Off'}</span>
                          </button>

                          <button
                            type="button"
                            aria-pressed={channels.push}
                            onClick={(e) => handleToggleChannel(search, 'push', e)}
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              channels.push
                                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            <span>Push {channels.push ? 'On' : 'Off'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: SHORTLISTED PROPERTIES */}
        {activeSubTab === 'properties' && (
          <div className="space-y-3">
            {savedProperties.length === 0 ? (
              <div className="py-16 text-center roomee-glass-card rounded-3xl p-6">
                <div className="w-12 h-12 rounded-full bg-slate-200/70 dark:bg-white/10 flex items-center justify-center text-slate-400 mx-auto mb-3">
                  <Heart className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  No Saved Properties Yet
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                  Tap the heart icon on any vacant unit card to save it here for instant tour dispatch.
                </p>
              </div>
            ) : (
              savedProperties.map((prop) => (
                <div
                  key={prop.id}
                  onClick={() => onSelectProperty(prop)}
                  className="group roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl p-3 cursor-pointer flex gap-3"
                >
                  <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                    <img
                      src={prop.images[0]}
                      alt={prop.title}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80';
                      }}
                      className="w-full h-full object-cover roomee-card-img-zoom"
                    />
                    <div className="absolute top-1 left-1 bg-slate-900/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                      {prop.distanceKm || (prop.distanceMiles * 1.6).toFixed(1)} km
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                          {prop.neighborhood}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                            KSh{' '}
                            {(prop.mode === 'bnb'
                              ? prop.nightlyRate || prop.rentMonthly
                              : prop.rentMonthly
                            ).toLocaleString()}
                            {getPriceSuffix(prop)}
                          </span>
                          {onRemoveSavedProperty && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveSavedProperty(prop.id, e);
                                showToast('Removed from shortlist.');
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                              title="Remove from shortlist"
                              aria-label={`Remove ${prop.title} from shortlist`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <h3
                        className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5"
                        title={prop.title}
                      >
                        {prop.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isCommercialProperty(prop)
                          ? `${getListingUnitLabel(prop)} · ${formatListingPrimarySpec(prop)}`
                          : `${prop.bedrooms === 0 ? 'Studio / Bedsitter' : `${prop.bedrooms} Bed`} · ${prop.bathrooms} Bath`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-1 gap-1.5">
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 min-w-0 truncate">
                        <Zap className="w-3 h-3 fill-current shrink-0" />
                        <span className="truncate">
                          Host on site ({prop.caretaker?.responseTime || '3 mins'})
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onToggleCompare && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleCompare(prop, e);
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap ${
                              comparedPropertyIds.includes(prop.id)
                                ? 'bg-[#0F766E] border-[#0F766E] text-white'
                                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {comparedPropertyIds.includes(prop.id) ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Scale className="w-3 h-3" />
                            )}
                            <span>{comparedPropertyIds.includes(prop.id) ? 'Comparing' : 'Compare'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartTour(prop);
                          }}
                          className="px-2.5 py-1 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg text-[10px] font-bold shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          Instant Tour
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Property Alert Modal */}
      {(showCreateModal || editingSearch) && (
        <CreatePropertyAlertModal
          isOpen={true}
          editingRecord={editingSearch}
          onClose={() => {
            setShowCreateModal(false);
            setEditingSearch(null);
          }}
          onSaved={(savedRec) => {
            const channelSummary =
              savedRec.channels.email && savedRec.channels.push
                ? 'Email & Push'
                : savedRec.channels.email
                ? 'Email'
                : 'Push';
            showToast(
              editingSearch
                ? `Updated ${savedRec.location} alert (${channelSummary})`
                : `Subscribed to ${savedRec.location} via ${channelSummary}!`
            );
          }}
        />
      )}
    </div>
  );
};
