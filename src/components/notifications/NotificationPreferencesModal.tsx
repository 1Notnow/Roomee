import React, { useState, useEffect } from 'react';
import {
  X,
  Bell,
  Smartphone,
  Mail,
  Check,
  Moon,
  RotateCcw,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import {
  NotificationPreferences,
  NotificationCategory,
  NotificationChannel,
} from '../../types/notifications.ts';
import { notificationService, DEFAULT_PREFERENCES } from '../../services/notificationService.ts';
import { EmailNotificationSettingsPanel } from './EmailNotificationSettingsPanel.tsx';

interface NotificationPreferencesModalProps {
  onClose: () => void;
}

const CATEGORY_META: { key: NotificationCategory; label: string; emoji: string; desc: string }[] = [
  { key: 'properties', label: 'Properties', emoji: '🏠', desc: 'Saved searches, price drops, new matches & vacancy checks' },
  { key: 'viewings', label: 'Viewings', emoji: '⚡', desc: 'Host acceptance, ETA, lobby arrivals & tour reminders' },
  { key: 'reservations', label: 'Reservations', emoji: '✓', desc: '24-hr unit exclusivity locks & tenancy draft agreements' },
  { key: 'payments', label: 'Payments', emoji: '💰', desc: 'M-Pesa escrow receipts, deposit confirmations & refunds' },
  { key: 'messages', label: 'Messages', emoji: '✉️', desc: 'Secure in-app chats between hunters, hosts & caretakers' },
  { key: 'account', label: 'Account', emoji: '👤', desc: 'ID verification status, profile updates & active logins' },
  { key: 'safety', label: 'Safety', emoji: '🛡️', desc: 'Identity masking alerts, off-platform fraud warnings & audit holds' },
];

export const NotificationPreferencesModal: React.FC<NotificationPreferencesModalProps> = ({ onClose }) => {
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => notificationService.getPreferences());
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      setPrefs(notificationService.getPreferences());
    });
    return () => unsub();
  }, []);

  const triggerSavedToast = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const toggleCategoryChannel = (cat: NotificationCategory, channel: NotificationChannel) => {
    const currentCat = prefs.categories[cat];
    const updated: NotificationPreferences = {
      ...prefs,
      categories: {
        ...prefs.categories,
        [cat]: {
          ...currentCat,
          [channel]: !currentCat[channel],
        },
      },
    };
    setPrefs(updated);
    notificationService.savePreferences(updated);
    triggerSavedToast();
  };

  const toggleQuietHours = () => {
    const updated: NotificationPreferences = {
      ...prefs,
      global: {
        ...prefs.global,
        quietHoursEnabled: !prefs.global.quietHoursEnabled,
      },
    };
    setPrefs(updated);
    notificationService.savePreferences(updated);
    triggerSavedToast();
  };

  const handleResetDefaults = () => {
    setPrefs({ ...DEFAULT_PREFERENCES });
    notificationService.savePreferences({ ...DEFAULT_PREFERENCES });
    triggerSavedToast();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notification Preferences"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#0F172A] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
              <Sliders className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold">
                  Notification Preferences
                </h3>
                {savedToast && (
                  <span className="text-xs text-emerald-400 font-semibold inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Saved</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 truncate">
                Configure email alerts and multichannel delivery across In-app, Push, Email & SMS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notification preferences"
            className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Channels Legend & Delivery Targets */}
        <div className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>In-App</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Push</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Email</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>SMS</span>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            SMS Target: <strong className="text-slate-800 dark:text-slate-200">{prefs.global.userPhoneMasked}</strong>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Dedicated Email Notification Preferences Section */}
          <EmailNotificationSettingsPanel compact />

          {/* Full Channel Matrix */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-[#172033] shadow-xs">
            <div className="bg-slate-50/80 dark:bg-slate-900/60 px-4 py-2.5 grid grid-cols-12 text-xs font-medium text-slate-500 dark:text-slate-400">
              <div className="col-span-6 sm:col-span-7">All Channel Categories</div>
              <div className="col-span-6 sm:col-span-5 grid grid-cols-4 text-center">
                <span>In-App</span>
                <span>Push</span>
                <span>Email</span>
                <span>SMS</span>
              </div>
            </div>

            {CATEGORY_META.map((cat) => {
              const currentCat = prefs.categories[cat.key];
              return (
                <div
                  key={cat.key}
                  className="px-4 py-3 grid grid-cols-12 items-center hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="col-span-6 sm:col-span-7 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{cat.emoji}</span>
                      <span className="font-semibold text-xs text-slate-900 dark:text-white">
                        {cat.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {cat.desc}
                    </p>
                  </div>

                  {/* Channel Toggles */}
                  <div className="col-span-6 sm:col-span-5 grid grid-cols-4 place-items-center">
                    <button
                      type="button"
                      onClick={() => toggleCategoryChannel(cat.key, 'in_app')}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                        currentCat.in_app
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={`${cat.label} In-App: ${currentCat.in_app ? 'Enabled' : 'Disabled'}`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCategoryChannel(cat.key, 'push')}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                        currentCat.push
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={`${cat.label} Push: ${currentCat.push ? 'Enabled' : 'Disabled'}`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCategoryChannel(cat.key, 'email')}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                        currentCat.email
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={`${cat.label} Email: ${currentCat.email ? 'Enabled' : 'Disabled'}`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCategoryChannel(cat.key, 'sms')}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                        currentCat.sms
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={`${cat.label} SMS: ${currentCat.sms ? 'Enabled' : 'Disabled'}`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quiet Hours */}
          <div className="bg-slate-50 dark:bg-[#172033] p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <Moon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Quiet Hours Protection
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Mutes non-urgent SMS & Push alerts between 10:00 PM and 7:00 AM
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={prefs.global.quietHoursEnabled}
                aria-label="Toggle Quiet Hours Protection"
                onClick={toggleQuietHours}
                className="min-h-[44px] min-w-[48px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`w-11 h-6 rounded-full transition-colors relative ${
                    prefs.global.quietHoursEnabled
                      ? 'bg-[#0F766E]'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 left-1 transition-transform ${
                      prefs.global.quietHoursEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[40px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-[#0F766E] hover:bg-slate-800 dark:hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
