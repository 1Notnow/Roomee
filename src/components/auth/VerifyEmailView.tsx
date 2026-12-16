import React, { useEffect, useState } from 'react';
import {
  MailCheck,
  Mail,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Clock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';

export interface EmailVerificationDispatchMeta {
  message?: string;
  maskedEmail?: string;
  emailTransportConfigured?: boolean;
  emailDispatched?: boolean;
  previewVerificationCode?: string;
  expiresAt?: string | null;
  expiresInSeconds?: number;
  expiresInMinutes?: number;
  serverTime?: string;
}

export interface EmailVerifiedResult {
  role: string;
  email?: string;
  maskedEmail: string;
  message?: string;
  user?: import('../../services/authClient.ts').AuthSessionUser;
  token?: string;
}

interface VerifyEmailViewProps {
  initialEmail: string;
  maskedEmail?: string;
  portalTitle: string;
  portalRole: string;
  dispatchMeta?: EmailVerificationDispatchMeta | null;
  autoVerifying?: boolean;
  verifiedResult?: EmailVerifiedResult | null;
  externalError?: string | null;
  externalErrorCode?: string | null;
  isGoogleSigningIn?: boolean;
  onVerifyWithGmail?: () => void;
  onVerifiedSuccess: (result: EmailVerifiedResult) => void;
  onBackToSignIn: (prefillEmail?: string) => void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VerifyEmailView: React.FC<VerifyEmailViewProps> = ({
  initialEmail,
  maskedEmail,
  portalTitle,
  portalRole,
  dispatchMeta,
  autoVerifying = false,
  verifiedResult = null,
  externalError = null,
  externalErrorCode = null,
  isGoogleSigningIn = false,
  onVerifyWithGmail,
  onVerifiedSuccess,
  onBackToSignIn,
}) => {
  const [emailInput, setEmailInput] = useState<string>(initialEmail || '');
  const [manualCode, setManualCode] = useState<string>('');
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState<boolean>(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showManualEntry, setShowManualEntry] = useState<boolean>(false);

  const [tokenExpiresAtMs, setTokenExpiresAtMs] = useState<number | null>(() => {
    if (externalErrorCode === 'VERIFICATION_TOKEN_EXPIRED') return 0;
    if (dispatchMeta?.expiresAt === null) return 0;
    if (dispatchMeta?.expiresAt) {
      const parsed = Date.parse(dispatchMeta.expiresAt);
      const serverOffset = dispatchMeta.serverTime
        ? Date.parse(dispatchMeta.serverTime) - Date.now()
        : 0;
      return Number.isFinite(parsed) ? parsed - serverOffset : null;
    }
    if (typeof dispatchMeta?.expiresInSeconds === 'number') {
      return Date.now() + dispatchMeta.expiresInSeconds * 1000;
    }
    return null;
  });

  const [totalWindowSeconds, setTotalWindowSeconds] = useState<number>(
    dispatchMeta?.expiresInSeconds || 900
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (externalErrorCode === 'VERIFICATION_TOKEN_EXPIRED') return 0;
    if (dispatchMeta?.expiresAt === null) return 0;
    if (dispatchMeta?.expiresAt) {
      const parsed = Date.parse(dispatchMeta.expiresAt);
      const serverOffset = dispatchMeta.serverTime
        ? Date.parse(dispatchMeta.serverTime) - Date.now()
        : 0;
      if (Number.isFinite(parsed)) {
        return Math.max(0, Math.ceil((parsed - serverOffset - Date.now()) / 1000));
      }
    }
    if (typeof dispatchMeta?.expiresInSeconds === 'number') {
      return Math.max(0, dispatchMeta.expiresInSeconds);
    }
    return 0;
  });
  const [hasActiveTokenWindow, setHasActiveTokenWindow] = useState<boolean>(
    Boolean(
      externalErrorCode === 'VERIFICATION_TOKEN_EXPIRED' ||
        dispatchMeta?.expiresAt !== undefined ||
        typeof dispatchMeta?.expiresInSeconds === 'number'
    )
  );
  const [activeDispatchInfo, setActiveDispatchInfo] = useState<EmailVerificationDispatchMeta | null>(
    dispatchMeta || null
  );

  useEffect(() => {
    if (initialEmail) {
      setEmailInput(initialEmail);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (externalErrorCode === 'VERIFICATION_TOKEN_EXPIRED') {
      setHasActiveTokenWindow(true);
      setTokenExpiresAtMs(0);
      setRemainingSeconds(0);
      setResendCooldown(0);
    }
  }, [externalErrorCode]);

  useEffect(() => {
    if (!dispatchMeta) return;
    setActiveDispatchInfo(dispatchMeta);
    const serverOffset = dispatchMeta.serverTime
      ? Date.parse(dispatchMeta.serverTime) - Date.now()
      : 0;
    if (dispatchMeta.expiresAt === null) {
      setHasActiveTokenWindow(true);
      setTokenExpiresAtMs(0);
      setRemainingSeconds(0);
      setResendCooldown(0);
    } else if (dispatchMeta.expiresAt) {
      const target = Date.parse(dispatchMeta.expiresAt) - serverOffset;
      if (Number.isFinite(target)) {
        setHasActiveTokenWindow(true);
        setTokenExpiresAtMs(target);
        setTotalWindowSeconds(dispatchMeta.expiresInSeconds || 900);
        setRemainingSeconds(Math.max(0, Math.ceil((target - Date.now()) / 1000)));
      }
    } else if (typeof dispatchMeta.expiresInSeconds === 'number') {
      const target = Date.now() + dispatchMeta.expiresInSeconds * 1000;
      setHasActiveTokenWindow(true);
      setTokenExpiresAtMs(target);
      setTotalWindowSeconds(dispatchMeta.expiresInSeconds);
      setRemainingSeconds(dispatchMeta.expiresInSeconds);
    }
  }, [dispatchMeta]);

  useEffect(() => {
    if (!hasActiveTokenWindow || tokenExpiresAtMs === null || verifiedResult) return;

    const tick = () => {
      const secsLeft = Math.max(0, Math.ceil((tokenExpiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(secsLeft);
      if (secsLeft <= 0) {
        setResendCooldown(0);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [hasActiveTokenWindow, tokenExpiresAtMs, verifiedResult]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const isExpired = hasActiveTokenWindow && remainingSeconds <= 0;
  const isExpiringSoon = hasActiveTokenWindow && remainingSeconds > 0 && remainingSeconds <= 120;
  const progressPct =
    hasActiveTokenWindow && totalWindowSeconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / totalWindowSeconds) * 100))
      : 0;

  const effectiveError = localError || externalError;
  const displayTarget =
    activeDispatchInfo?.maskedEmail ||
    maskedEmail ||
    (emailInput ? emailInput : 'your registered email');

  const verifyWithCode = async (rawCode: string) => {
    setLocalError(null);
    setStatusFeedback(null);

    if (isExpired) {
      setLocalError(
        'Your verification token has expired and is no longer valid. Request a new verification link below.'
      );
      return;
    }

    const trimmedCode = rawCode.trim();
    if (!trimmedCode || trimmedCode.length < 16) {
      setLocalError('Paste the full verification code sent to your email.');
      return;
    }

    setIsVerifyingCode(true);
    try {
      const res = await authClient.verifyEmailToken(trimmedCode, portalRole);
      if (!res.ok || !res.verified) {
        if (res.code === 'VERIFICATION_TOKEN_EXPIRED') {
          setHasActiveTokenWindow(true);
          setTokenExpiresAtMs(0);
          setRemainingSeconds(0);
          setResendCooldown(0);
        }
        setLocalError(res.error || 'Verification code is invalid or expired.');
        return;
      }
      onVerifiedSuccess({
        role: res.role || portalRole,
        email: res.email || emailInput,
        maskedEmail: res.maskedEmail || displayTarget,
        message: res.message,
        user: res.user,
        token: res.token,
      });
    } catch (err: any) {
      setLocalError(err?.message || 'Unable to verify email code.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleResendLink = async () => {
    setLocalError(null);
    setStatusFeedback(null);

    const targetEmail = emailInput.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setLocalError('Enter your registered email address below to request a new verification link.');
      return;
    }

    setIsSending(true);
    try {
      const res = await authClient.resendVerificationEmail(targetEmail, portalRole);
      if (!res.ok || !res.success) {
        setLocalError(res.error || 'Unable to send verification link.');
        return;
      }

      const ttlSecs = typeof res.expiresInSeconds === 'number' ? res.expiresInSeconds : 900;
      const serverOffset = res.serverTime ? Date.parse(res.serverTime) - Date.now() : 0;
      const newExpiresAtMs = res.expiresAt
        ? Date.parse(res.expiresAt) - serverOffset
        : Date.now() + ttlSecs * 1000;

      setHasActiveTokenWindow(true);
      setTotalWindowSeconds(ttlSecs);
      setTokenExpiresAtMs(newExpiresAtMs);
      setRemainingSeconds(Math.max(1, Math.ceil((newExpiresAtMs - Date.now()) / 1000)));
      setManualCode('');
      setActiveDispatchInfo({
        message: res.message,
        maskedEmail: res.maskedEmail,
        emailTransportConfigured: Boolean(res.emailTransportConfigured),
        emailDispatched: Boolean(res.emailDispatched),
        previewVerificationCode: res.previewVerificationCode,
        expiresAt: res.expiresAt,
        expiresInSeconds: ttlSecs,
        expiresInMinutes: res.expiresInMinutes,
        serverTime: res.serverTime,
      });

      setStatusFeedback(
        res.emailDispatched
          ? `New verification link sent to ${res.maskedEmail}. Earlier links are now inactive.`
          : `Fresh verification code ready for ${res.maskedEmail}.`
      );
      setResendCooldown(15);
    } catch (err: any) {
      setLocalError(err?.message || 'Could not reach email verification service.');
    } finally {
      setIsSending(false);
    }
  };

  const handleManualCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyWithCode(manualCode);
  };

  if (autoVerifying) {
    return (
      <div className="py-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center mx-auto">
          <RefreshCw className="w-5 h-5 animate-spin" />
        </div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Confirming your email address
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Validating your verification link for the {portalTitle} portal...
        </p>
      </div>
    );
  }

  if (verifiedResult) {
    return (
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MailCheck className="w-4 h-4" />
            </span>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                Email Address Verified
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed break-words">
                {verifiedResult.message ||
                  `Your email (${verifiedResult.maskedEmail}) is now verified for the ${portalTitle} portal.`}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onBackToSignIn(verifiedResult.email || emailInput)}
          className="w-full min-h-[44px] h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>Continue to {portalTitle} Sign In</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const showPreviewShortcut =
    !isExpired && !activeDispatchInfo?.emailDispatched && Boolean(activeDispatchInfo?.previewVerificationCode);

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
              Verify Your Email
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {portalTitle} · <span className="font-mono break-all">{displayTarget}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onBackToSignIn(emailInput)}
          className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-xs font-medium flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span>Sign In</span>
        </button>
      </div>

      {/* Live Verification Timeout Countdown */}
      {hasActiveTokenWindow && (
        <div
          role="status"
          aria-live="polite"
          className={`p-3.5 rounded-2xl border space-y-2 transition-colors ${
            isExpired
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800'
              : isExpiringSoon
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
              : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {isExpired ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              ) : (
                <Clock
                  className={`w-4 h-4 shrink-0 ${
                    isExpiringSoon
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-teal-700 dark:text-teal-400'
                  }`}
                />
              )}
              <span
                className={`font-semibold ${
                  isExpired
                    ? 'text-rose-900 dark:text-rose-200'
                    : isExpiringSoon
                    ? 'text-amber-900 dark:text-amber-200'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {isExpired
                  ? 'Verification Timed Out'
                  : isExpiringSoon
                  ? 'Verification Expiring Soon'
                  : 'Verification Time Remaining'}
              </span>
            </div>

            <span
              data-testid="verify-email-countdown"
              className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                isExpired
                  ? 'text-rose-700 dark:text-rose-300'
                  : isExpiringSoon
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-teal-700 dark:text-teal-300'
              }`}
            >
              {isExpired ? '00:00 · Expired' : formatCountdown(remainingSeconds)}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                isExpired
                  ? 'bg-rose-600 w-0'
                  : isExpiringSoon
                  ? 'bg-amber-500'
                  : 'bg-teal-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {isExpired && (
            <p className="text-[11px] text-rose-800 dark:text-rose-200 leading-relaxed">
              Your verification code timed out. Request a fresh link below to continue.
            </p>
          )}
        </div>
      )}

      {/* One-Tap Verification (when instant verification is available) */}
      {showPreviewShortcut && activeDispatchInfo?.previewVerificationCode && (
        <div className="p-4 rounded-2xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 space-y-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              Tap below to confirm{' '}
              <span className="font-mono font-semibold text-teal-700 dark:text-teal-300 break-all">
                {displayTarget}
              </span>{' '}
              before the timer runs out.
            </p>
          </div>

          <button
            type="button"
            disabled={isVerifyingCode}
            onClick={() => void verifyWithCode(activeDispatchInfo.previewVerificationCode || '')}
            className="w-full min-h-[44px] h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <MailCheck className="w-4 h-4 shrink-0" />
            <span>{isVerifyingCode ? 'Verifying Email...' : 'Verify Email Now'}</span>
          </button>
        </div>
      )}

      {/* Inbox Check Notice (when outbound email WAS dispatched) */}
      {!isExpired && activeDispatchInfo?.emailDispatched && (
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
          <p className="text-slate-800 dark:text-slate-100 font-medium leading-relaxed">
            Open the verification link sent to{' '}
            <span className="font-mono font-semibold text-teal-700 dark:text-teal-400 break-all">
              {displayTarget}
            </span>{' '}
            before the timer runs out.
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Check spam or promotions folders if it does not arrive within a minute.
          </p>
        </div>
      )}

      {statusFeedback && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {effectiveError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{effectiveError}</span>
        </div>
      )}

      {/* Email Input (only shown when missing or timed out) & Resend Button */}
      <div className="space-y-2.5">
        {(!initialEmail || isExpired) && (
          <div>
            <label
              htmlFor="verify-email-address"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
            >
              Registered Email Address
            </label>
            <input
              id="verify-email-address"
              type="email"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setLocalError(null);
              }}
              placeholder="name@example.com"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={handleResendLink}
            disabled={isSending || (!isExpired && resendCooldown > 0)}
            className={`flex-1 min-h-[44px] h-11 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
              isExpired
                ? 'bg-teal-700 hover:bg-teal-600 text-white'
                : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
            <span>
              {isSending
                ? 'Sending...'
                : isExpired
                ? 'Request New Verification Link'
                : resendCooldown > 0
                ? `Resend (${resendCooldown}s)`
                : 'Resend Link'}
            </span>
          </button>

          {onVerifyWithGmail && (
            <button
              type="button"
              disabled={isVerifyingCode || isGoogleSigningIn}
              onClick={onVerifyWithGmail}
              className="flex-1 min-h-[44px] h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-800 dark:text-slate-100 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.03 21.17 7.19 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.53 0 8.97 0 10.5c0 1.53.37 2.97 1.01 4.25l4.01-3.14v2.4Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.01 6.95l4.01 3.14C6 7.14 8.75 4.75 12 4.75Z"
                />
              </svg>
              <span>{isGoogleSigningIn ? 'Connecting...' : 'Verify With Gmail'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Manual Code Entry when one-tap shortcut is active; visible by default otherwise */}
      {!isExpired && (
        showPreviewShortcut && !showManualEntry ? (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowManualEntry(true)}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer py-1"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Enter verification code manually</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleManualCodeSubmit}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
          >
            <label
              htmlFor="manual-email-verification-code"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>Paste Verification Code</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="manual-email-verification-code"
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  setLocalError(null);
                }}
                placeholder="Paste verification code"
                className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-sm sm:text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
              <button
                type="submit"
                disabled={isVerifyingCode || !manualCode.trim()}
                className="min-h-[44px] h-11 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>{isVerifyingCode ? 'Verifying...' : 'Verify Code'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )
      )}
    </div>
  );
};
