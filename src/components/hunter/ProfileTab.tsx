import React, { useState, useEffect } from 'react';
import { CURRENT_HUNTER } from '../../data/mockData.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { formatE164ForDisplay, normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { HunterPaymentsCenter } from './HunterPaymentsCenter.tsx';
import { EmailNotificationSettingsPanel } from '../notifications/EmailNotificationSettingsPanel.tsx';
import { EmailVerificationStatusCard } from '../auth/EmailVerificationStatusCard.tsx';
import { PortalKycCard } from '../kyc/PortalKycCard.tsx';
import { useCmsContent } from '../../context/CmsContentContext.tsx';
import {
  ShieldCheck,
  LogOut,
  CheckCircle2,
  ChevronRight,
  Save,
  AlertCircle,
} from 'lucide-react';

interface ProfileTabProps {
  onLogout: () => void;
}

interface ReceiptItem {
  reference: string;
  purpose: string;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  created_at: string;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ onLogout }) => {
  const { cms, openPublicPage } = useCmsContent();
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() => authClient.getStoredUser());
  const [fullName, setFullName] = useState<string>(sessionUser?.fullName || CURRENT_HUNTER.name);
  const [email, setEmail] = useState<string>(sessionUser?.email || 'mohammed.k@example.com');
  const [phone, setPhone] = useState<string>(
    sessionUser?.phoneE164 || normalizePhoneToE164(CURRENT_HUNTER.phone, 'KE') || '+254712345678'
  );
  const [phoneVerified, setPhoneVerified] = useState<boolean>(sessionUser?.phoneVerified ?? false);
  const [emergencyContactName, setEmergencyContactName] = useState<string>(
    sessionUser?.emergencyContactName || 'Amina Kamau'
  );
  const [emergencyPhone, setEmergencyPhone] = useState<string>(
    sessionUser?.emergencyContactPhoneE164 || '+254722111222'
  );

  // OTP Verification State
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [sandboxOtpHint, setSandboxOtpHint] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Hunter Receipts
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);

  useEffect(() => {
    const syncPhoneStatus = async () => {
      const e164 = normalizePhoneToE164(phone, 'KE');
      if (!e164) return;
      try {
        const res = await authClient.checkPhone(e164, 'KE', sessionUser?.id || 'user_mohammed');
        if (res.success) {
          setPhoneVerified(Boolean(res.verified));
        }
      } catch {}
    };
    syncPhoneStatus();
  }, [phone, sessionUser?.id]);

  useEffect(() => {
    setLoadingReceipts(true);
    authClient
      .authFetch('/api/payment-center/transactions')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.transactions)) {
          const customerTxs = data.transactions
            .filter((t: any) => !t.customer_id || t.customer_id === (sessionUser?.id || 'user_mohammed') || t.purpose === 'VIEWING_FEE' || t.purpose === 'RESERVATION')
            .slice(0, 6);
          setReceipts(customerTxs);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingReceipts(false));
  }, [sessionUser?.id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const e164 = normalizePhoneToE164(phone, 'KE');
    if (!e164) {
      setFeedback({ type: 'error', text: 'Please enter a valid primary mobile number.' });
      return;
    }
    const emergencyE164 = emergencyPhone ? normalizePhoneToE164(emergencyPhone, 'KE') : null;
    if (emergencyPhone && !emergencyE164) {
      setFeedback({ type: 'error', text: 'Emergency contact number must be a valid phone number.' });
      return;
    }

    setIsBusy(true);
    try {
      const res = await authClient.updateProfile({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: e164,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: emergencyE164 || undefined,
      });
      if (!res.ok || !res.success) {
        setFeedback({ type: 'error', text: res.error || 'Could not update profile.' });
      } else {
        setSessionUser(res.user);
        setPhoneVerified(Boolean(res.user?.phoneVerified));
        setFeedback({
          type: 'success',
          text: res.requiresEmailVerification
            ? 'Profile saved. Please verify your updated email address using the card above.'
            : 'Personal profile and E.164 contact details saved.',
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error saving profile.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendVerificationOtp = async () => {
    const e164 = normalizePhoneToE164(phone, 'KE');
    if (!e164) {
      setFeedback({ type: 'error', text: 'Enter a valid phone number before verifying via OTP.' });
      return;
    }
    setIsBusy(true);
    setFeedback(null);
    try {
      const res = await authClient.sendOtp(e164, 'KE', 'PHONE_UPDATE', sessionUser?.id || 'user_mohammed');
      if (res.success) {
        setSandboxOtpHint(res.devPreviewCode || null);
        setShowOtpBox(true);
      } else {
        setFeedback({ type: 'error', text: res.error || 'Unable to send OTP.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to send OTP.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmOtp = async () => {
    const e164 = normalizePhoneToE164(phone, 'KE');
    if (!e164 || otpCode.trim().length !== 6) {
      setFeedback({ type: 'error', text: 'Enter the 6-digit OTP sent to your phone.' });
      return;
    }
    setIsBusy(true);
    setFeedback(null);
    try {
      const res = await authClient.verifyOtp(e164, 'KE', otpCode.trim());
      if (res.verified) {
        setPhoneVerified(true);
        setShowOtpBox(false);
        setOtpCode('');
        setSandboxOtpHint(null);
        setFeedback({ type: 'success', text: `Phone number ${e164} is now OTP verified.` });
      } else {
        setFeedback({ type: 'error', text: res.error || 'Invalid verification code.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'OTP verification failed.' });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 no-scrollbar bg-transparent text-[#0F172A] dark:text-[#F1F5F9] pb-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#0F172A] dark:text-white">
            Hunter Profile
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-400 mt-0.5">
            Personal identity, verified mobile contacts, and payment receipts.
          </p>
        </div>

        {/* Summary Card */}
        <div className="roomee-glass-card p-4 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-[#0F766E] shrink-0">
              <img src={CURRENT_HUNTER.avatar} alt={fullName} className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-base font-semibold text-[#0F172A] dark:text-white truncate">{fullName}</h3>
                {phoneVerified && <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />}
              </div>
              <p className="text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                {formatE164ForDisplay(phone)}
              </p>
              <span
                className={`inline-block mt-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  phoneVerified
                    ? 'text-[#16A34A] bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                    : 'text-[#D97706] bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                }`}
              >
                {phoneVerified ? 'OTP Verified Account' : 'Phone Verification Pending'}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-sm font-semibold text-[#0F172A] dark:text-white tabular-nums">
              ★ {CURRENT_HUNTER.rating}
            </span>
            <span className="text-xs text-[#64748B] dark:text-slate-400 block">
              {CURRENT_HUNTER.completedViewings} tours
            </span>
          </div>
        </div>

        <EmailVerificationStatusCard
          sessionUser={sessionUser}
          email={email || sessionUser?.email}
          portalRole={sessionUser?.role || 'HUNTER'}
          onVerified={(updatedUser) => {
            setSessionUser(updatedUser);
            setEmail(updatedUser.email);
            setFeedback({
              type: 'success',
              text: `Email address (${updatedUser.email}) is now verified.`,
            });
          }}
        />

        <PortalKycCard
          portal="HUNTER"
          applicantName={fullName}
          phone={phone}
          onStatusChange={(updated) => {
            if (updated) setSessionUser(updated);
          }}
        />

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Personal Details & Standardized Phone Form */}
        <form
          onSubmit={handleSaveProfile}
          className="roomee-glass-card p-4 sm:p-5 rounded-2xl space-y-4"
        >
          <h4 className="text-sm font-semibold text-[#0F172A] dark:text-white">
            Personal & Emergency Contact Details
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
              />
            </div>
          </div>

          <PhoneInput
            id="hunter-profile-phone"
            label="Primary Mobile Number"
            required
            defaultCountryIso="KE"
            value={phone}
            isVerified={phoneVerified}
            onRequestVerify={handleSendVerificationOtp}
            onChange={(val) => {
              setPhone(val);
              setShowOtpBox(false);
            }}
          />

          {showOtpBox && (
            <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                  Verify Primary Phone via SMS OTP
                </span>
                {sandboxOtpHint && (
                  <span className="text-[11px] font-medium text-teal-800 dark:text-teal-300">
                    Preview Code: <strong className="tabular-nums">{sandboxOtpHint}</strong>
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit code"
                  className="flex-1 px-3 py-2 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-[#0B1220] text-sm tabular-nums text-[#0F172A] dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleConfirmOtp}
                  disabled={isBusy}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm OTP
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-[#0F172A] dark:text-slate-200 mb-1.5">
                Emergency Contact Name
              </label>
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl roomee-glass-input text-sm"
                />
            </div>

            <PhoneInput
              id="hunter-emergency-phone"
              label="Emergency Contact Phone"
              defaultCountryIso="KE"
              value={emergencyPhone}
              onChange={(val) => setEmergencyPhone(val)}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isBusy}
              className="px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Profile</span>
            </button>
          </div>
        </form>

        {/* User Email Notification Preferences */}
        <EmailNotificationSettingsPanel recipientEmailOverride={email || sessionUser?.email} />

        {/* My Payments, Refunds, Reimbursements & Receipts Center */}
        <HunterPaymentsCenter hunterId={sessionUser?.id || 'user_mohammed'} />

        {/* Help, Blog & Legal Resources (Respects Admin Enable/Disable Flags) */}
        {(cms.enabledPages.contact ||
          cms.enabledPages.blog ||
          cms.enabledPages.refunds ||
          cms.enabledPages.terms ||
          cms.enabledPages.privacy) && (
          <div className="roomee-glass-card rounded-2xl p-4 space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Resources &amp; Legal
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {cms.enabledPages.contact && (
                <button
                  type="button"
                  onClick={() => openPublicPage('contact')}
                  className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/50 dark:bg-white/5 hover:border-[#0F766E] text-xs font-semibold text-slate-800 dark:text-slate-200 text-center cursor-pointer transition-colors"
                >
                  Contact Us
                </button>
              )}
              {cms.enabledPages.blog && (
                <button
                  type="button"
                  onClick={() => openPublicPage('blog')}
                  className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/50 dark:bg-white/5 hover:border-[#0F766E] text-xs font-semibold text-slate-800 dark:text-slate-200 text-center cursor-pointer transition-colors"
                >
                  Blog
                </button>
              )}
              {cms.enabledPages.refunds && (
                <button
                  type="button"
                  onClick={() => openPublicPage('refunds')}
                  className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/50 dark:bg-white/5 hover:border-[#0F766E] text-xs font-semibold text-slate-800 dark:text-slate-200 text-center cursor-pointer transition-colors"
                >
                  Refunds
                </button>
              )}
              {cms.enabledPages.terms && (
                <button
                  type="button"
                  onClick={() => openPublicPage('terms')}
                  className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/50 dark:bg-white/5 hover:border-[#0F766E] text-xs font-semibold text-slate-800 dark:text-slate-200 text-center cursor-pointer transition-colors"
                >
                  Terms
                </button>
              )}
              {cms.enabledPages.privacy && (
                <button
                  type="button"
                  onClick={() => openPublicPage('privacy')}
                  className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/50 dark:bg-white/5 hover:border-[#0F766E] text-xs font-semibold text-slate-800 dark:text-slate-200 text-center cursor-pointer transition-colors"
                >
                  Privacy
                </button>
              )}
            </div>
          </div>
        )}

        {/* Sign Out */}
        <div className="roomee-glass-card rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => {
              authClient.clearSession();
              onLogout();
            }}
            className="w-full p-3.5 flex items-center justify-between text-left hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[#DC2626] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <LogOut className="w-4 h-4" />
              <span className="text-xs font-semibold">Sign Out of Roomee</span>
            </div>
            <ChevronRight className="w-4 h-4 opacity-60" />
          </button>
        </div>

        <div className="text-center pt-1 text-xs text-[#64748B] dark:text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
          <span>Roomee Kenya · E.164 Verified Customer Profile</span>
        </div>
      </div>
    </div>
  );
};
