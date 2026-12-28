import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  Building2,
  ShieldCheck,
  User,
  KeyRound,
  Briefcase,
  Landmark,
  LogOut,
  LogIn,
  Moon,
  Sun,
  Layers,
} from 'lucide-react';
import { useTheme } from './context/ThemeContext.tsx';
import { usePlatformSettings } from './context/PlatformSettingsContext.tsx';
import { RoomeeLogo } from './components/common/RoomeeLogo.tsx';
import { ContextSwitcherDrawer } from './components/common/ContextSwitcherDrawer.tsx';
import { PublicSitePagesModal } from './components/common/PublicSitePagesModal.tsx';
import { HunterHome } from './components/hunter/HunterHome.tsx';
import { TenantPortalView } from './components/tenant/TenantPortalView.tsx';
import { LandlordPortal } from './components/landlord/LandlordPortal.tsx';
import { HostDashboard } from './components/host/HostDashboard.tsx';
import { AgentDashboard } from './components/agent/AgentDashboard.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { PushNotificationBanner } from './components/hunter/PushNotificationBanner.tsx';
import { RoomeeMapsProvider } from './components/map/GoogleMapsConfig.tsx';
import { AuthenticationView } from './components/auth/AuthenticationView.tsx';
import { OnboardingView } from './components/onboarding/OnboardingView.tsx';
import { authClient, AuthSessionUser } from './services/authClient.ts';
import { notificationService } from './services/notificationService.ts';
import { LandlordDb } from './data/landlordDb.ts';
import { AgentDb } from './data/agentDb.ts';
import { ReviewsDb } from './data/reviewsDb.ts';
import { ScannedPropertyEmergencyView } from './components/hunter/ScannedPropertyEmergencyView.tsx';
import { PaymentVerificationModal } from './components/payment/PaymentVerificationModal.tsx';
import {
  LocationSetupView,
  LocationSelectionPayload,
} from './components/hunter/LocationSetupView.tsx';
import {
  LatLngPoint,
  resolveHubCoordsFromLabel,
} from './utils/locationProximity.ts';
import { resolvePropertyById } from './utils/propertyQrPass.ts';
import {
  applyDocumentSeoTags,
  getRuntimeSeoState,
  resolveSeoMetadata,
  SeoRuntimeContext,
  subscribeRuntimeSeoState,
} from './utils/seoManager.ts';

function getRoleMeta(role: string): { label: string; shortLabel: string; badgeClass: string; icon: React.ReactNode } {
  switch (role.toUpperCase()) {
    case 'HUNTER':
      return {
        label: 'Hunter Portal',
        shortLabel: 'Hunter',
        badgeClass: 'bg-teal-50/90 dark:bg-teal-950/75 text-teal-800 dark:text-teal-300 border-teal-200/80 dark:border-teal-700/60',
        icon: <Home className="w-3.5 h-3.5" />,
      };
    case 'TENANT':
      return {
        label: 'Tenant Portal',
        shortLabel: 'Tenant',
        badgeClass: 'bg-sky-50/90 dark:bg-sky-950/75 text-sky-800 dark:text-sky-300 border-sky-200/80 dark:border-sky-700/60',
        icon: <KeyRound className="w-3.5 h-3.5" />,
      };
    case 'LANDLORD':
      return {
        label: 'Landlord Portal',
        shortLabel: 'Landlord',
        badgeClass: 'bg-amber-50/90 dark:bg-amber-950/75 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-700/60',
        icon: <Building2 className="w-3.5 h-3.5" />,
      };
    case 'CARETAKER':
    case 'HOST':
    case 'PROPERTY_MANAGER':
      return {
        label: 'Viewing Host Portal',
        shortLabel: 'Host',
        badgeClass: 'bg-violet-50/90 dark:bg-violet-950/75 text-violet-800 dark:text-violet-300 border-violet-200/80 dark:border-violet-700/60',
        icon: <User className="w-3.5 h-3.5" />,
      };
    case 'AGENT':
      return {
        label: 'Agent Portal',
        shortLabel: 'Agent',
        badgeClass: 'bg-emerald-50/90 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-700/60',
        icon: <Briefcase className="w-3.5 h-3.5" />,
      };
    case 'FINANCE_ADMIN':
      return {
        label: 'Finance Controller',
        shortLabel: 'Finance',
        badgeClass: 'bg-cyan-50/90 dark:bg-cyan-950/75 text-cyan-800 dark:text-cyan-300 border-cyan-200/80 dark:border-cyan-700/60',
        icon: <Landmark className="w-3.5 h-3.5" />,
      };
    case 'SUPER_ADMIN':
      return {
        label: 'Super Admin Ops',
        shortLabel: 'Admin',
        badgeClass: 'bg-rose-50/90 dark:bg-rose-950/75 text-rose-800 dark:text-rose-300 border-rose-200/80 dark:border-rose-700/60',
        icon: <ShieldCheck className="w-3.5 h-3.5" />,
      };
    default:
      return {
        label: role,
        shortLabel: role,
        badgeClass: 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/12',
        icon: <ShieldCheck className="w-3.5 h-3.5" />,
      };
  }
}

