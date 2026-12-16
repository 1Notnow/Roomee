import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';

export interface EmailVerifiedPayload {
  role: string;
  email?: string;
  maskedEmail: string;
  message?: string;
  user?: AuthSessionUser;
  token?: string;
}

interface EmailVerifiedViewProps {
  verificationToken?: string;
  expectedRole?: string;
  portalTitle: string;
  initialVerifiedPayload?: EmailVerifiedPayload | null;
  onVerifiedResolved?: (payload: EmailVerifiedPayload) => void;
  onAccessPortal: (payload: EmailVerifiedPayload) => void;
  onRequestNewLink: (context: { email?: string; error?: string; code?: string }) => void;
  onBackToSignIn: (prefillEmail?: string) => void;
}

const ROLE_DASHBOARD_LABELS: Record<string, string> = {
  HUNTER: 'Property Hunter Dashboard',
  TENANT: 'Resident Tenant Portal',
  LANDLORD: 'Landlord Portfolio Dashboard',
  CARETAKER: 'Viewing Host Console',
  AGENT: 'Agent Listing Workspace',
  FINANCE_ADMIN: 'Finance Controller Portal',
  SUPER_ADMIN: 'Super Admin Console',
};

const verificationPromiseCache = new Map<string, Promise<any>>();

function verifyTokenOnce(token: string, expectedRole?: string) {
  const key = `${token}::${expectedRole || ''}`;
  let pending = verificationPromiseCache.get(key);
  if (!pending) {
    pending = authClient.verifyEmailToken(token, expectedRole);
    verificationPromiseCache.set(key, pending);
  }
  return pending;
}

