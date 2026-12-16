import React, { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Home,
  CalendarClock,
  ReceiptText,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
  X,
} from 'lucide-react';
import {
  EmailAlertDigestCadence,
  EmailNotificationPreferences,
} from '../../types/notifications.ts';
import {
  DEFAULT_EMAIL_PREFERENCES,
  notificationService,
} from '../../services/notificationService.ts';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';

export interface EmailNotificationSettingsPanelProps {
  recipientEmailOverride?: string;
  compact?: boolean;
  className?: string;
  onPreferencesChanged?: (prefs: EmailNotificationPreferences) => void;
}

type BooleanAlertKey = 'newListings' | 'viewingReminders' | 'paymentConfirmations';

interface EmailAlertOption {
  key: BooleanAlertKey;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const ALERT_OPTIONS: EmailAlertOption[] = [
  {
    key: 'newListings',
    title: 'New Listings',
    description:
      'Email alerts when newly verified apartments, houses, or BNBs match your saved areas and budget.',
    icon: <Home className="w-4 h-4" />,
  },
  {
    key: 'viewingReminders',
    title: 'Viewing Reminders',
    description:
      'Tour confirmations, assigned caretaker details, and upcoming property viewing reminders.',
    icon: <CalendarClock className="w-4 h-4" />,
  },
  {
    key: 'paymentConfirmations',
    title: 'Payment Confirmations',
    description:
      'M-Pesa escrow receipts, holding deposit locks, and rent settlement confirmations.',
    icon: <ReceiptText className="w-4 h-4" />,
  },
];

const CADENCE_OPTIONS: { value: EmailAlertDigestCadence; label: string }[] = [
  { value: 'instant', label: 'Instant' },
  { value: 'daily_digest', label: 'Daily Digest' },
  { value: 'weekly_digest', label: 'Weekly Digest' },
];

export const EmailNotificationSettingsPanel: React.FC<EmailNotificationSettingsPanelProps> = ({
  recipientEmailOverride,
  compact = false,
  className = '',
  onPreferencesChanged,
}) => {
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );
  const [prefs, setPrefs] = useState<EmailNotificationPreferences>(() =>
    notificationService.getEmailPreferences()
  );
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showTransientStatus = (type: 'success' | 'error', text: string) => {
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    setStatusMessage({ type, text });
    statusTimerRef.current = setTimeout(() => {
      setStatusMessage(null);
    }, 3000);
  };

