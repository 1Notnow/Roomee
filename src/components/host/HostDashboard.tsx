import React, { useState, useEffect } from 'react';
import { CURRENT_HOST, MOCK_PROPERTIES } from '../../data/mockData.ts';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { ViewingRequestDb, ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { 
  HostPresenceDb, 
  HostPresenceRecord, 
  HostAvailabilityStatus, 
  HostEligibilityChecks 
} from '../../data/hostPresenceDb.ts';
import { HostIncomingRequestModal } from './HostIncomingRequestModal.tsx';
import { HostNavigationScreen } from './HostNavigationScreen.tsx';
import { HostWaitingScreen } from './HostWaitingScreen.tsx';
import { HostViewingCompletionScreen } from './HostViewingCompletionScreen.tsx';
import { HostEarningsScreen } from './HostEarningsScreen.tsx';
import { HostViewingCalendar, CalendarSlotBooking } from './HostViewingCalendar.tsx';
import { PinVerificationService } from '../../services/pinVerificationService.ts';
import { 
  Building2, 
  Zap, 
  Clock, 
  CheckCircle2, 
  Star, 
  DollarSign, 
  Key, 
  Unlock, 
  Bell, 
  Phone, 
  ChevronRight, 
  ShieldCheck, 
  X, 
  Compass, 
  AlertTriangle, 
  UserCheck, 
  Power, 
  Home, 
  Inbox, 
  Wallet, 
  User, 
  MapPin, 
  ArrowRight, 
  TrendingUp, 
  Calendar, 
  Lock, 
  Layers, 
  Sparkles, 
  ExternalLink, 
  RotateCcw,
  Check,
  Coffee,
  Navigation,
  Activity,
  Wrench,
  Camera,
  Radio,
  ShieldAlert,
  PhoneCall,
  Car
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';

import { PhoneInput } from '../common/PhoneInput.tsx';
import { CaretakerShiftCalendar } from '../common/CaretakerShiftCalendar.tsx';
import { VisitorParkingManagementView } from '../common/VisitorParkingManagementView.tsx';
import { authClient } from '../../services/authClient.ts';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';
import type { TenantEmergencySosAlert } from '../tenant/TenantEmergencySosWidget.tsx';
import { VerifiedHostBadge } from '../common/VerifiedHostBadge.tsx';
import { EmailVerificationStatusCard } from '../auth/EmailVerificationStatusCard.tsx';
import { PortalKycCard } from '../kyc/PortalKycCard.tsx';

interface HostDashboardProps {
  onLogout: () => void;
  onSwitchToHunter?: () => void;
}

export type EligibleHostRole = 'CARETAKER' | 'LANDLORD' | 'AGENT' | 'PROPERTY_MANAGER';

export const HostDashboard: React.FC<HostDashboardProps> = ({ onLogout, onSwitchToHunter }) => {
  const { isDark } = useTheme();
  // Active host user object (prefers signed-in host session user when present, falls back to CURRENT_HOST)
  const storedSessionUser = authClient.getStoredUser();
  const isStoredHostAccount =
    storedSessionUser &&
    ['HOST', 'CARETAKER', 'LANDLORD', 'AGENT', 'PROPERTY_MANAGER'].includes(
      (storedSessionUser.role || '').toUpperCase()
    );
  const activeHostUser = {
    ...CURRENT_HOST,
    name: isStoredHostAccount && storedSessionUser.fullName ? storedSessionUser.fullName : CURRENT_HOST.name,
    phone: isStoredHostAccount && storedSessionUser.phoneE164 ? storedSessionUser.phoneE164 : CURRENT_HOST.phone,
    verificationStatus:
      (isStoredHostAccount ? storedSessionUser.verificationStatus : undefined) ||
      CURRENT_HOST.verificationStatus,
  };

  // Navigation Tabs: Dashboard | Requests | Properties | Earnings | Profile
  const [activeNavTab, setActiveNavTab] = useState<'home' | 'requests' | 'properties' | 'earnings' | 'profile'>('home');

  // Host contact & OTP state
  const [hostPhone, setHostPhone] = useState<string>(activeHostUser.phone || '+254712987654');
  const [hostPhoneValid, setHostPhoneValid] = useState<boolean>(true);
  const [hostPhoneVerified, setHostPhoneVerified] = useState<boolean>(true);
  const [hostOtpSent, setHostOtpSent] = useState<boolean>(false);
  const [hostOtpCode, setHostOtpCode] = useState<string>('');
  const [hostOtpHint, setHostOtpHint] = useState<string | null>(null);
  const [hostContactNotice, setHostContactNotice] = useState<string | null>(null);

  // Eligible Host Role (CARETAKER, LANDLORD, AGENT, PROPERTY_MANAGER)
  const [selectedRole, setSelectedRole] = useState<EligibleHostRole>('CARETAKER');

  // Host Presence State synced from HostPresenceDb
  const [presence, setPresence] = useState<HostPresenceRecord>(() => HostPresenceDb.getPresence('host_james'));

  // Modals for Online/Offline lifecycle
  const [showEligibilityCheckModal, setShowEligibilityCheckModal] = useState<boolean>(false);
  const [showActiveViewingProtectionModal, setShowActiveViewingProtectionModal] = useState<boolean>(false);
  const [showIncomingModal, setShowIncomingModal] = useState<boolean>(false);
  const [showHostNavigationScreen, setShowHostNavigationScreen] = useState<boolean>(false);
  const [showHostWaitingScreen, setShowHostWaitingScreen] = useState<boolean>(false);
  const [showHostViewingCompletionScreen, setShowHostViewingCompletionScreen] = useState<boolean>(false);
  const [alertBannerMessage, setAlertBannerMessage] = useState<string | null>(null);

  // Incoming instant tour requests
  const [incomingRequest, setIncomingRequest] = useState<{
    id: string;
    hunterName: string;
    hunterAvatar: string;
    unit: string;
    propertyTitle: string;
    etaMins: number;
    expiresIn: number;
  } | null>({
    id: 'req_live_88',
    hunterName: 'Maya Wanjiku',
    hunterAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    unit: 'Unit 3B',
    propertyTitle: 'Sunrise Heights',
    etaMins: 4,
    expiresIn: 18,
  });

  // Active tour state
  const [activeTour, setActiveTour] = useState<{
    hunterName: string;
    unit: string;
    status: 'arriving' | 'inside_unit' | 'completed';
  } | null>(null);

  // Remote smart lock states
  const [unlockedDoors, setUnlockedDoors] = useState<Record<string, boolean>>({});

  // Host Viewing Code Server-Side Verification State
  const [hostViewingCodeInput, setHostViewingCodeInput] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [rateLimitWait, setRateLimitWait] = useState(0);
  const [verifiedSuccessTime, setVerifiedSuccessTime] = useState<string | null>(null);
  const [todayViewingsCount, setTodayViewingsCount] = useState<number>(5);
  const [latestBookedSlot, setLatestBookedSlot] = useState<CalendarSlotBooking | null>(null);

  // Caretaker Maintenance Alerts & On-Call Shift Calendar State
  const [caretakerNotifications, setCaretakerNotifications] = useState<any[]>([]);
  const [caretakerTickets, setCaretakerTickets] = useState<any[]>([]);
  const [updatingMaintId, setUpdatingMaintId] = useState<string | null>(null);
  const [requestsSection, setRequestsSection] = useState<'alerts' | 'shifts' | 'parking'>('alerts');
  const [activeOnCallShift, setActiveOnCallShift] = useState<any | null>(null);
  const [togglingOnCallNow, setTogglingOnCallNow] = useState<boolean>(false);
  const [caretakerSosAlerts, setCaretakerSosAlerts] = useState<TenantEmergencySosAlert[]>([]);
  const [updatingSosId, setUpdatingSosId] = useState<string | null>(null);
  const [pendingVisitorParkingCount, setPendingVisitorParkingCount] = useState<number>(0);

  const loadCaretakerMaintenance = () => {
    fetch('/api/maintenance/notifications?role=CARETAKER&id=host_james')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.notifications)) {
          setCaretakerNotifications(data.notifications);
        }
      })
      .catch(() => {});

    fetch('/api/maintenance?caretakerId=host_james')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.requests)) {
          setCaretakerTickets(data.requests);
        }
      })
      .catch(() => {});

    fetch('/api/caretaker-shifts?caretakerId=host_james')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.activeOnCallShifts)) {
          const ownShift = data.activeOnCallShifts.find((s: any) => s.caretaker_id === 'host_james') || null;
          setActiveOnCallShift(ownShift);
        }
      })
      .catch(() => {});

    fetch('/api/emergency-sos?caretakerId=host_james')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.alerts)) {
          setCaretakerSosAlerts(data.alerts);
        }
      })
      .catch(() => {});

    fetch('/api/visitor-parking?propertyId=prop_sunrise')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.summary) {
          setPendingVisitorParkingCount(Number(data.summary.pendingRequests || 0));
        }
      })
      .catch(() => {});
  };

  const handleUpdateCaretakerSosStatus = async (
    sosId: string,
    status: 'CARETAKER_RESPONDING' | 'RESOLVED'
  ) => {
    setUpdatingSosId(sosId);
    try {
      const res = await fetch(`/api/emergency-sos/${sosId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          actorName: CURRENT_HOST.name || 'James K.',
          actorRole: 'CARETAKER',
          responseNote:
            status === 'CARETAKER_RESPONDING'
              ? 'Caretaker acknowledged SOS alert and is responding immediately.'
              : 'Caretaker confirmed situation resolved.',
        }),
      });
      const data = await res.json();
      if (data.success) {
        loadCaretakerMaintenance();
        window.dispatchEvent(new CustomEvent('roomee:emergency-sos-updated', { detail: data.alert }));
        setAlertBannerMessage(data.message);
        setTimeout(() => setAlertBannerMessage(null), 3500);
      }
    } finally {
      setUpdatingSosId(null);
    }
  };

  const handleToggleOnCallNowQuick = async () => {
    setTogglingOnCallNow(true);
    try {
      const res = await fetch('/api/caretaker-shifts/on-call-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caretakerId: 'host_james',
          propertyId: 'prop_sunrise',
          propertyTitle: 'Sunrise Apartments',
          active: !activeOnCallShift,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActiveOnCallShift(data.isOnCallNow ? data.activeShift : null);
        window.dispatchEvent(new CustomEvent('roomee:caretaker-shifts-updated'));
        setAlertBannerMessage(data.message);
        setTimeout(() => setAlertBannerMessage(null), 3500);
      }
    } finally {
      setTogglingOnCallNow(false);
    }
  };

  // Subscribe to persistent HostPresenceDb updates, maintenance, SOS & shift events
  useEffect(() => {
    loadCaretakerMaintenance();
    const handleMaintReported = () => loadCaretakerMaintenance();
    window.addEventListener('roomee:maintenance-reported', handleMaintReported);
    window.addEventListener('roomee:caretaker-shifts-updated', handleMaintReported);
    window.addEventListener('roomee:emergency-sos-updated', handleMaintReported);
    window.addEventListener('roomee:visitor-parking-updated', handleMaintReported);
    const unsubSos = realtimeService.on(RealtimeEvents.TENANT_EMERGENCY_SOS, handleMaintReported);
    const unsubSosUpd = realtimeService.on(RealtimeEvents.TENANT_EMERGENCY_SOS_UPDATED, handleMaintReported);
    const unsubParking = realtimeService.on(RealtimeEvents.VISITOR_PARKING_UPDATED, handleMaintReported);
    const pollTimer = window.setInterval(handleMaintReported, 6000);
    const unsubscribe = HostPresenceDb.subscribe((updated) => {
      setPresence({ ...updated });
    });
    return () => {
      unsubscribe();
      unsubSos();
      unsubSosUpd();
      unsubParking();
      window.clearInterval(pollTimer);
      window.removeEventListener('roomee:maintenance-reported', handleMaintReported);
      window.removeEventListener('roomee:caretaker-shifts-updated', handleMaintReported);
      window.removeEventListener('roomee:emergency-sos-updated', handleMaintReported);
      window.removeEventListener('roomee:visitor-parking-updated', handleMaintReported);
    };
  }, []);

  const activeSosAlerts = caretakerSosAlerts.filter(
    (a) => a.status === 'ACTIVE_SOS' || a.status === 'CARETAKER_RESPONDING'
  );
  const unreadMaintCount = caretakerNotifications.filter((n) => !n.is_read).length;

  const handleMarkMaintNotifRead = async (notifId: string) => {
    try {
      await fetch(`/api/maintenance/notifications/${notifId}/read`, { method: 'POST' });
      setCaretakerNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n))
      );
    } catch {}
  };

  const handleUpdateCaretakerTicketStatus = async (ticketId: string, status: 'IN_PROGRESS' | 'RESOLVED') => {
    setUpdatingMaintId(ticketId);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          resolutionNotes:
            status === 'IN_PROGRESS'
              ? 'Caretaker James K. acknowledged alert and is inspecting the unit.'
              : 'Caretaker James K. completed the repair and awaits tenant sign-off.',
          actor: { name: 'James K.', role: 'CARETAKER' },
        }),
      });
      const data = await res.json();
      if (data.success) {
        loadCaretakerMaintenance();
        setAlertBannerMessage(`Ticket updated to ${status.replace('_', ' ')}.`);
        setTimeout(() => setAlertBannerMessage(null), 3500);
      }
    } finally {
      setUpdatingMaintId(null);
    }
  };

  const isOnline = presence.online_status === 'ONLINE';

  // Remote smart lock temporary toggle
  const handleToggleDoor = (unitId: string) => {
    setUnlockedDoors((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
    setTimeout(() => {
      setUnlockedDoors((prev) => ({ ...prev, [unitId]: false }));
    }, 4000);
  };

  /**
   * Handle GO ONLINE:
   * Evaluate the 5 mandatory checks:
   * 1. Host account verified
   * 2. Host not suspended
   * 3. Required profile complete
   * 4. Host has at least one authorized property
   * 5. Location permission available when required for instant dispatch
   */
  const handleTapGoOnline = () => {
    const { canGoOnline, failedChecks } = HostPresenceDb.evaluateEligibility('host_james');

    if (!canGoOnline) {
      // Show eligibility failure checklist modal
      setShowEligibilityCheckModal(true);
      return;
    }

    // Try going online
    const res = HostPresenceDb.goOnline('host_james', {
      lat: -1.2618,
      lng: 36.8045,
      address: 'Mpaka Road, Westlands, Nairobi',
      accuracyMeters: 8,
    });

    if (res.success && res.presence) {
      setPresence({ ...res.presence });
      setAlertBannerMessage(null);
      // Real-time broadcast: HOST_ONLINE
      authClient.authFetch('/api/host/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: 'host_james', status: 'ONLINE' }),
      }).catch((e) => console.error('Host online broadcast failed:', e));
    } else if (res.errors) {
      setShowEligibilityCheckModal(true);
    }
  };

  /**
   * Handle GO OFFLINE:
   * Rule: "If host has an active viewing, prevent accidental offline state until the active workflow is safely handled."
   */
  const handleTapGoOffline = () => {
    // Check if host has an active viewing
    const hasActiveViewing = 
      activeTour !== null || 
      Boolean(presence.current_viewing_id) || 
      presence.availability_status === 'EN_ROUTE' || 
      presence.availability_status === 'IN_VIEWING';

    if (hasActiveViewing) {
      // Prevent accidental offline state!
      setShowActiveViewingProtectionModal(true);
      return;
    }

    // Safe to go offline
    const res = HostPresenceDb.goOffline('host_james');
    if (res.success && res.presence) {
      setPresence({ ...res.presence });
      // Real-time broadcast: HOST_OFFLINE
      authClient.authFetch('/api/host/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: 'host_james', status: 'OFFLINE' }),
      }).catch((e) => console.error('Host offline broadcast failed:', e));
    }
  };

  // Safe resolution of active viewing to allow going offline
  const handleCompleteActiveViewingAndGoOffline = () => {
    setActiveTour(null);
    HostPresenceDb.setAvailabilityStatus('host_james', 'OFFLINE', null);
    const res = HostPresenceDb.goOffline('host_james', { force: true });
    if (res.presence) {
      setPresence({ ...res.presence });
      authClient.authFetch('/api/host/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId: 'host_james', status: 'OFFLINE' }),
      }).catch((e) => console.error('Host offline broadcast failed:', e));
    }
    setShowActiveViewingProtectionModal(false);
  };

  // Switch availability between AVAILABLE and BUSY (Break mode)
  const handleSetAvailability = (newStatus: 'AVAILABLE' | 'BUSY') => {
    if (!isOnline) return;
    const updated = HostPresenceDb.setAvailabilityStatus('host_james', newStatus);
    setPresence({ ...updated });
  };

  /**
   * Rule: "Do not send instant requests to OFFLINE or BUSY hosts."
   */
  const handleTriggerSimulatedRequest = () => {
    if (!HostPresenceDb.canReceiveInstantRequests('host_james')) {
      const reason = presence.online_status === 'OFFLINE' ? 'OFFLINE' : 'BUSY';
      setAlertBannerMessage(
        `Instant requests suppressed: Host is currently ${reason}. You must be ONLINE and AVAILABLE to receive renter dispatches.`
      );
      setTimeout(() => setAlertBannerMessage(null), 4000);
      return;
    }

    setShowIncomingModal(true);
  };

  // Verification of 4-digit viewing code
  const handleVerifyViewingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rateLimitWait > 0 || !hostViewingCodeInput.trim()) return;

    setIsVerifyingCode(true);
    setVerifyError(null);

    const result = await PinVerificationService.verifyPin('vr_seed_01', hostViewingCodeInput, CURRENT_HOST.id);
    setIsVerifyingCode(false);

    if (result.success && result.viewingStartedAt) {
      setVerifiedSuccessTime(result.viewingStartedAt);
      setActiveTour({
        hunterName: 'Maya Wanjiku',
        unit: 'Sunrise Heights Unit 3B',
        status: 'inside_unit',
      });
      // Transition host presence to IN_VIEWING
      HostPresenceDb.setAvailabilityStatus('host_james', 'IN_VIEWING', 'vr_seed_01');
    } else {
      setVerifyError(result.error || 'Invalid viewing PIN.');
      if (typeof result.remainingAttempts === 'number') {
        setAttemptsLeft(result.remainingAttempts);
      }
      if (result.locked && result.waitSeconds) {
        setRateLimitWait(result.waitSeconds);
      }
    }
  };

  const roleDisplayNames: Record<EligibleHostRole, string> = {
    CARETAKER: 'Caretaker',
    LANDLORD: 'Landlord',
    AGENT: 'Agent',
    PROPERTY_MANAGER: 'Property Manager',
  };

  return (
    <div className="relative flex flex-col h-screen w-full roomee-ambient-canvas text-slate-900 dark:text-[#F8FAFC] overflow-hidden font-sans transition-colors duration-200">
      {/* ============================================================ */}
      {/* 1. TOP HEADER                                               */}
      {/* ============================================================ */}
      <div className="roomee-glass-nav border-b px-4 py-3 z-30 shrink-0 transition-colors">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          {/* Profile photo + Name + Verification */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-[#14B8A6] shrink-0 shadow-xs">
              <img
                src={CURRENT_HOST.avatar}
                alt="James"
                className="w-full h-full object-cover"
              />
              <span className={`absolute bottom-0 right-0 w-3.5 h-3.5 border-2 border-white dark:border-[#0B1220] rounded-full ${
                isOnline 
                  ? (presence.availability_status === 'BUSY' ? 'bg-amber-500' : 'bg-[#16A34A]') 
                  : 'bg-slate-400 dark:bg-slate-500'
              }`} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                  {activeHostUser.name}
                </h1>
                <VerifiedHostBadge user={activeHostUser} size="sm" showPending />
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8] font-medium mt-0.5">
                <span>{roleDisplayNames[selectedRole]}</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-[10px] text-slate-600 dark:text-slate-300 font-mono bg-slate-100/80 dark:bg-white/10 px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-white/10">
                  {selectedRole}
                </span>
              </div>
            </div>
          </div>

          {/* Verified Status Badge */}
          <div className="flex items-center gap-2 shrink-0">
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
              isOnline
                ? (presence.availability_status === 'BUSY'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                    : 'bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border-[#14B8A6]/35')
                : 'bg-slate-100/80 dark:bg-white/8 text-slate-600 dark:text-[#94A3B8] border-slate-200/80 dark:border-white/12'
            }`}>
              {isOnline ? (presence.availability_status === 'BUSY' ? 'On Break' : 'Online') : 'Offline'}
            </span>
          </div>
        </div>

        {/* Global alert banner */}
        {alertBannerMessage && (
          <div className="max-w-2xl mx-auto mt-2.5 p-2.5 bg-rose-500/12 border border-rose-500/30 rounded-2xl text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626] dark:text-rose-400" />
            <span>{alertBannerMessage}</span>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* MAIN SCROLLABLE CONTENT BODY                                 */}
      {/* ============================================================ */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar pb-24">
        {/* ============================================================ */}
        {/* TAB 1: HOME (Requested Host Home View)                      */}
        {/* ============================================================ */}
        {activeNavTab === 'home' && (
          <div className="space-y-4 max-w-2xl mx-auto">
            {/* Active En-Route Tour Banner: Meet Mohammed at the property */}
            {(presence.availability_status === 'EN_ROUTE' || activeTour?.hunterName === 'Mohammed' || presence.current_viewing_id === 'req_live_mohammed') && (
              <div className="p-4 sm:p-5 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-[#F8FAFC] rounded-3xl border border-[#14B8A6]/45 shadow-xl space-y-3 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#14B8A6]">
                      Active Tour · Host En Route
                    </span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums bg-[#14B8A6]/15 text-[#14B8A6] px-2.5 py-0.5 rounded-full border border-[#14B8A6]/35 font-bold">
                    1.4 km · 7 min ETA
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-200">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#14B8A6]/20 text-[#14B8A6] font-bold text-xs flex items-center justify-center border border-[#14B8A6]/40 shrink-0">
                      M
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Meet Mohammed at the property
                      </h3>
                      <span className="text-[11px] text-[#94A3B8]">1 Bedroom Apartment · 14 Parklands Ave</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowHostNavigationScreen(true)}
                  className="w-full py-3 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 border border-white/15 shadow-lg cursor-pointer transition-colors"
                >
                  <Navigation className="w-4 h-4 fill-white" />
                  <span>Resume Host Navigation Screen</span>
                </button>
              </div>
            )}

            {/* Active Tenant Emergency SOS Alert Strip */}
            {activeSosAlerts.length > 0 && (
              <div className="p-4 roomee-glass-panel rounded-2xl border-rose-400/50 dark:border-rose-500/40 bg-rose-500/8 dark:bg-rose-950/30 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-rose-900 dark:text-rose-100">
                        Emergency SOS · {activeSosAlerts[0].unit_id} · {activeSosAlerts[0].tenant_name}
                      </h3>
                      <p className="text-[11px] text-rose-800 dark:text-rose-200 truncate tabular-nums">
                        {activeSosAlerts[0].emergency_type.replace(/_/g, ' ')} · GPS{' '}
                        {activeSosAlerts[0].location.lat.toFixed(5)},{' '}
                        {activeSosAlerts[0].location.lng.toFixed(5)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestsSection('alerts');
                      setActiveNavTab('requests');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#DC2626] hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    Respond Now
                  </button>
                </div>
              </div>
            )}

            {/* Unread Caretaker Maintenance Alerts Strip */}
            {unreadMaintCount > 0 && (
              <div className="p-4 roomee-glass-panel rounded-2xl border-amber-400/50 dark:border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] truncate tabular-nums">
                      {unreadMaintCount} Unread Unit Maintenance Alert{unreadMaintCount > 1 ? 's' : ''}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] truncate">
                      {caretakerNotifications.find((n) => !n.is_read)?.title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNavTab('requests')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  Inspect Issue
                </button>
              </div>
            )}

            {/* Active In-Progress Viewing Banner */}
            {(presence.availability_status === 'IN_VIEWING' || activeTour?.status === 'inside_unit') && (
              <div className="p-4 sm:p-5 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-[#F8FAFC] rounded-3xl border border-[#14B8A6]/60 shadow-xl space-y-3 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#14B8A6]">
                      VIEWING IN PROGRESS
                    </span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums bg-[#14B8A6]/15 text-[#14B8A6] px-2.5 py-0.5 rounded-full border border-[#14B8A6]/35 font-bold">
                    Started 10:42 AM · 18 min
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-200">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-[#14B8A6]/20 text-[#14B8A6] font-bold text-xs flex items-center justify-center border border-[#14B8A6]/40 shrink-0">
                      M
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Mohammed · 1 Bedroom Apartment
                      </h3>
                      <span className="text-[11px] text-[#94A3B8]">14 Parklands Avenue · Unit 3B</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setShowHostViewingCompletionScreen(true)}
                  className="w-full py-3 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 border border-white/15 shadow-lg cursor-pointer transition-colors"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>COMPLETE VIEWING</span>
                </button>
              </div>
            )}

            {/* 2. ONLINE CONTROL: Large Central Toggle */}
            <div className={`p-6 rounded-3xl transition-all text-center space-y-3.5 ${
              isOnline 
                ? (presence.availability_status === 'BUSY'
                    ? 'bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-amber-950/90 border border-amber-400/50 text-[#F8FAFC] shadow-xl'
                    : 'bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] border border-[#14B8A6]/50 text-[#F8FAFC] shadow-xl')
                : 'roomee-glass-panel text-slate-900 dark:text-[#F8FAFC]'
            }`}>
              {/* Power Beacon */}
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                {isOnline && presence.availability_status === 'AVAILABLE' && (
                  <div className="absolute inset-0 rounded-full border-2 border-[#14B8A6]/45" />
                )}
                {isOnline && presence.availability_status === 'BUSY' && (
                  <div className="absolute inset-0 rounded-full border-2 border-amber-400/45" />
                )}
                <div className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-colors ${
                  isOnline 
                    ? (presence.availability_status === 'BUSY'
                        ? 'bg-[#F59E0B] text-slate-950'
                        : 'bg-[#0F766E] text-white border border-[#14B8A6]/50')
                    : 'bg-slate-100/90 dark:bg-white/10 text-slate-400 dark:text-slate-300 border border-slate-200/80 dark:border-white/15'
                }`}>
                  {presence.availability_status === 'BUSY' ? (
                    <Coffee className="w-8 h-8 stroke-[2.5]" />
                  ) : (
                    <Power className="w-8 h-8 stroke-[2.5]" />
                  )}
                </div>
              </div>

              {/* Status Header */}
              <div>
                <h2 className={`text-xl font-semibold tracking-tight ${
                  isOnline 
                    ? (presence.availability_status === 'BUSY' ? 'text-amber-300' : 'text-[#14B8A6]')
                    : 'text-slate-900 dark:text-[#F8FAFC]'
                }`}>
                  {isOnline ? "You are Online" : "You are Offline"}
                </h2>

                <p className={`text-xs mt-1 font-medium ${
                  isOnline ? 'text-slate-300' : 'text-slate-500 dark:text-[#94A3B8]'
                }`}>
                  {isOnline 
                    ? (presence.availability_status === 'BUSY' 
                        ? 'Break mode · Requests paused' 
                        : 'Ready for viewing requests') 
                    : 'Offline'}
                </p>
              </div>

              {/* Availability Sub-status Buttons (Only when Online) */}
              {isOnline && (
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => handleSetAvailability('AVAILABLE')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                      presence.availability_status === 'AVAILABLE'
                        ? 'bg-[#0F766E] text-white border border-[#14B8A6]/50 shadow-sm'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15 border border-white/15'
                    }`}
                  >
                    <span>Available</span>
                  </button>

                  <button
                    onClick={() => handleSetAvailability('BUSY')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                      presence.availability_status === 'BUSY'
                        ? 'bg-[#F59E0B] text-slate-950 font-semibold shadow-sm'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15 border border-white/15'
                    }`}
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>On Break</span>
                  </button>
                </div>
              )}

              {/* Large Central Action Button: Go Online / Go Offline */}
              <button
                onClick={isOnline ? handleTapGoOffline : handleTapGoOnline}
                className={`w-full py-3.5 rounded-2xl font-semibold text-sm shadow-lg transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  isOnline
                    ? 'bg-white/12 hover:bg-white/18 text-white border border-white/20'
                    : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                }`}
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>{isOnline ? 'Go Offline' : 'Go Online'}</span>
              </button>

              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  onClick={() => setShowEligibilityCheckModal(true)}
                  className={`text-xs underline cursor-pointer ${
                    isOnline ? 'text-[#14B8A6] hover:text-teal-200' : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  Dispatch requirements
                </button>
              </div>
            </div>

            {/* 2B. EMERGENCY ON-CALL SHIFT BAR */}
            <div className="p-4 rounded-2xl roomee-glass-panel flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Radio
                    className={`w-4 h-4 shrink-0 ${
                      activeOnCallShift ? 'text-[#16A34A] dark:text-[#14B8A6]' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {activeOnCallShift
                        ? 'On-Call Emergency Alerts Active'
                        : 'Emergency On-Call Off Duty'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate font-mono tabular-nums">
                      {activeOnCallShift
                        ? `${String(activeOnCallShift.start_hour).padStart(2, '0')}:00–${String(activeOnCallShift.end_hour).padStart(2, '0')}:00 · ${activeOnCallShift.property_title}`
                        : 'Mark shift hours for instant emergency alerts'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={togglingOnCallNow}
                  onClick={() => void handleToggleOnCallNowQuick()}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors ${
                    activeOnCallShift
                      ? 'bg-[#16A34A] hover:bg-emerald-700 text-white'
                      : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                  }`}
                >
                  {activeOnCallShift ? 'Pause On-Call' : 'Go On-Call Now'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRequestsSection('shifts');
                  setActiveNavTab('requests');
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl roomee-glass-card roomee-glass-card-hover text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Manage On-Call Shift Calendar</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setRequestsSection('parking');
                  setActiveNavTab('requests');
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl roomee-glass-card roomee-glass-card-hover text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Visitor Parking Permits</span>
                </span>
                <span className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#F59E0B]">
                  {pendingVisitorParkingCount > 0 ? `${pendingVisitorParkingCount} pending` : 'Manage'}
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </span>
              </button>
            </div>

            {/* 3. DASHBOARD METRICS */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] block px-1">
                Dashboard Overview
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                {/* Metric 1: Today's Earnings */}
                <div 
                  onClick={() => setActiveNavTab('earnings')}
                  className="p-3.5 roomee-glass-card roomee-glass-card-hover rounded-2xl space-y-1 cursor-pointer group"
                  title="View full Host Earnings & Payouts"
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8] group-hover:text-[#0F766E] dark:group-hover:text-[#14B8A6] transition-colors">
                    <span className="text-[11px] font-medium">
                      Today's Earnings
                    </span>
                    <DollarSign className="w-4 h-4 text-[#16A34A] dark:text-[#14B8A6]" />
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums group-hover:text-[#0F766E] dark:group-hover:text-[#14B8A6] transition-colors">
                    KSh 1,250
                  </div>
                  <span className="text-[11px] text-[#16A34A] dark:text-[#14B8A6] font-medium flex items-center gap-0.5 tabular-nums">
                    <TrendingUp className="w-3 h-3" />
                    +25% vs yesterday
                  </span>
                </div>

                {/* Metric 2: Today's Viewings */}
                <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1">
                  <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8]">
                    <span className="text-[11px] font-medium">
                      Today's Viewings
                    </span>
                    <Clock className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    {todayViewingsCount}
                  </div>
                  <span className="text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-medium block truncate">
                    {latestBookedSlot
                      ? `Latest: ${latestBookedSlot.timeSlot} (${latestBookedSlot.hunterName})`
                      : 'All verified arrivals'}
                  </span>
                </div>

                {/* Metric 3: Acceptance Rate */}
                <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1">
                  <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8]">
                    <span className="text-[11px] font-medium">
                      Acceptance Rate
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6]" />
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    92%
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Top 5% host reliability
                  </span>
                </div>

                {/* Metric 4: Rating */}
                <div className="p-3.5 roomee-glass-card rounded-2xl space-y-1">
                  <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8]">
                    <span className="text-[11px] font-medium">
                      Rating
                    </span>
                    <Star className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1 tabular-nums">
                    4.8 <span className="text-[#F59E0B] text-sm">★</span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                    124 reviews
                  </span>
                </div>

                {/* Metric 5: Properties Assigned */}
                <div className="p-3.5 roomee-glass-card rounded-2xl col-span-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                        Properties Assigned
                      </span>
                      <div className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] leading-tight truncate tabular-nums">
                        14 Buildings &amp; Units
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => setActiveNavTab('properties')}
                    className="px-3 py-1.5 rounded-xl bg-slate-100/90 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                  >
                    <span>Manage</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 4. NEXT VIEWING */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] block px-1">
                Upcoming Schedule
              </span>

              <div className="p-4 roomee-glass-panel rounded-3xl space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                    <Calendar className="w-4 h-4" />
                    <span>Next Viewing</span>
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-[#0F766E] dark:text-[#14B8A6] bg-[#14B8A6]/12 px-2.5 py-1 rounded-full border border-[#14B8A6]/30">
                    11:30 AM
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      2 Bedroom Apartment
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                      Silver Oak Residency, Unit 4C
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-1">
                      <span className="flex items-center gap-1 text-[#0F766E] dark:text-[#14B8A6] font-semibold tabular-nums">
                        <MapPin className="w-3.5 h-3.5" />
                        1.2 km away
                      </span>
                      <span>·</span>
                      <span>Confirmed Renter</span>
                    </div>
                  </div>

                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-200 dark:bg-[#0B1220] shrink-0 border border-slate-200/80 dark:border-white/12 shadow-xs">
                    <img
                      src="/src/assets/images/scandi_studio_apartment_1791131381057.jpg"
                      alt="2 Bedroom Apartment"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => setActiveNavTab('requests')}
                    className="py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                  >
                    <span>Viewing Check-In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleToggleDoor('prop_2bed')}
                    className="py-2.5 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-800 dark:text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Key className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#14B8A6]" />
                    <span>Pre-Authorize Lock</span>
                  </button>
                </div>
              </div>

              {/* Interactive Viewing Calendar & Direct Slot Booking */}
              <HostViewingCalendar
                hostName={CURRENT_HOST.name}
                hostPhone={hostPhone}
                hostRoleLabel={roleDisplayNames[selectedRole]}
                onBookingCreated={(booking) => {
                  setLatestBookedSlot(booking);
                  setTodayViewingsCount((c) => c + 1);
                }}
                onStartCheckIn={(booking) => {
                  setHostViewingCodeInput('');
                  setVerifyError(null);
                  setAlertBannerMessage(
                    `Ready for check-in: ${booking.hunterName} at ${booking.propertyTitle} (${booking.timeSlot})`
                  );
                  setTimeout(() => setAlertBannerMessage(null), 5000);
                  setActiveNavTab('requests');
                }}
              />
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: REQUESTS (Dispatch queue, maintenance & shifts)       */}
        {/* ============================================================ */}
        {activeNavTab === 'requests' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Section Switcher: Alerts & Dispatch vs On-Call Shifts vs Visitor Parking */}
            <div className="roomee-glass-card p-1.5 rounded-2xl grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setRequestsSection('alerts')}
                className={`min-h-[40px] px-2 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  requestsSection === 'alerts'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100/70 dark:hover:bg-white/8'
                }`}
              >
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span>Alerts</span>
              </button>
              <button
                type="button"
                onClick={() => setRequestsSection('shifts')}
                className={`min-h-[40px] px-2 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  requestsSection === 'shifts'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100/70 dark:hover:bg-white/8'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">On-Call Shifts</span>
              </button>
              <button
                type="button"
                onClick={() => setRequestsSection('parking')}
                className={`min-h-[40px] px-2 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                  requestsSection === 'parking'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100/70 dark:hover:bg-white/8'
                }`}
              >
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>Parking{pendingVisitorParkingCount > 0 ? ` (${pendingVisitorParkingCount})` : ''}</span>
              </button>
            </div>

            {requestsSection === 'shifts' ? (
              <CaretakerShiftCalendar
                mode="caretaker"
                caretakerId="host_james"
                caretakerName={CURRENT_HOST.name}
                compact
                onToast={(msg) => {
                  setAlertBannerMessage(msg);
                  setTimeout(() => setAlertBannerMessage(null), 3500);
                }}
              />
            ) : requestsSection === 'parking' ? (
              <VisitorParkingManagementView
                mode="caretaker"
                actorName={`${CURRENT_HOST.name} (Caretaker)`}
                compact
                onToast={(msg) => {
                  setAlertBannerMessage(msg);
                  setTimeout(() => setAlertBannerMessage(null), 3500);
                }}
              />
            ) : (
              <>
            {/* Active Code Verification Screen */}
            <div className="p-4 roomee-glass-panel rounded-3xl border-2 border-[#0F766E]/60 dark:border-[#14B8A6]/60 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]" />
                  <span>Viewing Arrival Check-In</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] font-medium">
                  PIN verification required
                </span>
              </div>

              {!verifiedSuccessTime ? (
                <form onSubmit={handleVerifyViewingCode} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] block">
                      Enter 4-Digit Viewing Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={hostViewingCodeInput}
                      onChange={(e) => {
                        setHostViewingCodeInput(e.target.value.replace(/[^0-9]/g, ''));
                        if (verifyError) setVerifyError(null);
                      }}
                      placeholder="e.g. 4827"
                      className="w-full h-14 mt-1.5 roomee-glass-input rounded-2xl px-4 text-center font-mono font-bold text-2xl tracking-[0.4em] tabular-nums"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#94A3B8] pt-1">
                      <span>Customer presents 4-digit code in person</span>
                      <span className="tabular-nums">Attempts left: {attemptsLeft}</span>
                    </div>
                  </div>

                  {verifyError && (
                    <div className="p-2.5 bg-rose-500/12 border border-rose-500/30 rounded-xl text-[#DC2626] dark:text-rose-300 text-xs flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{verifyError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isVerifyingCode || hostViewingCodeInput.length < 4}
                    className="w-full h-12 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500"
                  >
                    <Key className="w-4 h-4" />
                    <span>{isVerifyingCode ? 'Verifying PIN...' : 'Verify & Start Viewing'}</span>
                  </button>
                </form>
              ) : (
                <div className="p-4 bg-[#16A34A]/12 rounded-2xl border border-[#16A34A]/30 text-center space-y-1.5">
                  <div className="text-xs font-semibold text-[#16A34A] dark:text-emerald-300 flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Viewing in Progress · Arrival Verified</span>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#16A34A] dark:text-emerald-400">
                    Started at {verifiedSuccessTime}
                  </p>
                </div>
              )}
            </div>

            {/* Instant Dispatch Standby Status */}
            <div className="flex items-center justify-between gap-3 p-3.5 roomee-glass-card rounded-2xl">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">Instant Dispatch Radar</span>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Status: <strong>{isOnline ? (presence.availability_status === 'BUSY' ? 'On Break' : 'Available') : 'Offline'}</strong>
                </p>
              </div>
              <button
                onClick={handleTriggerSimulatedRequest}
                className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
              >
                Review Dispatch
              </button>
            </div>

            {/* Incoming request ping */}
            {incomingRequest && (
              <div 
                onClick={() => setShowIncomingModal(true)}
                className="p-4 roomee-glass-card roomee-glass-card-hover rounded-3xl border-2 border-[#14B8A6]/70 space-y-3 cursor-pointer"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                  <span className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#14B8A6]" />
                    <span>New Viewing Request</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#DC2626] dark:text-rose-300 bg-rose-500/12 border border-rose-500/25 px-2 py-0.5 rounded-lg">
                    Tap to review
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#0F766E] text-white flex items-center justify-center font-bold text-sm shrink-0">
                    M
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">Mohammed · 4.7 ★</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">1 Bedroom Apartment (KSh 18,000/mo)</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">1.4 km away · Est. 7 min · Fee KSh 150</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                </div>
              </div>
            )}

            {/* Tenant Emergency SOS Alerts */}
            {caretakerSosAlerts.length > 0 && (
              <div className="p-4 roomee-glass-panel rounded-2xl border-rose-400/50 dark:border-rose-500/35 bg-rose-500/8 dark:bg-rose-950/25 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-rose-300/50 dark:border-rose-500/25">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#DC2626] dark:text-rose-400" />
                    <h3 className="text-xs font-bold text-rose-900 dark:text-rose-100">
                      Tenant Emergency SOS Alerts
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#DC2626] dark:text-rose-300">
                    {activeSosAlerts.length} active
                  </span>
                </div>

                <div className="space-y-2.5">
                  {caretakerSosAlerts.slice(0, 4).map((sos) => {
                    const isOpen = sos.status === 'ACTIVE_SOS' || sos.status === 'CARETAKER_RESPONDING';
                    return (
                      <div
                        key={sos.id}
                        className="p-3 rounded-xl roomee-glass-card border-rose-300/60 dark:border-rose-500/30 text-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                              {sos.unit_id} · {sos.tenant_name} ({sos.emergency_type.replace(/_/g, ' ')})
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                              {sos.notes}
                            </p>
                            <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#94A3B8] mt-1">
                              Location: {sos.location.lat.toFixed(5)}, {sos.location.lng.toFixed(5)} (±{sos.location.accuracyMeters}m)
                            </div>
                          </div>
                          <span className="text-[11px] font-semibold text-[#DC2626] dark:text-rose-300 shrink-0">
                            {sos.status.replace(/_/g, ' ')}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={sos.location.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 py-1.5 rounded-lg roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#DC2626] dark:text-rose-400" />
                            <span>Open Map</span>
                          </a>
                          <a
                            href={`tel:${sos.tenant_phone}`}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                          >
                            <PhoneCall className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                            <span>Call Tenant</span>
                          </a>
                          {isOpen && (
                            <>
                              {sos.status === 'ACTIVE_SOS' && (
                                <button
                                  type="button"
                                  disabled={updatingSosId === sos.id}
                                  onClick={() => void handleUpdateCaretakerSosStatus(sos.id, 'CARETAKER_RESPONDING')}
                                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                                >
                                  Respond Now
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={updatingSosId === sos.id}
                                onClick={() => void handleUpdateCaretakerSosStatus(sos.id, 'RESOLVED')}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                Mark Resolved
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Caretaker Maintenance Alerts & Photo Evidence */}
            <div className="p-4 roomee-glass-panel rounded-2xl space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Unit Maintenance Alerts
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {unreadMaintCount} unread
                </span>
              </div>

              {caretakerNotifications.length === 0 && caretakerTickets.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-2">
                  No tenant maintenance alerts assigned to you yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {caretakerNotifications.slice(0, 4).map((notif) => {
                    const linkedTicket = caretakerTickets.find((t) => t.id === notif.ticket_id);
                    return (
                      <div
                        key={notif.id}
                        className={`p-3 rounded-xl border text-xs space-y-2 ${
                          notif.is_read
                            ? 'roomee-glass-card'
                            : 'border-amber-400/60 dark:border-amber-500/40 bg-amber-500/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                              {notif.title}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                              {notif.message}
                            </p>
                          </div>
                          {!notif.is_read && (
                            <button
                              type="button"
                              onClick={() => void handleMarkMaintNotifRead(notif.id)}
                              className="px-2.5 py-1 rounded-lg roomee-glass-card roomee-glass-card-hover text-[10px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                            >
                              Mark Read
                            </button>
                          )}
                        </div>

                        {linkedTicket?.photos?.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            {linkedTicket.photos.slice(0, 3).map((url: string, idx: number) => (
                              <img
                                key={idx}
                                src={url}
                                alt={`Unit evidence ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-lg object-cover border border-slate-200/80 dark:border-white/15"
                              />
                            ))}
                            <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] flex items-center gap-1 pl-1">
                              <Camera className="w-3 h-3" />
                              <span className="tabular-nums">{linkedTicket.photos.length} photo(s)</span>
                            </span>
                          </div>
                        )}

                        {notif.type === 'VISITOR_PARKING' && (
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-white/10">
                            <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              Visitor Bay Request
                            </span>
                            <button
                              type="button"
                              onClick={() => setRequestsSection('parking')}
                              className="min-h-[32px] px-3 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Issue Permit &amp; SMS
                            </button>
                          </div>
                        )}

                        {linkedTicket && (
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-white/10">
                            <span className="text-[11px] font-mono text-slate-600 dark:text-[#94A3B8]">
                              Status: {linkedTicket.status}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {linkedTicket.status === 'OPEN' || linkedTicket.status === 'ASSIGNED' ? (
                                <button
                                  type="button"
                                  disabled={updatingMaintId === linkedTicket.id}
                                  onClick={() => void handleUpdateCaretakerTicketStatus(linkedTicket.id, 'IN_PROGRESS')}
                                  className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Start Repair
                                </button>
                              ) : null}
                              {linkedTicket.status === 'IN_PROGRESS' ? (
                                <button
                                  type="button"
                                  disabled={updatingMaintId === linkedTicket.id}
                                  onClick={() => void handleUpdateCaretakerTicketStatus(linkedTicket.id, 'RESOLVED')}
                                  className="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Mark Resolved
                                </button>
                              ) : null}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: PROPERTIES                                           */}
        {/* ============================================================ */}
        {activeNavTab === 'properties' && (
          <div className="space-y-3 max-w-lg mx-auto">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                Properties Assigned (14)
              </h3>
              <span className="text-xs font-semibold text-[#16A34A] dark:text-[#14B8A6]">
                All Authorized
              </span>
            </div>

            {MOCK_PROPERTIES.map((prop) => {
              const isUnlocked = unlockedDoors[prop.id];
              return (
                <div
                  key={prop.id}
                  className="roomee-glass-card rounded-3xl p-4 space-y-3"
                >
                  <div className="flex gap-3">
                    <img
                      src={prop.images[0]}
                      alt={prop.title}
                      className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-slate-100 dark:bg-[#0B1220] border border-slate-200/70 dark:border-white/10"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6]">
                          Unit {prop.unitNumber}
                        </span>
                        <span className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                          KSh {prop.rentMonthly.toLocaleString()}/mo
                        </span>
                      </div>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate mt-0.5">
                        {prop.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">{prop.address}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                      <Key className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#14B8A6]" />
                      <span>Smart Lock #{prop.smartLockId}</span>
                    </div>

                    <button
                      onClick={() => handleToggleDoor(prop.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        isUnlocked
                          ? 'bg-rose-500/12 text-[#DC2626] dark:text-rose-300 border border-rose-500/30'
                          : 'bg-[#14B8A6]/12 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 hover:bg-[#14B8A6]/20'
                      }`}
                    >
                      {isUnlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{isUnlocked ? 'Unlocked' : 'Authorize'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: EARNINGS                                             */}
        {/* ============================================================ */}
        {activeNavTab === 'earnings' && (
          <HostEarningsScreen onBackToHome={() => setActiveNavTab('home')} />
        )}

        {/* ============================================================ */}
        {/* TAB 5: PROFILE (Contact Details, OTP & Account Readiness)    */}
        {/* ============================================================ */}
        {activeNavTab === 'profile' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Host Credentials */}
            <div className="p-5 roomee-glass-panel rounded-3xl text-center space-y-3">
              <div className="w-20 h-20 rounded-full mx-auto overflow-hidden border-2 border-[#14B8A6] p-0.5">
                <img
                  src={CURRENT_HOST.avatar}
                  alt="James"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {activeHostUser.name}
                  </h3>
                  <VerifiedHostBadge user={activeHostUser} size="md" showPending />
                </div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums mt-1">{hostPhone}</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                  {roleDisplayNames[selectedRole]}
                </p>
              </div>
            </div>

            <EmailVerificationStatusCard
              sessionUser={storedSessionUser}
              email={storedSessionUser?.email || 'james.host@roomee.co.ke'}
              portalRole="CARETAKER"
            />

            <PortalKycCard
              portal="HOST"
              applicantName={activeHostUser.name}
              phone={hostPhone}
            />

            {/* Contact Details & Phone OTP Verification */}
            <div className="p-4 roomee-glass-panel rounded-3xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Contact &amp; Dispatch Number
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                  hostPhoneVerified
                    ? 'bg-[#16A34A]/12 text-[#16A34A] dark:text-emerald-300 border-[#16A34A]/30'
                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                }`}>
                  {hostPhoneVerified ? 'OTP Verified' : 'Verification Required'}
                </span>
              </div>

              <PhoneInput
                label="Host Mobile Number"
                value={hostPhone}
                defaultCountryIso="KE"
                onChange={(val, res) => {
                  const next = res.e164 || val;
                  if (next !== hostPhone) setHostPhoneVerified(false);
                  setHostPhone(next);
                  setHostPhoneValid(res.valid);
                }}
                helperText="Used for viewing dispatch calls and M-Pesa B2C payouts"
              />

              {hostContactNotice && (
                <div className="p-2.5 rounded-xl bg-[#14B8A6]/12 border border-[#14B8A6]/30 text-xs text-[#0F766E] dark:text-[#14B8A6]">
                  {hostContactNotice}
                </div>
              )}

              {!hostPhoneVerified && (
                <div className="space-y-2 pt-1">
                  {!hostOtpSent ? (
                    <button
                      type="button"
                      disabled={!hostPhoneValid}
                      onClick={async () => {
                        const res = await authClient.sendOtp(hostPhone, 'KE', 'PHONE_UPDATE', 'host_james');
                        if (res.success) {
                          setHostOtpSent(true);
                          setHostOtpHint(res.devPreviewCode || null);
                          setHostContactNotice('OTP dispatched to your number.');
                        } else {
                          setHostContactNotice(res.error || 'Could not dispatch OTP.');
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      Send Verification Code
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={hostOtpCode}
                        onChange={(e) => setHostOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder={hostOtpHint ? `Code (${hostOtpHint})` : '6-digit OTP'}
                        className="flex-1 h-10 px-3 rounded-xl roomee-glass-input text-xs font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authClient.verifyOtp(hostPhone, 'KE', hostOtpCode);
                          if (res.verified) {
                            setHostPhoneVerified(true);
                            setHostOtpSent(false);
                            setHostOtpCode('');
                            setHostContactNotice('Host contact number verified via OTP.');
                          } else {
                            setHostContactNotice(res.error || 'Invalid OTP code.');
                          }
                        }}
                        className="px-4 h-10 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm OTP
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={!hostPhoneValid}
                onClick={async () => {
                  const res = await authClient.updateProfile({ phone: hostPhone, countryIso: 'KE' });
                  setHostContactNotice(res.ok ? 'Host contact details saved.' : (res.error || 'Failed to update contact details.'));
                }}
                className="w-full py-2.5 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Save Contact Details
              </button>
            </div>

            {/* Host Readiness Checklist (Read-Only Verified Status) */}
            <div className="p-4 roomee-glass-panel rounded-3xl space-y-2.5">
              <span className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] block">
                Host Verification &amp; Readiness
              </span>
              <div className="space-y-2 text-xs">
                {[
                  { label: 'Identity & account verified', ok: presence.eligibility.isVerified },
                  { label: 'Account standing active', ok: presence.eligibility.isNotSuspended },
                  { label: 'Profile details complete', ok: presence.eligibility.isProfileComplete },
                  { label: 'Authorized property assignment', ok: presence.eligibility.hasAuthorizedProperties },
                  { label: 'Location dispatch permission', ok: presence.eligibility.locationPermissionGranted },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between p-2.5 roomee-glass-card rounded-xl">
                    <span className="text-slate-700 dark:text-slate-200">{item.label}</span>
                    <span className={`font-semibold ${item.ok ? 'text-[#16A34A] dark:text-[#14B8A6]' : 'text-[#F59E0B]'}`}>
                      {item.ok ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Logout button */}
            <button
              onClick={onLogout}
              className="w-full py-3.5 rounded-2xl border border-rose-400/40 text-[#DC2626] dark:text-rose-400 font-semibold text-xs hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              Sign Out of Host Portal
            </button>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* 5. BOTTOM NAVIGATION: Dashboard | Requests | Properties | Earnings | Profile */}
      {/* ============================================================ */}
      <div className="sticky bottom-0 inset-x-0 roomee-glass-nav border-t z-40 px-2 sm:px-3 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl shrink-0">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          {/* Dashboard */}
          <button
            onClick={() => setActiveNavTab('home')}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-colors cursor-pointer ${
              activeNavTab === 'home'
                ? 'text-[#0F766E] dark:text-[#14B8A6] font-semibold bg-[#14B8A6]/10'
                : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] leading-tight">Dashboard</span>
          </button>

          {/* Requests */}
          <button
            onClick={() => setActiveNavTab('requests')}
            className={`min-h-[44px] flex-1 relative flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-colors cursor-pointer ${
              activeNavTab === 'requests'
                ? 'text-[#0F766E] dark:text-[#14B8A6] font-semibold bg-[#14B8A6]/10'
                : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Inbox className="w-5 h-5" />
            <span className="text-[11px] leading-tight">Requests</span>
            {(incomingRequest || unreadMaintCount > 0) && (
              <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#DC2626]" />
            )}
          </button>

          {/* Properties */}
          <button
            onClick={() => setActiveNavTab('properties')}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-colors cursor-pointer ${
              activeNavTab === 'properties'
                ? 'text-[#0F766E] dark:text-[#14B8A6] font-semibold bg-[#14B8A6]/10'
                : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Building2 className="w-5 h-5" />
            <span className="text-[11px] leading-tight">Properties</span>
          </button>

          {/* Earnings */}
          <button
            onClick={() => setActiveNavTab('earnings')}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-colors cursor-pointer ${
              activeNavTab === 'earnings'
                ? 'text-[#0F766E] dark:text-[#14B8A6] font-semibold bg-[#14B8A6]/10'
                : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Wallet className="w-5 h-5" />
            <span className="text-[11px] leading-tight">Earnings</span>
          </button>

          {/* Profile */}
          <button
            onClick={() => setActiveNavTab('profile')}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-1 py-1 px-1.5 rounded-xl transition-colors cursor-pointer ${
              activeNavTab === 'profile'
                ? 'text-[#0F766E] dark:text-[#14B8A6] font-semibold bg-[#14B8A6]/10'
                : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[11px] leading-tight">Profile</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: ELIGIBILITY CHECK MODAL (Checks 1-5 for GO ONLINE)  */}
      {/* ============================================================ */}
      {showEligibilityCheckModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm roomee-glass-modal rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#16A34A] dark:text-[#14B8A6]" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Go Online Eligibility Check
                </h3>
              </div>
              <button
                onClick={() => setShowEligibilityCheckModal(false)}
                className="w-8 h-8 rounded-full roomee-glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Roomee requires all 5 conditions to be met before joining live viewing dispatch:
            </p>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 roomee-glass-card rounded-xl flex items-center justify-between">
                <span>1. Host account verified</span>
                {presence.eligibility.isVerified ? (
                  <span className="text-[#16A34A] dark:text-[#14B8A6] font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Verified
                  </span>
                ) : (
                  <span className="text-[#DC2626] font-semibold flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Pending
                  </span>
                )}
              </div>

              <div className="p-2.5 roomee-glass-card rounded-xl flex items-center justify-between">
                <span>2. Host not suspended</span>
                {presence.eligibility.isNotSuspended ? (
                  <span className="text-[#16A34A] dark:text-[#14B8A6] font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Good Standing
                  </span>
                ) : (
                  <span className="text-[#DC2626] font-semibold flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Suspended
                  </span>
                )}
              </div>

              <div className="p-2.5 roomee-glass-card rounded-xl flex items-center justify-between">
                <span>3. Required profile complete</span>
                {presence.eligibility.isProfileComplete ? (
                  <span className="text-[#16A34A] dark:text-[#14B8A6] font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Complete
                  </span>
                ) : (
                  <span className="text-[#DC2626] font-semibold flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Incomplete
                  </span>
                )}
              </div>

              <div className="p-2.5 roomee-glass-card rounded-xl flex items-center justify-between">
                <span>4. At least 1 authorized property</span>
                {presence.eligibility.hasAuthorizedProperties ? (
                  <span className="text-[#16A34A] dark:text-[#14B8A6] font-semibold flex items-center gap-1 tabular-nums">
                    <Check className="w-3.5 h-3.5" /> 14 Units
                  </span>
                ) : (
                  <span className="text-[#DC2626] font-semibold flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> None
                  </span>
                )}
              </div>

              <div className="p-2.5 roomee-glass-card rounded-xl flex items-center justify-between">
                <span>5. Location permission granted</span>
                {presence.eligibility.locationPermissionGranted ? (
                  <span className="text-[#16A34A] dark:text-[#14B8A6] font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> GPS Active
                  </span>
                ) : (
                  <span className="text-[#DC2626] font-semibold flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Blocked
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={() => {
                setShowEligibilityCheckModal(false);
                handleTapGoOnline();
              }}
              className="w-full py-3 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs cursor-pointer shadow-md transition-colors"
            >
              Verify &amp; Go Online
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: ACTIVE VIEWING OFFLINE PREVENTION MODAL             */}
      {/* ============================================================ */}
      {showActiveViewingProtectionModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm roomee-glass-modal rounded-3xl p-5 space-y-4 text-center">
            <div className="w-14 h-14 rounded-full bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Active Viewing In Progress
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1 leading-relaxed">
                You currently have an active tour with <strong>Maya Wanjiku</strong> for Sunrise Heights Unit 3B. Complete or return to the active viewing before going offline.
              </p>
            </div>

            <div className="space-y-2 pt-2 text-xs">
              <button
                onClick={() => {
                  setShowActiveViewingProtectionModal(false);
                  setActiveNavTab('requests');
                }}
                className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold cursor-pointer transition-colors"
              >
                Return to Active Viewing
              </button>

              <button
                onClick={handleCompleteActiveViewingAndGoOffline}
                className="w-full py-3 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Complete Tour &amp; Go Offline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Prominent Incoming Viewing Request Interface */}
      {showIncomingModal && (
        <HostIncomingRequestModal
          requestId="req_live_mohammed"
          onAcceptSuccess={(assignedRecord) => {
            setShowIncomingModal(false);
            setActiveTour({
              hunterName: 'Mohammed',
              unit: '1 Bedroom Apartment',
              status: 'arriving',
            });
            HostPresenceDb.setAvailabilityStatus('host_james', 'EN_ROUTE', assignedRecord.id);
            setActiveNavTab('requests');
            setShowHostNavigationScreen(true);
          }}
          onDecline={(nextHost) => {
            setShowIncomingModal(false);
            setAlertBannerMessage(`Decline recorded. System matching next eligible host: ${nextHost}`);
            setTimeout(() => setAlertBannerMessage(null), 5000);
          }}
          onExpire={() => {
            setShowIncomingModal(false);
            setAlertBannerMessage('Candidate 20s dispatch window expired. Request re-routed to next host.');
            setTimeout(() => setAlertBannerMessage(null), 4000);
          }}
          onClose={() => setShowIncomingModal(false)}
        />
      )}

      {/* Host Navigation Screen: "Meet Mohammed at the property" */}
      {showHostNavigationScreen && (
        <HostNavigationScreen
          requestId="req_live_mohammed"
          onClose={() => setShowHostNavigationScreen(false)}
          onViewingCompleted={() => {
            setShowHostNavigationScreen(false);
            setActiveTour(null);
            HostPresenceDb.setAvailabilityStatus('host_james', 'AVAILABLE', null);
          }}
        />
      )}

      {/* Host Waiting Screen: "Waiting for Mohammed" */}
      {showHostWaitingScreen && (
        <HostWaitingScreen
          requestId="req_live_mohammed"
          onClose={() => setShowHostWaitingScreen(false)}
          onViewingStarted={() => {
            setShowHostWaitingScreen(false);
            setActiveTour({
              hunterName: 'Mohammed',
              unit: '1 Bedroom Apartment',
              status: 'inside_unit',
            });
            HostPresenceDb.setAvailabilityStatus('host_james', 'IN_VIEWING', 'req_live_mohammed');
            setShowHostViewingCompletionScreen(true);
          }}
        />
      )}

      {/* Host Viewing Completion Screen: VIEWING IN PROGRESS & Completion Feedback */}
      {showHostViewingCompletionScreen && (
        <HostViewingCompletionScreen
          requestId="req_live_mohammed"
          onClose={() => setShowHostViewingCompletionScreen(false)}
          onFinish={() => {
            setShowHostViewingCompletionScreen(false);
            setActiveTour(null);
            HostPresenceDb.setAvailabilityStatus('host_james', 'AVAILABLE', null);
          }}
        />
      )}
    </div>
  );
};
