import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
  Save,
  ReceiptText,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';

export interface RentScheduleRow {
  leaseId: string;
  tenantId: string;
  tenantName: string;
  propertyTitle: string;
  unitId: string;
  monthlyRent: number;
  autoSendReminders: boolean;
  invoiceId: string | null;
  invoiceNumber: string | null;
  invoiceStatus: string;
  dueDate: string | null;
  amountDue: number;
  daysUntilDue: number | null;
  dueInThreeDayWindow: boolean;
  threeDaySmsSent: boolean;
  threeDaySmsStatus: string | null;
  lastReminderSentAt: string | null;
}

export interface RentSmsAutomationEvent {
  id: string;
  timestamp: string;
  eventType: 'DUE_3_DAYS_SMS' | 'PAYMENT_CONFIRMATION_SMS';
  leaseId: string;
  invoiceId: string;
  tenantId: string;
  tenantName: string;
  maskedRecipient: string;
  propertyTitle: string;
  unitId: string;
  amount: number;
  dueDate?: string;
  paymentReference?: string;
  provider?: string;
  gateway: 'TALKSASA' | 'SANDBOX';
  status: 'SENT_TALKSASA' | 'SANDBOX_LOGGED' | 'SKIPPED_RULE' | 'FAILED';
  messageId?: string;
  messagePreview: string;
  triggerSource: string;
  error?: string;
}

export interface AutomatedRentOverview {
  config: {
    enabled: boolean;
    leadNoticeDays: number;
    sendConfirmationOnPayment: boolean;
    sweepIntervalMinutes: number;
    lastSweepAt: string | null;
    nextSweepAt: string | null;
  };
  talksasa: {
    configured: boolean;
    gateway: 'TALKSASA' | 'SANDBOX';
    senderId: string;
    balanceLabel: string | null;
  };
  metrics: {
    activeLeasesCount: number;
    upcomingDueInWindowCount: number;
    threeDayAlertsSent: number;
    paymentConfirmationsSent: number;
    talksasaDelivered: number;
    sandboxLogged: number;
  };
  schedule: RentScheduleRow[];
  recentEvents: RentSmsAutomationEvent[];
}

interface AdminRentRemindersPanelProps {
  onToast: (msg: string) => void;
}

