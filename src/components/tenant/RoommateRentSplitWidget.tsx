import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Split,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';

export type RoommatePaymentChannel = 'mpesa' | 'paystack' | 'dpopay' | 'bank_transfer';
export type RoommateShareStatus = 'NOT_REQUESTED' | 'REQUEST_SENT' | 'PROCESSING' | 'PAID' | 'FAILED';

export interface RoommateParticipant {
  id: string;
  name: string;
  phone: string;
  email?: string;
  split_percentage: number;
  calculated_amount: number;
  preferred_channel: RoommatePaymentChannel;
  linked_account_label: string;
  is_primary_tenant?: boolean;
  share_status: RoommateShareStatus;
  payment_reference?: string;
  provider_reference?: string;
  paid_amount?: number;
  last_requested_at?: string;
  paid_at?: string;
  sms_dispatched?: boolean;
}

export interface RoommateRentSplitGroup {
  id: string;
  tenant_id: string;
  lease_id: string;
  invoice_id?: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  billing_month: string;
  total_rent: number;
  currency: 'KES';
  auto_remind_enabled: boolean;
  consolidated_status: 'DRAFT' | 'COLLECTING' | 'PARTIAL' | 'CONSOLIDATED_PAID';
  total_collected: number;
  settled_to_landlord_ref?: string;
  settled_at?: string;
  participants: RoommateParticipant[];
  activity_log: Array<{
    id: string;
    actor: string;
    message: string;
    timestamp: string;
  }>;
  created_at: string;
  updated_at: string;
}

interface RoommateRentSplitWidgetProps {
  tenantId?: string;
  onToast?: (msg: string) => void;
  onConsolidatedSettled?: () => void;
}

const SEGMENT_COLORS = [
  'bg-teal-600',
  'bg-indigo-600',
  'bg-sky-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-slate-600',
];

const CHANNEL_LABELS: Record<RoommatePaymentChannel, string> = {
  mpesa: 'Safaricom M-Pesa STK',
  paystack: 'Paystack Linked Account',
  dpopay: 'DPO Mobile Wallet',
  bank_transfer: 'Linked Bank Account',
};

