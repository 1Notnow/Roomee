import React, { useEffect, useState } from 'react';
import {
  MailCheck,
  MailWarning,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { useFirebase } from '../../context/FirebaseContext.tsx';

export interface EmailVerificationStatusCardProps {
  sessionUser?: AuthSessionUser | null;
  email?: string;
  portalRole?: string;
  onVerified?: (user: AuthSessionUser) => void;
  className?: string;
}

export const EmailVerificationStatusCard: React.FC<EmailVerificationStatusCardProps> = ({
  sessionUser: sessionUserProp,
  email: emailProp,
  portalRole,
  onVerified,
  className = '',
}) => {
  const { firebaseUser, signInWithGoogle, isSigningIn: isGoogleSigningIn } = useFirebase();

  const [storedUser, setStoredUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );
  const [isSending, setIsSending] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [isVerifyingGoogle, setIsVerifyingGoogle] = useState(false);
  const [showCodeEntry, setShowCodeEntry] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [pendingGoogleMismatch, setPendingGoogleMismatch] = useState<{
    gmailAddress: string;
    idToken: string;
  } | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      setStoredUser(authClient.getStoredUser());
    };
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => window.removeEventListener('roomee:auth-changed', syncAuth);
  }, []);

  const activeUser = storedUser || sessionUserProp || null;
  const accountEmail = activeUser?.email || emailProp || firebaseUser?.email || '';
  const hasUnsavedEmailEdit = Boolean(
    emailProp &&
      activeUser?.email &&
      emailProp.trim().toLowerCase() !== activeUser.email.trim().toLowerCase()
  );

  const usedPasswordSignUp = Boolean(
    activeUser?.signUpMethod === 'password' ||
      (activeUser?.hasPasswordSet && activeUser?.signUpMethod !== 'gmail')
  );
  const isGmailSignUp = activeUser?.signUpMethod === 'gmail';

  const isEmailVerified = activeUser
    ? Boolean(activeUser.emailVerified)
    : firebaseUser
    ? Boolean(firebaseUser.emailVerified)
    : true;

  const effectiveRole = portalRole || activeUser?.role || 'HUNTER';

  const handleRequestVerification = async () => {
    if (!accountEmail || !accountEmail.includes('@')) {
      setStatusFeedback({
        type: 'error',
        text: 'Add and save a valid email address in your profile first.',
      });
      return;
    }

    setStatusFeedback(null);
    setPendingGoogleMismatch(null);
    setIsSending(true);
    try {
      const res = await authClient.resendVerificationEmail(accountEmail, effectiveRole);
      if (!res.ok || !res.success) {
        setStatusFeedback({
          type: 'error',
          text: res.error || 'Could not start email verification.',
        });
        return;
      }

      setShowCodeEntry(true);
      setPreviewCode(res.previewVerificationCode || null);
      setStatusFeedback({
        type: 'success',
        text: res.emailDispatched
          ? `Verification link and code sent to ${res.maskedEmail || accountEmail}.`
          : `Verification code ready for ${res.maskedEmail || accountEmail}.`,
      });
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: err?.message || 'Unable to send verification email right now.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmCode = async (rawToken: string) => {
    const trimmed = rawToken.trim();
    if (!trimmed || trimmed.length < 16) {
      setStatusFeedback({
        type: 'error',
        text: 'Enter the verification code sent to your email.',
      });
      return;
    }

    setStatusFeedback(null);
    setIsVerifyingCode(true);
    try {
      const res = await authClient.verifyEmailToken(trimmed, effectiveRole);
      if (!res.ok || !res.verified) {
        setStatusFeedback({
          type: 'error',
          text: res.error || 'Verification code is invalid or expired.',
        });
        return;
      }
      setShowCodeEntry(false);
      setVerificationCode('');
      setPreviewCode(null);
      setStatusFeedback({
        type: 'success',
        text: `Your email (${res.email || accountEmail}) is now verified.`,
      });
      if (res.user) {
        setStoredUser(res.user);
        onVerified?.(res.user);
      }
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: err?.message || 'Could not verify code.',
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleVerifyWithGmail = async () => {
    setStatusFeedback(null);
    setPendingGoogleMismatch(null);
    setIsVerifyingGoogle(true);
    try {
      const { idToken } = await signInWithGoogle(effectiveRole);
      const res = await authClient.verifyEmailWithGoogle(idToken, false);
      if (!res.ok || !res.verified) {
        if (res.code === 'EMAIL_MISMATCH' && res.gmailAddress) {
          setPendingGoogleMismatch({ gmailAddress: res.gmailAddress, idToken });
          setStatusFeedback({
            type: 'error',
            text: `Signed in Gmail (${res.gmailAddress}) does not match ${accountEmail}.`,
          });
          return;
        }
        setStatusFeedback({
          type: 'error',
          text: res.error || 'Could not verify email via Gmail.',
        });
        return;
      }
      setShowCodeEntry(false);
      setPreviewCode(null);
      setStatusFeedback({
        type: 'success',
        text: res.message || `Email verified via Gmail.`,
      });
      if (res.user) {
        setStoredUser(res.user);
        onVerified?.(res.user);
      }
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (!msg.includes('popup-closed-by-user')) {
        setStatusFeedback({
          type: 'error',
          text: msg || 'Gmail verification was cancelled or failed.',
        });
      }
    } finally {
      setIsVerifyingGoogle(false);
    }
  };

  const handleSwitchAndVerifyGmail = async () => {
    if (!pendingGoogleMismatch) return;
    setStatusFeedback(null);
    setIsVerifyingGoogle(true);
    try {
      const res = await authClient.verifyEmailWithGoogle(pendingGoogleMismatch.idToken, true);
      if (!res.ok || !res.verified) {
        setStatusFeedback({
          type: 'error',
          text: res.error || 'Could not update and verify your Gmail address.',
        });
        return;
      }
      setPendingGoogleMismatch(null);
      setShowCodeEntry(false);
      setPreviewCode(null);
      setStatusFeedback({
        type: 'success',
        text: res.message || `Profile email updated & verified.`,
      });
      if (res.user) {
        setStoredUser(res.user);
        onVerified?.(res.user);
      }
    } catch (err: any) {
      setStatusFeedback({
        type: 'error',
        text: err?.message || 'Unable to verify Gmail address.',
      });
    } finally {
      setIsVerifyingGoogle(false);
    }
  };

  const authMethodLabel = isGmailSignUp
    ? 'Gmail Sign-Up'
    : usedPasswordSignUp
    ? 'Password Sign-Up'
    : activeUser?.signUpMethod === 'otp'
    ? 'Phone OTP Sign-Up'
    : 'Account Email';

  const verifiedDateLabel = activeUser?.emailVerifiedAt
    ? new Date(activeUser.emailVerifiedAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  if (!isEmailVerified) {
    return (
      <section
        aria-label="Email verification status"
        className={`rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/30 p-4 sm:p-5 space-y-3.5 shadow-xs transition-colors ${className}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <MailWarning className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Email Verification Required
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-200/80 dark:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                  <ShieldAlert className="w-3 h-3 shrink-0" />
                  <span>Unverified</span>
                </span>
                {usedPasswordSignUp && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border border-amber-200 dark:border-amber-800">
                    <KeyRound className="w-3 h-3 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>Password Sign-Up</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {usedPasswordSignUp ? (
                  <>
                    You signed up with a password. Please verify{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white break-all">
                      {accountEmail || 'your email address'}
                    </span>{' '}
                    to secure password recovery, viewing alerts, and payment confirmations.
                  </>
                ) : (
                  <>
                    Please verify{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white break-all">
                      {accountEmail || 'your email address'}
                    </span>{' '}
                    to protect your account and receive alerts.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {hasUnsavedEmailEdit && (
          <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200">
            Save your profile changes first so the verification link goes to your updated email address.
          </p>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          <button
            type="button"
            disabled={isSending || isVerifyingCode || isVerifyingGoogle}
            onClick={() => void handleRequestVerification()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSending ? (
              <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Send className="w-4 h-4 shrink-0" />
            )}
            <span>
              {isSending
                ? 'Sending Verification...'
                : showCodeEntry
                ? 'Resend Verification Email'
                : 'Verify Email Address'}
            </span>
          </button>

          {activeUser && (
            <button
              type="button"
              disabled={isSending || isVerifyingCode || isVerifyingGoogle || isGoogleSigningIn}
              onClick={() => void handleVerifyWithGmail()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
              <span>
                {isVerifyingGoogle || isGoogleSigningIn
                  ? 'Connecting Gmail...'
                  : 'Verify With Gmail'}
              </span>
            </button>
          )}
        </div>

        {/* One-Tap Instant Verification & Code Entry */}
        {showCodeEntry && (
          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1220] border border-amber-200 dark:border-amber-800/70 space-y-3">
            {previewCode && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <Sparkles className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                  <span>Instant verification ready for your account.</span>
                </div>
                <button
                  type="button"
                  disabled={isVerifyingCode}
                  onClick={() => void handleConfirmCode(previewCode)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <MailCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isVerifyingCode ? 'Verifying...' : 'Verify Email Now'}</span>
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="Paste verification code from email"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-sm sm:text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#0F766E]"
              />
              <button
                type="button"
                disabled={isVerifyingCode || !verificationCode.trim()}
                onClick={() => void handleConfirmCode(verificationCode)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {isVerifyingCode ? 'Confirming...' : 'Confirm Code'}
              </button>
            </div>
          </div>
        )}

        {pendingGoogleMismatch && (
          <div className="p-3 rounded-xl bg-white dark:bg-[#0B1220] border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <span className="text-slate-700 dark:text-slate-200">
              Use <strong className="break-all">{pendingGoogleMismatch.gmailAddress}</strong> as your verified email instead?
            </span>
            <button
              type="button"
              disabled={isVerifyingGoogle}
              onClick={() => void handleSwitchAndVerifyGmail()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold cursor-pointer shrink-0"
            >
              Switch & Verify Gmail
            </button>
          </div>
        )}

        {statusFeedback && (
          <div
            role="status"
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              statusFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {statusFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{statusFeedback.text}</span>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Email verification status"
      className={`rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-[#172033] p-4 shadow-xs transition-colors ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <MailCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Email Verification Status
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>Verified</span>
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 break-all">
              {accountEmail || 'Verified account email'}
            </p>
            {hasUnsavedEmailEdit && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                Save your profile to trigger verification for your new email address.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:text-right shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {usedPasswordSignUp && <KeyRound className="w-3 h-3 text-[#0F766E] dark:text-[#14B8A6]" />}
            <span>{authMethodLabel}</span>
            {verifiedDateLabel && <span className="text-slate-400">· {verifiedDateLabel}</span>}
          </span>
        </div>
      </div>
    </section>
  );
};
