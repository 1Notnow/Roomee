import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Bus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Droplets,
  Key,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
  Trash2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from './OfficialReceiptModal.tsx';
import { formatStampDate } from '../../utils/receiptPdfGenerator.ts';

export interface MoveInUtilityData {
  id: string;
  key: 'electricity' | 'water' | 'fibre_wifi' | 'smart_lock' | 'waste_recycling';
  label: string;
  provider: string;
  account_ref: string;
  meter_reading?: string;
  status: 'CONNECTED' | 'PENDING';
  auto_checked: boolean;
  checked_at?: string;
  notes?: string;
}

export interface NeighborhoodSpotData {
  id: string;
  category: 'GROCERY' | 'CLINIC' | 'TRANSIT' | 'SAFETY' | 'SERVICES';
  name: string;
  distance_walk: string;
  hours: string;
  contact?: string;
  note: string;
}

export interface MoveInConciergePayload {
  concierge: {
    id: string;
    tenant_id: string;
    lease_id: string;
    property_id: string;
    property_title: string;
    property_address: string;
    unit_id: string;
    move_in_date: string;
    utilities: MoveInUtilityItem[];
    neighborhood_guide: {
      area_name: string;
      caretaker_name: string;
      caretaker_phone: string;
      garbage_schedule: string;
      gate_policy: string;
      wifi_ready_note: string;
      spots: NeighborhoodSpotData[];
    };
    key_handover_completed: boolean;
    last_auto_sync_at: string;
    updated_at: string;
  };
  readinessSummary: {
    utilitiesConnected: number;
    utilitiesTotal: number;
    allUtilitiesConnected: boolean;
    firstMonthRentConfirmed: boolean;
    depositConfirmed: boolean;
    conditionReportStatus: string;
    conditionRoomsInspected: number;
    conditionTotalRooms: number;
  };
  financialConfirmation: {
    leaseId: string;
    leaseStatus: string;
    moveInDate: string;
    firstMonthRent: {
      expectedAmount: number;
      paidAmount: number;
      status: 'CONFIRMED' | 'PENDING';
      transactionRef: string | null;
      provider: string;
      providerRef: string | null;
      receiptNo: string;
      paidAt: string | null;
    };
    securityDeposit: {
      expectedAmount: number;
      paidAmount: number;
      status: 'CONFIRMED_ESCROW' | 'PENDING';
      transactionRef: string;
      provider: string;
      providerRef: string;
      receiptNo: string;
      paidAt: string | null;
      escrowHolder: string;
    };
  };
}

type MoveInUtilityItem = MoveInUtilityData;

interface MoveInConciergeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  propertyName?: string;
  unitNumber?: string;
  onOpenPayRent?: () => void;
  onOpenConditionReport?: () => void;
  onToast?: (message: string) => void;
  onStateSynced?: (payload: MoveInConciergePayload) => void;
}

type ConciergeTab = 'utilities' | 'payments' | 'neighborhood';
type GuideFilter = 'ALL' | 'GROCERY' | 'CLINIC' | 'TRANSIT' | 'SAFETY' | 'SERVICES';

const GUIDE_FILTERS: { id: GuideFilter; label: string }[] = [
  { id: 'ALL', label: 'All Essentials' },
  { id: 'GROCERY', label: 'Groceries' },
  { id: 'CLINIC', label: 'Clinics' },
  { id: 'TRANSIT', label: 'Transit' },
  { id: 'SAFETY', label: 'Safety' },
  { id: 'SERVICES', label: 'Services' },
];

function getUtilityIcon(key: MoveInUtilityData['key']) {
  switch (key) {
    case 'electricity':
      return <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    case 'water':
      return <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    case 'fibre_wifi':
      return <Wifi className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
    case 'smart_lock':
      return <Key className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    case 'waste_recycling':
      return <Trash2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />;
  }
}

function getSpotIcon(category: NeighborhoodSpotData['category']) {
  switch (category) {
    case 'GROCERY':
      return <ShoppingBag className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    case 'CLINIC':
      return <Stethoscope className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    case 'TRANSIT':
      return <Bus className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    case 'SAFETY':
      return <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
    case 'SERVICES':
      return <Building2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />;
  }
}

