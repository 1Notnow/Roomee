import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  Sliders,
  Zap,
  Save,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';

export type SmsAlertType =
  | 'VIEWING_REMINDER'
  | 'HOST_ARRIVED'
  | 'PAYMENT_CONFIRMATION'
  | 'RESERVATION_CONFIRMED'
  | 'RENT_DUE_REMINDER'
  | 'SYSTEM_BROADCAST';

export interface SmsAlertRule {
  key: SmsAlertType;
  name: string;
  category: string;
  description: string;
  enabled: boolean;
  urgent: boolean;
  templateText: string;
  placeholders: string[];
  dispatchedCount: number;
  lastDispatchedAt: string | null;
}

export interface SmsAlertDispatchRecord {
  id: string;
  timestamp: string;
  alertType: SmsAlertType;
  category: string;
  maskedRecipient: string;
  messagePreview: string;
  characterCount: number;
  segmentCount: number;
  gateway: 'TALKSASA' | 'SANDBOX';
  status: 'SENT_TALKSASA' | 'SANDBOX_LOGGED' | 'SKIPPED_RULE' | 'FAILED';
  messageId?: string;
  error?: string;
  triggeredBy: string;
}

export interface SmsManagerOverview {
  talksasa: {
    configured: boolean;
    gateway: 'TALKSASA' | 'SANDBOX';
    senderId: string;
    balanceLabel: string | null;
  };
  globalSettings: {
    respectQuietHours: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  };
  rules: SmsAlertRule[];
  metrics: {
    totalAlerts: number;
    sentViaTalksasa: number;
    sandboxLogged: number;
    failed: number;
  };
  recentAlerts: SmsAlertDispatchRecord[];
}

interface AdminSmsManagerPanelProps {
  onToast: (msg: string) => void;
  refreshSignal?: number;
  onConfigChanged?: () => void;
}