export const EmailVerifiedView: React.FC<EmailVerifiedViewProps> = ({
  verificationToken,
  expectedRole,
  portalTitle,
  initialVerifiedPayload = null,
  onVerifiedResolved,
  onAccessPortal,
  onRequestNewLink,
  onBackToSignIn,
}) => {
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(() =>
    initialVerifiedPayload ? 'success' : verificationToken ? 'verifying' : 'error'
  );
  const [verifiedData, setVerifiedData] = useState<EmailVerifiedPayload | null>(
    initialVerifiedPayload
  );
  const [errorInfo, setErrorInfo] = useState<{ message: string; code?: string } | null>(null);
  const [animateIn, setAnimateIn] = useState<boolean>(false);
  const [isLaunching, setIsLaunching] = useState<boolean>(false);

  // Run verification automatically when handling a verification redirect link
  useEffect(() => {
    if (initialVerifiedPayload) {
      setVerifiedData(initialVerifiedPayload);
      setStatus('success');
      setErrorInfo(null);
      return;
    }

    if (!verificationToken) {
      setStatus('error');
      setErrorInfo({
        message: 'Verification link token is missing or invalid.',
        code: 'VERIFICATION_TOKEN_INVALID',
      });
      return;
    }

    let active = true;
    setStatus('verifying');
    setErrorInfo(null);

    verifyTokenOnce(verificationToken, expectedRole)
      .then((res) => {
        if (!active) return;
        if (res.ok && res.verified) {
          const resolved: EmailVerifiedPayload = {
            role: res.role || expectedRole || 'HUNTER',
            email: res.email,
            maskedEmail: res.maskedEmail || 'your email',
            message: res.message,
            user: res.user,
            token: res.token,
          };
          setVerifiedData(resolved);
          setStatus('success');
          if (onVerifiedResolved) {
            onVerifiedResolved(resolved);
          }
        } else {
          setStatus('error');
          setErrorInfo({
            message: res.error || 'Verification link is invalid or has expired.',
            code: res.code,
          });
        }
      })
      .catch(() => {
        if (!active) return;
        verificationPromiseCache.delete(`${verificationToken}::${expectedRole || ''}`);
        setStatus('error');
        setErrorInfo({
          message: 'Unable to verify your email link right now. Please try again or request a fresh link.',
        });
      });

    return () => {
      active = false;
    };
  }, [verificationToken, expectedRole, initialVerifiedPayload]);

  const launchedRef = React.useRef(false);
  const onAccessPortalRef = React.useRef(onAccessPortal);
  onAccessPortalRef.current = onAccessPortal;

  // Trigger compositor-only entrance animation and automatic portal redirect once verified
  useEffect(() => {
    if (status !== 'success' || !verifiedData) {
      setAnimateIn(false);
      return;
    }
    const raf = requestAnimationFrame(() => {
      setAnimateIn(true);
    });
    const timer = window.setTimeout(() => {
      if (launchedRef.current) return;
      launchedRef.current = true;
      setIsLaunching(true);
      onAccessPortalRef.current(verifiedData);
    }, 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [status, verifiedData]);

  const handleLaunchPortal = () => {
    if (!verifiedData || isLaunching || launchedRef.current) return;
    launchedRef.current = true;
    setIsLaunching(true);
    onAccessPortalRef.current(verifiedData);
  };

  if (status === 'verifying') {
    return (
      <div className="py-10 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400 flex items-center justify-center mx-auto">
          <RefreshCw className="w-6 h-6 animate-spin motion-reduce:animate-none" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Verifying your email link
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
            Activating your {portalTitle} portal account and preparing your dashboard session...
          </p>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    const isExpiredOrInvalid =
      errorInfo?.code === 'VERIFICATION_TOKEN_EXPIRED' ||
      errorInfo?.code === 'VERIFICATION_TOKEN_USED' ||
      errorInfo?.code === 'VERIFICATION_TOKEN_INVALID';

    return (
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 space-y-2.5">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-rose-950 dark:text-rose-100">
                {errorInfo?.code === 'VERIFICATION_TOKEN_EXPIRED'
                  ? 'Verification Link Expired'
                  : 'Unable to Complete Email Verification'}
              </h3>
              <p className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                {errorInfo?.message || 'Verification link is invalid or has expired.'}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {isExpiredOrInvalid && (
            <button
              type="button"
              onClick={() =>
                onRequestNewLink({
                  error: errorInfo?.message,
                  code: errorInfo?.code,
                })
              }
              className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Request New Verification Link</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onBackToSignIn()}
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {portalTitle} Sign In</span>
          </button>
        </div>
      </div>
    );
  }

  const normalizedRole = (verifiedData?.role || expectedRole || 'HUNTER').toUpperCase();
  const requiresOnboardingVerification =
    (normalizedRole === 'LANDLORD' || normalizedRole === 'AGENT') &&
    verifiedData?.user?.verificationStatus !== 'verified';
  const dashboardLabel = requiresOnboardingVerification
    ? `${normalizedRole === 'AGENT' ? 'Agent' : 'Landlord'} Account Verification`
    : ROLE_DASHBOARD_LABELS[normalizedRole] || `${portalTitle} Portal`;

  return (
    <div className="space-y-6 py-2">
      {/* Celebratory Confirmation Animation */}
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="relative flex items-center justify-center w-20 h-20">
          {/* Outer settling confirmation halo */}
          <span
            aria-hidden="true"
            className={`absolute inset-0 rounded-full bg-emerald-500/15 dark:bg-emerald-400/15 transition-all duration-500 ease-out motion-reduce:transition-none ${
              animateIn ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
            }`}
          />
          {/* Inner settling ring */}
          <span
            aria-hidden="true"
            className={`absolute inset-2 rounded-full border border-emerald-500/35 dark:border-emerald-400/35 transition-all duration-300 delay-75 ease-out motion-reduce:transition-none ${
              animateIn ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
            }`}
          />
          {/* Crisp checkmark emblem */}
          <div
            className={`relative w-12 h-12 rounded-full bg-emerald-600 text-white shadow-sm flex items-center justify-center transition-all duration-300 delay-100 ease-out motion-reduce:transition-none ${
              animateIn ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
            }`}
          >
            <Check
              strokeWidth={2.75}
              className={`w-6 h-6 transition-transform duration-300 delay-150 ease-out motion-reduce:transition-none ${
                animateIn ? 'scale-100' : 'scale-0'
              }`}
            />
          </div>
        </div>

        <div
          className={`space-y-1.5 transition-all duration-300 delay-150 ease-out motion-reduce:transition-none ${
            animateIn ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Email Verified Successfully
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {verifiedData?.maskedEmail}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-teal-700 dark:text-teal-400">
              {dashboardLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Activated Account Summary */}
      <div
        className={`p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs transition-all duration-300 delay-200 ease-out motion-reduce:transition-none ${
          animateIn ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-200">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {verifiedData?.message ||
              `Your email has been confirmed and your ${normalizedRole} account is now active.`}
          </p>
        </div>
      </div>

      {/* Primary Action: Launch Role-Specific Portal */}
      <div
        className={`space-y-2.5 transition-all duration-300 delay-200 ease-out motion-reduce:transition-none ${
          animateIn ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={handleLaunchPortal}
          disabled={isLaunching}
          className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>
            {isLaunching ? `Opening ${dashboardLabel}...` : 'Access Your Portal'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onBackToSignIn(verifiedData?.email)}
          className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          Sign in with another account
        </button>
      </div>
    </div>
  );
};