export const RoommateRentSplitWidget: React.FC<RoommateRentSplitWidgetProps> = ({
  tenantId = 'user_mohammed',
  onToast,
  onConsolidatedSettled,
}) => {
  const [group, setGroup] = useState<RoommateRentSplitGroup | null>(null);
  const [draftParticipants, setDraftParticipants] = useState<RoommateParticipant[]>([]);
  const [autoRemind, setAutoRemind] = useState<boolean>(true);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [busyParticipantId, setBusyParticipantId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSplitGroup = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch(
        `/api/tenant/rent-splits?tenantId=${encodeURIComponent(tenantId)}`
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.splitGroup) {
        throw new Error(data.error || 'Could not load roommate split configuration.');
      }
      setGroup(data.splitGroup);
      setDraftParticipants(data.splitGroup.participants);
      setAutoRemind(Boolean(data.splitGroup.auto_remind_enabled));
      setIsDirty(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load roommate rent split.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadSplitGroup();
  }, [tenantId]);

  const totalRent = group?.total_rent || 18000;

  const totalPercentage = useMemo(() => {
    const raw = draftParticipants.reduce((sum, p) => sum + Number(p.split_percentage || 0), 0);
    return Math.round(raw * 100) / 100;
  }, [draftParticipants]);

  const isPctValid = Math.abs(totalPercentage - 100) <= 0.01 && draftParticipants.length > 0;

  const recomputeAmounts = (items: RoommateParticipant[]): RoommateParticipant[] => {
    const rawAmounts = items.map((p) => (totalRent * Number(p.split_percentage || 0)) / 100);
    const floored = rawAmounts.map((v) => Math.floor(v));
    let remainder = Math.round(totalRent - floored.reduce((a, b) => a + b, 0));
    const ordered = rawAmounts
      .map((val, idx) => ({ idx, frac: val - floored[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < ordered.length && remainder > 0; i++) {
      floored[ordered[i].idx] += 1;
      remainder -= 1;
    }
    return items.map((item, idx) => ({
      ...item,
      calculated_amount: Math.max(0, floored[idx] ?? 0),
    }));
  };

  const handleUpdateField = (
    participantId: string,
    field: 'name' | 'phone' | 'preferred_channel' | 'split_percentage',
    value: string | number
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setDraftParticipants((prev) => {
      const next = prev.map((p) => {
        if (p.id !== participantId) return p;
        if (field === 'split_percentage') {
          const parsed = Math.max(0, Math.min(100, Number(value) || 0));
          return { ...p, split_percentage: parsed };
        }
        return { ...p, [field]: value };
      });
      return field === 'split_percentage' ? recomputeAmounts(next) : next;
    });
    setIsDirty(true);
  };

  const handleSplitEvenly = () => {
    if (draftParticipants.length === 0) return;
    const count = draftParticipants.length;
    const base = Math.floor((10000 / count)) / 100;
    const updated = draftParticipants.map((p, idx) => {
      const pct =
        idx === count - 1
          ? Math.round((100 - base * (count - 1)) * 100) / 100
          : base;
      return { ...p, split_percentage: pct };
    });
    setDraftParticipants(recomputeAmounts(updated));
    setIsDirty(true);
    setErrorMsg(null);
  };

  const handleAddRoommate = () => {
    if (draftParticipants.length >= 6) {
      setErrorMsg('Maximum 6 roommates supported per shared lease split.');
      return;
    }
    const newMate: RoommateParticipant = {
      id: `rm_${Date.now()}`,
      name: '',
      phone: '',
      split_percentage: 0,
      calculated_amount: 0,
      preferred_channel: 'mpesa',
      linked_account_label: 'Safaricom M-Pesa',
      is_primary_tenant: false,
      share_status: 'NOT_REQUESTED',
    };
    setDraftParticipants((prev) => recomputeAmounts([...prev, newMate]));
    setIsDirty(true);
    setErrorMsg(null);
  };

  const handleRemoveRoommate = (participantId: string) => {
    if (draftParticipants.length <= 1) return;
    const target = draftParticipants.find((p) => p.id === participantId);
    if (target?.share_status === 'PAID') {
      setErrorMsg('Cannot remove a roommate whose share has already been paid.');
      return;
    }
    setDraftParticipants((prev) => recomputeAmounts(prev.filter((p) => p.id !== participantId)));
    setIsDirty(true);
  };

  const saveConfigToServer = async (): Promise<RoommateRentSplitGroup | null> => {
    if (!isPctValid) {
      setErrorMsg(`Split percentages must total 100% (currently ${totalPercentage}%).`);
      return null;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await authClient.authFetch('/api/tenant/rent-splits', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: tenantId,
          auto_remind_enabled: autoRemind,
          participants: draftParticipants,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.splitGroup) {
        throw new Error(data.error || 'Could not save split configuration.');
      }
      setGroup(data.splitGroup);
      setDraftParticipants(data.splitGroup.participants);
      setIsDirty(false);
      setStatusMsg('Split percentages and payment channels saved.');
      onToast?.('Roommate rent split updated.');
      return data.splitGroup;
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save split configuration.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleTriggerRequests = async (participantIds?: string[]) => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (isDirty) {
      const saved = await saveConfigToServer();
      if (!saved) return;
    } else if (!isPctValid) {
      setErrorMsg(`Split percentages must total 100% (currently ${totalPercentage}%).`);
      return;
    }

    setIsDispatching(true);
    try {
      const res = await authClient.authFetch('/api/tenant/rent-splits/trigger-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: tenantId,
          participantIds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.splitGroup) {
        throw new Error(data.error || 'Unable to trigger roommate payment requests.');
      }
      setGroup(data.splitGroup);
      setDraftParticipants(data.splitGroup.participants);
      setIsDirty(false);
      const msg = data.message || `Sent payment requests to ${data.dispatchedCount} roommate(s).`;
      setStatusMsg(msg);
      onToast?.(msg);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Dispatch failed.');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleConfirmSharePayment = async (
    participantId: string,
    action: 'AUTHORIZE' | 'FAIL' = 'AUTHORIZE'
  ) => {
    setBusyParticipantId(participantId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await authClient.authFetch(
        `/api/tenant/rent-splits/${encodeURIComponent(participantId)}/confirm-payment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenant_id: tenantId,
            action,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.splitGroup) {
        throw new Error(data.error || 'Could not confirm payment.');
      }
      setGroup(data.splitGroup);
      setDraftParticipants(data.splitGroup.participants);
      setStatusMsg(data.message);
      onToast?.(data.message);
      if (data.consolidatedSettled) {
        onConsolidatedSettled?.();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process payment confirmation.');
    } finally {
      setBusyParticipantId(null);
    }
  };

  const collectedAmount = group?.total_collected || 0;
  const collectedPct = totalRent > 0 ? Math.min(100, Math.round((collectedAmount / totalRent) * 100)) : 0;
  const unpaidCount = draftParticipants.filter((p) => p.share_status !== 'PAID').length;

  return (
    <section className="roomee-glass-card rounded-3xl p-4 sm:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/10">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <span>Roommate Rent Split</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {group?.property_title || 'Sunrise Apartments'} · {group?.unit_id || 'Unit A4'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSplitEvenly}
            disabled={isLoading || group?.consolidated_status === 'CONSOLIDATED_PAID'}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Split className="w-3.5 h-3.5" />
            <span>Split Evenly</span>
          </button>

          <button
            type="button"
            onClick={handleAddRoommate}
            disabled={isLoading || draftParticipants.length >= 6 || group?.consolidated_status === 'CONSOLIDATED_PAID'}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Roommate</span>
          </button>

          <button
            type="button"
            onClick={() => void loadSplitGroup()}
            aria-label="Refresh rent split"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800 text-xs">
        <div>
          <span className="text-slate-500 dark:text-slate-400 font-medium block">
            Monthly Rent
          </span>
          <strong className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 block">
            KSh {totalRent.toLocaleString()}
          </strong>
        </div>

        <div>
          <span className="text-slate-500 dark:text-slate-400 font-medium block">
            Collected
          </span>
          <strong className="text-xl font-bold text-teal-700 dark:text-teal-400 tabular-nums mt-0.5 block">
            KSh {collectedAmount.toLocaleString()} ({collectedPct}%)
          </strong>
        </div>

        <div>
          <span className="text-slate-500 dark:text-slate-400 font-medium block">
            Status
          </span>
          <div className="mt-1 flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-slate-100">
            {group?.consolidated_status === 'CONSOLIDATED_PAID' ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-emerald-700 dark:text-emerald-400">
                  Settled ({group.settled_to_landlord_ref})
                </span>
              </>
            ) : group?.consolidated_status === 'PARTIAL' ? (
              <>
                <Wallet className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="text-amber-700 dark:text-amber-400">
                  Partial · KSh {Math.max(0, totalRent - collectedAmount).toLocaleString()} left
                </span>
              </>
            ) : group?.consolidated_status === 'COLLECTING' ? (
              <>
                <Clock className="w-4 h-4 text-sky-600 shrink-0" />
                <span className="text-sky-700 dark:text-sky-400">Awaiting Approvals</span>
              </>
            ) : (
              <>
                <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Ready</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Visual Split Distribution Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>Allocation Breakdown</span>
          <span
            className={`font-mono font-bold tabular-nums ${
              isPctValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {totalPercentage}% Allocated · KSh{' '}
            {draftParticipants.reduce((s, p) => s + Number(p.calculated_amount || 0), 0).toLocaleString()}
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          {draftParticipants.map((p, idx) => (
            <div
              key={p.id}
              title={`${p.name || 'Roommate'}: ${p.split_percentage}% (KSh ${p.calculated_amount.toLocaleString()})`}
              className={`${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} h-full transition-all duration-200 border-r border-white/60 dark:border-slate-900/60 last:border-r-0`}
              style={{ width: `${Math.min(100, Math.max(0, p.split_percentage))}%` }}
            />
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-[11px] font-bold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Roommate Rows */}
      {isLoading ? (
        <div className="py-8 text-center text-xs text-slate-500">Loading roommate shares...</div>
      ) : (
        <div className="divide-y divide-slate-200/70 dark:divide-white/10 border border-slate-200/70 dark:border-white/10 rounded-2xl overflow-hidden">
          {draftParticipants.map((mate, idx) => {
            const isPaid = mate.share_status === 'PAID';
            const isRequested = mate.share_status === 'REQUEST_SENT' || mate.share_status === 'PROCESSING';
            const isFailed = mate.share_status === 'FAILED';
            const isBusy = busyParticipantId === mate.id;

            return (
              <div
                key={mate.id}
                className="p-3.5 sm:p-4 bg-white/55 dark:bg-white/[0.03] space-y-3"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs">
                  {/* Name */}
                  <div className="lg:col-span-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span
                        className={`w-2.5 h-2.5 rounded-xs shrink-0 ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                      />
                      <span>{mate.is_primary_tenant ? 'Primary Leaseholder' : `Roommate ${idx + 1}`}</span>
                    </div>
                    <input
                      type="text"
                      disabled={isPaid}
                      value={mate.name}
                      onChange={(e) => handleUpdateField(mate.id, 'name', e.target.value)}
                      placeholder="Full name"
                      className="roomee-glass-input w-full h-10 px-3 rounded-xl text-slate-900 dark:text-slate-100 font-semibold outline-none disabled:opacity-65"
                    />
                  </div>

                  {/* Mobile / Account Phone */}
                  <div className="lg:col-span-3 space-y-1">
                    <PhoneInput
                      id={`roommate-phone-${mate.id}`}
                      label="M-Pesa / Phone"
                      compact
                      disabled={isPaid}
                      showE164Preview={false}
                      defaultCountryIso="KE"
                      value={mate.phone}
                      onChange={(val) => handleUpdateField(mate.id, 'phone', val)}
                    />
                  </div>

                  {/* Channel */}
                  <div className="lg:col-span-2 space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Payment Channel
                    </label>
                    <select
                      disabled={isPaid}
                      value={mate.preferred_channel}
                      onChange={(e) =>
                        handleUpdateField(mate.id, 'preferred_channel', e.target.value as RoommatePaymentChannel)
                      }
                      className="roomee-glass-input w-full h-10 px-2.5 rounded-xl text-slate-900 dark:text-slate-100 font-medium outline-none disabled:opacity-65"
                    >
                      <option value="mpesa">M-Pesa STK</option>
                      <option value="paystack">Paystack Account</option>
                      <option value="dpopay">DPO Wallet</option>
                      <option value="bank_transfer">Bank Link</option>
                    </select>
                  </div>

                  {/* Percentage */}
                  <div className="lg:col-span-2 space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Split %
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        step={0.5}
                        disabled={isPaid}
                        value={mate.split_percentage}
                        onChange={(e) => handleUpdateField(mate.id, 'split_percentage', e.target.value)}
                        className="roomee-glass-input w-full h-10 pl-3 pr-7 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold tabular-nums outline-none disabled:opacity-65"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono">%</span>
                    </div>
                  </div>

                  {/* Calculated Amount & Remove */}
                  <div className="lg:col-span-2 flex items-end justify-between lg:justify-end gap-2">
                    <div className="lg:text-right">
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Share Due
                      </span>
                      <strong className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        KSh {mate.calculated_amount.toLocaleString()}
                      </strong>
                    </div>

                    {!isPaid && draftParticipants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRoommate(mate.id)}
                        aria-label={`Remove ${mate.name || 'roommate'}`}
                        className="w-9 h-9 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Status & Interactive Payment Dispatch Bar per Roommate */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
                    {mate.preferred_channel === 'mpesa' ? (
                      <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <CreditCard className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    )}
                    <span>{CHANNEL_LABELS[mate.preferred_channel]}</span>
                    <span aria-hidden="true">·</span>
                    {isPaid ? (
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        Paid {mate.payment_reference ? `(${mate.payment_reference})` : ''}
                      </span>
                    ) : isRequested ? (
                      <span className="font-semibold text-sky-700 dark:text-sky-400">
                        Prompt Dispatched {mate.payment_reference ? `· Ref ${mate.payment_reference}` : ''}
                      </span>
                    ) : isFailed ? (
                      <span className="font-semibold text-rose-700 dark:text-rose-400">
                        Prompt Declined — Ready to Retry
                      </span>
                    ) : (
                      <span>Awaiting Request Dispatch</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isPaid && (
                      <>
                        <button
                          type="button"
                          disabled={isDispatching || isSaving}
                          onClick={() => void handleTriggerRequests([mate.id])}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <Send className="w-3 h-3" />
                          <span>{isRequested || isFailed ? 'Resend Prompt' : 'Send Request'}</span>
                        </button>

                        {isRequested && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleConfirmSharePayment(mate.id, 'AUTHORIZE')}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {isBusy
                                ? 'Verifying...'
                                : mate.preferred_channel === 'mpesa'
                                ? 'Approve M-Pesa PIN'
                                : 'Confirm Account Debit'}
                            </span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={autoRemind}
            onChange={(e) => {
              setAutoRemind(e.target.checked);
              setIsDirty(true);
            }}
            className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span>Auto-remind 3 days before due date</span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSaving || !isDirty || !isPctValid}
            onClick={() => void saveConfigToServer()}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Split'}
          </button>

          <button
            type="button"
            disabled={isDispatching || isSaving || !isPctValid || unpaidCount === 0}
            onClick={() => void handleTriggerRequests()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {isDispatching
                ? 'Sending...'
                : unpaidCount === 0
                ? 'All Paid'
                : `Send Requests (${unpaidCount})`}
            </span>
          </button>
        </div>
      </div>

      {/* Recent Activity */}
      {group && group.activity_log.length > 0 && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
            Recent Activity
          </span>
          <div className="space-y-1.5 text-xs">
            {group.activity_log.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-slate-600 dark:text-slate-400"
              >
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">{item.actor}:</strong> {item.message}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                  {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