export const App: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
  const { publicOps, brand } = usePlatformSettings();
  const [initialLinkParams] = useState<{
    resetToken?: string;
    verifyEmailToken?: string;
    role?: string;
    propertyQr?: string;
    qrRef?: string;
    referralCode?: string;
    propertyId?: string;
    verifyPayment?: string;
  }>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const sp = new URLSearchParams(window.location.search);
      const resetToken = sp.get('resetToken') || undefined;
      const verifyEmailToken = sp.get('verifyEmailToken') || undefined;
      const role = sp.get('role') || undefined;
      const propertyQr = sp.get('propertyQr') || undefined;
      const qrRef = sp.get('qrRef') || undefined;
      const referralCode = sp.get('ref') || undefined;
      const propertyId = sp.get('propertyId') || undefined;
      const verifyPayment = sp.get('verifyPayment') || sp.get('verify') || undefined;
      return {
        resetToken,
        verifyEmailToken,
        role,
        propertyQr,
        qrRef,
        referralCode,
        propertyId,
        verifyPayment,
      };
    } catch {
      return {};
    }
  });
  const [activeVerifyPaymentQuery, setActiveVerifyPaymentQuery] = useState<string | undefined>(
    initialLinkParams.verifyPayment
  );
  const [modalVerifyPaymentState, setModalVerifyPaymentState] = useState<{
    open: boolean;
    query: string;
  }>({ open: false, query: '' });
  const [activePropertyQrId, setActivePropertyQrId] = useState<string | undefined>(
    initialLinkParams.propertyQr
  );
  const [activeQrRef, setActiveQrRef] = useState<string | undefined>(
    initialLinkParams.qrRef
  );
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    initialLinkParams.resetToken || initialLinkParams.verifyEmailToken
      ? null
      : authClient.getStoredUser()
  );
  const [isGuestBrowsing, setIsGuestBrowsing] = useState<boolean>(() =>
    Boolean(
      initialLinkParams.propertyId &&
        !initialLinkParams.resetToken &&
        !initialLinkParams.verifyEmailToken &&
        !authClient.getStoredUser()
    )
  );
  const [showAppIntro, setShowAppIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hasDeepLink = Boolean(
      initialLinkParams.resetToken ||
        initialLinkParams.verifyEmailToken ||
        initialLinkParams.propertyQr ||
        initialLinkParams.verifyPayment ||
        initialLinkParams.propertyId ||
        initialLinkParams.role ||
        window.location.hash.includes('pay-rent')
    );
    if (hasDeepLink || authClient.getStoredUser()) return false;
    try {
      return localStorage.getItem('roomee_onboarding_completed') !== 'true';
    } catch {
      return false;
    }
  });
  const [requestedPortalRole, setRequestedPortalRole] = useState<string | undefined>(
    initialLinkParams.role
  );
  const [resetTokenFromLink, setResetTokenFromLink] = useState<string | undefined>(
    initialLinkParams.resetToken
  );
  const [verifyEmailTokenFromLink, setVerifyEmailTokenFromLink] = useState<string | undefined>(
    initialLinkParams.verifyEmailToken
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);
  const [isContextDrawerOpen, setIsContextDrawerOpen] = useState<boolean>(false);
  const [seoRuntime, setSeoRuntime] = useState<SeoRuntimeContext>(() => getRuntimeSeoState());
  const [hunterLocation, setHunterLocation] = useState<string | undefined>(undefined);
  const [hunterGpsCoords, setHunterGpsCoords] = useState<LatLngPoint | null>(null);
  const [showHunterLocationPrompt, setShowHunterLocationPrompt] = useState<boolean>(false);
  const [nearbySlotsAutoOpenSignal, setNearbySlotsAutoOpenSignal] = useState<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  }, []);

  useEffect(() => {
    authClient.installApiAuthInterceptor();
    if (initialLinkParams.resetToken || initialLinkParams.verifyEmailToken) {
      try {
        const cleanUrl = window.location.pathname || '/';
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {
        // ignore history API errors
      }
    }
    if (initialLinkParams.referralCode) {
      const candidateCode = initialLinkParams.referralCode.trim().toUpperCase();
      fetch(`/api/referrals/lookup?code=${encodeURIComponent(candidateCode)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data?.valid) {
            try {
              localStorage.setItem('roomee_referral_code', data.referralCode);
            } catch {}
            showToast(
              `Referral ${data.referralCode} activated — KSh ${Number(data.rewardPerMoveIn || 2500).toLocaleString()} move-in credit eligible.`
            );
          }
        })
        .catch(() => {});
    }
    const syncAuth = () => {
      setSessionUser(authClient.getStoredUser());
    };
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => window.removeEventListener('roomee:auth-changed', syncAuth);
  }, [
    initialLinkParams.resetToken,
    initialLinkParams.verifyEmailToken,
    initialLinkParams.referralCode,
    showToast,
  ]);

  useEffect(() => {
    LandlordDb.syncWithSessionUser(sessionUser);
    AgentDb.syncWithSessionUser(sessionUser);
    void ReviewsDb.syncFromServer();
    if (sessionUser?.id && authClient.getStoredToken()) {
      void notificationService.syncEmailPreferencesFromServer();
    }
  }, [sessionUser]);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    const handleOpenDrawer = () => {
      if (authClient.getStoredUser()) {
        setIsContextDrawerOpen(true);
      }
    };
    const handleRequireSignIn = (e: Event) => {
      const custom = e as CustomEvent<{ message?: string; role?: string }>;
      setIsGuestBrowsing(false);
      setIsContextDrawerOpen(false);
      setRequestedPortalRole(custom.detail?.role || 'HUNTER');
      showToast(custom.detail?.message || 'Sign in with your Roomee account to continue.');
    };
    const handleOpenPaymentVerify = (e: Event) => {
      const custom = e as CustomEvent<{ query?: string }>;
      setModalVerifyPaymentState({
        open: true,
        query: custom.detail?.query || '',
      });
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    window.addEventListener('roomee:open-context-drawer', handleOpenDrawer);
    window.addEventListener('roomee:require-signin', handleRequireSignIn);
    window.addEventListener('roomee:open-payment-verify', handleOpenPaymentVerify);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
      window.removeEventListener('roomee:open-context-drawer', handleOpenDrawer);
      window.removeEventListener('roomee:require-signin', handleRequireSignIn);
      window.removeEventListener('roomee:open-payment-verify', handleOpenPaymentVerify);
    };
  }, [showToast]);

  const requireRoleAuthentication = useCallback(
    async (targetRole: string, toastText?: string) => {
      const current = authClient.getStoredUser();
      const upperTarget = targetRole.toUpperCase();
      if (current && current.role.toUpperCase() === upperTarget) {
        return;
      }
      if (
        current &&
        Array.isArray(current.grantedRoles) &&
        current.grantedRoles.some((r) => r.toUpperCase() === upperTarget)
      ) {
        const res = await authClient.switchContext(upperTarget);
        if (res.ok && res.success) {
          showToast(res.message || `Switched context to ${upperTarget} portal.`);
          return;
        }
      }
      if (current) {
        await authClient.logout();
      }
      setIsContextDrawerOpen(false);
      setIsGuestBrowsing(false);
      setRequestedPortalRole(targetRole);
      showToast(toastText || `Sign in with ${targetRole} credentials to continue.`);
    },
    [showToast]
  );

  useEffect(() => {
    const handleOpenPayRent = () => {
      void requireRoleAuthentication('TENANT', 'Sign in to your Tenant account to complete rent checkout.');
    };
    const handleHashChange = () => {
      if (window.location.hash.includes('pay-rent')) {
        void requireRoleAuthentication('TENANT', 'Sign in to your Tenant account to complete rent checkout.');
      }
    };
    window.addEventListener('roomee:open-pay-rent', handleOpenPayRent);
    window.addEventListener('hashchange', handleHashChange);
    if (window.location.hash.includes('pay-rent')) {
      void requireRoleAuthentication('TENANT');
    }
    return () => {
      window.removeEventListener('roomee:open-pay-rent', handleOpenPayRent);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [requireRoleAuthentication]);

  const handleSignOut = async (targetRole?: string) => {
    setIsContextDrawerOpen(false);
    await authClient.logout();
    setSessionUser(null);
    setIsGuestBrowsing(false);
    setShowHunterLocationPrompt(false);
    setHunterLocation(undefined);
    setHunterGpsCoords(null);
    setNearbySlotsAutoOpenSignal(0);
    setRequestedPortalRole(targetRole);
    showToast('Session ended cleanly. Select a role portal to sign back in.');
  };

  const handleExitScannedPropertyQr = useCallback(() => {
    setActivePropertyQrId(undefined);
    setActiveQrRef(undefined);
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.delete('propertyQr');
      sp.delete('qrRef');
      const nextSearch = sp.toString();
      const nextUrl = `${window.location.pathname || '/'}${nextSearch ? `?${nextSearch}` : ''}`;
      window.history.replaceState({}, document.title, nextUrl);
    } catch {
      // ignore history errors
    }
    if (!authClient.getStoredUser()) {
      setIsGuestBrowsing(true);
    }
  }, []);

  const handleExitVerifyPaymentPage = useCallback(() => {
    setActiveVerifyPaymentQuery(undefined);
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.delete('verifyPayment');
      sp.delete('verify');
      const nextSearch = sp.toString();
      const nextUrl = `${window.location.pathname || '/'}${nextSearch ? `?${nextSearch}` : ''}`;
      window.history.replaceState({}, document.title, nextUrl);
    } catch {
      // ignore history errors
    }
  }, []);

  const scannedProperty = activePropertyQrId
    ? resolvePropertyById(activePropertyQrId)
    : null;

  const activeRole = sessionUser?.role?.toUpperCase() || null;
  const roleMeta = activeRole ? getRoleMeta(activeRole) : null;
  const grantedRoleCount = sessionUser?.grantedRoles?.length || (sessionUser ? 1 : 0);

  useEffect(() => {
    return subscribeRuntimeSeoState((next) => {
      setSeoRuntime({ ...next });
    });
  }, []);

  useEffect(() => {
    const initialLinkedProperty =
      !seoRuntime.activeListing && initialLinkParams.propertyId
        ? resolvePropertyById(initialLinkParams.propertyId)
        : null;

    const resolved = resolveSeoMetadata({
      platformName: brand.platformName,
      regionLabel: brand.regionLabel,
      activeRole,
      isGuestBrowsing,
      requestedPortalRole,
      scannedProperty: scannedProperty || initialLinkedProperty,
      runtime: seoRuntime,
    });
    applyDocumentSeoTags(resolved);
  }, [
    brand.platformName,
    brand.regionLabel,
    activeRole,
    isGuestBrowsing,
    requestedPortalRole,
    scannedProperty,
    initialLinkParams.propertyId,
    seoRuntime,
  ]);

  if (activeVerifyPaymentQuery) {
    return (
      <PaymentVerificationModal
        mode="page"
        isOpen={true}
        initialQuery={activeVerifyPaymentQuery}
        onClose={handleExitVerifyPaymentPage}
      />
    );
  }

  if (activePropertyQrId) {
    return (
      <RoomeeMapsProvider>
        {scannedProperty ? (
          <ScannedPropertyEmergencyView
            property={scannedProperty}
            scannedQrRef={activeQrRef}
            onOpenPortal={handleExitScannedPropertyQr}
          />
        ) : (
          <div className="min-h-screen roomee-ambient-canvas text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
            <div className="max-w-md w-full roomee-glass-modal rounded-3xl p-6 text-center space-y-3">
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                Property QR Pass Not Found
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                The scanned property pass could not be matched to an active unit. Contact Roomee 24/7 Safety Command on +254 709 884 000 or Kenya Emergency 999 for immediate assistance.
              </p>
              <button
                type="button"
                onClick={handleExitScannedPropertyQr}
                className="px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                Open Hunter Portal
              </button>
            </div>
          </div>
        )}
      </RoomeeMapsProvider>
    );
  }

  const isHunterActive = (!sessionUser && isGuestBrowsing) || activeRole === 'HUNTER';

  return (
    <RoomeeMapsProvider>
      <div
        className={`${
          isHunterActive ? 'h-dvh overflow-hidden' : 'min-h-screen overflow-x-hidden'
        } w-full roomee-ambient-canvas text-slate-900 dark:text-slate-100 flex flex-col transition-colors`}
      >
        {mapsQuotaExceeded && (
          <div className="bg-amber-50/90 dark:bg-amber-950/75 backdrop-blur-md border-b border-amber-200/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-100 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 dark:text-amber-200 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {publicOps.maintenanceMode && (
          <div
            role="status"
            className="bg-amber-50/90 dark:bg-amber-950/75 backdrop-blur-md border-b border-amber-200/80 dark:border-amber-700/60 text-amber-950 dark:text-amber-100 px-4 py-2 text-xs text-center font-medium"
          >
            <span className="font-bold">{brand.platformName}:</span> {publicOps.maintenanceBannerText}
          </div>
        )}

        {/* Global Push Notification Banner (when inside active portal or guest discovery) */}
        {(sessionUser || isGuestBrowsing) && <PushNotificationBanner />}

        {/* Global Toast */}
        {toastMessage && (
          <div className="fixed top-14 right-4 z-[60] max-w-[calc(100vw-2rem)] bg-[#0F766E]/92 dark:bg-[#0F766E]/90 backdrop-blur-lg text-white px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-semibold border border-white/25">
            <ShieldCheck className="w-4 h-4 text-teal-200 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Unauthenticated Gate: First-Visit App Intro or Sign-In / Registration */}
        {!sessionUser && !isGuestBrowsing && showAppIntro && (
          <OnboardingView
            allowGuestBrowsing={publicOps.allowGuestBrowsing}
            onCompleteOnboarding={() => setShowAppIntro(false)}
            onBrowseGuest={() => {
              setShowAppIntro(false);
              if (!publicOps.allowGuestBrowsing) {
                showToast('Guest browsing is currently disabled by platform policy. Please sign in.');
                return;
              }
              setIsGuestBrowsing(true);
              showToast(`Browsing public ${brand.regionLabel || 'Nairobi'} listings as Guest.`);
            }}
          />
        )}

        {!sessionUser && !isGuestBrowsing && !showAppIntro && (
          <div className="flex-1 flex flex-col">
            <header className="roomee-glass-nav border-b text-slate-900 dark:text-slate-100 px-3 sm:px-5 py-2.5 text-xs flex items-center justify-between sticky top-0 z-40">
              <div className="flex items-center">
                <RoomeeLogo size="sm" variant={isDark ? 'dark' : 'light'} showSubtitle={false} />
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle Light/Dark Theme"
                className="p-2 rounded-xl bg-white/75 dark:bg-[#101B2D]/80 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors shadow-xs"
                title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
              </button>
            </header>
            <AuthenticationView
              initialRole={requestedPortalRole}
              initialResetToken={resetTokenFromLink}
              initialVerifyEmailToken={verifyEmailTokenFromLink}
              onReplayOnboarding={() => setShowAppIntro(true)}
              onLoginAs={(_uiRole, loggedInUser) => {
                if (loggedInUser) {
                  setSessionUser(loggedInUser);
                  setIsGuestBrowsing(false);
                  setRequestedPortalRole(undefined);
                  setResetTokenFromLink(undefined);
                  setVerifyEmailTokenFromLink(undefined);
                  if (loggedInUser.role?.toUpperCase() === 'HUNTER') {
                    setShowHunterLocationPrompt(true);
                  }
                  showToast(`Signed in to ${loggedInUser.role} portal as ${loggedInUser.fullName}.`);
                }
              }}
              onBrowseGuest={() => {
                if (!publicOps.allowGuestBrowsing) {
                  showToast('Guest browsing is currently disabled by platform policy. Please sign in.');
                  return;
                }
                setIsGuestBrowsing(true);
                showToast(`Browsing public ${brand.regionLabel || 'Nairobi'} listings as Guest.`);
              }}
            />
          </div>
        )}

        {/* Authenticated Session OR Explicit Guest Explorer */}
        {(sessionUser || isGuestBrowsing) && (
          <>
            {/* Locked Authenticated Identity / Guest Mode Glass Header */}
            <div className="roomee-glass-nav border-b text-slate-900 dark:text-slate-100 px-3 sm:px-4 py-2 text-xs shrink-0 z-50">
              <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                  <div className="shrink-0">
                    <RoomeeLogo size="sm" variant={isDark ? 'dark' : 'light'} showSubtitle={false} />
                  </div>

                  {sessionUser && roleMeta ? (
                    <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 sm:px-2.5 py-0.5 rounded-lg border shrink-0 whitespace-nowrap ${roleMeta.badgeClass}`}
                      >
                        <span className="shrink-0">{roleMeta.icon}</span>
                        <span className="sm:hidden">{roleMeta.shortLabel}</span>
                        <span className="hidden sm:inline">{roleMeta.label}</span>
                      </span>
                      <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">{sessionUser.fullName}</span>
                        <span className="text-slate-400 dark:text-slate-600">•</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 truncate">{sessionUser.email}</span>
                      </div>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300 font-semibold bg-amber-50/90 dark:bg-amber-950/70 px-2 sm:px-2.5 py-0.5 rounded-lg border border-amber-200/80 dark:border-amber-800/70 whitespace-nowrap shrink-0">
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">Guest</span>
                      <span className="hidden sm:inline">Guest Discovery Mode</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {sessionUser ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsContextDrawerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-teal-50/90 dark:bg-teal-950/75 hover:bg-teal-100/90 dark:hover:bg-teal-900/80 border border-teal-200/80 dark:border-teal-700/60 text-teal-800 dark:text-teal-200 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-xs"
                        aria-label="Open multi-role context switcher drawer"
                      >
                        <Layers className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span>Switch</span>
                        <span className="hidden sm:inline">Context</span>
                        {grantedRoleCount > 1 && (
                          <span className="text-[10px] font-mono tabular-nums text-teal-700 dark:text-teal-300">
                            ({grantedRoleCount})
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/75 dark:bg-[#101B2D]/80 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200/80 dark:border-white/12 hover:border-rose-300 dark:hover:border-rose-700/60 text-slate-700 dark:text-slate-200 hover:text-rose-700 dark:hover:text-rose-300 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                        <span className="hidden sm:inline">Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsGuestBrowsing(false);
                        setRequestedPortalRole('HUNTER');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold cursor-pointer transition-colors shadow-xs whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Role Sign In</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Toggle Light/Dark Theme"
                    className="p-1.5 rounded-xl bg-white/75 dark:bg-[#101B2D]/80 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0 transition-colors"
                    title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
                  >
                    {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Active Role Portal Surface */}
            <div className="flex-1 min-h-0 min-w-0 w-full flex flex-col">
              {(!sessionUser && isGuestBrowsing) || activeRole === 'HUNTER' ? (
                <HunterHome
                  initialPropertyId={initialLinkParams.propertyId}
                  userLocation={hunterLocation}
                  userGpsCoords={hunterGpsCoords}
                  nearbySlotsAutoOpenSignal={nearbySlotsAutoOpenSignal}
                  onRequestLocationPrompt={() => setShowHunterLocationPrompt(true)}
                  onLogout={() => void handleSignOut()}
                  onSwitchToTenant={() =>
                    void requireRoleAuthentication(
                      'TENANT',
                      'Tenant billing & lease records require Tenant portal sign-in.'
                    )
                  }
                />
              ) : null}

              {activeRole === 'TENANT' && (
                <TenantPortalView
                  onLogout={() => void handleSignOut('TENANT')}
                  onSwitchToHunter={() =>
                    void requireRoleAuthentication('HUNTER', 'Sign in as Hunter to switch portals.')
                  }
                />
              )}

              {activeRole === 'LANDLORD' && (
                <LandlordPortal
                  sessionUser={sessionUser}
                  onLogout={() => void handleSignOut('LANDLORD')}
                  onSwitchToHunter={() =>
                    void requireRoleAuthentication('HUNTER', 'Sign in as Hunter to switch portals.')
                  }
                />
              )}

              {(activeRole === 'CARETAKER' || activeRole === 'HOST' || activeRole === 'PROPERTY_MANAGER') && (
                <HostDashboard
                  onLogout={() => void handleSignOut('CARETAKER')}
                  onSwitchToHunter={() =>
                    void requireRoleAuthentication('HUNTER', 'Sign in as Hunter to switch portals.')
                  }
                />
              )}

              {activeRole === 'AGENT' && (
                <AgentDashboard
                  sessionUser={sessionUser}
                  onLogout={() => void handleSignOut('AGENT')}
                  onSwitchToHunter={() =>
                    void requireRoleAuthentication('HUNTER', 'Sign in as Hunter to switch portals.')
                  }
                  onSwitchToLandlord={() =>
                    void requireRoleAuthentication('LANDLORD', 'Sign in with Landlord credentials to switch portals.')
                  }
                />
              )}

              {activeRole === 'FINANCE_ADMIN' && (
                <AdminDashboard
                  initialSection="finance"
                  adminUser={sessionUser}
                  onLogout={() => void handleSignOut('FINANCE_ADMIN')}
                />
              )}

              {activeRole === 'SUPER_ADMIN' && (
                <AdminDashboard
                  initialSection="overview"
                  adminUser={sessionUser}
                  onLogout={() => void handleSignOut('SUPER_ADMIN')}
                />
              )}
            </div>
          </>
        )}
        {/* Global Multi-Role Context Switcher Slide-Out Drawer (accessible from all portals) */}
        <ContextSwitcherDrawer
          isOpen={isContextDrawerOpen && Boolean(sessionUser)}
          onClose={() => setIsContextDrawerOpen(false)}
          user={sessionUser}
          onContextSwitched={(message, newRole) => {
            showToast(message);
            if (newRole?.toUpperCase() === 'HUNTER' && !hunterLocation) {
              setShowHunterLocationPrompt(true);
            }
          }}
          onSignOut={() => void handleSignOut()}
        />

        {/* Post-Login Hunter Location Permission Prompt -> Triggers Nearby Available Slots */}
        {sessionUser && activeRole === 'HUNTER' && showHunterLocationPrompt && (
          <LocationSetupView
            hunterName={sessionUser.fullName}
            onLocationSelected={(locName: string, details?: LocationSelectionPayload) => {
              const resolvedCoords =
                details?.coords ||
                resolveHubCoordsFromLabel(locName) || {
                  lat: -1.2648,
                  lng: 36.8019,
                };
              setHunterLocation(locName);
              setHunterGpsCoords(resolvedCoords);
              setShowHunterLocationPrompt(false);
              if (details?.source !== 'skipped') {
                setNearbySlotsAutoOpenSignal((n) => n + 1);
                showToast(`Location set to ${locName}. Showing nearby available slots.`);
              }
            }}
            onSkip={() => {
              setShowHunterLocationPrompt(false);
              showToast('You can enable location anytime to see nearby available viewing slots.');
            }}
          />
        )}

        {/* Global Public Site Pages Viewer (Contact, Blog, Terms & Conditions, Privacy Policy) */}
        <PublicSitePagesModal />

        {/* Global Payment Authenticator Modal */}
        <PaymentVerificationModal
          mode="modal"
          isOpen={modalVerifyPaymentState.open}
          initialQuery={modalVerifyPaymentState.query}
          onClose={() => setModalVerifyPaymentState({ open: false, query: '' })}
        />
      </div>
    </RoomeeMapsProvider>
  );
};