  useEffect(() => {
    const syncLocal = () => {
      setPrefs(notificationService.getEmailPreferences());
    };
    const syncAuth = () => {
      const user = authClient.getStoredUser();
      setSessionUser(user);
      if (user?.emailNotificationPreferences) {
        void notificationService.syncEmailPreferencesFromServer();
      }
    };

    const unsubNotifs = notificationService.subscribe(syncLocal);
    window.addEventListener('roomee:auth-changed', syncAuth);

    if (authClient.getStoredToken()) {
      void notificationService.syncEmailPreferencesFromServer();
    }

    return () => {
      unsubNotifs();
      window.removeEventListener('roomee:auth-changed', syncAuth);
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const applyPatch = async (
    patch: Partial<EmailNotificationPreferences>,
    feedbackLabel: string
  ) => {
    setIsSaving(true);
    try {
      const result = await notificationService.updateEmailPreferences(patch);
      setPrefs(result.preferences);
      onPreferencesChanged?.(result.preferences);
      if (result.ok) {
        showTransientStatus(
          'success',
          result.syncedToServer
            ? `${feedbackLabel} synced to your account`
            : `${feedbackLabel} saved`
        );
      } else {
        showTransientStatus('error', result.error || 'Unable to sync preferences');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleAlert = (key: BooleanAlertKey, label: string) => {
    const nextValue = !prefs[key];
    void applyPatch(
      { [key]: nextValue },
      `${label} emails ${nextValue ? 'enabled' : 'paused'}`
    );
  };

  const handleSelectCadence = (cadence: EmailAlertDigestCadence, label: string) => {
    if (prefs.digestCadence === cadence) return;
    void applyPatch({ digestCadence: cadence }, `Listing delivery set to ${label}`);
  };

  const handleResetDefaults = () => {
    void applyPatch(
      { ...DEFAULT_EMAIL_PREFERENCES },
      'Default email preferences restored'
    );
  };

  const enabledCount = [
    prefs.newListings,
    prefs.viewingReminders,
    prefs.paymentConfirmations,
  ].filter(Boolean).length;

  const destinationEmail = recipientEmailOverride || sessionUser?.email;

  return (
    <section
      aria-labelledby="email-notification-settings-heading"
      className={`bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden ${className}`}
    >
      {/* Header */}
      <div
        className={`${
          compact ? 'p-4' : 'p-4 sm:p-5'
        } border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3
                id="email-notification-settings-heading"
                className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white"
              >
                Email Notification Preferences
              </h3>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                · {enabledCount} of 3 active
              </span>
            </div>
            <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5 truncate">
              {destinationEmail ? (
                <>
                  Delivering to <span className="font-medium text-slate-800 dark:text-slate-200">{destinationEmail}</span>
                  {sessionUser?.emailVerified ? ' · Verified' : ''}
                </>
              ) : (
                'Saved in this browser · Sign in to sync across devices'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center min-h-[28px]">
          {isSaving ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
              <span>Saving...</span>
            </span>
          ) : statusMessage ? (
            <span
              role="status"
              className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                statusMessage.type === 'success'
                  ? 'text-[#15803D] dark:text-emerald-400'
                  : 'text-[#DC2626] dark:text-rose-400'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Toggle Rows */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {ALERT_OPTIONS.map((option) => {
          const isEnabled = prefs[option.key];
          return (
            <div
              key={option.key}
              className={`${
                compact ? 'px-4 py-3.5' : 'px-4 sm:px-5 py-4'
              } flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    isEnabled
                      ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-[#14B8A6]'
                      : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {option.icon}
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor={`email-pref-switch-${option.key}`}
                    className="block text-sm font-semibold text-[#0F172A] dark:text-white cursor-pointer"
                  >
                    {option.title}
                  </label>
                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5 leading-relaxed">
                    {option.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className={`text-xs font-semibold w-7 text-right ${
                    isEnabled
                      ? 'text-[#0F766E] dark:text-[#14B8A6]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEnabled ? 'On' : 'Off'}
                </span>
                <button
                  id={`email-pref-switch-${option.key}`}
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  aria-label={`${option.title} email notifications`}
                  onClick={() => handleToggleAlert(option.key, option.title)}
                  className="min-h-[44px] min-w-[52px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#172033] rounded-xl"
                >
                  <span
                    className={`w-11 h-6 rounded-full relative transition-colors duration-150 ${
                      isEnabled
                        ? 'bg-[#0F766E] dark:bg-teal-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-white shadow-xs absolute top-1 left-1 transition-transform duration-150 ${
                        isEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Delivery Cadence & Reset Footer */}
      <div
        className={`${
          compact ? 'p-4' : 'px-4 sm:px-5 py-3.5'
        } bg-slate-50/90 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            Listing alert frequency
          </span>
          <div
            role="group"
            aria-label="New listing email alert frequency"
            className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start"
          >
            {CADENCE_OPTIONS.map((opt) => {
              const active = prefs.digestCadence === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!prefs.newListings}
                  onClick={() => handleSelectCadence(opt.value, opt.label)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-white dark:bg-[#172033] text-[#0F172A] dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetDefaults}
          className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset defaults</span>
        </button>
      </div>
    </section>
  );
};

interface EmailNotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientEmailOverride?: string;
}

export const EmailNotificationSettingsModal: React.FC<EmailNotificationSettingsModalProps> = ({
  isOpen,
  onClose,
  recipientEmailOverride,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Email Notification Settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-[#0F172A] rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Account Email Settings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose which transactional and property alerts reach your inbox
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email settings"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto">
          <EmailNotificationSettingsPanel
            recipientEmailOverride={recipientEmailOverride}
            className="shadow-none"
          />
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