export const MoveInConciergeModal: React.FC<MoveInConciergeModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  propertyName = 'Sunrise Apartments',
  unitNumber = 'Unit A4',
  onOpenPayRent,
  onOpenConditionReport,
  onToast,
  onStateSynced,
}) => {
  const [activeTab, setActiveTab] = useState<ConciergeTab>('utilities');
  const [guideFilter, setGuideFilter] = useState<GuideFilter>('ALL');
  const [payload, setPayload] = useState<MoveInConciergePayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onStateSyncedRef = useRef(onStateSynced);
  onStateSyncedRef.current = onStateSynced;

  const loadConcierge = useCallback(
    async (autoCheck = true) => {
      setErrorMsg(null);
      try {
        const res = await authClient.authFetch(
          `/api/tenant/move-in-concierge?tenantId=${encodeURIComponent(tenantId)}&autoCheck=${autoCheck}`
        );
        const data = await res.json();
        if (data.success) {
          setPayload(data);
          onStateSyncedRef.current?.(data);
        } else {
          setErrorMsg(data.error || 'Could not load move-in concierge details.');
        }
      } catch {
        setErrorMsg('Network error loading move-in concierge.');
      } finally {
        setIsLoading(false);
      }
    },
    [tenantId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    void loadConcierge(true);
  }, [isOpen, loadConcierge]);

  const handleAutoCheckUtilities = async () => {
    setIsSyncing(true);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch('/api/tenant/move-in-concierge/auto-check-utilities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId }),
      });
      const data = await res.json();
      if (data.success) {
        setPayload(data);
        onStateSynced?.(data);
        onToast?.(data.message || 'Utilities automatically checked off.');
      } else {
        setErrorMsg(data.error || 'Failed to verify utilities.');
      }
    } catch {
      setErrorMsg('Network error running utility verification.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleUtility = async (utilityId: string) => {
    setIsSyncing(true);
    try {
      const res = await authClient.authFetch(
        `/api/tenant/move-in-concierge/utilities/${utilityId}/toggle`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setPayload(data);
        onStateSynced?.(data);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleReverifyPayments = async () => {
    setIsSyncing(true);
    try {
      const res = await authClient.authFetch('/api/tenant/move-in-concierge/reverify-payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId }),
      });
      const data = await res.json();
      if (data.success) {
        setPayload(data);
        onStateSynced?.(data);
        onToast?.(data.message || 'Rent and deposit transactions verified.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const filteredSpots = useMemo(() => {
    const spots = payload?.concierge?.neighborhood_guide?.spots || [];
    if (guideFilter === 'ALL') return spots;
    return spots.filter((s) => s.category === guideFilter);
  }, [payload, guideFilter]);

  if (!isOpen) return null;

  const summary = payload?.readinessSummary;
  const finance = payload?.financialConfirmation;
  const guide = payload?.concierge?.neighborhood_guide;
  const utilities = payload?.concierge?.utilities || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-in-concierge-title"
        className="w-full max-w-3xl roomee-glass-modal rounded-3xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="move-in-concierge-title"
              className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              Move-in Concierge
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {payload?.concierge?.property_title || propertyName} ·{' '}
              {payload?.concierge?.unit_id || unitNumber} · Move-in{' '}
              <span className="font-mono tabular-nums">
                {payload?.concierge?.move_in_date || '2026-11-01'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Move-in Concierge"
            className="w-10 h-10 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-200/50 dark:hover:bg-white/10 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Readiness Overview Strip */}
        {summary && (
          <div className="px-5 py-3 bg-white/40 dark:bg-[#0B1220]/40 border-b border-slate-200/75 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="flex items-center justify-between sm:justify-start sm:gap-2.5">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  summary.allUtilitiesConnected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600'
                }`}
              />
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Utilities Connected</span>
                <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {summary.utilitiesConnected}/{summary.utilitiesTotal} Active
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2.5">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  summary.firstMonthRentConfirmed && summary.depositConfirmed
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600'
                }`}
              />
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Rent &amp; Deposit</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {summary.firstMonthRentConfirmed && summary.depositConfirmed
                    ? 'Both Confirmed'
                    : 'Action Needed'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2.5">
              <ClipboardCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Condition Intake</span>
                <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {summary.conditionRoomsInspected}/{summary.conditionTotalRooms} Rooms
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Workflow Section Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('utilities')}
            className={`min-h-[40px] px-4 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'utilities'
                ? 'border-teal-600 text-teal-700 dark:text-teal-300 bg-teal-50/50 dark:bg-teal-950/20'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>1. Utility Connections</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`min-h-[40px] px-4 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'payments'
                ? 'border-teal-600 text-teal-700 dark:text-teal-300 bg-teal-50/50 dark:bg-teal-950/20'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>2. Rent &amp; Deposit Status</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('neighborhood')}
            className={`min-h-[40px] px-4 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeTab === 'neighborhood'
                ? 'border-teal-600 text-teal-700 dark:text-teal-300 bg-teal-50/50 dark:bg-teal-950/20'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>3. Neighborhood Guide</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {isLoading ? (
            <div className="space-y-3 py-4">
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            </div>
          ) : (
            <>
              {/* STEP 1: UTILITY CONNECTIONS AUTO CHECKOFF */}
              {activeTab === 'utilities' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Automated Utility Connection Verification
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Synced meter accounts and smart unit services checked off automatically at{' '}
                        <span className="font-mono tabular-nums">
                          {payload?.concierge?.last_auto_sync_at
                            ? new Date(payload.concierge.last_auto_sync_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'just now'}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => void handleAutoCheckUtilities()}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>Re-Run Auto Check</span>
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200/75 dark:divide-white/10 rounded-2xl border border-slate-200/80 dark:border-white/10 overflow-hidden bg-white/60 dark:bg-[#0B1220]/50">
                    {utilities.map((util) => {
                      const isConnected = util.status === 'CONNECTED';
                      return (
                        <div
                          key={util.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/40 dark:hover:bg-white/5 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                              {getUtilityIcon(util.key)}
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                  {util.label}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {util.provider} ·{' '}
                                  <span className="font-mono">{util.account_ref}</span>
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {util.meter_reading}
                                {util.notes ? ` · ${util.notes}` : ''}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isSyncing}
                            onClick={() => void handleToggleUtility(util.id)}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              isConnected
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {isConnected ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>{util.auto_checked ? 'Auto-Verified' : 'Connected'}</span>
                              </>
                            ) : (
                              <>
                                <Clock className="w-3.5 h-3.5" />
                                <span>Mark Connected</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2: FIRST-MONTH RENT & DEPOSIT CONFIRMATION */}
              {activeTab === 'payments' && finance && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        First-Month Rent &amp; Security Deposit Confirmation
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Verified directly against your Roomee lease ledger and M-Pesa escrow records.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() => void handleReverifyPayments()}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>Re-Verify Ledger</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* First-Month Rent Card */}
                    <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                            First-Month Rent
                          </span>
                          <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                            KSh {finance.firstMonthRent.expectedAmount.toLocaleString()}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold flex items-center gap-1 ${
                            finance.firstMonthRent.status === 'CONFIRMED'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {finance.firstMonthRent.status === 'CONFIRMED'
                              ? 'Confirmed'
                              : 'Pending'}
                          </span>
                        </span>
                      </div>

                      <div className="pt-2 border-t border-slate-200/75 dark:border-white/10 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Payment Rail</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {finance.firstMonthRent.provider.toUpperCase()}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Ledger Ref</span>
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {finance.firstMonthRent.transactionRef || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Receipt No</span>
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {finance.firstMonthRent.receiptNo}
                          </span>
                        </div>
                        {finance.firstMonthRent.paidAt && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400">Verified</span>
                            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {new Date(finance.firstMonthRent.paidAt).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>

                      {finance.firstMonthRent.status === 'CONFIRMED' && (
                        <>
                          <div className="pt-2 border-t border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              Verified Move-In Rent Receipt
                            </span>
                            <OfficialPaidStamp
                              status="PAID"
                              dateText={formatStampDate(finance.firstMonthRent.paidAt || new Date().toISOString())}
                              serial={finance.firstMonthRent.receiptNo || 'RENT'}
                              size="xs"
                            />
                          </div>
                          <ReceiptQrBadge
                            compact
                            identifier={finance.firstMonthRent.receiptNo || finance.firstMonthRent.transactionRef || ''}
                            label="Verify Move-In Rent"
                            className="mt-2"
                          />
                        </>
                      )}
                    </div>

                    {/* Security Deposit Card */}
                    <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                            Security Deposit (Escrow)
                          </span>
                          <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                            KSh {finance.securityDeposit.expectedAmount.toLocaleString()}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold flex items-center gap-1 ${
                            finance.securityDeposit.status === 'CONFIRMED_ESCROW'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>
                            {finance.securityDeposit.status === 'CONFIRMED_ESCROW'
                              ? 'Held in Escrow'
                              : 'Pending'}
                          </span>
                        </span>
                      </div>

                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Custodian</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {finance.securityDeposit.escrowHolder}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Transaction Ref</span>
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {finance.securityDeposit.transactionRef}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">M-Pesa Receipt</span>
                          <span className="font-mono text-slate-800 dark:text-slate-200">
                            {finance.securityDeposit.providerRef}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">Escrow Cert</span>
                          <span className="font-mono text-slate-700 dark:text-slate-300">
                            {finance.securityDeposit.receiptNo}
                          </span>
                        </div>
                      </div>

                      {finance.securityDeposit.status === 'CONFIRMED_ESCROW' && (
                        <>
                          <div className="pt-2 border-t border-slate-200/75 dark:border-white/10 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                              Verified Deposit Receipt
                            </span>
                            <OfficialPaidStamp
                              status="PAID"
                              dateText={formatStampDate(new Date().toISOString())}
                              serial={finance.securityDeposit.receiptNo || 'DEPOSIT'}
                              size="xs"
                            />
                          </div>
                          <ReceiptQrBadge
                            compact
                            identifier={finance.securityDeposit.receiptNo || finance.securityDeposit.transactionRef || ''}
                            label="Verify Security Deposit"
                            className="mt-2"
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {(finance.firstMonthRent.status !== 'CONFIRMED' ||
                    finance.securityDeposit.status !== 'CONFIRMED_ESCROW') &&
                    onOpenPayRent && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenPayRent();
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Complete Pending Move-in Payment
                        </button>
                      </div>
                    )}
                </div>
              )}

              {/* STEP 3: NEIGHBORHOOD MOVE-IN GUIDE */}
              {activeTab === 'neighborhood' && guide && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {guide.area_name} · Move-in Essentials
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-teal-600" />
                        <span>
                          Caretaker {guide.caretaker_name} ·{' '}
                          <span className="font-mono tabular-nums">{guide.caretaker_phone}</span>
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1 pt-1 border-t border-slate-200 dark:border-slate-800">
                      <div>
                        <strong className="text-slate-800 dark:text-slate-200">Waste Pickup:</strong>{' '}
                        {guide.garbage_schedule}
                      </div>
                      <div>
                        <strong className="text-slate-800 dark:text-slate-200">Gate Security:</strong>{' '}
                        {guide.gate_policy}
                      </div>
                      <div>
                        <strong className="text-slate-800 dark:text-slate-200">Fibre Riser:</strong>{' '}
                        {guide.wifi_ready_note}
                      </div>
                    </div>
                  </div>

                  {/* Category Filter Bar */}
                  <div className="flex flex-wrap gap-1.5">
                    {GUIDE_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setGuideFilter(f.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          guideFilter === f.id
                            ? 'bg-slate-900 dark:bg-teal-700 text-white'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Neighborhood Spots List */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredSpots.map((spot) => (
                      <div
                        key={spot.id}
                        className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-1.5"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100/80 dark:bg-white/10 flex items-center justify-center shrink-0">
                            {getSpotIcon(spot.category)}
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                              {spot.name}
                            </h4>
                            <div className="text-[11px] text-teal-700 dark:text-teal-400 font-medium mt-0.5">
                              {spot.distance_walk} · {spot.hours}
                            </div>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {spot.note}
                        </p>
                        {spot.contact && (
                          <div className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            Tel: {spot.contact}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {onOpenConditionReport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConditionReport();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>Open Unit Condition Checklist</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