export const AdminRentRemindersPanel: React.FC<AdminRentRemindersPanelProps> = ({ onToast }) => {
  const [overview, setOverview] = useState<AutomatedRentOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [runningSweep, setRunningSweep] = useState(false);
  const [busyLeaseId, setBusyLeaseId] = useState<string | null>(null);

  const [enabledDraft, setEnabledDraft] = useState(true);
  const [confirmSmsDraft, setConfirmSmsDraft] = useState(true);
  const [leadDaysDraft, setLeadDaysDraft] = useState(3);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const syncFormFromOverview = useCallback((ov: AutomatedRentOverview) => {
    setOverview(ov);
    setEnabledDraft(ov.config.enabled);
    setConfirmSmsDraft(ov.config.sendConfirmationOnPayment);
    setLeadDaysDraft(ov.config.leadNoticeDays);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch('/api/admin/rent-reminders/overview');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.overview) {
        syncFormFromOverview(data.overview);
      } else {
        setFeedback({
          type: 'error',
          message:
            data?.error ||
            'Sign in as Finance or Super Admin to view Automated Rent Reminders.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to reach Automated Rent Reminders endpoint.',
      });
    } finally {
      setLoading(false);
    }
  }, [syncFormFromOverview]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingPolicy(true);
    try {
      const res = await authClient.authFetch('/api/admin/rent-reminders/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: enabledDraft,
          sendConfirmationOnPayment: confirmSmsDraft,
          leadNoticeDays: Number(leadDaysDraft),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.overview) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not update Automated Rent Reminders policy.',
        });
        return;
      }
      syncFormFromOverview(data.overview);
      setFeedback({
        type: 'success',
        message: data.message || 'Automated Rent Reminders policy saved.',
      });
      onToast('Automated Rent Reminders policy updated.');
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving policy.' });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleRunDueSweep = async (leaseId?: string) => {
    setFeedback(null);
    if (leaseId) setBusyLeaseId(leaseId);
    else setRunningSweep(true);

    try {
      const res = await authClient.authFetch('/api/admin/rent-reminders/run-sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(leaseId ? { leaseId } : {}),
          forceSend: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.overview) syncFormFromOverview(data.overview);
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Failed to execute 3-day SMS reminder sweep.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        message: data.message || `Dispatched ${data.sentCount} 3-day rent reminder SMS alert(s).`,
      });
      onToast(data.message || '3-day rent reminder SMS sweep completed.');
    } catch {
      setFeedback({ type: 'error', message: 'Network error running 3-day sweep.' });
    } finally {
      setRunningSweep(false);
      setBusyLeaseId(null);
    }
  };

  const handleTriggerPaymentConfirmationTest = async (leaseId: string, amount: number) => {
    setFeedback(null);
    setBusyLeaseId(leaseId);
    try {
      const res = await authClient.authFetch('/api/admin/rent-reminders/trigger-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leaseId,
          amount,
          provider: 'mpesa',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.overview) syncFormFromOverview(data.overview);
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not dispatch confirmation SMS.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        message: data.message || 'Payment confirmation SMS processed via TalkSasa.',
      });
      onToast(data.message || 'Rent payment confirmation SMS sent.');
    } catch {
      setFeedback({ type: 'error', message: 'Network error triggering confirmation SMS.' });
    } finally {
      setBusyLeaseId(null);
    }
  };

  return (
    <div className="roomee-glass-panel p-5 rounded-2xl space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Automated Rent Reminders
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Triggers TalkSasa SMS alerts 3 days before monthly rent due dates and dispatches instant payment confirmation texts when rent settles.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => void handleRunDueSweep()}
            disabled={runningSweep}
            className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{runningSweep ? 'Running Sweep...' : 'Run 3-Day Due Sweep'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Due in {overview.config.leadNoticeDays}-Day Window
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {overview.metrics.upcomingDueInWindowCount}
            </div>
          </div>

          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              3-Day SMS Sent
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {overview.metrics.threeDayAlertsSent}
            </div>
          </div>

          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Payment Confirmation SMS
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {overview.metrics.paymentConfirmationsSent}
            </div>
          </div>

          <div className="roomee-glass-card p-3 rounded-xl">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              TalkSasa Link
            </div>
            <div
              className={`mt-1 font-bold ${
                overview.talksasa.configured
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-sky-600 dark:text-sky-400'
              }`}
            >
              {overview.talksasa.configured
                ? `Live (${overview.talksasa.senderId})`
                : 'Sandbox Ready'}
            </div>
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

      {/* Automation Policy Form */}
      <form
        onSubmit={handleSavePolicy}
        className="roomee-glass-card p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200 font-semibold">
            <input
              type="checkbox"
              checked={enabledDraft}
              onChange={(e) => setEnabledDraft(e.target.checked)}
              className="rounded border-slate-300 dark:border-white/20 accent-[#0F766E]"
            />
            <span>Auto Due-Date SMS Sweep</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200 font-semibold">
            <input
              type="checkbox"
              checked={confirmSmsDraft}
              onChange={(e) => setConfirmSmsDraft(e.target.checked)}
              className="rounded border-slate-300 dark:border-white/20 accent-[#0F766E]"
            />
            <span>Auto Payment Confirmation SMS</span>
          </label>

          <div className="flex items-center gap-2">
            <label
              htmlFor="rent-lead-days"
              className="text-slate-600 dark:text-slate-400 font-medium"
            >
              Lead Notice (Days):
            </label>
            <input
              id="rent-lead-days"
              type="number"
              min={1}
              max={14}
              value={leadDaysDraft}
              onChange={(e) => setLeadDaysDraft(Number(e.target.value))}
              className="roomee-glass-input w-16 px-2 py-1 rounded-lg tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPolicy}
          className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{savingPolicy ? 'Saving...' : 'Save Policy'}</span>
        </button>
      </form>

      {/* Active Lease Schedule Table */}
      {overview && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
              Tenant Rent Schedule &amp; Trigger Status ({overview.schedule.length})
            </h4>
            {overview.config.lastSweepAt && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Last Sweep: {new Date(overview.config.lastSweepAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          <div className="overflow-x-auto border border-slate-200/80 dark:border-white/10 rounded-xl">
            <table className="w-full min-w-[680px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2 px-3">Tenant</th>
                  <th className="py-2 px-3">Property &amp; Unit</th>
                  <th className="py-2 px-3">Due Date</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3">Invoice</th>
                  <th className="py-2 px-3">3-Day SMS</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {overview.schedule.map((row) => (
                  <tr key={row.leaseId} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {row.tenantName}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {row.propertyTitle} · {row.unitId}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      {row.dueDate || '—'}
                      {row.daysUntilDue !== null && (
                        <span className="text-slate-500 dark:text-slate-400">
                          {' '}
                          ·{' '}
                          {row.daysUntilDue === 0
                            ? 'Due today'
                            : row.daysUntilDue > 0
                            ? `${row.daysUntilDue}d left`
                            : `${Math.abs(row.daysUntilDue)}d overdue`}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      KSh {row.amountDue.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      <span
                        className={
                          row.invoiceStatus === 'PAID'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : row.invoiceStatus === 'OVERDUE'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {row.invoiceStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      {row.threeDaySmsSent ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Sent ({row.threeDaySmsStatus})
                        </span>
                      ) : row.dueInThreeDayWindow ? (
                        <span className="text-amber-600 dark:text-amber-400">Window Active</span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">Scheduled</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyLeaseId === row.leaseId}
                          onClick={() => void handleRunDueSweep(row.leaseId)}
                          className="px-2 py-1 rounded-md border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
                        >
                          Send 3d SMS
                        </button>
                        <button
                          type="button"
                          disabled={busyLeaseId === row.leaseId}
                          onClick={() =>
                            void handleTriggerPaymentConfirmationTest(row.leaseId, row.amountDue)
                          }
                          className="px-2 py-1 rounded-md border border-[#0F766E]/30 dark:border-[#14B8A6]/35 bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 hover:bg-[#0F766E]/20 text-[#0F766E] dark:text-[#14B8A6] font-semibold cursor-pointer transition-colors"
                        >
                          Confirm SMS
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rent Reminder & Payment Confirmation SMS Log */}
      <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[11px]">
            <ReceiptText className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            <span>
              Automated Rent SMS Audit Stream ({overview?.recentEvents.length || 0})
            </span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Routed through TalkSasa SMS Service Manager
          </span>
        </div>

        {!overview || overview.recentEvents.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-slate-200/80 dark:border-white/15 text-center text-slate-500 dark:text-slate-400">
            No automated rent reminder or payment confirmation SMS events dispatched yet.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200/80 dark:border-white/10 rounded-xl">
            <table className="w-full min-w-[680px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Trigger Event</th>
                  <th className="py-2 px-3">Tenant</th>
                  <th className="py-2 px-3">Recipient</th>
                  <th className="py-2 px-3">Message</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {overview.recentEvents.slice(0, 12).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-2 px-3 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {ev.eventType === 'DUE_3_DAYS_SMS'
                        ? '3-Day Due Alert'
                        : 'Payment Confirmation'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">{ev.tenantName}</td>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {ev.maskedRecipient}
                    </td>
                    <td className="py-2 px-3 truncate max-w-[240px]" title={ev.messagePreview}>
                      {ev.messagePreview}
                    </td>
                    <td
                      className={`py-2 px-3 font-semibold whitespace-nowrap ${
                        ev.status === 'SENT_TALKSASA'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ev.status === 'SANDBOX_LOGGED'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {ev.status === 'SENT_TALKSASA'
                        ? `TalkSasa Sent${ev.messageId ? ` (${ev.messageId})` : ''}`
                        : ev.status === 'SANDBOX_LOGGED'
                        ? 'Sandbox Logged'
                        : ev.error || 'Failed'}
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
