import React, { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Lock,
  Navigation,
  MessageSquare,
  Calendar,
  XCircle,
  Check,
  RefreshCw,
  Building2,
  CalendarCheck,
  ShieldAlert,
  KeyRound,
  CalendarDays,
  Users,
  Star,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { ViewingRequestDb, ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { ReservationClientDb, CustomerReservationRecord } from '../../data/reservationClientDb.ts';
import { BnbBookingsDb, BnbBookingRecord } from '../../data/bnbBookingsDb.ts';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import { MOCK_PROPERTIES } from '../../data/mockData.ts';
import { ViewingDirectionsModal } from './ViewingDirectionsModal.tsx';
import { ViewingChatModal } from './ViewingChatModal.tsx';
import { ViewingRescheduleModal } from './ViewingRescheduleModal.tsx';
import { ViewingCancelModal } from './ViewingCancelModal.tsx';
import { CustomerReservationModal } from './CustomerReservationModal.tsx';
import { TenancyConfirmationModal } from './TenancyConfirmationModal.tsx';
import { RoomeeSafetyCenterModal } from '../safety/RoomeeSafetyCenterModal.tsx';
import { BnbReviewModal } from '../reviews/BnbReviewModal.tsx';

export type ActivityCenterTab = 'UPCOMING' | 'COMPLETED' | 'CANCELLED' | 'BNB' | 'RESERVATIONS';

interface ViewingsTabProps {
  onStartNewViewing: () => void;
  onSelectProperty: (property: Property) => void;
  recentProperty?: Property | null;
  onReserveProperty?: (property: Property) => void;
  initialTab?: ActivityCenterTab;
  onSwitchToTenant?: () => void;
}

function formatShortStayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const ViewingsTab: React.FC<ViewingsTabProps> = ({
  onStartNewViewing,
  onReserveProperty,
  initialTab = 'UPCOMING',
  onSwitchToTenant,
}) => {
  const [activeTab, setActiveTab] = useState<ActivityCenterTab>(initialTab);
  const [viewings, setViewings] = useState<ViewingRequestRecord[]>(ViewingRequestDb.getAll());
  const [reservations, setReservations] = useState<CustomerReservationRecord[]>(ReservationClientDb.getAll());
  const [bnbBookings, setBnbBookings] = useState<BnbBookingRecord[]>(BnbBookingsDb.getAll());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [selectedDirectionsViewing, setSelectedDirectionsViewing] = useState<ViewingRequestRecord | null>(null);
  const [selectedChatViewing, setSelectedChatViewing] = useState<ViewingRequestRecord | null>(null);
  const [selectedRescheduleViewing, setSelectedRescheduleViewing] = useState<ViewingRequestRecord | null>(null);
  const [selectedCancelViewing, setSelectedCancelViewing] = useState<ViewingRequestRecord | null>(null);
  const [selectedSafetyViewing, setSelectedSafetyViewing] = useState<ViewingRequestRecord | null>(null);
  const [selectedReservation, setSelectedReservation] = useState<CustomerReservationRecord | null>(null);
  const [tenancyConfirmReservation, setTenancyConfirmReservation] = useState<CustomerReservationRecord | null>(null);
  const [bnbReviewTarget, setBnbReviewTarget] = useState<BnbBookingRecord | null>(null);
  const [reviewsTick, setReviewsTick] = useState(0);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    const unsubViewings = ViewingRequestDb.subscribe((updated) => setViewings(updated));
    const unsubReservations = ReservationClientDb.subscribe((updated) => setReservations(updated));
    const unsubBnb = BnbBookingsDb.subscribe((updated) => setBnbBookings(updated));
    const unsubReviews = ReviewsDb.subscribe(() => setReviewsTick((t) => t + 1));
    ReservationClientDb.syncWithServer().catch(() => {});
    return () => {
      unsubViewings();
      unsubReservations();
      unsubBnb();
      unsubReviews();
    };
  }, []);

  const upcomingViewings = viewings.filter(
    (v) =>
      v.status === 'CONFIRMED' ||
      v.status === 'SEARCHING' ||
      v.status === 'MATCHED' ||
      v.status === 'ACCEPTED' ||
      v.status === 'HOST_EN_ROUTE' ||
      v.status === 'ARRIVING' ||
      v.status === 'IN_PROGRESS'
  );
  const completedViewings = viewings.filter((v) => v.status === 'COMPLETED');
  const cancelledViewings = viewings.filter((v) => v.status === 'CANCELLED');

  const tabs = [
    { id: 'UPCOMING' as const, label: 'Upcoming', count: upcomingViewings.length },
    { id: 'COMPLETED' as const, label: 'Completed', count: completedViewings.length },
    { id: 'CANCELLED' as const, label: 'Cancelled', count: cancelledViewings.length },
    { id: 'BNB' as const, label: 'BNB', count: bnbBookings.length },
    { id: 'RESERVATIONS' as const, label: 'Holds', count: reservations.length },
  ];

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 no-scrollbar bg-transparent text-[#0F172A] dark:text-[#F1F5F9] pb-6">
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0F766E]/95 backdrop-blur-md text-white text-xs font-semibold px-4 py-2.5 rounded-2xl shadow-xl border border-teal-400/30 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="max-w-2xl mx-auto space-y-4">
        {/* Clean Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#0F172A] dark:text-white">
              My Viewings
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-400 mt-0.5">
              Appointments, BNB stays, and property reservations.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {upcomingViewings.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedSafetyViewing(upcomingViewings[0])}
                className="px-2.5 py-2 rounded-xl bg-rose-500/12 dark:bg-rose-400/12 hover:bg-rose-500/20 text-[#DC2626] dark:text-rose-300 border border-rose-500/25 dark:border-rose-400/25 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Safety SOS</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                ReservationClientDb.syncWithServer();
                showToast('Viewings synchronized');
              }}
              className="p-2 rounded-xl roomee-glass-card text-slate-600 dark:text-slate-200 hover:border-teal-500/40 transition-colors cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile-safe, Zero-Truncation Tab Bar */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-white/5 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-2xl overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-2 px-3 sm:flex-1 text-center rounded-xl text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap ${
                  isActive
                    ? 'bg-white/95 dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-xs font-semibold'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                    isActive
                      ? 'bg-[#0F766E] dark:bg-white/20 text-white'
                      : 'bg-slate-300/80 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: UPCOMING */}
        {activeTab === 'UPCOMING' && (
          <div className="space-y-3">
            {upcomingViewings.length > 0 ? (
              upcomingViewings.map((viewing) => {
                const displayTime = viewing.scheduledTime || 'Today • 4:00 PM';
                const hostName = viewing.hostName || 'James K.';

                return (
                  <div
                    key={viewing.id}
                    className="roomee-glass-card rounded-2xl p-4 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-[#0B1220] text-white text-xs font-medium flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#14B8A6]" />
                        <span>{displayTime}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{viewing.status}</span>
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6]">
                          {viewing.propertyType || 'Apartment'}
                        </span>
                        <h3 className="text-base font-semibold text-[#0F172A] dark:text-white truncate">
                          {viewing.propertyTitle}
                        </h3>
                        <p className="text-xs text-[#475569] dark:text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{viewing.propertyAddress}</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-bold text-[#0F172A] dark:text-white tabular-nums block">
                          KSh {viewing.rentMonthly.toLocaleString()}/mo
                        </span>
                        <span className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums block mt-0.5">
                          Viewing Fee: KSh {viewing.viewingFee}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 dark:bg-[#0B1220]/70 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={
                            viewing.hostAvatar ||
                            'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80'
                          }
                          alt={hostName}
                          className="w-8 h-8 rounded-full object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">Assigned Host</div>
                          <div className="font-semibold text-[#0F172A] dark:text-white truncate">
                            {hostName}{' '}
                            <span className="text-[11px] font-normal text-[#64748B] dark:text-slate-400">
                              ({viewing.hostType || 'Caretaker'})
                            </span>
                          </div>
                        </div>
                      </div>

                      <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] bg-teal-50 dark:bg-teal-950/50 px-2 py-0.5 rounded border border-teal-200 dark:border-teal-800 shrink-0">
                        {viewing.approxTravelTimeMins || 4}m ETA
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedDirectionsViewing(viewing)}
                        className="py-2 px-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5 shrink-0" />
                        <span>Directions</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedChatViewing(viewing)}
                        className="py-2 px-2 bg-white dark:bg-[#0B1220] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                        <span>Chat</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedRescheduleViewing(viewing)}
                        className="py-2 px-2 bg-white dark:bg-[#0B1220] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        <span>Reschedule</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedCancelViewing(viewing)}
                        className="py-2 px-2 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-[#DC2626] dark:text-rose-300 rounded-xl text-xs font-medium border border-rose-200 dark:border-rose-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center roomee-glass-card rounded-2xl space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-400 flex items-center justify-center mx-auto">
                  <CalendarCheck className="w-6 h-6" />
                </div>
                <h4 className="text-base font-semibold text-[#0F172A] dark:text-white">No Upcoming Viewings</h4>
                <p className="text-xs text-[#475569] dark:text-slate-400 max-w-xs mx-auto">
                  Schedule a tour or select any vacant home on the discovery map.
                </p>
                <button
                  type="button"
                  onClick={onStartNewViewing}
                  className="mt-2 px-4 py-2 bg-[#0F766E] text-white rounded-xl text-xs font-semibold hover:bg-[#115E59] transition-colors cursor-pointer"
                >
                  Explore Properties
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onStartNewViewing}
              className="w-full py-2.5 roomee-glass-card hover:border-[#0F766E] text-[#0F172A] dark:text-slate-100 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Explore Vacant Homes on Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 2: COMPLETED */}
        {activeTab === 'COMPLETED' && (
          <div className="space-y-3">
            {completedViewings.length > 0 ? (
              completedViewings.map((viewing) => (
                <div
                  key={viewing.id}
                  className="roomee-glass-card p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6]">
                        {viewing.propertyType}
                      </span>
                      <h4 className="text-base font-semibold text-[#0F172A] dark:text-white truncate">
                        {viewing.propertyTitle}
                      </h4>
                    </div>
                    <span className="text-[11px] font-medium text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Completed</span>
                    </span>
                  </div>

                  <div className="text-xs text-[#475569] dark:text-slate-400 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{viewing.propertyAddress}</span>
                    </span>
                    <span className="text-[#0F172A] dark:text-white font-semibold tabular-nums shrink-0">
                      KSh {viewing.rentMonthly.toLocaleString()}/mo
                    </span>
                  </div>

                  <div className="p-2.5 bg-slate-50 dark:bg-[#0B1220]/70 rounded-xl text-xs text-[#475569] dark:text-slate-300 flex items-center justify-between">
                    <span>
                      Escorted by <strong>{viewing.hostName || 'Elena Kiprop'}</strong>
                    </span>
                    <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {viewing.scheduledTime || 'Completed'}
                    </span>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs text-[#16A34A] font-medium flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Eligible to reserve</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        const prop = MOCK_PROPERTIES.find((p) => p.id === viewing.propertyId) || MOCK_PROPERTIES[0];
                        if (onReserveProperty) onReserveProperty(prop);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Reserve Property</span>
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center roomee-glass-card rounded-2xl">
                <p className="text-xs text-[#475569] dark:text-slate-400">No completed viewing tours yet.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CANCELLED */}
        {activeTab === 'CANCELLED' && (
          <div className="space-y-3">
            {cancelledViewings.length > 0 ? (
              cancelledViewings.map((viewing) => (
                <div
                  key={viewing.id}
                  className="roomee-glass-card p-4 rounded-2xl space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400">{viewing.propertyType}</span>
                      <h4 className="text-base font-semibold text-[#0F172A] dark:text-white">{viewing.propertyTitle}</h4>
                    </div>
                    <span className="text-[11px] font-medium text-[#DC2626] bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800">
                      Cancelled
                    </span>
                  </div>

                  <p className="text-xs text-[#475569] dark:text-slate-400">{viewing.propertyAddress}</p>

                  <div className="p-2.5 bg-rose-50/60 dark:bg-rose-950/20 rounded-xl border border-rose-100 dark:border-rose-900/50 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-2">
                    <span>Reason: {viewing.cancellationReason || 'Cancelled by customer'}</span>
                    <span className="text-[11px] text-[#64748B] dark:text-slate-400 shrink-0">
                      {viewing.scheduledTime || 'Past'}
                    </span>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        ViewingRequestDb.updateStatus(viewing.id, 'CONFIRMED', {
                          scheduledTime: 'Today • 5:00 PM',
                        });
                        showToast('Viewing rebooked and restored to Upcoming');
                        setActiveTab('UPCOMING');
                      }}
                      className="px-3.5 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Rebook Tour
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center roomee-glass-card rounded-2xl">
                <p className="text-xs text-[#475569] dark:text-slate-400">No cancelled viewings.</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BNB STAYS */}
        {activeTab === 'BNB' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>BNB Bookings ({bnbBookings.length})</span>
              </span>
            </div>

            {bnbBookings.length > 0 ? (
              bnbBookings.map((bnb) => (
                <div
                  key={bnb.id}
                  className="roomee-glass-card rounded-2xl border-teal-500/30 dark:border-teal-400/25 p-4 space-y-3"
                >
                  {/* Top status & confirmation code row */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                        BNB
                      </span>
                      <span className="text-xs font-mono text-[#64748B] dark:text-slate-400 truncate">
                        {bnb.confirmationCode}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${
                        bnb.status === 'CANCELLED'
                          ? 'bg-rose-50 dark:bg-rose-950/40 text-[#DC2626] border-rose-200 dark:border-rose-800'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      {bnb.status}
                    </span>
                  </div>

                  {/* Property photo + full readable title */}
                  <div className="flex items-center gap-3">
                    <img
                      src={bnb.propertyImage}
                      alt={bnb.propertyTitle}
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-[#0F172A] dark:text-white leading-snug">
                        {bnb.propertyTitle}
                      </h4>
                      <p className="text-xs text-[#475569] dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{bnb.propertyAddress}</span>
                      </p>
                    </div>
                  </div>

                  {/* Crisp single-line 3-column summary */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 dark:bg-[#0B1220]/70 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                      <span className="text-[10px] text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                        <CalendarDays className="w-3 h-3" />
                        <span>Dates</span>
                      </span>
                      <span className="font-semibold text-[#0F172A] dark:text-white tabular-nums block mt-0.5 whitespace-nowrap">
                        {formatShortStayDate(bnb.checkInDate)} → {formatShortStayDate(bnb.checkOutDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        <span>Stay</span>
                      </span>
                      <span className="font-semibold text-[#0F172A] dark:text-white tabular-nums block mt-0.5 whitespace-nowrap">
                        {bnb.nights}n · {bnb.guests} guest{bnb.guests > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] dark:text-slate-400 block">
                        Door PIN
                      </span>
                      <span className="font-bold font-mono text-[#0F766E] dark:text-teal-300 block mt-0.5 whitespace-nowrap">
                        {bnb.doorPinCode}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400 tabular-nums pt-0.5">
                    <span>
                      Total Paid ({bnb.paymentMethod}): <strong className="text-[#0F172A] dark:text-white">KSh {bnb.totalAmount.toLocaleString()}</strong>
                    </span>
                    {bnb.status !== 'CANCELLED' && (
                      <div className="flex items-center gap-2 ml-auto">
                        {(() => {
                          void reviewsTick;
                          const reviewed = ReviewsDb.hasReviewedStay(bnb.id);
                          return (
                            <button
                              type="button"
                              onClick={() => setBnbReviewTarget(bnb)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                reviewed
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${reviewed ? 'fill-emerald-500 text-emerald-500' : 'fill-amber-300 text-amber-300'}`} />
                              <span>{reviewed ? 'Stay & Host Rated' : 'Rate Stay & Host'}</span>
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => {
                            BnbBookingsDb.cancelBooking(bnb.id);
                            showToast(`BNB booking ${bnb.confirmationCode} cancelled`);
                          }}
                          className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer px-1"
                        >
                          Cancel Stay
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center roomee-glass-card rounded-2xl space-y-2">
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  No BNB stays booked yet. Switch to BNB mode on the map to book a nightly stay.
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: EXCLUSIVE HOLDS */}
        {activeTab === 'RESERVATIONS' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Exclusive Holds ({reservations.length})</span>
              </span>
            </div>

            {reservations.length > 0 ? (
              reservations.map((res) => (
                <div
                  key={res.id}
                  className="roomee-glass-card rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                          {res.propertyTitle}
                        </h4>
                        <p className="text-xs text-[#475569] dark:text-slate-400 truncate">{res.propertyAddress}</p>
                      </div>
                    </div>

                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shrink-0">
                      <span>{res.status}</span>
                      <Check className="w-3 h-3" />
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-[#0B1220]/70 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                    <div>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Reservation ID</span>
                      <span className="font-semibold text-[#0F172A] dark:text-white tabular-nums block">{res.id}</span>
                    </div>

                    <div>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Deposit Held</span>
                      <span className="font-bold text-[#16A34A] dark:text-emerald-400 tabular-nums block">
                        KSh {res.paymentAmount.toLocaleString()} Paid
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                    <span>Rent: KSh {res.rentMonthly.toLocaleString()}/month</span>
                    <span>Ref: {res.providerReference}</span>
                  </div>

                  <div className="p-2.5 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
                    <strong className="block text-[11px] font-semibold">Pending Agreement Execution</strong>
                    <span className="text-[11px]">
                      Exclusive hold active. Sign the lease agreement to confirm your tenancy.
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTenancyConfirmReservation(res)}
                      className="flex-1 py-2.5 px-3 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <span>Sign Lease & Activate</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedReservation(res)}
                      className="py-2.5 px-3.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#0F172A] dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center roomee-glass-card rounded-2xl">
                <p className="text-xs text-[#475569] dark:text-slate-400">No active reservations.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {selectedDirectionsViewing && (
        <ViewingDirectionsModal
          viewing={selectedDirectionsViewing}
          onClose={() => setSelectedDirectionsViewing(null)}
        />
      )}

      {selectedChatViewing && (
        <ViewingChatModal viewing={selectedChatViewing} onClose={() => setSelectedChatViewing(null)} />
      )}

      {selectedRescheduleViewing && (
        <ViewingRescheduleModal
          viewing={selectedRescheduleViewing}
          onClose={() => setSelectedRescheduleViewing(null)}
          onSuccess={(newTime) => showToast(`Tour rescheduled to ${newTime}`)}
        />
      )}

      {selectedCancelViewing && (
        <ViewingCancelModal
          viewing={selectedCancelViewing}
          onClose={() => setSelectedCancelViewing(null)}
          onSuccess={() => {
            showToast('Viewing cancelled');
            setActiveTab('CANCELLED');
          }}
        />
      )}

      {selectedReservation && (
        <CustomerReservationModal
          reservation={selectedReservation}
          onClose={() => setSelectedReservation(null)}
          onMessageLandlord={() => {
            setSelectedReservation(null);
            const matchedViewing =
              viewings.find((v) => v.propertyId === selectedReservation.propertyId) || viewings[0];
            if (matchedViewing) {
              setSelectedChatViewing({
                ...matchedViewing,
                hostName: selectedReservation.hostName,
                propertyTitle: selectedReservation.propertyTitle,
              });
            }
          }}
        />
      )}

      {selectedSafetyViewing &&
        (() => {
          const prop =
            MOCK_PROPERTIES.find((p) => p.id === selectedSafetyViewing.propertyId) || MOCK_PROPERTIES[0];
          return (
            <RoomeeSafetyCenterModal
              property={prop}
              caretaker={prop.caretaker}
              viewingId={selectedSafetyViewing.id}
              startTimeText={selectedSafetyViewing.scheduledTime || 'Today • 4:00 PM'}
              onClose={() => setSelectedSafetyViewing(null)}
            />
          );
        })()}

      {tenancyConfirmReservation && (
        <TenancyConfirmationModal
          reservationId={tenancyConfirmReservation.id}
          propertyTitle={tenancyConfirmReservation.propertyTitle}
          unitNumber={tenancyConfirmReservation.unitId}
          monthlyRent={tenancyConfirmReservation.rentMonthly}
          tenantName="Mohammed Kamau"
          onClose={() => setTenancyConfirmReservation(null)}
          onConfirmed={() => {
            showToast('Tenancy confirmed. Opening Tenant Portal...');
            onSwitchToTenant?.();
          }}
        />
      )}

      {bnbReviewTarget && (() => {
        const matchedProp = MOCK_PROPERTIES.find((p) => p.id === bnbReviewTarget.propertyId);
        return (
          <BnbReviewModal
            property={matchedProp}
            propertyId={bnbReviewTarget.propertyId}
            propertyTitle={bnbReviewTarget.propertyTitle}
            unitNumber={bnbReviewTarget.unitNumber}
            hostName={bnbReviewTarget.hostName}
            stayBookingId={bnbReviewTarget.id}
            stayDatesLabel={`${formatShortStayDate(bnbReviewTarget.checkInDate)} → ${formatShortStayDate(bnbReviewTarget.checkOutDate)} · ${bnbReviewTarget.nights}n`}
            onClose={() => setBnbReviewTarget(null)}
            onSuccess={() => {
              showToast('Thank you! Your BNB stay & host rating has been published.');
            }}
          />
        );
      })()}
    </div>
  );
};