export const AdminSmsManagerPanel: React.FC<AdminSmsManagerPanelProps> = ({
  onToast,
  refreshSignal = 0,
  onConfigChanged,
}) => {
  const [overview, setOverview] = useState<SmsManagerOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingRuleKey, setSavingRuleKey] = useState<SmsAlertType | null>(null);
  const [editingRuleKey, setEditingRuleKey] = useState<SmsAlertType | null>(null);
  const [templateDraft, setTemplateDraft] = useState('');

  // Real-time alert trigger simulator state
  const [triggerType, setTriggerType] = useState<SmsAlertType>('VIEWING_REMINDER');
  const [recipientPhone, setRecipientPhone] = useState(
    () => authClient.getStoredUser()?.phoneE164 || '+254712345678'
  );
  const [propertyTitle, setPropertyTitle] = useState('Sunrise Apartments #A3');
  const [contextDetail, setContextDetail] = useState('Today at 2:30 PM');
  const [amountValue, setAmountValue] = useState('1,000');
  const [referenceCode, setReferenceCode] = useState('MPSA-QK9182');
  const [dispatching, setDispatching] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch('/api/admin/sms-manager/overview');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.overview) {
        setOverview(data.overview);
      } else {
        setFeedback({
          type: 'error',
          message:
            data?.error || 'Sign in as Finance or Super Admin to access the SMS Service Manager.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Could not reach SMS Service Manager endpoint.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, refreshSignal]);

  const handleToggleRule = async (rule: SmsAlertRule) => {
    setFeedback(null);
    setSavingRuleKey(rule.key);
    try {
      const res = await authClient.authFetch('/api/admin/sms-manager/rules', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertType: rule.key,
          enabled: !rule.enabled,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.overview) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not update SMS alert rule.',
        });
        return;
      }
      setOverview(data.overview);
      onToast(`${rule.name} SMS alerts ${!rule.enabled ? 'enabled' : 'paused'}.`);
      onConfigChanged?.();
    } catch {
      setFeedback({ type: 'error', message: 'Network error updating SMS rule.' });
    } finally {
      setSavingRuleKey(null);
    }
  };

  const handleToggleQuietHours = async () => {
    if (!overview) return;
    setFeedback(null);
    const nextVal = !overview.globalSettings.respectQuietHours;
    try {
      const res = await authClient.authFetch('/api/admin/sms-manager/rules', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          globalSettings: {
            respectQuietHours: nextVal,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.overview) {
        setOverview(data.overview);
        onToast(`Non-urgent SMS quiet hours ${nextVal ? 'enforced' : 'bypassed'}.`);
        onConfigChanged?.();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to update quiet hours policy.' });
    }
  };

  const handleSaveTemplate = async (ruleKey: SmsAlertType) => {
    setFeedback(null);
    setSavingRuleKey(ruleKey);
    try {
      const res = await authClient.authFetch('/api/admin/sms-manager/rules', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertType: ruleKey,
          templateText: templateDraft.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.overview) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Invalid SMS template format.',
        });
        return;
      }
      setOverview(data.overview);
      setEditingRuleKey(null);
      setFeedback({
        type: 'success',
        message: `Updated SMS alert template for ${ruleKey}.`,
      });
      onToast('SMS alert template saved.');
      onConfigChanged?.();
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving template.' });
    } finally {
      setSavingRuleKey(null);
    }
  };

  const handleTriggerAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setDispatching(true);
    try {
      const res = await authClient.authFetch('/api/admin/sms-manager/dispatch-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertType: triggerType,
          toPhone: recipientPhone.trim(),
          countryIso: 'KE',
          variables: {
            hostName: 'James Kariuki',
            propertyTitle: propertyTitle.trim() || 'Sunrise Apartments #A3',
            unitNumber: 'Unit A3',
            viewingTime: contextDetail.trim() || 'Today at 2:30 PM',
            dueDate: contextDetail.trim() || '5th of Month',
            viewingId: referenceCode.trim() || 'VW-LIVE-01',
            reservationId: referenceCode.trim() || 'RM-HOLD-3A',
            amount: amountValue.trim() || '1,000',
            provider: 'M-Pesa STK',
            reference: referenceCode.trim() || 'QK918290',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.overview) setOverview(data.overview);
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not dispatch real-time SMS alert.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        message: data.message || `Dispatched ${triggerType} SMS alert.`,
      });
      onToast(`${triggerType} alert processed.`);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Network error dispatching real-time SMS alert.',
      });
    } finally {
      setDispatching(false);
    }
  };

  const automatedRules = overview?.rules.filter((r) => r.key !== 'SYSTEM_BROADCAST') || [];

  return (
    <div className="roomee-glass-panel p-5 rounded-2xl space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 border border-[#0F766E]/25 dark:border-[#14B8A6]/30 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              SMS Service Manager
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Connects TalkSasa Bulk SMS API v3 to real-time platform events: viewing confirmations, host arrivals, and payment receipts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Metrics & Gateway Status Strip */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              TalkSasa Link
            </div>
            <div
              className={`mt-1 font-bold ${
                overview.talksasa.configured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {overview.talksasa.configured
                ? `Live (${overview.talksasa.senderId})`
                : 'Sandbox Preview'}
            </div>
          </div>

          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total Alerts Logged
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {overview.metrics.totalAlerts}
            </div>
          </div>

          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Delivered via TalkSasa
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {overview.metrics.sentViaTalksasa}
            </div>
          </div>

          <div className="roomee-glass-card p-3 rounded-xl flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                Quiet Hours ({overview.globalSettings.quietHoursStart}–{overview.globalSettings.quietHoursEnd})
              </div>
              <div className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                {overview.globalSettings.respectQuietHours ? 'Enforced' : 'Bypassed'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleQuietHours()}
              className="px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer shrink-0 transition-colors"
            >
              Toggle
            </button>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-xl border flex items-start gap-2 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Automated Alert Event Rules */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
            <Sliders className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            <span>Automated Event Alert Rules</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {automatedRules.filter((r) => r.enabled).length} / {automatedRules.length} Active
          </span>
        </div>

        <div className="roomee-glass-card divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl overflow-hidden">
          {automatedRules.map((rule) => {
            const isEditing = editingRuleKey === rule.key;
            return (
              <div
                key={rule.key}
                className="p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {rule.name}
                      </span>
                      <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                        ·
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {rule.key}
                      </span>
                      <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
                        ·
                      </span>
                      <span className="tabular-nums text-[11px] text-[#0F766E] dark:text-[#14B8A6] font-semibold">
                        {rule.dispatchedCount} sent
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {rule.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingRuleKey(null);
                        } else {
                          setEditingRuleKey(rule.key);
                          setTemplateDraft(rule.templateText);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    >
                      {isEditing ? 'Cancel' : 'Edit Template'}
                    </button>
                    <button
                      type="button"
                      disabled={savingRuleKey === rule.key}
                      onClick={() => void handleToggleRule(rule)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        rule.enabled
                          ? 'bg-[#16A34A] hover:bg-emerald-700 text-white'
                          : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-300/80 dark:hover:bg-white/20'
                      }`}
                    >
                      {rule.enabled ? 'Active' : 'Paused'}
                    </button>
                  </div>
                </div>

                {!isEditing ? (
                  <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100/70 dark:bg-white/[0.04] px-3 py-2 rounded-lg border border-slate-200/70 dark:border-white/10">
                    {rule.templateText}
                  </p>
                ) : (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={2}
                      value={templateDraft}
                      onChange={(e) => setTemplateDraft(e.target.value)}
                      className="roomee-glass-input w-full p-2.5 font-mono text-[11px] rounded-xl text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        Placeholders: {rule.placeholders.map((p) => `{{${p}}}`).join(', ')}
                      </span>
                      <button
                        type="button"
                        disabled={savingRuleKey === rule.key}
                        onClick={() => void handleSaveTemplate(rule.key)}
                        className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Template</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Real-Time Alert Dispatcher / Simulator */}
      <form
        onSubmit={handleTriggerAlert}
        className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-3"
      >
        <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
          <Zap className="w-3.5 h-3.5 text-amber-500" />
          <span>Dispatch Real-Time Event Alert</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label
              htmlFor="sms-mgr-alert-type"
              className="font-semibold text-slate-600 dark:text-slate-300 block mb-1"
            >
              Event Trigger Type
            </label>
            <select
              id="sms-mgr-alert-type"
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as SmsAlertType)}
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            >
              <option value="VIEWING_REMINDER">Viewing Reminder</option>
              <option value="HOST_ARRIVED">Host Arrived</option>
              <option value="PAYMENT_CONFIRMATION">Payment Confirmation</option>
              <option value="RESERVATION_CONFIRMED">Reservation Confirmed</option>
              <option value="RENT_DUE_REMINDER">Rent Due Reminder</option>
            </select>
          </div>

          <div>
            <PhoneInput
              id="sms-mgr-phone"
              label="Recipient Phone"
              required
              compact
              showE164Preview={false}
              defaultCountryIso="KE"
              value={recipientPhone}
              onChange={(val) => setRecipientPhone(val)}
            />
          </div>

          <div>
            <label
              htmlFor="sms-mgr-property"
              className="font-semibold text-slate-600 dark:text-slate-300 block mb-1"
            >
              Property / Unit
            </label>
            <input
              id="sms-mgr-property"
              type="text"
              value={propertyTitle}
              onChange={(e) => setPropertyTitle(e.target.value)}
              placeholder="Sunrise Apartments #A3"
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            {triggerType === 'PAYMENT_CONFIRMATION' || triggerType === 'RENT_DUE_REMINDER' ? (
              <>
                <label
                  htmlFor="sms-mgr-amount"
                  className="font-semibold text-slate-600 dark:text-slate-300 block mb-1"
                >
                  Amount (KSh)
                </label>
                <input
                  id="sms-mgr-amount"
                  type="text"
                  value={amountValue}
                  onChange={(e) => setAmountValue(e.target.value)}
                  placeholder="1,000"
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </>
            ) : (
              <>
                <label
                  htmlFor="sms-mgr-context"
                  className="font-semibold text-slate-600 dark:text-slate-300 block mb-1"
                >
                  Time / Reference
                </label>
                <input
                  id="sms-mgr-context"
                  type="text"
                  value={contextDetail}
                  onChange={(e) => setContextDetail(e.target.value)}
                  placeholder="Today at 2:30 PM"
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Ref:</span>
            <input
              type="text"
              aria-label="Alert Reference Code"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              className="roomee-glass-input px-2 py-1 w-32 rounded-lg font-mono text-slate-800 dark:text-slate-200"
            />
          </div>

          <button
            type="submit"
            disabled={dispatching}
            className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{dispatching ? 'Sending...' : 'Trigger SMS Alert'}</span>
          </button>
        </div>
      </form>

      {/* Real-Time Alert Audit Log */}
      <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            Real-Time SMS Alert Stream ({overview?.recentAlerts.length || 0})
          </h4>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Recipient phone numbers masked for privacy
          </span>
        </div>

        {!overview || overview.recentAlerts.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-slate-200/80 dark:border-white/15 text-center text-slate-500 dark:text-slate-400">
            No real-time SMS alerts logged yet. Viewing confirmations, host arrivals, M-Pesa payments, or manual triggers will stream here.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200/80 dark:border-white/10 rounded-xl">
            <table className="w-full min-w-[680px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Alert Type</th>
                  <th className="py-2 px-3">Recipient</th>
                  <th className="py-2 px-3">Source</th>
                  <th className="py-2 px-3">Message</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {overview.recentAlerts.slice(0, 15).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-2 px-3 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {item.alertType}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {item.maskedRecipient}
                    </td>
                    <td className="py-2 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {item.triggeredBy}
                    </td>
                    <td className="py-2 px-3 truncate max-w-[240px]" title={item.messagePreview}>
                      {item.messagePreview}
                    </td>
                    <td
                      className={`py-2 px-3 font-semibold whitespace-nowrap ${
                        item.status === 'SENT_TALKSASA'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : item.status === 'SANDBOX_LOGGED'
                          ? 'text-sky-600 dark:text-sky-400'
                          : item.status === 'SKIPPED_RULE'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {item.status === 'SENT_TALKSASA'
                        ? `TalkSasa Sent${item.messageId ? ` (${item.messageId})` : ''}`
                        : item.status === 'SANDBOX_LOGGED'
                        ? 'Sandbox Logged'
                        : item.status === 'SKIPPED_RULE'
                        ? 'Rule Paused'
                        : item.error || 'Failed'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
