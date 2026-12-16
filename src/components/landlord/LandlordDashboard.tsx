import React, { useState, useEffect, useRef } from 'react';
import { 
  LandlordProfile, 
  LandlordPropertyUnit, 
  LandlordViewing, 
  LandlordMessage,
  LandlordPerformanceMetrics,
  LandlordBuilding,
  formatAvailabilityFreshness
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { AddPropertyModal } from './AddPropertyModal.tsx';
import { VacancyControlView } from './VacancyControlView.tsx';
import { ViewingHostsView } from './ViewingHostsView.tsx';
import { PropertyViewingSettingsView } from './PropertyViewingSettingsView.tsx';
import { PropertyVerificationDesk } from './PropertyVerificationDesk.tsx';
import { VerifyPropertyModal } from './VerifyPropertyModal.tsx';
import { PropertyManagementDetail } from './PropertyManagementDetail.tsx';
import { SecureMessagingView } from '../messaging/SecureMessagingView.tsx';
import { NotificationsDrawer } from '../hunter/NotificationsDrawer.tsx';
import { notificationService } from '../../services/notificationService.ts';
import { EmailNotificationSettingsPanel } from '../notifications/EmailNotificationSettingsPanel.tsx';
import { EmailVerificationStatusCard } from '../auth/EmailVerificationStatusCard.tsx';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { 
  Building2, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  Bell, 
  Key, 
  Users, 
  DollarSign, 
  Plus, 
  Check, 
  TrendingUp, 
  Eye, 
  Bookmark, 
  Calendar, 
  MessageSquare, 
  User, 
  LayoutDashboard, 
  ArrowUpRight, 
  Sparkles, 
  Send, 
  Phone, 
  Mail, 
  MapPin, 
  ChevronRight, 
  ChevronDown,
  ChevronUp,
  ExternalLink, 
  Lock, 
  Unlock,
  Layers,
  Filter, 
  LogOut,
  Edit3,
  AlertTriangle,
  Sliders,
  XCircle,
  ShieldAlert,
  Flame,
  FileText,
  Wrench,
  ClipboardCheck,
  Car
} from 'lucide-react';
import { DemandInsightsView } from '../demand/DemandInsightsView.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { LeaseManagementView } from './LeaseManagementView.tsx';
import { MaintenanceManagementView } from './MaintenanceManagementView.tsx';
import { LandlordAnalyticsVisualization } from './LandlordAnalyticsVisualization.tsx';
import { PromotePropertyModal } from './PromotePropertyModal.tsx';
import { LandlordPaymentsView } from './LandlordPaymentsView.tsx';
import { PropertyManagerSosBanner } from './PropertyManagerSosBanner.tsx';
import { VisitorParkingManagementView } from '../common/VisitorParkingManagementView.tsx';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { CONDITION_REPORT_SYNC_EVENT } from '../../types/conditionReport.ts';
import { PromotionsDashboardView } from '../promotions/PromotionsDashboardView.tsx';
import { LandlordBoostPerformanceBanner } from '../promotions/LandlordBoostPerformanceBanner.tsx';
import type { LocalPromotableListingSeed } from '../promotions/PromotionCheckoutModal.tsx';

interface LandlordDashboardProps {
  onLogout: () => void;
  onEditOnboarding: () => void;
  onSwitchToHunter?: () => void;
  sessionUser?: AuthSessionUser | null;
}

type BottomTab = 'dashboard' | 'properties' | 'promotions' | 'leases' | 'maintenance' | 'viewings' | 'payments' | 'demand' | 'messages' | 'profile';

export const LandlordDashboard: React.FC<LandlordDashboardProps> = ({
  onLogout,
  onEditOnboarding,
  onSwitchToHunter,
  sessionUser,
}) => {
  const { isDark } = useTheme();
  const [profile, setProfile] = useState<LandlordProfile>(() => LandlordDb.getProfile());
  const [properties, setProperties] = useState<LandlordPropertyUnit[]>(() => LandlordDb.getProperties());
  const [buildings, setBuildings] = useState<LandlordBuilding[]>(() => LandlordDb.getBuildings());
  const [viewings, setViewings] = useState<LandlordViewing[]>(() => LandlordDb.getViewings());
  const [messages, setMessages] = useState<LandlordMessage[]>(() => LandlordDb.getMessages());
  const [activeBottomTab, setActiveBottomTab] = useState<BottomTab>('dashboard');
  const navItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const activeEl = navItemRefs.current[activeBottomTab];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeBottomTab]);
  
  // Modals & sub-views
  const [showAddPropertyModal, setShowAddPropertyModal] = useState<boolean>(false);
  const [showPromoteModal, setShowPromoteModal] = useState<boolean>(false);
  const [preselectedPromotePropertyId, setPreselectedPromotePropertyId] = useState<string | undefined>(undefined);
  const [boostBannerRefreshKey, setBoostBannerRefreshKey] = useState<number>(0);
  const [showVerificationGateModal, setShowVerificationGateModal] = useState<boolean>(false);
  const [isRefreshingVerification, setIsRefreshingVerification] = useState<boolean>(false);
  const [selectedViewingModal, setSelectedViewingModal] = useState<LandlordViewing | null>(null);
  const [propertyFilter, setPropertyFilter] = useState<'all' | 'vacant' | 'occupied' | 'pending_review' | 'drafts'>('all');
  const [propertyViewGrouping, setPropertyViewGrouping] = useState<'vacancy_control' | 'units' | 'buildings' | 'property_detail' | 'viewing_hosts' | 'viewing_settings' | 'property_verification' | 'visitor_parking'>('vacancy_control');
  const [selectedManagementBuildingId, setSelectedManagementBuildingId] = useState<string>('bld_sunrise_apt');
  const [selectedVerifyPropertyUnit, setSelectedVerifyPropertyUnit] = useState<LandlordPropertyUnit | null>(null);
  const [viewingsTabMode, setViewingsTabMode] = useState<'requests' | 'hosts' | 'settings'>('requests');
  const [maintenanceSubTab, setMaintenanceSubTab] = useState<'tickets' | 'condition'>('tickets');
  const [conditionIntakeSummary, setConditionIntakeSummary] = useState<{
    reportsCount: number;
    photosCount: number;
    openDefectsCount: number;
  }>({ reportsCount: 0, photosCount: 0, openDefectsCount: 0 });
  const [selectedPropertyForSettings, setSelectedPropertyForSettings] = useState<string>('*');
  const [confirmVacantModalUnit, setConfirmVacantModalUnit] = useState<LandlordPropertyUnit | null>(null);
  const [expandedBuildingId, setExpandedBuildingId] = useState<string | null>(null);
  const [reservationNotice, setReservationNotice] = useState<string | null>(null);
  const [activeChatThreadId, setActiveChatThreadId] = useState<string>('msg_01');
  const [chatInputText, setChatInputText] = useState<string>('');

  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(notificationService.getUnreadCount());

  const verificationGate = LandlordDb.canAccountListProperties();
  const isAccountVerified = verificationGate.allowed;

  const handleGuardedListingAction = (action: () => void) => {
    const check = LandlordDb.canAccountListProperties();
    if (!check.allowed) {
      setShowVerificationGateModal(true);
      return;
    }
    action();
  };

  const handleRefreshVerification = async () => {
    setIsRefreshingVerification(true);
    try {
      const updated = await LandlordDb.refreshVerificationFromServer();
      setProfile(updated);
      if (updated.status === 'VERIFIED' && updated.verification?.isBadgeGranted) {
        setReservationNotice('Account verification approved! You can now list properties and add units.');
      } else {
        setReservationNotice('Verification is still pending compliance approval.');
      }
      setTimeout(() => setReservationNotice(null), 4500);
    } finally {
      setIsRefreshingVerification(false);
    }
  };

  // Subscribe to real-time changes
  useEffect(() => {
    const unsub = LandlordDb.subscribe(() => {
      setProfile(LandlordDb.getProfile());
      setProperties(LandlordDb.getProperties());
      setBuildings(LandlordDb.getBuildings());
      setViewings(LandlordDb.getViewings());
      setMessages(LandlordDb.getMessages());
    });

    const loadConditionSummary = () => {
      authClient
        .authFetch('/api/landlord/condition-reports')
        .then((res) => res.json())
        .then((data) => {
          if (data.success && Array.isArray(data.reports)) {
            let photosCount = 0;
            let openDefectsCount = 0;
            for (const rep of data.reports) {
              for (const rm of rep.rooms || []) {
                photosCount += (rm.photos || []).length;
                openDefectsCount += (rm.defects || []).filter((d: any) => d.status !== 'RESOLVED').length;
              }
            }
            setConditionIntakeSummary({
              reportsCount: data.reports.length,
              photosCount,
              openDefectsCount,
            });
          }
        })
        .catch(() => {});
    };

    loadConditionSummary();
    window.addEventListener(CONDITION_REPORT_SYNC_EVENT, loadConditionSummary);
    const unsubNotifs = notificationService.subscribe(() => {
      setUnreadNotifCount(notificationService.getUnreadCount());
    });
    return () => {
      unsub();
      unsubNotifs();
      window.removeEventListener(CONDITION_REPORT_SYNC_EVENT, loadConditionSummary);
    };
  }, []);

  const handleToggleUnitLock = (unitId: string) => {
    const unit = properties.find(p => p.id === unitId);
    if (!unit) return;

    if (unit.isLockedByReservation || unit.availability === 'RESERVED') {
      const res = LandlordDb.unlockUnitReservation(unitId);
      setReservationNotice(res.message);
    } else {
      const res = LandlordDb.lockUnitReservation(unitId, 'Maya Wanjiku (M-Pesa Escrow)');
      setReservationNotice(res.message);
    }

    setTimeout(() => {
      setReservationNotice(null);
    }, 6000);
  };

  // Live metrics from real data
  const metrics = LandlordDb.getMetrics();
  const perfMetrics = LandlordDb.getPerformanceMetrics();

  // Filtered Today's Viewings (10:30 AM Bedsitter — Unit A4 Confirmed, 2:00 PM 1 Bedroom — Unit B2 Confirmed)
  const todaysViewings = viewings.filter((v) => v.isToday || v.date === 'Today');

  // Filter properties
  const filteredProperties = properties.filter((p) => {
    if (propertyFilter === 'vacant') return p.status === 'vacant' || p.occupancyStatus === 'vacant';
    if (propertyFilter === 'occupied') return p.status === 'occupied' || p.occupancyStatus === 'occupied';
    if (propertyFilter === 'pending_review') return p.status === 'PENDING_REVIEW' || p.publicationStatus === 'PENDING_REVIEW';
    if (propertyFilter === 'drafts') return p.status === 'DRAFT' || p.publicationStatus === 'DRAFT';
    return true;
  });

  // Handle message submit
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInputText.trim()) return;
    LandlordDb.sendMessage(activeChatThreadId, chatInputText.trim());
    setChatInputText('');
  };

  const activeThread = messages.find((m) => m.id === activeChatThreadId) || messages[0];

  return (
    <div
      className={`relative w-full min-w-0 overflow-x-hidden roomee-ambient-canvas text-slate-900 dark:text-[#F8FAFC] flex flex-col font-sans transition-colors duration-200 ${
        activeBottomTab === 'messages'
          ? 'h-dvh overflow-hidden pb-0'
          : 'min-h-dvh justify-between'
      }`}
    >
      {/* Top App Header */}
      <header className="sticky top-0 z-40 shrink-0 w-full roomee-glass-nav border-b px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <RoomeeLogo size="sm" showSubtitle={false} />
          <span className="hidden sm:inline-block text-[10px] font-mono font-bold bg-[#0F766E] text-white px-2 py-0.5 rounded-lg tracking-widest uppercase whitespace-nowrap">
            Landlord Portal
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Notification Center */}
          <button
            onClick={() => setShowNotifications(true)}
            className="relative w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            title="Roomee Notifications & Vacancy Alerts"
            aria-label="Roomee Notifications & Vacancy Alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifCount}
              </span>
            )}
          </button>

          {onSwitchToHunter && (
            <button
              onClick={onSwitchToHunter}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Hunter</span>
              <span className="hidden sm:inline">Hunter View</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleGuardedListingAction(() => setShowAddPropertyModal(true))}
            className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isAccountVerified
                ? 'bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
            }`}
          >
            {isAccountVerified ? (
              <Plus className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            )}
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Property</span>
          </button>
        </div>
      </header>

      {/* ========================================================
          DASHBOARD MAIN VIEW
          ======================================================== */}
      {activeBottomTab === 'dashboard' && (
        <div className="p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-6">
          {/* HEADER: Good morning, Ahmed & ✓ Verified Landlord */}
          <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                {profile.status === 'VERIFIED' && profile.verification?.isBadgeGranted ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold tracking-wide">
                      <Check className="w-3.5 h-3.5 stroke-[3] text-emerald-600 dark:text-emerald-400" />
                      <span>Verified Landlord</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-400">
                      #{profile.verification.badgeCertificateId || 'VL-2026-92814'}
                    </span>
                  </>
                ) : profile.status === 'PENDING_VERIFICATION' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 text-xs font-bold tracking-wide">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Pending Verification</span>
                  </span>
                ) : profile.status === 'REJECTED' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/60 text-rose-700 dark:text-rose-300 text-xs font-bold tracking-wide">
                    <span>Verification Rejected</span>
                  </span>
                ) : profile.status === 'SUSPENDED' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-950/80 border border-rose-400 dark:border-rose-700 text-rose-900 dark:text-rose-200 text-xs font-bold tracking-wide">
                    <span>Account Suspended</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-300 text-xs font-bold tracking-wide">
                    <span>Onboarding Incomplete</span>
                  </span>
                )}
              </div>

              {/* Exact Required Greeting */}
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                Good morning, {profile.personal.firstName || 'Ahmed'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {profile.propertyAuthority.estateName || 'Al-Noor Residency & Heights'} · {profile.propertyAuthority.propertyAddress || 'Rhapta Road, Westlands'}
              </p>
            </div>

              {/* Primary CTA: + ADD PROPERTY */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleGuardedListingAction(() => setShowPromoteModal(true))}
                className={`w-full sm:w-auto h-11 px-5 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer ${
                  isAccountVerified
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {isAccountVerified ? <Sparkles className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                <span>Promote Listing</span>
              </button>
              <button
                type="button"
                onClick={() => handleGuardedListingAction(() => setShowAddPropertyModal(true))}
                className={`w-full sm:w-auto h-11 px-6 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isAccountVerified
                    ? 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-lg shadow-teal-900/20'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {isAccountVerified ? (
                  <Plus className="w-4 h-4 text-amber-300 stroke-[3]" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                )}
                <span>{isAccountVerified ? '+ ADD PROPERTY' : 'Verification Required to List'}</span>
              </button>
            </div>
          </div>

          {!isAccountVerified && (
            <div className="bg-amber-50 dark:bg-amber-950/40 rounded-3xl p-5 border border-amber-300 dark:border-amber-700/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  {profile.status === 'PENDING_VERIFICATION' ? (
                    <Clock className="w-5 h-5" />
                  ) : (
                    <ShieldAlert className="w-5 h-5" />
                  )}
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-amber-100">
                    {profile.status === 'PENDING_VERIFICATION'
                      ? 'Account Verification Under Compliance Review'
                      : profile.status === 'REJECTED'
                      ? 'Account Verification Rejected — Action Needed'
                      : 'Complete Account Verification to Unlock Listings'}
                  </h2>
                  <p className="text-xs text-slate-700 dark:text-amber-200/90 leading-relaxed">
                    {verificationGate.reason}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {profile.status === 'PENDING_VERIFICATION' && sessionUser && (
                  <button
                    type="button"
                    disabled={isRefreshingVerification}
                    onClick={() => void handleRefreshVerification()}
                    className="h-10 px-4 rounded-xl border border-amber-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isRefreshingVerification ? 'Checking...' : 'Check Status'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onEditOnboarding}
                  className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {profile.status === 'PENDING_VERIFICATION'
                    ? 'Review Submission'
                    : 'Complete Verification'}
                </button>
              </div>
            </div>
          )}

          {/* TENANT EMERGENCY SOS & LIVE LOCATION DISPATCH MONITOR */}
          <PropertyManagerSosBanner
            propertyManagerId="landlord_peter"
            onAlertAction={(msg) => {
              setReservationNotice(msg);
              setTimeout(() => setReservationNotice(null), 5000);
            }}
          />

          {/* HIGH DEMAND CALLOUT BANNER: Direct link to Demand Insights */}
          <div 
            onClick={() => setActiveBottomTab('demand')}
            className="p-4 rounded-3xl bg-linear-to-r from-rose-950 via-slate-900 to-slate-950 text-white border border-rose-800/80 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:border-rose-500 transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-rose-600 text-white shrink-0 group-hover:scale-105 transition-transform">
                <Flame className="w-5 h-5 fill-white" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white">
                  High Demand · 1 Bedroom (1,248 searches vs 84 units)
                </h3>
                <span className="text-[11px] font-mono text-emerald-400 font-semibold">
                  14.8x search demand
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300 font-mono shrink-0">
              <span>View Heatmap</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>

          {/* MOVE-IN CONDITION INTAKE SYNC BANNER */}
          <div className="p-4 rounded-3xl roomee-glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Move-In Condition Reports
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {conditionIntakeSummary.reportsCount} report · {conditionIntakeSummary.photosCount} photo(s) ·{' '}
                  <strong className="text-amber-700 dark:text-amber-400">
                    {conditionIntakeSummary.openDefectsCount} open defect(s)
                  </strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setMaintenanceSubTab('condition');
                setActiveBottomTab('maintenance');
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-end sm:self-center"
            >
              <span>Inspect Reports</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* PORTFOLIO METRICS */}
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest font-mono">
                Portfolio Metrics
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {/* Properties: 12 */}
              <div 
                onClick={() => {
                  setPropertyFilter('all');
                  setActiveBottomTab('properties');
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-5 cursor-pointer group"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Properties
                  </span>
                  <Building2 className="w-4 h-4 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors" />
                </div>
                <div className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
                  {metrics.properties}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                  Total registered units
                </div>
              </div>

              {/* Vacant Units: 5 */}
              <div 
                onClick={() => {
                  setPropertyFilter('vacant');
                  setActiveBottomTab('properties');
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-5 cursor-pointer group"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Vacant Units
                  </span>
                  <Key className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                </div>
                <div className="text-3xl sm:text-4xl font-bold text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
                  {metrics.vacantUnits}
                </div>
                <div className="text-[11px] text-emerald-600 dark:text-emerald-300/90 font-medium mt-1">
                  On-demand ready (instant tours)
                </div>
              </div>

              {/* Occupied Units: 7 */}
              <div 
                onClick={() => {
                  setPropertyFilter('occupied');
                  setActiveBottomTab('properties');
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-5 cursor-pointer group"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Occupied Units
                  </span>
                  <Users className="w-4 h-4 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors" />
                </div>
                <div className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
                  {metrics.occupiedUnits}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                  Under active lease agreements
                </div>
              </div>

              {/* Viewing Requests: 8 */}
              <div 
                onClick={() => setActiveBottomTab('viewings')}
                className="roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-5 cursor-pointer group"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Viewing Requests
                  </span>
                  <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                </div>
                <div className="text-3xl sm:text-4xl font-bold text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
                  {metrics.viewingRequests}
                </div>
                <div className="text-[11px] text-amber-700 dark:text-amber-300/90 font-medium mt-1">
                  2 scheduled for today
                </div>
              </div>

              {/* Reservations: 3 */}
              <div className="roomee-glass-card rounded-3xl p-4 sm:p-5">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400">
                    Reservations
                  </span>
                  <ShieldCheck className="w-4 h-4 text-purple-500 dark:text-purple-400" />
                </div>
                <div className="text-3xl sm:text-4xl font-bold text-purple-700 dark:text-purple-300 mt-2 tabular-nums">
                  {metrics.reservations}
                </div>
                <div className="text-[11px] text-purple-700 dark:text-purple-300/90 font-medium mt-1">
                  Held in Roomee Escrow
                </div>
              </div>

              {/* Monthly Revenue: KSh 186,000 */}
              <div className="bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#0B1220] text-white rounded-3xl p-4 sm:p-5 shadow-md border border-teal-400/25">
                <div className="flex items-center justify-between text-teal-200">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
                    Monthly Revenue
                  </span>
                  <DollarSign className="w-4 h-4 text-teal-300" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-white mt-2 font-mono tabular-nums">
                  {metrics.monthlyRevenueFormatted}
                </div>
                <div className="text-[11px] text-teal-100/80 font-medium mt-1">
                  M-Pesa auto-remitted
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================
              RECHARTS DATA VISUALIZATION:
              Occupancy Rates, Monthly Rent Collection Breakdowns,
              and Pending Lease Renewals Over Time
              ======================================================== */}
          <LandlordAnalyticsVisualization
            properties={properties}
            metrics={metrics}
            perfMetrics={perfMetrics}
            onNavigateToTab={(tab) => {
              if (tab === 'properties') {
                setPropertyFilter('all');
                setActiveBottomTab('properties');
              } else if (tab === 'viewings') {
                setActiveBottomTab('viewings');
              } else if (tab === 'demand') {
                setActiveBottomTab('demand');
              } else if (tab === 'leases') {
                setActiveBottomTab('leases');
              } else if (tab === 'payments') {
                setActiveBottomTab('payments');
              }
            }}
          />

          {/* ========================================================
              VACANCY CONTROL SHORTCUT & REMINDERS WIDGET
              ======================================================== */}
          {(() => {
            const staleVacancies = LandlordDb.getStaleVacancies();
            const vacantCount = metrics.vacantUnits;
            return (
              <div className="roomee-glass-card rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-bold text-lg shrink-0 shadow-xs">
                    🟢
                  </span>
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                        Real-Time Vacancy Control
                      </h3>
                      {staleVacancies.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold font-mono flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                          <span>{staleVacancies.length} STALE VACANCIES</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold font-mono">
                          ALL VACANCIES FRESH
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {vacantCount} units currently vacant. Roomee prohibits indefinitely presenting stale vacancy data. Reconfirming vacancy stores an updated freshness timestamp for renters.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPropertyViewGrouping('vacancy_control');
                      setActiveBottomTab('properties');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-[#0F766E] hover:bg-slate-800 dark:hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                  >
                    <span>Manage Vacancy Control</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-amber-400 dark:text-teal-200" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ========================================================
              VISITOR PARKING MANAGEMENT SHORTCUT
              ======================================================== */}
          <div className="roomee-glass-card rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                  Visitor Parking &amp; SMS Gate Permits
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Approve resident guest parking requests, assign visitor bays V-01 to V-06, and dispatch digital SMS gate passes.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPropertyViewGrouping('visitor_parking');
                setActiveBottomTab('properties');
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer self-start md:self-center shrink-0 whitespace-nowrap"
            >
              <span>Manage Visitor Parking</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* ========================================================
              SECTION: PROPERTY PERFORMANCE
              Show: Views, Saved, Viewing Requests, Completed Viewings, 
              Reservations, Conversion Rate
              ======================================================== */}
          <section className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-tight">
                  PROPERTY PERFORMANCE
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Marketplace engagement & tenant conversion metrics
                </p>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold font-mono">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>+14.2% this month</span>
              </div>
            </div>

            {/* Performance Metrics Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {/* Views */}
              <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Eye className="w-3.5 h-3.5 text-sky-500" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Views</span>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
                  {perfMetrics.views.toLocaleString()}
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">High reach</span>
              </div>

              {/* Saved */}
              <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Bookmark className="w-3.5 h-3.5 text-rose-500" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Saved</span>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
                  {perfMetrics.saved.toLocaleString()}
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Hunter favorites</span>
              </div>

              {/* Viewing Requests */}
              <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Viewing Requests</span>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
                  {perfMetrics.viewingRequests}
                </div>
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold mt-0.5">Active in pipeline</span>
              </div>

              {/* Completed Viewings */}
              <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Completed Viewings</span>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
                  {perfMetrics.completedViewings}
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">Physical tours</span>
              </div>

              {/* Reservations */}
              <div className="p-3.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-500" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Reservations</span>
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
                  {perfMetrics.reservations}
                </div>
                <span className="text-[10px] text-purple-700 dark:text-purple-400 font-bold mt-0.5">Lease locked</span>
              </div>

              {/* Conversion Rate */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex flex-col justify-between">
                <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Conversion Rate</span>
                </div>
                <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-2 font-mono tabular-nums">
                  {perfMetrics.conversionRate}%
                </div>
                <span className="text-[10px] text-emerald-800 dark:text-emerald-300/90 font-bold mt-0.5">Tours to leases</span>
              </div>
            </div>

            {/* Visual Funnel Bar */}
            <div className="pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 font-medium">
                <span>Lease Acquisition Velocity</span>
                <span className="font-bold text-slate-900 dark:text-white font-mono">Top 5% Performance in Westlands</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-white/10 h-2 rounded-full overflow-hidden flex">
                <div className="bg-sky-500 h-2 w-[45%]" title="Views" />
                <div className="bg-amber-400 h-2 w-[25%]" title="Viewing Requests" />
                <div className="bg-emerald-500 h-2 w-[20%]" title="Completed Viewings" />
                <div className="bg-purple-600 h-2 w-[10%]" title="Reservations" />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" /> Views</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Tour Requests</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Completed</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-600" /> Escrow Reservations</span>
              </div>
            </div>
          </section>

          {/* ========================================================
              SECTION: TODAY'S VIEWINGS
              ======================================================== */}
          <section className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white uppercase tracking-tight">
                    TODAY'S VIEWINGS
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    2 confirmed on-demand tours dispatched to building caretakers
                  </p>
                </div>
              </div>

              <button
                onClick={() => setActiveBottomTab('viewings')}
                className="text-xs text-teal-700 dark:text-teal-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View All ({viewings.length})</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {todaysViewings.map((viewing) => (
                <div
                  key={viewing.id}
                  onClick={() => setSelectedViewingModal(viewing)}
                  className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] hover:bg-slate-100/90 dark:hover:bg-white/[0.08] border border-slate-200/80 dark:border-white/10 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5">
                    {/* Time Badge */}
                    <div className="w-20 text-center py-2 px-2.5 rounded-xl bg-slate-900 dark:bg-[#0F766E] text-white font-mono shrink-0 shadow-xs">
                      <div className="text-xs font-bold tracking-tight">{viewing.time}</div>
                      <div className="text-[9px] text-amber-300 font-bold uppercase">TODAY</div>
                    </div>

                    <div>
                      {/* Property Title & Unit */}
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {viewing.propertyTitle}
                      </h3>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>Prospect: <strong className="text-slate-900 dark:text-white">{viewing.hunterName}</strong></span>
                        <span>·</span>
                        <span>Caretaker: <strong className="text-slate-900 dark:text-white">{viewing.caretakerName}</strong></span>
                        <span>·</span>
                        <span className="font-mono text-slate-700 dark:text-teal-300">KSh {viewing.rentMonthly.toLocaleString()}/mo</span>
                      </div>
                    </div>
                  </div>

                  {/* Confirmed Pill & Actions */}
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <span className="px-3 py-1 rounded-full text-xs font-bold font-mono tracking-wide bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 stroke-[3] text-emerald-600 dark:text-emerald-400" />
                      <span>{viewing.status}</span>
                    </span>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedViewingModal(viewing);
                      }}
                      className="px-3 py-1 rounded-xl bg-white dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ========================================================
          PROPERTIES TAB VIEW (All properties & buildings)
          ======================================================== */}
      {activeBottomTab === 'properties' && (
        <div className="p-3.5 sm:p-6 max-w-4xl w-full min-w-0 mx-auto space-y-4 sm:space-y-5">
          {/* Reservation Exclusivity Toast Alert */}
          {reservationNotice && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 text-xs flex items-center justify-between gap-2 shadow-md">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{reservationNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setReservationNotice(null)}
                className="text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-white font-bold ml-2 text-xs shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* Prominent Active Boost Performance Banner */}
          <LandlordBoostPerformanceBanner
            isAccountVerified={isAccountVerified}
            eligibleListingsCount={properties.length}
            refreshKey={boostBannerRefreshKey}
            onPromoteListing={(propertyId) =>
              handleGuardedListingAction(() => {
                setPreselectedPromotePropertyId(propertyId);
                setShowPromoteModal(true);
              })
            }
            onManageCampaigns={() => setActiveBottomTab('promotions')}
          />

          <div className="space-y-3 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Portfolio Properties ({properties.length} Units)
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {profile.propertyAuthority.estateName || 'Al-Noor Residency & Sunrise Apartments'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleGuardedListingAction(() => setShowPromoteModal(true))}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap shrink-0 ${
                    isAccountVerified
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {isAccountVerified ? <Sparkles className="w-3.5 h-3.5 shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
                  <span>Promote Listing</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGuardedListingAction(() => setShowAddPropertyModal(true))}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap shrink-0 ${
                    isAccountVerified
                      ? 'bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white'
                      : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                  }`}
                >
                  {isAccountVerified ? (
                    <Plus className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  )}
                  <span>Add Property</span>
                </button>
              </div>
            </div>

            {/* Hierarchy View Switcher: wraps cleanly inside viewport with single-line tab buttons */}
            <div className="w-full max-w-full roomee-glass-card p-1.5 rounded-2xl">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('vacancy_control')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'vacancy_control'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-emerald-300'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-300 shrink-0" />
                  <span>Vacancy Control</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('units')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'units'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>All Units</span>
                  <span className="font-mono text-[10px] opacity-75 tabular-nums">({properties.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('buildings')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'buildings'
                      ? 'bg-slate-900 dark:bg-teal-700 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Buildings</span>
                  <span className="font-mono text-[10px] opacity-75 tabular-nums">({buildings.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedManagementBuildingId('bld_sunrise_apt');
                    setPropertyViewGrouping('property_detail');
                  }}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'property_detail'
                      ? 'bg-amber-400 text-slate-950 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Sunrise Apartments</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('viewing_hosts')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'viewing_hosts'
                      ? 'bg-amber-400 text-slate-950 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Viewing Hosts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('viewing_settings')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'viewing_settings'
                      ? 'bg-slate-900 dark:bg-teal-700 text-white shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Viewing Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('property_verification')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'property_verification'
                      ? 'bg-amber-400 text-slate-950 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Verification</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyViewGrouping('visitor_parking')}
                  className={`px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    propertyViewGrouping === 'visitor_parking'
                      ? 'bg-teal-700 text-white shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Car className="w-3.5 h-3.5 shrink-0" />
                  <span>Visitor Parking</span>
                </button>
              </div>
            </div>

            {/* Filter Controls (for units view) */}
            {propertyViewGrouping === 'units' && (
              <div className="flex items-center flex-wrap roomee-glass-card rounded-xl p-1 text-xs font-bold gap-1">
                <button
                  onClick={() => setPropertyFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    propertyFilter === 'all'
                      ? 'bg-slate-900 dark:bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All ({properties.length})
                </button>
                <button
                  onClick={() => setPropertyFilter('vacant')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    propertyFilter === 'vacant'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400'
                  }`}
                >
                  Vacant ({metrics.vacantUnits})
                </button>
                <button
                  onClick={() => setPropertyFilter('occupied')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    propertyFilter === 'occupied'
                      ? 'bg-slate-900 dark:bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Occupied ({metrics.occupiedUnits})
                </button>
                <button
                  onClick={() => setPropertyFilter('pending_review')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                    propertyFilter === 'pending_review'
                      ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-amber-800 dark:hover:text-amber-300'
                  }`}
                >
                  <span>Pending Review</span>
                  {properties.filter(p => p.status === 'PENDING_REVIEW' || p.publicationStatus === 'PENDING_REVIEW').length > 0 && (
                    <span className="w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center font-mono">
                      {properties.filter(p => p.status === 'PENDING_REVIEW' || p.publicationStatus === 'PENDING_REVIEW').length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setPropertyFilter('drafts')}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                    propertyFilter === 'drafts'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>Drafts</span>
                  {properties.filter(p => p.status === 'DRAFT' || p.publicationStatus === 'DRAFT').length > 0 && (
                    <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-[10px] font-bold flex items-center justify-center font-mono">
                      {properties.filter(p => p.status === 'DRAFT' || p.publicationStatus === 'DRAFT').length}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Educational Callout on Marketplace Tri-Tier Rule */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#0F766E]/45 backdrop-blur-md border border-teal-400/20 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                <Layers className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-amber-300">
                  Tri-Tier Hierarchy: Building · Property · Unit
                </h4>
                <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5">
                  Tenant reservations lock <strong>individual units</strong> (e.g. Unit A1) rather than incorrectly locking the entire building. The parent building and other units remain available.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const targetUnit = properties.find(p => p.status === 'vacant');
                if (targetUnit) handleToggleUnitLock(targetUnit.id);
              }}
              className="self-start sm:self-center shrink-0 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Simulate Unit Lock</span>
            </button>
          </div>

          {/* ========================================================
              VACANCY CONTROL VIEW, VIEWING HOSTS, BUILDINGS, OR UNITS
              ======================================================== */}
          {propertyViewGrouping === 'vacancy_control' ? (
            <VacancyControlView
              onSwitchToHunterView={onSwitchToHunter}
              onPromoteUnit={(unit) =>
                handleGuardedListingAction(() => {
                  setPreselectedPromotePropertyId(unit.id);
                  setShowPromoteModal(true);
                })
              }
            />
          ) : propertyViewGrouping === 'property_detail' ? (
            <PropertyManagementDetail
              buildingId={selectedManagementBuildingId}
              canListProperties={isAccountVerified}
              onRequireVerification={() => setShowVerificationGateModal(true)}
              onBack={() => setPropertyViewGrouping('buildings')}
              onOpenAddUnit={() => handleGuardedListingAction(() => setShowAddPropertyModal(true))}
              onOpenManageHosts={() => setPropertyViewGrouping('viewing_hosts')}
            />
          ) : propertyViewGrouping === 'property_verification' ? (
            <PropertyVerificationDesk
              properties={properties}
              buildings={buildings}
              onNavigateToViewings={() => setActiveBottomTab('viewings')}
            />
          ) : propertyViewGrouping === 'viewing_hosts' ? (
            <ViewingHostsView 
              properties={properties} 
              buildings={buildings} 
              onNavigateToSettings={() => setPropertyViewGrouping('viewing_settings')}
            />
          ) : propertyViewGrouping === 'viewing_settings' ? (
            <PropertyViewingSettingsView 
              properties={properties} 
              buildings={buildings} 
              selectedPropertyId={selectedPropertyForSettings}
              onNavigateToHosts={() => setPropertyViewGrouping('viewing_hosts')}
            />
          ) : propertyViewGrouping === 'visitor_parking' ? (
            <VisitorParkingManagementView
              mode="landlord"
              actorName={
                profile.personal?.firstName
                  ? `${profile.personal.firstName} ${profile.personal.lastName}`.trim()
                  : 'Peter Mwangi (Landlord)'
              }
              onToast={(msg) => {
                setReservationNotice(msg);
                setTimeout(() => setReservationNotice(null), 4500);
              }}
            />
          ) : propertyViewGrouping === 'buildings' ? (
            <div className="space-y-4">
              {buildings.map((building) => {
                const buildingUnits = properties.filter(
                  p => p.buildingId === building.id || p.estateName === building.name || p.buildingName === building.name
                );
                const isExpanded = expandedBuildingId === building.id;

                return (
                  <div 
                    key={building.id}
                    className="roomee-glass-card rounded-3xl overflow-hidden"
                  >
                    <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-16 h-16 rounded-2xl bg-slate-900 overflow-hidden shrink-0 relative">
                          <img 
                            src={building.coverImage || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80'} 
                            alt={building.name} 
                            className="w-full h-full object-cover" 
                          />
                          <div className="absolute top-1 left-1 bg-slate-950/80 px-1 py-0.5 rounded text-[8px] font-mono text-white font-bold">
                            {building.floorsCount}F
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-slate-900 dark:text-white text-base">
                              {building.name}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold">
                              Multi-Unit Parent
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{building.address}</span>
                          </p>

                          {/* Building Unit Breakdown */}
                          <div className="flex flex-wrap items-center gap-2 mt-2 font-mono text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200 font-bold">
                              {buildingUnits.length} Total Units
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold">
                              {buildingUnits.filter(u => u.status === 'vacant' && !u.isLockedByReservation).length} Vacant
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold">
                              {buildingUnits.filter(u => u.status === 'occupied').length} Occupied
                            </span>
                            {buildingUnits.some(u => u.isLockedByReservation) && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 font-bold flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                {buildingUnits.filter(u => u.isLockedByReservation).length} Unit Reserved
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedManagementBuildingId(building.id);
                            setPropertyViewGrouping('property_detail');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Building2 className="w-3.5 h-3.5 text-slate-950" />
                          <span>Manage Property</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedBuildingId(isExpanded ? null : building.id)}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <span>{isExpanded ? 'Hide Units' : `View ${buildingUnits.length} Units`}</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Constituent Units Table */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-4 space-y-2 animate-fade-in">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono mb-2">
                          Units inside {building.name} (Individual Door Exclusivity)
                        </div>

                        <div className="space-y-2">
                          {buildingUnits.map((u) => {
                            const isLocked = u.isLockedByReservation || u.availability === 'RESERVED';
                            return (
                              <div
                                key={u.id}
                                className={`p-3 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                  isLocked 
                                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/70 ring-1 ring-amber-300/60' 
                                    : 'bg-white/90 dark:bg-[#101B2D]/80 border-slate-200 dark:border-white/10'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                                    isLocked 
                                      ? 'bg-amber-500 text-slate-950' 
                                      : u.status === 'vacant'
                                      ? 'bg-[#0F766E] text-white'
                                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                  }`}>
                                    {u.unitNumber.replace('Unit ', '')}
                                  </div>

                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                                        {u.unitNumber} — {u.propertyType}
                                      </h4>

                                      {isLocked ? (
                                        <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-300 text-[10px] font-bold font-mono flex items-center gap-1">
                                          <Lock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                                          LOCKED (UNIT ONLY)
                                        </span>
                                      ) : u.status === 'vacant' ? (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-300 text-[10px] font-bold font-mono">
                                          VACANT
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 text-[10px] font-bold font-mono">
                                          OCCUPIED
                                        </span>
                                      )}

                                      {u.floor && (
                                        <span className="text-[10px] text-slate-400 font-mono">
                                          • {u.floor}
                                        </span>
                                      )}
                                    </div>

                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2 font-mono">
                                      <strong className="text-slate-900 dark:text-white font-bold tabular-nums">KSh {u.rentMonthly.toLocaleString()}/mo</strong>
                                      <span>·</span>
                                      <span className="tabular-nums">Deposit: KSh {u.deposit.toLocaleString()}</span>
                                      {isLocked && u.reservedBy && (
                                        <span className="text-amber-800 dark:text-amber-300 font-sans font-medium">
                                          · Reserved by {u.reservedBy}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUnitLock(u.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                                      isLocked 
                                        ? 'bg-amber-500 text-slate-950 border-amber-600 hover:bg-amber-400' 
                                        : 'bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/15'
                                    }`}
                                    title="Demonstrate reservation locking individual unit without locking the building"
                                  >
                                    {isLocked ? (
                                      <>
                                        <Unlock className="w-3.5 h-3.5" />
                                        <span>Release Hold</span>
                                      </>
                                    ) : (
                                      <>
                                        <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                        <span>Test Lock Unit</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* Properties Grid (All Units) */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProperties.map((prop) => {
                const isLocked = prop.isLockedByReservation || prop.availability === 'RESERVED';
                return (
                  <div
                    key={prop.id}
                    className={`roomee-glass-card roomee-glass-card-hover rounded-3xl overflow-hidden flex flex-col justify-between ${
                      isLocked ? 'border-amber-400 ring-2 ring-amber-300 dark:ring-amber-600/50' : ''
                    }`}
                  >
                    <div className="relative h-44 bg-slate-900">
                      <img
                        src={prop.image}
                        alt={prop.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 left-3 flex flex-col gap-1">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                          prop.status === 'PENDING_REVIEW' || prop.publicationStatus === 'PENDING_REVIEW'
                            ? 'bg-amber-400 text-slate-950 font-bold shadow-md'
                            : prop.status === 'DRAFT' || prop.publicationStatus === 'DRAFT'
                            ? 'bg-slate-700 text-white shadow-sm'
                            : prop.status === 'PUBLISHED'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : isLocked
                            ? 'bg-amber-500 text-slate-950 shadow-md'
                            : prop.vacancyStatus === 'AVAILABLE_SOON'
                            ? 'bg-yellow-400 text-slate-950 shadow-sm'
                            : prop.vacancyStatus === 'OFF_MARKET'
                            ? 'bg-slate-700 text-white shadow-sm'
                            : prop.status === 'vacant'
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : 'bg-slate-900/80 backdrop-blur-md text-white'
                        }`}>
                          {prop.status === 'PENDING_REVIEW' || prop.publicationStatus === 'PENDING_REVIEW'
                            ? '⏳ PENDING REVIEW'
                            : prop.status === 'DRAFT' || prop.publicationStatus === 'DRAFT'
                            ? '📝 DRAFT'
                            : prop.status === 'PUBLISHED'
                            ? '🟢 PUBLISHED'
                            : isLocked 
                            ? '🔒 Reserved (Unit Locked)' 
                            : prop.vacancyStatus === 'AVAILABLE_SOON'
                            ? '🟡 Available Soon'
                            : prop.vacancyStatus === 'OFF_MARKET'
                            ? '⚫ Off Market'
                            : prop.status === 'vacant' 
                            ? '🟢 Vacant Now' 
                            : '🔴 Occupied'}
                        </span>

                        {/* Parent Building Tag */}
                        <span className="px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur-md text-white text-[9px] font-mono font-bold">
                          {prop.estateName || prop.buildingName || 'Al-Noor Residency'}
                        </span>
                      </div>

                      <div className="absolute bottom-3 right-3">
                        <span className="px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-md text-white font-mono font-bold text-xs">
                          KSh {prop.rentMonthly.toLocaleString()}/mo
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                          {prop.title}
                        </h3>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-300 font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded shrink-0">
                          {prop.propertyType}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{prop.address}</span>
                      </p>

                      {/* Freshness Timestamp (Real-Time Guarantee) */}
                      {(() => {
                        const freshness = formatAvailabilityFreshness(prop.availability_updated_at);
                        const isStale = (prop.status === 'vacant' || prop.vacancyStatus === 'VACANT_NOW') && freshness.isStale;
                        return (
                          <div className="pt-0.5">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${freshness.badgeClass}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${freshness.dotColor}`} />
                              <span>{freshness.label}</span>
                            </span>
                            {isStale && (
                              <span className="block text-[10px] text-rose-700 dark:text-rose-400 font-bold mt-0.5">
                                ⚠️ Stale Vacancy: Reconfirmation requested
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      {/* Property Verification Status Badge */}
                      {(() => {
                        const verif = LandlordDb.getPropertyVerification(prop.id);
                        return (
                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Trust Verification:</span>
                            {verif.status === 'VERIFIED' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-700/70">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>✓ VERIFIED</span>
                              </span>
                            ) : verif.status === 'PENDING' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-700/70">
                                <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                <span>PENDING REVIEW</span>
                              </span>
                            ) : verif.status === 'MORE_INFORMATION_REQUIRED' ? (
                              <button
                                type="button"
                                onClick={() => setSelectedVerifyPropertyUnit(prop)}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-800 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/70 hover:bg-blue-200 dark:hover:bg-blue-900/70 px-2 py-0.5 rounded-md border border-blue-300 dark:border-blue-700/70 cursor-pointer"
                              >
                                <AlertTriangle className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                <span>NEEDS INFO</span>
                              </button>
                            ) : verif.status === 'REJECTED' ? (
                              <button
                                type="button"
                                onClick={() => setSelectedVerifyPropertyUnit(prop)}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-800 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/70 hover:bg-rose-200 dark:hover:bg-rose-900/70 px-2 py-0.5 rounded-md border border-rose-300 dark:border-rose-700/70 cursor-pointer"
                              >
                                <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span>REJECTED</span>
                              </button>
                            ) : verif.status === 'SUSPENDED' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-800 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/70 px-2 py-0.5 rounded-md border border-purple-300 dark:border-purple-700/70">
                                <ShieldAlert className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                                <span>SUSPENDED</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedVerifyPropertyUnit(prop)}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-950 bg-amber-400 hover:bg-amber-300 px-2 py-0.5 rounded-md transition-colors cursor-pointer shadow-2xs"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                <span>VERIFY</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {prop.tenantName && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 p-2 rounded-xl">
                          Tenant: <strong className="text-slate-900 dark:text-white">{prop.tenantName}</strong> ({prop.tenantPhone})
                        </div>
                      )}

                      {isLocked && prop.reservedBy && (
                        <div className="text-[10px] text-amber-900 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/40 p-2 rounded-xl border border-amber-200 dark:border-amber-800/70 flex items-center justify-between gap-2">
                          <span className="truncate">🔒 Reserved by {prop.reservedBy}</span>
                          <span className="font-mono text-[9px] shrink-0">{prop.reservationHoldId}</span>
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="flex items-center gap-0.5"><Eye className="w-3 h-3 text-slate-400" /> {prop.viewsCount}</span>
                          <span className="flex items-center gap-0.5"><Bookmark className="w-3 h-3 text-slate-400" /> {prop.savedCount}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleGuardedListingAction(() => {
                                setPreselectedPromotePropertyId(prop.id);
                                setShowPromoteModal(true);
                              })
                            }
                            className="text-[10px] font-bold text-teal-700 dark:text-teal-300 hover:text-teal-900 dark:hover:text-teal-200 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded-md border border-teal-200 dark:border-teal-700/70 flex items-center gap-0.5 cursor-pointer"
                            title="Promote this listing on ROOMEE discovery placements"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Promote</span>
                          </button>
                          {/* Unit Exclusivity Lock Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleUnitLock(prop.id)}
                            className="text-[10px] font-bold text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 underline flex items-center gap-0.5 cursor-pointer"
                            title="Test reservation lock exclusivity for this unit"
                          >
                            <Lock className="w-3 h-3" />
                            <span>{isLocked ? 'Unlock' : 'Lock Hold'}</span>
                          </button>

                          {(prop.status === 'PENDING_REVIEW' || prop.publicationStatus === 'PENDING_REVIEW') ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleGuardedListingAction(() => {
                                  LandlordDb.approveListing(prop.id, 'Roomee Compliance Desk');
                                  setProperties(LandlordDb.getProperties());
                                })
                              }
                              className="text-[10px] font-bold text-amber-950 bg-amber-400 hover:bg-amber-300 px-2 py-0.5 rounded-md transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                              title="Compliance Approval: Sets property.status = PUBLISHED and makes listing visible to public hunters"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>Approve & Publish</span>
                            </button>
                          ) : (prop.status === 'DRAFT' || prop.publicationStatus === 'DRAFT') ? (
                            <button
                              type="button"
                              onClick={() => handleGuardedListingAction(() => setShowAddPropertyModal(true))}
                              className="text-[10px] font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                            >
                              Resume Draft
                            </button>
                          ) : prop.status === 'vacant' ? (
                            <button
                              onClick={() => {
                                LandlordDb.updateUnitVacancy(prop.id, 'OCCUPIED');
                              }}
                              className="text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline cursor-pointer"
                            >
                              Mark Occupied
                            </button>
                          ) : (
                            <button
                              onClick={() => setConfirmVacantModalUnit(prop)}
                              className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 underline flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Mark Vacant</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          PAID LISTING PROMOTIONS & ANALYTICS TAB VIEW
          ======================================================== */}
      {activeBottomTab === 'promotions' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto">
          <PromotionsDashboardView
            portalRoleLabel="Landlord"
            localListings={properties.map((p): LocalPromotableListingSeed => {
              const isPending = p.status === 'PENDING_REVIEW' || p.publicationStatus === 'PENDING_REVIEW';
              const isDraft = p.status === 'DRAFT' || p.publicationStatus === 'DRAFT';
              const isOccupied =
                p.status === 'occupied' ||
                p.vacancyStatus === 'OCCUPIED' ||
                p.vacancyStatus === 'OFF_MARKET';
              return {
                listingId: p.id,
                title: p.title,
                unitNumber: p.unitNumber,
                propertyType: p.propertyType,
                purpose: 'RENT',
                county: 'Nairobi',
                neighborhood: p.estateNeighborhood || p.estateName || 'Westlands',
                address: p.address || p.estateName || 'Westlands, Nairobi',
                priceKsh: p.rentMonthly,
                imageUrl: p.image,
                isPublished: !isDraft,
                isVerified: !isPending,
                isSuspended: false,
                availabilityStatus: isOccupied ? 'OCCUPIED' : 'VACANT_NOW',
              };
            })}
            onToast={(msg) => {
              setReservationNotice(msg);
              setTimeout(() => setReservationNotice(null), 4500);
            }}
          />
        </div>
      )}

      {/* ========================================================
          DIGITAL LEASES TAB VIEW
          ======================================================== */}
      {activeBottomTab === 'leases' && (
        <div className="p-4 sm:p-6 max-w-4xl w-full mx-auto">
          <LeaseManagementView />
        </div>
      )}

      {/* ========================================================
          MAINTENANCE MANAGEMENT TAB VIEW
          ======================================================== */}
      {activeBottomTab === 'maintenance' && (
        <div className="p-4 sm:p-6 max-w-4xl w-full mx-auto">
          <MaintenanceManagementView
            initialSubTab={maintenanceSubTab}
            onToast={(msg) => setReservationNotice(msg)}
          />
        </div>
      )}

      {/* ========================================================
          VIEWINGS TAB VIEW (All 8 viewing requests)
          ======================================================== */}
      {activeBottomTab === 'viewings' && (
        <div className="p-4 sm:p-6 max-w-4xl w-full min-w-0 mx-auto space-y-5">
          {/* Subtab Switcher: Viewing Requests vs Authorized Viewing Hosts */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar">
              <div className="inline-flex items-center roomee-glass-card p-1 rounded-2xl text-xs font-bold gap-1">
                <button
                  type="button"
                  onClick={() => setViewingsTabMode('requests')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    viewingsTabMode === 'requests'
                      ? 'bg-slate-900 dark:bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Viewing Requests ({viewings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewingsTabMode('hosts')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    viewingsTabMode === 'hosts'
                      ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Authorized Viewing Hosts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingsTabMode('settings')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    viewingsTabMode === 'settings'
                      ? 'bg-slate-900 dark:bg-teal-700 text-white font-bold shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Viewing Settings</span>
                </button>
              </div>
            </div>

            {viewingsTabMode === 'requests' && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold font-mono self-start sm:self-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
                <span>2 Today</span>
              </div>
            )}
          </div>

          {viewingsTabMode === 'settings' ? (
            <PropertyViewingSettingsView 
              properties={properties} 
              buildings={buildings} 
              onNavigateToHosts={() => setViewingsTabMode('hosts')}
            />
          ) : viewingsTabMode === 'hosts' ? (
            <ViewingHostsView 
              properties={properties} 
              buildings={buildings} 
              onNavigateToSettings={() => setViewingsTabMode('settings')}
            />
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Viewing Requests ({viewings.length})
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  On-demand and scheduled property tours with verified caretakers
                </p>
              </div>

              <div className="space-y-3">
                {viewings.map((viewing) => (
              <div
                key={viewing.id}
                onClick={() => setSelectedViewingModal(viewing)}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <div className={`w-20 text-center py-2 px-2.5 rounded-xl font-mono shrink-0 ${
                    viewing.isToday
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200'
                  }`}>
                    <div className="text-xs font-bold">{viewing.time}</div>
                    <div className="text-[9px] font-bold uppercase">{viewing.date}</div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {viewing.propertyTitle}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>Hunter: <strong className="text-slate-800 dark:text-slate-200">{viewing.hunterName}</strong></span>
                      <span>·</span>
                      <span>Host: <strong className="text-slate-800 dark:text-slate-200">{viewing.caretakerName}</strong></span>
                      <span>·</span>
                      <span className="font-mono text-teal-700 dark:text-teal-300">KSh {viewing.rentMonthly.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold uppercase ${
                    viewing.status === 'Confirmed'
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60'
                      : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60'
                  }`}>
                    {viewing.status}
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedViewingModal(viewing);
                    }}
                    className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )}

      {/* ========================================================
          MESSAGES TAB VIEW (Secure Roomee Messaging)
          ======================================================== */}
      {activeBottomTab === 'messages' && (
        <div className="p-0 sm:p-4 lg:p-6 max-w-5xl w-full mx-auto flex-1 min-h-0 flex flex-col overflow-hidden">
          <SecureMessagingView 
            isEmbedded={true} 
            onViewPropertyDetails={(propId) => {
              setPropertyViewGrouping('property_detail');
              setActiveBottomTab('properties');
            }}
          />
        </div>
      )}

      {/* ========================================================
          PAYMENTS TAB VIEW (Landlord Financial Center)
          ======================================================== */}
      {activeBottomTab === 'payments' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-6">
          <LandlordPaymentsView landlordId="landlord_peter" />
        </div>
      )}

      {/* ========================================================
          DEMAND INSIGHTS TAB VIEW (Aggregated Demand by Area)
          ======================================================== */}
      {activeBottomTab === 'demand' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-6">
          <DemandInsightsView
            onAddProperty={() => handleGuardedListingAction(() => setShowAddPropertyModal(true))}
            onToast={(msg) => setReservationNotice(msg)}
          />
        </div>
      )}

      {/* ========================================================
          PROFILE TAB VIEW
          ======================================================== */}
      {activeBottomTab === 'profile' && (
        <div className="p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-5">
          <div className="roomee-glass-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-900 text-amber-300 font-bold text-2xl flex items-center justify-center shrink-0">
                  {profile.identity.selfieUrl ? (
                    <img src={profile.identity.selfieUrl} alt={profile.personal.firstName || 'User'} className="w-full h-full object-cover" />
                  ) : (
                    <span>{(profile.personal.firstName || 'U').slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {profile.personal.firstName} {profile.personal.lastName}
                    </h2>
                    {isAccountVerified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-xs font-bold font-mono">
                        <Check className="w-3 h-3 stroke-[3]" /> Verified Landlord
                      </span>
                    ) : profile.status === 'PENDING_VERIFICATION' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 text-xs font-bold font-mono">
                        <Clock className="w-3 h-3" /> Pending Verification
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 text-xs font-bold font-mono">
                        <Lock className="w-3 h-3" /> Unverified Account
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {profile.personal.email} · {profile.personal.phone}
                  </p>
                </div>
              </div>

              <button
                onClick={onEditOnboarding}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>

            {/* Profile Detail Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-1">
                <span className="font-bold text-slate-900 dark:text-white block">Verified Certificate</span>
                <p className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                  Certificate ID: #{profile.verification.badgeCertificateId || 'VL-2026-92814'}
                </p>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Verified by Roomee Trust & Safety team. Ministry of Lands title registry matched.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-1">
                <span className="font-bold text-slate-900 dark:text-white block">Payout Destination</span>
                <p className="font-mono text-slate-900 dark:text-white font-bold">
                  Safaricom M-Pesa: {profile.payout.mpesaPhone}
                </p>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Monthly revenue ({metrics.monthlyRevenueFormatted}) remitted on escrow lease release.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-1">
                <span className="font-bold text-slate-900 dark:text-white block">Primary Estate</span>
                <p className="text-slate-900 dark:text-white font-semibold">
                  {profile.propertyAuthority.estateName}
                </p>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                  LR {profile.propertyAuthority.lrNumber} · {profile.propertyAuthority.unitsCount} total units
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-1">
                <span className="font-bold text-slate-900 dark:text-white block">Legal & Compliance</span>
                <p className="text-emerald-700 dark:text-emerald-400 font-bold">
                  ✓ Terms · ✓ Privacy · ✓ Landlord Rules Accepted
                </p>
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Zero-fraud policy compliance rating: 99.8%
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={onLogout}
                className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>

          <EmailVerificationStatusCard
            sessionUser={sessionUser}
            email={sessionUser?.email || profile.personal.email}
            portalRole="LANDLORD"
          />

          <EmailNotificationSettingsPanel recipientEmailOverride={sessionUser?.email || profile.personal.email} />
        </div>
      )}

      {/* ========================================================
          BOTTOM NAVIGATION BAR (Dashboard, Properties, Viewings, Payments, Demand, Messages, Profile)
          ======================================================== */}
      <nav
        aria-label="Landlord portal navigation"
        className="sticky bottom-0 inset-x-0 z-40 roomee-glass-nav border-t px-2 sm:px-4 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] flex items-center justify-start sm:justify-around gap-1 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-4 shadow-lg shrink-0"
      >
        {[
          { id: 'dashboard' as BottomTab, label: 'Dashboard', icon: LayoutDashboard },
          { id: 'properties' as BottomTab, label: 'Properties', icon: Building2 },
          { id: 'promotions' as BottomTab, label: 'Promotions', icon: Sparkles },
          { id: 'leases' as BottomTab, label: 'Leases', icon: FileText },
          { id: 'maintenance' as BottomTab, label: 'Repairs', icon: Wrench },
          { id: 'viewings' as BottomTab, label: 'Viewings', icon: Calendar },
          { id: 'payments' as BottomTab, label: 'Payments', icon: DollarSign },
          { id: 'demand' as BottomTab, label: 'Demand', icon: Flame },
          { id: 'messages' as BottomTab, label: 'Messages', icon: MessageSquare },
          { id: 'profile' as BottomTab, label: 'Profile', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeBottomTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                navItemRefs.current[tab.id] = el;
              }}
              type="button"
              onClick={() => setActiveBottomTab(tab.id)}
              className={`min-h-[44px] min-w-[60px] sm:min-w-[70px] shrink-0 whitespace-nowrap snap-center flex flex-col items-center justify-center py-1 px-2 rounded-2xl transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0F766E] dark:text-[#14B8A6] bg-teal-500/12 dark:bg-teal-400/12 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5] text-[#0F766E] dark:text-[#14B8A6]' : 'text-slate-500 dark:text-slate-400'}`} />
                {tab.id === 'demand' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500" />
                )}
                {tab.id === 'messages' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500" />
                )}
                {tab.id === 'viewings' && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-500" />
                )}
              </div>
              <span className={`text-[10px] mt-0.5 leading-none ${isActive ? 'font-bold' : ''}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Add Property Modal */}
      {showAddPropertyModal && (
        <AddPropertyModal
          onClose={() => setShowAddPropertyModal(false)}
          onAdded={() => {
            setProperties(LandlordDb.getProperties());
          }}
        />
      )}

      {/* Viewing Details Modal */}
      {selectedViewingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-sm w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded">
                  {selectedViewingModal.time} · {selectedViewingModal.date}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {selectedViewingModal.propertyTitle}
                </h3>
              </div>
              <button
                onClick={() => setSelectedViewingModal(null)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="p-3 bg-slate-50/90 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10 rounded-xl space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">Prospect Renter:</div>
                <div className="flex items-center justify-between">
                  <span>{selectedViewingModal.hunterName}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">{selectedViewingModal.hunterPhone}</span>
                </div>
              </div>

              {(() => {
                const matchedProp = properties.find(p => p.title === selectedViewingModal.propertyTitle);
                const targetPropId = selectedViewingModal.propertyId || matchedProp?.id || '*';
                const hostAssn = LandlordDb.getHostAssignments().find(a => 
                  (selectedViewingModal.hostId && a.host_id === selectedViewingModal.hostId) ||
                  a.host_name.toLowerCase().includes(selectedViewingModal.caretakerName.toLowerCase()) ||
                  selectedViewingModal.caretakerName.toLowerCase().includes(a.host_name.toLowerCase())
                );
                const hostAuth = hostAssn 
                  ? LandlordDb.canHostConductViewing(targetPropId, hostAssn.host_id, 'scheduled')
                  : { authorized: true, reason: 'Authorized host assignment' };

                return (
                  <div className="p-3 bg-slate-50/90 dark:bg-white/[0.05] rounded-xl space-y-1.5 border border-slate-200/70 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-slate-900 dark:text-white">Assigned Viewing Host:</div>
                      {hostAssn && (
                        <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 rounded">
                          {hostAssn.role}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{selectedViewingModal.caretakerName}</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">{selectedViewingModal.caretakerPhone}</span>
                    </div>
                    {hostAssn && (
                      <div className="pt-1.5 flex items-center justify-between text-[11px] border-t border-slate-200/60 dark:border-white/10">
                        <div className="flex items-center gap-1.5">
                          <span className="text-emerald-700 dark:text-emerald-300 font-bold bg-emerald-100 dark:bg-emerald-950/70 px-1.5 py-0.5 rounded text-[10px]">
                            ✓ Verified
                          </span>
                          <span className={`inline-flex items-center gap-1 font-semibold text-[10px] ${
                            hostAssn.is_online ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${hostAssn.is_online ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            {hostAssn.is_online ? 'Online' : 'Offline'}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold ${
                          hostAuth.authorized ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}>
                          {hostAuth.authorized ? '✓ Authorized' : 'Unauthorized'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="p-3 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center justify-between">
                <div>
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">Smart Lock Access Code:</div>
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400">One-time PIN for 10-minute viewing</div>
                </div>
                <span className="font-mono text-lg font-bold text-emerald-800 dark:text-emerald-300 tracking-wider">
                  {selectedViewingModal.pinCode}
                </span>
              </div>

              {/* Overlap & Duration Protection Callout */}
              <div className="p-2.5 rounded-xl bg-slate-900 dark:bg-[#0B1220] border border-white/10 text-white text-[11px] space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="text-amber-300 font-mono">Viewing Duration: 30m · Buffer: 15m</span>
                  <span className="text-emerald-400 font-mono">No Overlap Confirmed ✓</span>
                </div>
                <p className="text-slate-300 text-[10px]">
                  Protected against back-to-back appointment overlap collisions for {selectedViewingModal.caretakerName}.
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                onClick={() => {
                  setSelectedViewingModal(null);
                  setActiveBottomTab('messages');
                }}
                className="flex-1 h-10 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Hunter</span>
              </button>
              <button
                onClick={() => setSelectedViewingModal(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Vacant Now Modal */}
      {confirmVacantModalUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-5 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-bold text-base shadow-sm">
                  🟢
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Confirm Unit Vacancy
                  </h3>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                    Real-Time Availability Broadcast
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmVacantModalUnit(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200 dark:border-white/10 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white text-sm">
                  {confirmVacantModalUnit.unitNumber} — {confirmVacantModalUnit.propertyType}
                </span>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-teal-300 tabular-nums">
                  KSh {confirmVacantModalUnit.rentMonthly.toLocaleString()}/mo
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {confirmVacantModalUnit.estateName || confirmVacantModalUnit.buildingName || 'Al-Noor Residency'}
              </div>
            </div>

            <div className="p-4 bg-emerald-50/85 dark:bg-emerald-950/40 rounded-2xl border border-emerald-300 dark:border-emerald-700/70 space-y-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                    "Is this unit genuinely available for a new tenant?"
                  </h4>
                  <p className="text-xs text-emerald-800 dark:text-emerald-200/90 leading-relaxed mt-1">
                    Marking this unit as VACANT NOW broadcasts live real-time availability to renters and records a freshness timestamp (<code className="bg-emerald-100 dark:bg-emerald-900/60 px-1 py-0.5 rounded font-mono text-[10px]">availability_updated_at</code>).
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  LandlordDb.updateUnitVacancy(confirmVacantModalUnit.id, 'VACANT_NOW');
                  setConfirmVacantModalUnit(null);
                }}
                className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>YES, MARK VACANT</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmVacantModalUnit(null)}
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verify Property Modal */}
      {selectedVerifyPropertyUnit && (
        <VerifyPropertyModal
          property={selectedVerifyPropertyUnit}
          onClose={() => setSelectedVerifyPropertyUnit(null)}
          onSubmitted={() => {
            setSelectedVerifyPropertyUnit(null);
            setProperties(LandlordDb.getProperties());
          }}
          onOpenComplianceDesk={() => {
            setSelectedVerifyPropertyUnit(null);
            setPropertyViewGrouping('property_verification');
          }}
        />
      )}

      {/* Notifications Drawer */}
      {showNotifications && (
        <NotificationsDrawer
          onClose={() => setShowNotifications(false)}
          onOpenProperty={(propId) => {
            setShowNotifications(false);
            setPropertyViewGrouping('property_detail');
            setActiveBottomTab('properties');
          }}
          onOpenChat={(convId) => {
            setShowNotifications(false);
            setActiveBottomTab('messages');
          }}
        />
      )}

      {/* Promote Property / Featured Listing Modal */}
      <PromotePropertyModal
        isOpen={showPromoteModal}
        onClose={() => {
          setShowPromoteModal(false);
          setPreselectedPromotePropertyId(undefined);
          setBoostBannerRefreshKey((k) => k + 1);
        }}
        properties={properties}
        preselectedPropertyId={preselectedPromotePropertyId}
        onCampaignActivated={() => setBoostBannerRefreshKey((k) => k + 1)}
        onToast={(msg) => {
          setReservationNotice(msg);
          setTimeout(() => setReservationNotice(null), 5000);
        }}
      />

      {/* Account Verification Gate Modal */}
      {showVerificationGateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          onClick={() => setShowVerificationGateModal(false)}
        >
          <div
            className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Account Verification Required
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {verificationGate.reason}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              {profile.status === 'PENDING_VERIFICATION' ? (
                <>
                  {sessionUser && (
                    <button
                      type="button"
                      disabled={isRefreshingVerification}
                      onClick={() => {
                        void handleRefreshVerification();
                        setShowVerificationGateModal(false);
                      }}
                      className="flex-1 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                    >
                      {isRefreshingVerification ? 'Checking...' : 'Check Approval Status'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowVerificationGateModal(false);
                      onEditOnboarding();
                    }}
                    className="flex-1 h-10 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Review Submission
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowVerificationGateModal(false);
                    onEditOnboarding();
                  }}
                  className="flex-1 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Verify Account Now
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowVerificationGateModal(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
