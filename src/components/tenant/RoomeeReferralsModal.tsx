import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Link2,
  Send,
  Share2,
  ShieldAlert,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';

export type TenantReferralStatus = 'INVITED' | 'TOUR_BOOKED' | 'MOVE_IN_VERIFIED';

export interface TenantReferralInviteItem {
  id: string;
  referrer_tenant_id: string;
  referral_code: string;
  referee_name: string;
  referee_phone: string;
  referee_email?: string;
  target_property_title: string;
  unit_assigned?: string;
  status: TenantReferralStatus;
  credit_amount: number;
  credit_applied: boolean;
  credit_ledger_id?: string;
  applied_invoice_id?: string;
  created_at: string;
  verified_at?: string;
}

export interface TenantRentDiscountCreditItem {
  id: string;
  tenant_id: string;
  referral_id: string;
  referee_name: string;
  amount: number;
  currency: 'KES';
  status: 'APPLIED_TO_INVOICE' | 'AVAILABLE_CREDIT';
  applied_invoice_id?: string;
  applied_invoice_number?: string;
  credit_reference: string;
  description: string;
  created_at: string;
}

export interface TenantReferralSummaryPayload {
  tenantId: string;
  referralCode: string;
  referralLink: string;
  rewardPerMoveIn: number;
  currency: string;
  verifiedMoveInsCount: number;
  pendingCount: number;
  totalEarnedCredits: number;
  appliedCreditTotal: number;
  availableCreditBalance: number;
  referrals: TenantReferralInviteItem[];
  creditLedger: TenantRentDiscountCreditItem[];
}

interface RoomeeReferralsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  propertyName?: string;
  onToast?: (msg: string) => void;
  onCreditApplied?: () => void;
}

interface ReferralDashboardPoint {
  key: 'referred' | 'pending' | 'earned';
  metric: string;
  countValue?: number;
  kesValue?: number;
  displayLabel: string;
  subtitle: string;
  colorLight: string;
  colorDark: string;
}

const formatKshCompact = (value: number): string => {
  if (!value) return '0';
  if (value >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(value);
};

const CustomReferralTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload: ReferralDashboardPoint }>;
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="min-w-[190px] rounded-xl roomee-glass-modal p-2.5 text-xs text-slate-800 dark:text-slate-100 space-y-1">
      <div className="font-bold text-slate-900 dark:text-slate-100">
        {item.metric}
      </div>
      <div className="text-sm font-mono font-bold tabular-nums text-teal-700 dark:text-teal-300">
        {item.displayLabel}
      </div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400">
        {item.subtitle}
      </div>
    </div>
  );
};

