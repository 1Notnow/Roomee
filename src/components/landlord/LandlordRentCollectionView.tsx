import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Clock,
  Send,
  Calendar,
  CheckCircle2,
  Settings,
  Plus,
  FileText,
  UserCheck,
  Mail,
  Zap,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { RentReminderEmailModal } from '../tenant/RentReminderEmailModal.tsx';
import { authClient } from '../../services/authClient.ts';

interface LandlordRentCollectionViewProps {
  onToast?: (msg: string) => void;
}

export const LandlordRentCollectionView: React.FC<LandlordRentCollectionViewProps> = ({ onToast }) => {
  const [metrics, setMetrics] = useState<any | null>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isEmailPreviewOpen, setIsEmailPreviewOpen] = useState(false);
  const [selectedReminderForPreview, setSelectedReminderForPreview] = useState<any | null>(null);

  // Configuration form state
  const [monthlyRent, setMonthlyRent] = useState(18000);
  const [dueDay, setDueDay] = useState(1);
  const [billingStartDate, setBillingStartDate] = useState('2026-11-01');
  const [serviceCharges, setServiceCharges] = useState(0);
  const [gracePeriodDays, setGracePeriodDays] = useState(5);
  const [lateFeeAmount, setLateFeeAmount] = useState(1000);
  const [autoInvoicing, setAutoInvoicing] = useState(true);

  const [rentSmsOverview, setRentSmsOverview] = useState<any | null>(null);

  const [isSendingReminders, setIsSendingReminders] = useState(false);
  const [isTriggeringSweep, setIsTriggeringSweep] = useState(false);

  const safeParseJson = async (res: Response) => {
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    if (text.trim().startsWith('<') || !contentType.toLowerCase().includes('application/json')) {
      throw new Error(
        res.status >= 500
          ? 'Payment service is temporarily restarting. Please retry shortly.'
          : 'Unexpected non-JSON response from rent collection service.'
      );
    }
    return JSON.parse(text);
  };

  const loadData = () => {
    if (!authClient.getStoredToken()) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    authClient
      .authFetch('/api/landlord/rent-collection?landlordId=landlord_peter', {
        headers: { Accept: 'application/json' },
      })
      .then((res) => safeParseJson(res))
      .then((data) => {
        if (data.success) {
          setMetrics(data.metrics);
          setInvoices(data.invoices || []);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));

    if (authClient.getStoredToken()) {
      authClient
        .authFetch('/api/landlord/rent-reminders/overview?landlordId=landlord_peter', {
          headers: { Accept: 'application/json' },
        })
        .then((res) => safeParseJson(res))
        .then((data) => {
          if (data?.success && data?.overview) {
            setRentSmsOverview(data.overview);
          }
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSendReminders = async () => {
    if (isSendingReminders) return;
    setIsSendingReminders(true);
    try {
      const res = await authClient.authFetch('/api/landlord/rent-collection/send-reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ landlordId: 'landlord_peter' }),
      });
      const data = await safeParseJson(res);
      if (data.success) {
        onToast?.(
          data.message ||
            `Automated rent reminders dispatched via TalkSasa SMS, push & email (${data.sentCount || 0} sent).`
        );
        loadData();
      }
    } catch (err: any) {
      onToast?.(`Failed: ${err.message}`);
    } finally {
      setIsSendingReminders(false);
    }
  };

  const handleTrigger3DaySweep = async () => {
    if (isTriggeringSweep) return;
    setIsTriggeringSweep(true);
    try {
      const res = await authClient.authFetch('/api/rent-reminders/trigger-3-day-sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ landlordId: 'landlord_peter', forceSend: true }),
      });
      const data = await safeParseJson(res);
      if (data.success) {
        onToast?.(
          `Automated sweep dispatched ${data.sentCount} 3-day reminder(s) via TalkSasa SMS, push & email.`
        );
        loadData();
      }
    } catch (err: any) {
      onToast?.(`Failed: ${err.message}`);
    } finally {
      setIsTriggeringSweep(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authClient.authFetch('/api/landlord/rent-collection/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          leaseId: 'lease_sunrise_a4',
          monthlyRent: Number(monthlyRent),
          dueDayOfMonth: Number(dueDay),
          billingStartDate,
          serviceCharges: Number(serviceCharges),
          gracePeriodDays: Number(gracePeriodDays),
          lateFeeAmount: Number(lateFeeAmount),
          autoInvoicing,
        }),
      });
      const data = await safeParseJson(res);
      if (data.success) {
        onToast?.('Automated recurring rent billing configured successfully!');
        setIsConfigOpen(false);
        loadData();
      }
    } catch (err: any) {
      onToast?.(`Config error: ${err.message}`);
    }
  };

  const getInvoiceStatusClasses = (status?: string) => {
    const normalized = (status || 'PAID').toUpperCase();
    if (normalized === 'PAID') {
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70';
    }
    if (normalized === 'OVERDUE') {
      return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800/70';
    }
    return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="roomee-glass-card p-3.5 sm:p-4 rounded-2xl space-y-1 min-w-0">
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
            Expected Rent
          </span>
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            KSh {metrics?.expectedRent?.toLocaleString() || '18,000'}
          </div>
          <span className="text-[11px] text-teal-600 dark:text-teal-400 font-medium block">All active units</span>
        </div>

        <div className="roomee-glass-card p-3.5 sm:p-4 rounded-2xl space-y-1 min-w-0">
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
            Collected Rent
          </span>
          <div className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
            KSh {metrics?.collectedRent?.toLocaleString() || '18,000'}
          </div>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>100% Rate</span>
          </span>
        </div>

        <div className="roomee-glass-card p-3.5 sm:p-4 rounded-2xl space-y-1 min-w-0">
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
            Outstanding Rent
          </span>
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            KSh {metrics?.outstandingRent?.toLocaleString() || '0'}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Zero arrears</span>
        </div>

        <div className="roomee-glass-card p-3.5 sm:p-4 rounded-2xl space-y-1 min-w-0">
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
            Overdue Accounts
          </span>
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics?.overdueAccounts ?? 0}
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">Healthy portfolio</span>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm uppercase tracking-wider">
            Automated Rent Collection &amp; Invoices
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Configure grace periods, automatic invoicing, and tenant payment nudges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setIsConfigOpen(true)}
            className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl roomee-glass-card hover:border-teal-500/40 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>Billing &amp; Grace Rules</span>
          </button>

          <button
            type="button"
            onClick={handleSendReminders}
            disabled={isSendingReminders}
            className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap transition-colors disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>{isSendingReminders ? 'Sending...' : 'Send Rent Reminders'}</span>
          </button>
        </div>
      </div>

      {/* Automated 3-Day Rent Notification System Engine */}
      <div className="p-4 sm:p-5 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#0F766E]/55 backdrop-blur-md text-white rounded-3xl border border-teal-400/25 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/20 border border-teal-400/40 text-teal-300 flex items-center justify-center shrink-0 shadow-xs">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-white leading-snug">
                  Automated Rent Reminder Engine: 3 Days Notice
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 whitespace-nowrap">
                  ACTIVE
                </span>
              </div>
              <p className="text-slate-300 text-xs leading-relaxed">
                Automatically fires TalkSasa SMS alerts, push notifications, and HTML email 3 days before due date, then texts instant confirmation once rent settles.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedReminderForPreview({
                  amount: monthlyRent || 18000,
                  due_date: '1 November 2026',
                  property_title: 'Sunrise Apartments',
                  unit_id: 'Unit A4',
                  email_recipient: 'mohammed.k@example.com',
                  days_before_due: 3,
                });
                setIsEmailPreviewOpen(true);
              }}
              className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-white/20 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span>Preview Email</span>
            </button>

            <button
              type="button"
              onClick={handleTrigger3DaySweep}
              disabled={isTriggeringSweep}
              className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>{isTriggeringSweep ? 'Sweeping...' : 'Trigger 3-Day Sweep'}</span>
            </button>
          </div>
        </div>

        {/* Clean Delivery Channels Grid (no dangling separator dots on mobile) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-teal-500/20 text-[11px]">
          <div className="px-3 py-2 rounded-xl bg-slate-950/40 border border-teal-500/20 text-slate-200">
            <span className="text-[10px] font-mono uppercase text-teal-300 block font-semibold">
              Channel 1 · SMS
            </span>
            <span>TalkSasa 3-day notice &amp; receipt</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-950/40 border border-teal-500/20 text-slate-200">
            <span className="text-[10px] font-mono uppercase text-teal-300 block font-semibold">
              Channel 2 · Push
            </span>
            <span>App alert with &ldquo;Pay Now&rdquo; CTA</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-950/40 border border-teal-500/20 text-slate-200">
            <span className="text-[10px] font-mono uppercase text-teal-300 block font-semibold">
              Channel 3 · Email
            </span>
            <span>Branded HTML rent statement</span>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-950/40 border border-teal-500/20 text-slate-200 tabular-nums">
            <span className="text-[10px] font-mono uppercase text-teal-300 block font-semibold">
              Dispatch Counter
            </span>
            <span>
              {rentSmsOverview
                ? `${rentSmsOverview.metrics.threeDayAlertsSent} 3-day alerts · ${rentSmsOverview.metrics.paymentConfirmationsSent} paid SMS`
                : '0 3-day alerts · 0 paid SMS'}
            </span>
          </div>
        </div>
      </div>

      {/* Invoices List: Responsive Cards on Mobile + Full Table on Desktop */}
      <div className="roomee-glass-card rounded-3xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Monthly Rent Invoices
            </h4>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {invoices.length} Record{invoices.length === 1 ? '' : 's'}
          </span>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 font-mono">
            Loading rent collection invoices...
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-8 text-center space-y-2.5">
            <FileText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              No rent invoices generated yet
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Configure your monthly due date and billing rules to generate automated tenant invoices.
            </p>
            <button
              type="button"
              onClick={() => setIsConfigOpen(true)}
              className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Set Billing Rules</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card Layout */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {invoices.map((inv) => (
                <div key={inv.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-teal-800 dark:text-teal-300 block truncate">
                        {inv.invoice_number}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-sm block truncate mt-0.5">
                        {inv.tenant_name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block truncate">
                        {inv.property_id} · {inv.unit_id}
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 whitespace-nowrap ${getInvoiceStatusClasses(
                        inv.status
                      )}`}
                    >
                      {inv.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>Period: {inv.billing_month}</span>
                    <span>Due: {inv.due_date}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 font-mono tabular-nums">
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block">TOTAL</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100 truncate block">
                        KSh {Number(inv.total_amount || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block">PAID</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 truncate block">
                        KSh {Number(inv.amount_paid || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block">BALANCE</span>
                      <span
                        className={`font-bold truncate block ${
                          Number(inv.balance || 0) > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        KSh {Number(inv.balance || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table Layout */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="p-3.5">Invoice #</th>
                    <th className="p-3.5">Tenant &amp; Unit</th>
                    <th className="p-3.5">Month</th>
                    <th className="p-3.5">Due Date</th>
                    <th className="p-3.5">Total Amount</th>
                    <th className="p-3.5">Paid</th>
                    <th className="p-3.5">Balance</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 tabular-nums">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30">
                      <td className="p-3.5 font-mono font-bold text-teal-900 dark:text-teal-300 whitespace-nowrap">
                        {inv.invoice_number}
                      </td>
                      <td className="p-3.5">
                        <span className="font-bold text-slate-900 dark:text-slate-100 block">
                          {inv.tenant_name}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {inv.property_id} · {inv.unit_id}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono whitespace-nowrap">{inv.billing_month}</td>
                      <td className="p-3.5 font-mono whitespace-nowrap">{inv.due_date}</td>
                      <td className="p-3.5 font-mono font-bold whitespace-nowrap">
                        KSh {Number(inv.total_amount || 0).toLocaleString()}
                      </td>
                      <td className="p-3.5 font-mono text-emerald-600 dark:text-emerald-400 font-bold whitespace-nowrap">
                        KSh {Number(inv.amount_paid || 0).toLocaleString()}
                      </td>
                      <td className="p-3.5 font-mono font-bold whitespace-nowrap">
                        KSh {Number(inv.balance || 0).toLocaleString()}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${getInvoiceStatusClasses(
                            inv.status
                          )}`}
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Configuration Modal */}
      {isConfigOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              Configure Recurring Billing &amp; Late Fees
            </h3>

            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Monthly Rent (KSh)
                </label>
                <input
                  type="number"
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(Number(e.target.value))}
                  className="roomee-glass-input w-full p-2.5 rounded-xl font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Due Day of Month
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 rounded-xl font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Grace Period (Days)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={gracePeriodDays}
                    onChange={(e) => setGracePeriodDays(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 rounded-xl font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Late Fee (KSh, where legally permitted)
                </label>
                <input
                  type="number"
                  value={lateFeeAmount}
                  onChange={(e) => setLateFeeAmount(Number(e.target.value))}
                  className="roomee-glass-input w-full p-2.5 rounded-xl font-mono"
                />
              </div>

              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 cursor-pointer">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Enable Automatic Monthly Invoicing
                </span>
                <input
                  type="checkbox"
                  checked={autoInvoicing}
                  onChange={(e) => setAutoInvoicing(e.target.checked)}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-teal-700 hover:bg-teal-600 text-white font-bold rounded-xl cursor-pointer transition-colors"
                >
                  Save Billing Rules
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfigOpen(false)}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Preview Modal */}
      <RentReminderEmailModal
        isOpen={isEmailPreviewOpen}
        onClose={() => setIsEmailPreviewOpen(false)}
        reminder={selectedReminderForPreview}
        onTriggerPayNow={() => {
          onToast?.('Demonstrated: In tenant mode, this executes the Pay Now deep link directly.');
        }}
      />
    </div>
  );
};