export const RoomeeReferralsModal: React.FC<RoomeeReferralsModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  propertyName = 'Sunrise Apartments',
  onToast,
  onCreditApplied,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'referrals' | 'invite' | 'ledger'>('referrals');
  const [summary, setSummary] = useState<TenantReferralSummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Invite friend form state
  const [refereeName, setRefereeName] = useState('');
  const [refereePhone, setRefereePhone] = useState('+2547');
  const [refereePhoneValid, setRefereePhoneValid] = useState(false);
  const [refereeEmail, setRefereeEmail] = useState('');
  const [targetProperty, setTargetProperty] = useState(propertyName);
  const [inviting, setInviting] = useState(false);

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch(
        `/api/tenant/referrals?tenantId=${encodeURIComponent(tenantId)}`
      );
      const data = await res.json();
      if (data.success) {
        setSummary(data);
      }
    } catch {
      // Handled gracefully with fallback UI
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    if (!isOpen) return;
    void loadReferrals();
  }, [isOpen, loadReferrals]);

  const metrics = useMemo(() => {
    const totalReferredTenants = summary?.referrals?.length ?? 0;
    const verifiedMoveInsCount = summary?.verifiedMoveInsCount ?? 0;
    const pendingCount =
      summary?.pendingCount ?? Math.max(0, totalReferredTenants - verifiedMoveInsCount);
    const rewardPerMoveIn = summary?.rewardPerMoveIn ?? 2500;
    const pendingCreditsKes = pendingCount * rewardPerMoveIn;
    const totalEarnedDiscountsKes =
      summary?.totalEarnedCredits ?? summary?.appliedCreditTotal ?? 0;

    const chartData: ReferralDashboardPoint[] = [
      {
        key: 'referred',
        metric: 'Total Referred',
        countValue: totalReferredTenants,
        displayLabel: `${totalReferredTenants} ${totalReferredTenants === 1 ? 'Tenant' : 'Tenants'}`,
        subtitle: `${verifiedMoveInsCount} verified move-in${verifiedMoveInsCount === 1 ? '' : 's'} · ${pendingCount} pending`,
        colorLight: '#0f766e',
        colorDark: '#14b8a6',
      },
      {
        key: 'pending',
        metric: 'Pending Credits',
        kesValue: pendingCreditsKes,
        displayLabel: `KSh ${pendingCreditsKes.toLocaleString()}`,
        subtitle: `${pendingCount} referral${pendingCount === 1 ? '' : 's'} awaiting move-in verification`,
        colorLight: '#d97706',
        colorDark: '#f59e0b',
      },
      {
        key: 'earned',
        metric: 'Earned Discounts',
        kesValue: totalEarnedDiscountsKes,
        displayLabel: `KSh ${totalEarnedDiscountsKes.toLocaleString()}`,
        subtitle: `Applied automatically to monthly rent`,
        colorLight: '#16a34a',
        colorDark: '#34d399',
      },
    ];

    const maxCountAxis = Math.max(4, totalReferredTenants + 1);
    const maxKesAxis = Math.max(
      rewardPerMoveIn * 2,
      Math.ceil(Math.max(pendingCreditsKes, totalEarnedDiscountsKes, 1000) * 1.2)
    );

    return {
      totalReferredTenants,
      verifiedMoveInsCount,
      pendingCount,
      rewardPerMoveIn,
      pendingCreditsKes,
      totalEarnedDiscountsKes,
      chartData,
      maxCountAxis,
      maxKesAxis,
    };
  }, [summary]);

  if (!isOpen) return null;

  const displayOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://roomee.co.ke';
  const referralCode = summary?.referralCode || 'ROOMEE-MK381';
  const referralLink =
    summary?.referralLink || `${displayOrigin}/?ref=${encodeURIComponent(referralCode)}`;

  const handleCopy = async (value: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'link') {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2000);
      }
      onToast?.(kind === 'link' ? 'Unique referral link copied.' : 'Referral code copied.');
    } catch {
      onToast?.('Copy not permitted by browser. Select and copy manually.');
    }
  };

  const handleShare = async () => {
    const shareText = `Find verified apartments on Roomee using my referral link (${referralLink}) and unlock KSh 2,500 move-in rent credit.`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Roomee Verified Rentals Invite',
          text: shareText,
          url: referralLink,
        });
        return;
      } catch {
        // Fallback to clipboard below
      }
    }
    void handleCopy(referralLink, 'link');
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!refereeName.trim() || !refereePhoneValid) {
      setErrorMsg('Enter your friend’s name and a valid Kenyan mobile number (+2547... or +2541...).');
      return;
    }

    setInviting(true);
    try {
      const res = await authClient.authFetch('/api/tenant/referrals/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          refereeName: refereeName.trim(),
          refereePhone: refereePhone.trim(),
          refereeEmail: refereeEmail.trim() || undefined,
          targetPropertyTitle: targetProperty.trim() || propertyName,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Unable to create referral invite.');
        return;
      }

      if (data.summary) setSummary(data.summary);
      setRefereeName('');
      setRefereePhone('+2547');
      setRefereeEmail('');
      setActiveTab('referrals');
      onToast?.(data.message);
    } catch {
      setErrorMsg('Network error sending referral invite.');
    } finally {
      setInviting(false);
    }
  };

  const handleVerifyMoveIn = async (referralId: string) => {
    setErrorMsg(null);
    setVerifyingId(referralId);
    try {
      const res = await authClient.authFetch(
        `/api/tenant/referrals/${encodeURIComponent(referralId)}/verify-move-in`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not verify referral move-in.');
        return;
      }

      if (data.summary) setSummary(data.summary);
      onToast?.(data.message);
      onCreditApplied?.();
    } catch {
      setErrorMsg('Network error verifying move-in credit.');
    } finally {
      setVerifyingId(null);
    }
  };

  const statusLabel = (s: TenantReferralStatus) => {
    if (s === 'MOVE_IN_VERIFIED') return 'Move-In Verified';
    if (s === 'TOUR_BOOKED') return 'Tour Booked';
    return 'Invited';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto roomee-glass-modal rounded-3xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/75 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Roomee Referrals
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Earn KSh 2,500 automatic rent discount credit per verified move-in
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unique Referral Link Box */}
        <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Your Unique Referral Link
            </span>
            <button
              type="button"
              onClick={() => void handleCopy(referralCode, 'code')}
              className="text-[11px] font-mono font-bold text-teal-700 dark:text-teal-300 hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>{referralCode}</span>
              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              type="text"
              readOnly
              value={referralLink}
              aria-label="Unique Roomee referral link"
              className="flex-1 min-w-0 h-10 px-3 rounded-xl roomee-glass-input text-xs font-mono select-all"
            />
            <button
              type="button"
              onClick={() => void handleCopy(referralLink, 'link')}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Referral Visual Dashboard & Bar Chart */}
        <section
          aria-label="Referral performance overview"
          className="p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Referral Performance
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {metrics.verifiedMoveInsCount} / {metrics.totalReferredTenants} verified · KSh {metrics.rewardPerMoveIn.toLocaleString()}/move-in
            </span>
          </div>

          {/* 3-Column Hairline KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 bg-white/75 dark:bg-[#101B2D]/70 rounded-xl border border-slate-200/80 dark:border-white/10 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-white/10">
            <div className="p-3 space-y-0.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total Referred Tenants
              </div>
              <div className="text-base font-bold text-teal-700 dark:text-teal-400 font-mono tabular-nums">
                {metrics.totalReferredTenants}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                {metrics.verifiedMoveInsCount} verified · {metrics.pendingCount} pending
              </div>
            </div>

            <div className="p-3 space-y-0.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Pending Credits
              </div>
              <div className="text-base font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                KSh {metrics.pendingCreditsKes.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                Unlocks on move-in check
              </div>
            </div>

            <div className="p-3 space-y-0.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Total Earned Discounts
              </div>
              <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                KSh {metrics.totalEarnedDiscountsKes.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                Applied to rent balance
              </div>
            </div>
          </div>

          {/* Dual-Axis Bar Chart */}
          {loading && !summary ? (
            <div className="h-[195px] w-full rounded-xl bg-slate-200/60 dark:bg-slate-800/50 animate-pulse" />
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-xs bg-[#0f766e] dark:bg-[#14b8a6] inline-block" />
                    <span>Referred Tenants (Left)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-xs bg-[#d97706] dark:bg-[#f59e0b] inline-block" />
                    <span>Pending Credits (KSh)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-xs bg-[#16a34a] dark:bg-[#34d399] inline-block" />
                    <span>Earned Discounts (KSh)</span>
                  </span>
                </div>
                <span className="font-mono tabular-nums">KES / Count</span>
              </div>

              <div className="h-[195px] w-full rounded-xl bg-white/75 dark:bg-[#101B2D]/70 border border-slate-200/80 dark:border-white/10 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.chartData}
                    margin={{ top: 22, right: 6, left: -12, bottom: 2 }}
                    barGap={-40}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDark ? '#1e293b' : '#e2e8f0'}
                    />
                    <XAxis
                      dataKey="metric"
                      tick={{ fill: isDark ? '#cbd5e1' : '#475569', fontSize: 11, fontWeight: 600 }}
                      axisLine={{ stroke: isDark ? '#334155' : '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="count"
                      allowDecimals={false}
                      domain={[0, metrics.maxCountAxis]}
                      tick={{ fill: isDark ? '#5eead4' : '#0f766e', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={34}
                    />
                    <YAxis
                      yAxisId="kes"
                      orientation="right"
                      domain={[0, metrics.maxKesAxis]}
                      tickFormatter={(v) => `KSh ${formatKshCompact(Number(v))}`}
                      tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={62}
                    />
                    <Tooltip
                      content={<CustomReferralTooltip />}
                      cursor={{
                        fill: isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,118,110,0.05)',
                      }}
                    />
                    <Bar
                      yAxisId="count"
                      dataKey="countValue"
                      name="Referred Tenants"
                      barSize={40}
                      radius={[6, 6, 0, 0]}
                    >
                      {metrics.chartData.map((entry) => (
                        <Cell
                          key={`cell-count-${entry.key}`}
                          fill={isDark ? entry.colorDark : entry.colorLight}
                        />
                      ))}
                      <LabelList
                        dataKey="countValue"
                        position="top"
                        formatter={(val: unknown) => {
                          if (val === undefined || val === null) return '';
                          const num = Number(val);
                          return num === 1 ? '1 tenant' : `${num} tenants`;
                        }}
                        style={{
                          fill: isDark ? '#5eead4' : '#0f766e',
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      />
                    </Bar>
                    <Bar
                      yAxisId="kes"
                      dataKey="kesValue"
                      name="Amount (KSh)"
                      barSize={40}
                      radius={[6, 6, 0, 0]}
                    >
                      {metrics.chartData.map((entry) => (
                        <Cell
                          key={`cell-kes-${entry.key}`}
                          fill={isDark ? entry.colorDark : entry.colorLight}
                        />
                      ))}
                      <LabelList
                        dataKey="kesValue"
                        position="top"
                        formatter={(val: unknown) =>
                          val === undefined || val === null
                            ? ''
                            : `KSh ${Number(val).toLocaleString()}`
                        }
                        style={{
                          fill: isDark ? '#e2e8f0' : '#334155',
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>

        {/* Segmented Navigation */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={() => setActiveTab('referrals')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors tabular-nums ${
              activeTab === 'referrals'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Tracked ({summary?.referrals?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('invite')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'invite'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Invite Friend
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors tabular-nums ${
              activeTab === 'ledger'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Credits ({summary?.creditLedger?.length || 0})
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* TAB 1: TRACKED REFERRALS */}
        {activeTab === 'referrals' && (
          <div className="space-y-2.5">
            {loading && !summary ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading referral pipeline...
              </div>
            ) : !summary?.referrals?.length ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <UserPlus className="w-6 h-6 mx-auto opacity-40 text-teal-600" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  No referrals sent yet
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('invite')}
                  className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
                >
                  Invite your first friend
                </button>
              </div>
            ) : (
              summary.referrals.map((ref) => {
                const verified = ref.status === 'MOVE_IN_VERIFIED';
                const busy = verifyingId === ref.id;
                return (
                  <div
                    key={ref.id}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {ref.referee_name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                          {ref.referee_phone} · {ref.target_property_title}
                          {ref.unit_assigned ? ` · ${ref.unit_assigned}` : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 flex items-center gap-1 ${
                          verified
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : ref.status === 'TOUR_BOOKED'
                            ? 'text-sky-700 dark:text-sky-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {verified && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {statusLabel(ref.status)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800">
                      <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {verified
                          ? `KSh ${ref.credit_amount.toLocaleString()} rent discount applied`
                          : `KSh ${ref.credit_amount.toLocaleString()} unlocked on move-in`}
                      </span>

                      {!verified && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleVerifyMoveIn(ref.id)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {busy ? 'Applying Credit...' : 'Verify Move-In & Credit'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: INVITE FRIEND */}
        {activeTab === 'invite' && (
          <form onSubmit={handleSendInvite} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Friend Full Name
              </label>
              <input
                type="text"
                required
                value={refereeName}
                onChange={(e) => setRefereeName(e.target.value)}
                placeholder="e.g. Brian Mwangi"
                className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
              />
            </div>

            <PhoneInput
              id="referral-invite-phone"
              label="Friend Mobile Phone"
              required
              compact
              defaultCountryIso="KE"
              value={refereePhone}
              onChange={(val, info) => {
                setRefereePhone(info.e164 || val);
                setRefereePhoneValid(info.valid);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Property
                </label>
                <input
                  type="text"
                  value={targetProperty}
                  onChange={(e) => setTargetProperty(e.target.value)}
                  placeholder="Sunrise Apartments"
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={refereeEmail}
                  onChange={(e) => setRefereeEmail(e.target.value)}
                  placeholder="friend@example.com"
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('referrals')}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={inviting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{inviting ? 'Sending Invite...' : 'Send Referral Invite'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: CREDIT LEDGER */}
        {activeTab === 'ledger' && (
          <div className="space-y-2.5">
            {!summary?.creditLedger?.length ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <Wallet className="w-6 h-6 mx-auto opacity-40 text-teal-600" />
                <p>No rent discount credits applied yet.</p>
              </div>
            ) : (
              summary.creditLedger.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {entry.credit_reference}
                    </span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      - KSh {entry.amount.toLocaleString()} Rent
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {entry.description}
                  </p>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    <span>Referee: {entry.referee_name}</span>
                    <span>
                      {entry.applied_invoice_number
                        ? `Applied: ${entry.applied_invoice_number}`
                        : 'Available for next invoice'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
