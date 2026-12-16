import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Palette,
  Percent,
  Mail,
  MessageSquare,
  SlidersHorizontal,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  Save,
  ExternalLink,
  History,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../../services/authClient.ts';
import {
  DEFAULT_PLATFORM_BRAND,
  isSafeLogoUrl,
  PlatformBrandState,
  usePlatformSettings,
} from '../../../context/PlatformSettingsContext.tsx';
import { AdminControlCenterStore } from '../../../data/adminControlCenterDb.ts';
import { AdminSmtpPanel } from '../AdminSmtpPanel.tsx';
import { AdminResendPanel } from '../AdminResendPanel.tsx';
import { AdminTalksasaSmsPanel } from '../AdminTalksasaSmsPanel.tsx';
import { AdminSmsManagerPanel } from '../AdminSmsManagerPanel.tsx';
import { SettingsActivityLogPanel } from './SettingsActivityLogPanel.tsx';

export type SuperAdminSettingsTab =
  | 'brand'
  | 'commissions'
  | 'smtp'
  | 'sms'
  | 'operations'
  | 'activity';

interface OperationsDraft {
  reservationHoldFeeKes: number;
  reservationHoldMinutes: number;
  instantViewingFeeKes: number;
  hostDispatchRadiusKm: number;
  defaultDepositMonths: number;
  lateRentPenaltyPercent: number;
  platformVatPercent: number;
  escrowReleaseHours: number;
  viewingPinTtlMinutes: number;
  defaultCurrency: 'KES' | 'USD' | 'UGX' | 'TZS';
  requireLandlordKycBeforePublish: boolean;
  autoApproveVerifiedListings: boolean;
  allowGuestBrowsing: boolean;
  maintenanceMode: boolean;
  maintenanceBannerText: string;
}

interface CommissionRuleItem {
  id: string;
  category: string;
  ruleName: string;
  calculationMethod: string;
  percentage: number;
  flatFee: number;
  currency: string;
  commissionPayer: string;
  beneficiaryType: string;
  isActive: boolean;
  version: number;
  updatedAt: string;
  updatedBy: string;
}

interface SettingsAuditItem {
  id: string;
  section: string;
  changedKeys: string[];
  summary: string;
  reason: string;
  updatedBy: string;
  updatedAt: string;
}

interface SuperAdminSettingsViewProps {
  adminUser?: AuthSessionUser | null;
  initialTab?: SuperAdminSettingsTab;
  onToast: (msg: string) => void;
  onOpenEmailTemplates?: () => void;
  onOpenPaymentGateways?: () => void;
  onOpenKycPolicy?: () => void;
}

const BRAND_COLOR_PRESETS = [
  { label: 'Emerald Slate', primary: '#0F766E', accent: '#14B8A6' },
  { label: 'Cobalt Navy', primary: '#1D4ED8', accent: '#38BDF8' },
  { label: 'Forest Olive', primary: '#15803D', accent: '#22C55E' },
  { label: 'Indigo Plum', primary: '#4338CA', accent: '#818CF8' },
  { label: 'Terracotta Amber', primary: '#B45309', accent: '#F59E0B' },
];

export const SuperAdminSettingsView: React.FC<SuperAdminSettingsViewProps> = ({
  adminUser,
  initialTab = 'brand',
  onToast,
  onOpenEmailTemplates,
  onOpenPaymentGateways,
  onOpenKycPolicy,
}) => {
  const { applyPublicSnapshot, refreshBranding } = usePlatformSettings();
  const effectiveUser = adminUser || authClient.getStoredUser();
  const isSuperAdmin = !effectiveUser?.role || effectiveUser.role === 'SUPER_ADMIN';

  const [activeTab, setActiveTab] = useState<SuperAdminSettingsTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Brand draft state
  const [brandDraft, setBrandDraft] = useState<PlatformBrandState>(DEFAULT_PLATFORM_BRAND);
  const [brandReason, setBrandReason] = useState('Brand identity & visual customization');
  const [savingBrand, setSavingBrand] = useState(false);
  const [previewLogoFailed, setPreviewLogoFailed] = useState(false);

  // Commission percentage editor state
  const [commissionRules, setCommissionRules] = useState<CommissionRuleItem[]>([]);
  const [commissionDrafts, setCommissionDrafts] = useState<
    Record<string, { percentage: number; flatFee: number; isActive: boolean }>
  >({});
  const [commissionReason, setCommissionReason] = useState(
    'Super Admin commission percentage review'
  );
  const [sampleAmountKes, setSampleAmountKes] = useState<number>(25000);
  const [savingCommissions, setSavingCommissions] = useState(false);

  // Operational & escrow rules state
  const [opsDraft, setOpsDraft] = useState<OperationsDraft>({
    reservationHoldFeeKes: 1500,
    reservationHoldMinutes: 45,
    instantViewingFeeKes: 300,
    hostDispatchRadiusKm: 4.5,
    defaultDepositMonths: 1,
    lateRentPenaltyPercent: 5,
    platformVatPercent: 16,
    escrowReleaseHours: 24,
    viewingPinTtlMinutes: 30,
    defaultCurrency: 'KES',
    requireLandlordKycBeforePublish: true,
    autoApproveVerifiedListings: false,
    allowGuestBrowsing: true,
    maintenanceMode: false,
    maintenanceBannerText:
      'Scheduled platform maintenance is in progress. New bookings may take a few extra seconds.',
  });
  const [opsReason, setOpsReason] = useState('Operational thresholds & escrow policy update');
  const [savingOps, setSavingOps] = useState(false);

  const [auditLog, setAuditLog] = useState<SettingsAuditItem[]>([]);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);

  const bumpActivityRefresh = useCallback(() => {
    setActivityRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    setPreviewLogoFailed(false);
  }, [brandDraft.logoUrl]);

  const hydrateCommissionDrafts = useCallback((rules: CommissionRuleItem[]) => {
    setCommissionRules(rules);
    const map: Record<string, { percentage: number; flatFee: number; isActive: boolean }> = {};
    for (const r of rules) {
      map[r.id] = {
        percentage: Number(r.percentage ?? 0),
        flatFee: Number(r.flatFee ?? 0),
        isActive: Boolean(r.isActive),
      };
    }
    setCommissionDrafts(map);
  }, []);

  const loadAllSettings = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      setAccessError(
        'Platform, Brand, and Global System Settings can only be modified by a Super Admin account.'
      );
      return;
    }

    setLoading(true);
    setAccessError(null);
    try {
      const res = await authClient.authFetch('/api/admin/platform-settings');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setAccessError(
          data?.error || 'Sign in with Super Admin credentials to manage platform settings.'
        );
        return;
      }
      if (data.brand) setBrandDraft(data.brand);
      if (data.operations) setOpsDraft(data.operations);
      if (Array.isArray(data.commissionRules)) hydrateCommissionDrafts(data.commissionRules);
      if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
    } catch {
      setAccessError('Unable to load platform settings from server.');
    } finally {
      setLoading(false);
    }
  }, [hydrateCommissionDrafts, isSuperAdmin]);

  useEffect(() => {
    void loadAllSettings();
  }, [loadAllSettings]);

  const dirtyCommissionCount = useMemo(() => {
    return commissionRules.filter((rule) => {
      const draft = commissionDrafts[rule.id];
      if (!draft) return false;
      return (
        Number(draft.percentage) !== Number(rule.percentage) ||
        Number(draft.flatFee) !== Number(rule.flatFee) ||
        Boolean(draft.isActive) !== Boolean(rule.isActive)
      );
    }).length;
  }, [commissionDrafts, commissionRules]);

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingBrand(true);
    try {
      const res = await authClient.authFetch('/api/admin/platform-settings/brand', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...brandDraft,
          reason: brandReason.trim() || 'Super Admin brand customization',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'error', message: data?.error || 'Could not save brand settings.' });
        return;
      }
      if (data.brand) setBrandDraft(data.brand);
      if (data.publicSnapshot) applyPublicSnapshot(data.publicSnapshot);
      else void refreshBranding();
      if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
      bumpActivityRefresh();
      setFeedback({ type: 'success', message: 'Brand identity updated across the platform.' });
      onToast(`${data.brand?.platformName || 'Platform'} brand customization applied.`);
    } catch {
      setFeedback({ type: 'error', message: 'Network error updating brand settings.' });
    } finally {
      setSavingBrand(false);
    }
  };

  const handleSaveCommissions = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingCommissions(true);
    try {
      const updates = commissionRules.map((rule) => {
        const draft = commissionDrafts[rule.id] || {
          percentage: rule.percentage,
          flatFee: rule.flatFee,
          isActive: rule.isActive,
        };
        return {
          ruleId: rule.id,
          percentage: Number(draft.percentage),
          flatFee: Number(draft.flatFee),
          isActive: Boolean(draft.isActive),
        };
      });

      const res = await authClient.authFetch('/api/admin/platform-settings/commissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates,
          reason: commissionReason.trim() || 'Super Admin commission percentage update',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not update commission percentages.',
        });
        return;
      }
      if (Array.isArray(data.rules)) hydrateCommissionDrafts(data.rules);
      if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
      bumpActivityRefresh();
      setFeedback({
        type: 'success',
        message: data.message || 'Commission percentages updated.',
      });
      onToast(data.message || 'Commission percentages saved.');
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving commission percentages.' });
    } finally {
      setSavingCommissions(false);
    }
  };

  const handleSaveOperations = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingOps(true);
    try {
      const res = await authClient.authFetch('/api/admin/platform-settings/operations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...opsDraft,
          reason: opsReason.trim() || 'Super Admin operational rules update',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not save operational parameters.',
        });
        return;
      }
      if (data.operations) {
        setOpsDraft(data.operations);
        AdminControlCenterStore.updateSettings({
          instantViewingFee: Number(data.operations.instantViewingFeeKes ?? 300),
          holdingDepositDefault: Number(data.operations.reservationHoldFeeKes ?? 1500),
          reservationGraceHours: Number(data.operations.escrowReleaseHours ?? 24),
          hostDispatchRadiusKm: Number(data.operations.hostDispatchRadiusKm ?? 4.5),
        });
      }
      if (data.publicSnapshot) applyPublicSnapshot(data.publicSnapshot);
      else void refreshBranding();
      if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
      bumpActivityRefresh();
      setFeedback({
        type: 'success',
        message: 'Platform fees, escrow timers, and compliance toggles saved.',
      });
      onToast('Platform operating rules saved.');
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving operational settings.' });
    } finally {
      setSavingOps(false);
    }
  };

  const handleResetScope = async (scope: 'brand' | 'operations') => {
    setFeedback(null);
    try {
      const res = await authClient.authFetch('/api/admin/platform-settings/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'error', message: data?.error || 'Could not restore defaults.' });
        return;
      }
      if (data.brand) setBrandDraft(data.brand);
      if (data.operations) setOpsDraft(data.operations);
      if (data.publicSnapshot) applyPublicSnapshot(data.publicSnapshot);
      if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
      bumpActivityRefresh();
      setFeedback({
        type: 'success',
        message: `Restored ${scope} settings to platform defaults.`,
      });
      onToast(`Restored ${scope} defaults.`);
    } catch {
      setFeedback({ type: 'error', message: 'Network error resetting settings.' });
    }
  };

  if (accessError) {
    return (
      <div className="max-w-2xl roomee-glass-panel border-amber-500/30 rounded-2xl p-6 space-y-3 text-xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Super Admin Access Required
            </h2>
            <p className="text-slate-600 dark:text-[#94A3B8] leading-relaxed">{accessError}</p>
            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Current role: <span className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">{effectiveUser?.role || 'GUEST'}</span> · Sign in as Super Admin to customize brand identity, SMTP, SMS gateways, commission percentages, and escrow rules.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Top Workspace Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white border border-white/15 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 relative z-10">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-300">
            <span className="inline-flex items-center gap-1 font-semibold text-[#14B8A6]">
              <ShieldCheck className="w-3.5 h-3.5" />
              SUPER_ADMIN
            </span>
            <span aria-hidden="true">·</span>
            <span>{brandDraft.platformName} Platform Configuration</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setActiveTab('activity');
              }}
              className="tabular-nums text-[#14B8A6] hover:underline cursor-pointer"
            >
              {auditLog.length} Logged Revisions
            </button>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Platform Settings &amp; Customization
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            Configure white-label branding, commission percentages, SMTP outbound email, TalkSasa SMS gateway, and escrow policies from one hub.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 relative z-10">
          {onOpenPaymentGateways && (
            <button
              type="button"
              onClick={onOpenPaymentGateways}
              className="min-h-10 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Payment Gateways</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAllSettings()}
            disabled={loading}
            className="min-h-10 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#14B8A6]/40 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync State</span>
          </button>
        </div>
      </div>

      {/* Section Tab Switcher */}
      <div
        role="tablist"
        aria-label="Super Admin Platform Configuration Sections"
        className="roomee-glass-panel rounded-2xl p-2 flex gap-2 overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'brand', label: 'Brand & White-Label', icon: Palette },
            { id: 'commissions', label: 'Commission Percentages', icon: Percent },
            { id: 'smtp', label: 'Email, Resend & SMTP', icon: Mail },
            { id: 'sms', label: 'SMS Gateway & Alerts', icon: MessageSquare },
            { id: 'operations', label: 'Fees, Escrow & Rules', icon: SlidersHorizontal },
            { id: 'activity', label: 'Activity Log', icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => {
                setFeedback(null);
                setActiveTab(tab.id);
              }}
              className={`min-h-10 px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm'
                  : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-[#94A3B8] border-slate-200/70 dark:border-white/10 hover:bg-white/90 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.id === 'commissions' && dirtyCommissionCount > 0 && (
                <span className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-bold">
                  {dirtyCommissionCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border backdrop-blur-md flex items-start gap-2.5 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <span className="font-medium">{feedback.message}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: BRAND & WHITE-LABEL CUSTOMIZATION                             */}
      {/* ==================================================================== */}
      {activeTab === 'brand' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSaveBrand}
            className="lg:col-span-2 roomee-glass-panel rounded-2xl p-5 space-y-4 text-xs"
          >
            <div className="border-b border-slate-200/60 dark:border-white/10 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Brand Identity &amp; White-Label Controls
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Customize the platform name, primary accent colors, logo mark, support contacts, and document footer across every portal.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="brand-platform-name"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Platform / Brand Name
                </label>
                <input
                  id="brand-platform-name"
                  type="text"
                  required
                  maxLength={40}
                  value={brandDraft.platformName}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({ ...prev, platformName: e.target.value }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="brand-region-label"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Market / Region Label
                </label>
                <input
                  id="brand-region-label"
                  type="text"
                  required
                  maxLength={60}
                  value={brandDraft.regionLabel}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({ ...prev, regionLabel: e.target.value }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="brand-tagline"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Platform Tagline (Page Title &amp; Portals)
                </label>
                <input
                  id="brand-tagline"
                  type="text"
                  required
                  maxLength={140}
                  value={brandDraft.tagline}
                  onChange={(e) => setBrandDraft((prev) => ({ ...prev, tagline: e.target.value }))}
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="brand-support-email"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Support Email Address
                </label>
                <input
                  id="brand-support-email"
                  type="email"
                  required
                  value={brandDraft.supportEmail}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({ ...prev, supportEmail: e.target.value }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="brand-support-phone"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Support / Safety Helpline Phone
                </label>
                <input
                  id="brand-support-phone"
                  type="text"
                  required
                  value={brandDraft.supportPhone}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({ ...prev, supportPhone: e.target.value }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="brand-primary-color"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Primary Brand Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    aria-label="Primary Brand Color Swatch"
                    type="color"
                    value={brandDraft.primaryColor}
                    onChange={(e) =>
                      setBrandDraft((prev) => ({
                        ...prev,
                        primaryColor: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-10 h-10 rounded-xl border border-slate-200/70 dark:border-white/15 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    id="brand-primary-color"
                    type="text"
                    maxLength={7}
                    value={brandDraft.primaryColor}
                    onChange={(e) =>
                      setBrandDraft((prev) => ({
                        ...prev,
                        primaryColor: e.target.value.toUpperCase(),
                      }))
                    }
                    className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="brand-accent-color"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Accent Highlight Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    aria-label="Accent Highlight Color Swatch"
                    type="color"
                    value={brandDraft.accentColor}
                    onChange={(e) =>
                      setBrandDraft((prev) => ({
                        ...prev,
                        accentColor: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-10 h-10 rounded-xl border border-slate-200/70 dark:border-white/15 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    id="brand-accent-color"
                    type="text"
                    maxLength={7}
                    value={brandDraft.accentColor}
                    onChange={(e) =>
                      setBrandDraft((prev) => ({
                        ...prev,
                        accentColor: e.target.value.toUpperCase(),
                      }))
                    }
                    className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC]"
                  />
                </div>
              </div>

              {/* Quick Theme Presets */}
              <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                  Color Presets:
                </span>
                {BRAND_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setBrandDraft((prev) => ({
                        ...prev,
                        primaryColor: preset.primary,
                        accentColor: preset.accent,
                      }))
                    }
                    className="roomee-glass-card px-2.5 py-1.5 rounded-xl hover:border-[#14B8A6]/40 text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: preset.primary }}
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="brand-logo-url"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Custom Logo Image URL (Optional — Leave blank for default icon mark)
                </label>
                <input
                  id="brand-logo-url"
                  type="text"
                  value={brandDraft.logoUrl}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({ ...prev, logoUrl: e.target.value }))
                  }
                  placeholder="https://cdn.example.com/logo.png or /assets/logo.png"
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="brand-receipt-footer"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Receipt &amp; Lease Attribution Footer
                </label>
                <input
                  id="brand-receipt-footer"
                  type="text"
                  maxLength={140}
                  value={brandDraft.receiptFooterText}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({ ...prev, receiptFooterText: e.target.value }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="brand-audit-reason"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Change Audit Note
                </label>
                <input
                  id="brand-audit-reason"
                  type="text"
                  maxLength={180}
                  value={brandReason}
                  onChange={(e) => setBrandReason(e.target.value)}
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/60 dark:border-white/10">
              <button
                type="button"
                onClick={() => void handleResetScope('brand')}
                className="roomee-glass-card min-h-10 px-3.5 py-2 rounded-xl hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-[#F8FAFC] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Brand Defaults</span>
              </button>

              <button
                type="submit"
                disabled={savingBrand}
                className="min-h-10 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingBrand ? 'Applying...' : 'Save Brand Identity'}</span>
              </button>
            </div>
          </form>

          {/* Live Brand Preview */}
          <div className="roomee-glass-panel rounded-2xl p-5 space-y-4 text-xs h-fit">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                Live Brand Preview
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Updates navigation headers, sign-in screens, and receipt footers immediately upon save.
              </p>
            </div>

            {/* Dark Navigation Preview */}
            <div className="rounded-xl bg-[#0B1220] p-3.5 border border-white/15 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-xl text-white flex items-center justify-center font-bold overflow-hidden shrink-0"
                  style={{ backgroundColor: brandDraft.primaryColor || '#0F766E' }}
                >
                  {!previewLogoFailed && isSafeLogoUrl(brandDraft.logoUrl) ? (
                    <img
                      src={brandDraft.logoUrl}
                      alt={brandDraft.platformName}
                      className="w-full h-full object-cover"
                      onError={() => setPreviewLogoFailed(true)}
                    />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                      <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z" />
                    </svg>
                  )}
                </div>
                <span className="text-base font-bold text-white tracking-tight truncate">
                  {brandDraft.platformName || 'Roomee'}
                  <span style={{ color: brandDraft.accentColor || '#14B8A6' }}>.</span>
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 shrink-0">Dark Header</span>
            </div>

            {/* Light Surface Preview */}
            <div className="rounded-xl bg-white/95 p-3.5 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{brandDraft.platformName || 'Roomee'}</span>
                <span
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white"
                  style={{ backgroundColor: brandDraft.primaryColor || '#0F766E' }}
                >
                  Primary CTA
                </span>
              </div>
              <p className="text-[11px] text-slate-600">{brandDraft.tagline}</p>
              <div className="pt-2 border-t border-slate-200 text-[10px] font-mono text-slate-500 space-y-0.5">
                <div>
                  Support: {brandDraft.supportEmail} · {brandDraft.supportPhone}
                </div>
                <div>{brandDraft.receiptFooterText}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: COMMISSION PERCENTAGES                                        */}
      {/* ==================================================================== */}
      {activeTab === 'commissions' && (
        <form
          onSubmit={handleSaveCommissions}
          className="roomee-glass-panel rounded-2xl p-5 space-y-4 text-xs"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/60 dark:border-white/10 pb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Platform Commission Percentages &amp; Flat Fees
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Changes increment rule version numbers for future bookings &amp; rent settlements while keeping past transaction snapshots immutable.
              </p>
            </div>

            {/* Sample Split Simulator Input */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label
                htmlFor="commission-sim-amount"
                className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8]"
              >
                Preview Gross ({opsDraft.defaultCurrency}):
              </label>
              <input
                id="commission-sim-amount"
                type="number"
                min={100}
                step={500}
                value={sampleAmountKes}
                onChange={(e) => setSampleAmountKes(Math.max(0, Number(e.target.value) || 0))}
                className="roomee-glass-input w-28 min-h-9 px-2.5 py-1.5 rounded-xl font-mono tabular-nums text-right text-slate-900 dark:text-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="overflow-x-auto roomee-glass-card rounded-2xl">
            <table className="w-full min-w-[760px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900/5 dark:bg-white/[0.04] border-b border-slate-200/60 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                  <th className="py-2.5 px-3.5">Rule &amp; Category</th>
                  <th className="py-2.5 px-3.5">Payer → Beneficiary</th>
                  <th className="py-2.5 px-3.5">Method</th>
                  <th className="py-2.5 px-3.5 text-right">Commission (%)</th>
                  <th className="py-2.5 px-3.5 text-right">Flat Fee</th>
                  <th className="py-2.5 px-3.5 text-right">
                    Sample Split ({sampleAmountKes.toLocaleString()})
                  </th>
                  <th className="py-2.5 px-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {commissionRules.map((rule) => {
                  const draft = commissionDrafts[rule.id] || {
                    percentage: rule.percentage,
                    flatFee: rule.flatFee,
                    isActive: rule.isActive,
                  };
                  const isExempt = rule.calculationMethod === 'EXEMPT';
                  const previewCommission = isExempt || !draft.isActive
                    ? 0
                    : Math.round((sampleAmountKes * draft.percentage) / 100 + draft.flatFee);
                  const previewNet = Math.max(0, sampleAmountKes - previewCommission);

                  return (
                    <tr
                      key={rule.id}
                      className="hover:bg-white/60 dark:hover:bg-white/[0.04] transition-colors"
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          {rule.ruleName}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 dark:text-[#94A3B8]">
                          {rule.category} · v{rule.version}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[11px] whitespace-nowrap">
                        {rule.commissionPayer} → {rule.beneficiaryType}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[11px] whitespace-nowrap">
                        {rule.calculationMethod}
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.1}
                          disabled={isExempt}
                          aria-label={`${rule.ruleName} percentage`}
                          value={draft.percentage}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            setCommissionDrafts((prev) => ({
                              ...prev,
                              [rule.id]: { ...draft, percentage: val },
                            }));
                          }}
                          className="roomee-glass-input w-20 min-h-9 px-2 py-1 rounded-lg font-mono tabular-nums text-right text-slate-900 dark:text-[#F8FAFC] disabled:opacity-50"
                        />
                      </td>
                      <td className="py-2.5 px-3.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          step={10}
                          disabled={isExempt}
                          aria-label={`${rule.ruleName} flat fee`}
                          value={draft.flatFee}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setCommissionDrafts((prev) => ({
                              ...prev,
                              [rule.id]: { ...draft, flatFee: val },
                            }));
                          }}
                          className="roomee-glass-input w-24 min-h-9 px-2 py-1 rounded-lg font-mono tabular-nums text-right text-slate-900 dark:text-[#F8FAFC] disabled:opacity-50"
                        />
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-[#0F766E] dark:text-[#14B8A6] font-semibold">
                          Fee: {rule.currency} {previewCommission.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-[#94A3B8]">
                          Net: {rule.currency} {previewNet.toLocaleString()}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setCommissionDrafts((prev) => ({
                              ...prev,
                              [rule.id]: { ...draft, isActive: !draft.isActive },
                            }))
                          }
                          className={`min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            draft.isActive
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-[#94A3B8]'
                          }`}
                        >
                          {draft.isActive ? 'Active' : 'Paused'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <input
              type="text"
              aria-label="Commission Change Reason"
              value={commissionReason}
              onChange={(e) => setCommissionReason(e.target.value)}
              placeholder="Audit reason for commission percentage update"
              className="roomee-glass-input flex-1 min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => hydrateCommissionDrafts(commissionRules)}
                disabled={dirtyCommissionCount === 0}
                className="roomee-glass-card min-h-10 px-3.5 py-2 rounded-xl hover:bg-white/90 dark:hover:bg-white/10 disabled:opacity-40 text-slate-700 dark:text-[#F8FAFC] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Discard Edits
              </button>
              <button
                type="submit"
                disabled={savingCommissions}
                className="min-h-10 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingCommissions ? 'Saving...' : 'Save Commission Percentages'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: SMTP & OUTBOUND EMAIL                                         */}
      {/* ==================================================================== */}
      {activeTab === 'smtp' && (
        <div className="space-y-4">
          {onOpenEmailTemplates && (
            <div className="roomee-glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Transactional Email Templates
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Edit subject lines, HTML markup, and placeholders for Welcome, Password Reset, Payment Receipts, and Viewing alerts.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenEmailTemplates}
                className="min-h-10 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
              >
                <span>Open Email Template Editor</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <AdminResendPanel
            onToast={onToast}
            onConfigChanged={() => {
              bumpActivityRefresh();
              void loadAllSettings();
            }}
          />

          <AdminSmtpPanel
            onToast={onToast}
            onConfigChanged={() => {
              bumpActivityRefresh();
              void loadAllSettings();
            }}
          />
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: SMS GATEWAY & ALERT RULES                                     */}
      {/* ==================================================================== */}
      {activeTab === 'sms' && (
        <div className="space-y-5">
          <AdminTalksasaSmsPanel
            onToast={onToast}
            onConfigChanged={() => {
              bumpActivityRefresh();
              void loadAllSettings();
            }}
          />
          <AdminSmsManagerPanel
            onToast={onToast}
            onConfigChanged={() => {
              bumpActivityRefresh();
              void loadAllSettings();
            }}
          />
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: FEES, ESCROW, KYC & MAINTENANCE RULES                         */}
      {/* ==================================================================== */}
      {activeTab === 'operations' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveOperations}
            className="roomee-glass-panel rounded-2xl p-5 space-y-5 text-xs"
          >
            <div className="border-b border-slate-200/60 dark:border-white/10 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                Financial Parameters, Escrow Windows &amp; Compliance Policies
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Configure holding deposit fees, tour PIN windows, tax/penalty rates, KYC publishing gates, and emergency maintenance mode.
              </p>
            </div>

            {/* Numeric Financial & Operations Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label
                  htmlFor="ops-currency"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Default Platform Currency
                </label>
                <select
                  id="ops-currency"
                  value={opsDraft.defaultCurrency}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      defaultCurrency: e.target.value as OperationsDraft['defaultCurrency'],
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC]"
                >
                  <option value="KES">KES — Kenyan Shilling</option>
                  <option value="USD">USD — US Dollar</option>
                  <option value="UGX">UGX — Ugandan Shilling</option>
                  <option value="TZS">TZS — Tanzanian Shilling</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ops-hold-fee"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Reservation Hold Fee ({opsDraft.defaultCurrency})
                </label>
                <input
                  id="ops-hold-fee"
                  type="number"
                  min={0}
                  max={500000}
                  value={opsDraft.reservationHoldFeeKes}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      reservationHoldFeeKes: Number(e.target.value) || 0,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-hold-mins"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Reservation Lock Timer (Minutes)
                </label>
                <input
                  id="ops-hold-mins"
                  type="number"
                  min={5}
                  max={1440}
                  value={opsDraft.reservationHoldMinutes}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      reservationHoldMinutes: Number(e.target.value) || 45,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-viewing-fee"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Instant Viewing Fee ({opsDraft.defaultCurrency})
                </label>
                <input
                  id="ops-viewing-fee"
                  type="number"
                  min={0}
                  max={50000}
                  value={opsDraft.instantViewingFeeKes}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      instantViewingFeeKes: Number(e.target.value) || 0,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-dispatch-km"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Host Auto-Dispatch Radius (km)
                </label>
                <input
                  id="ops-dispatch-km"
                  type="number"
                  step={0.5}
                  min={0.5}
                  max={100}
                  value={opsDraft.hostDispatchRadiusKm}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      hostDispatchRadiusKm: Number(e.target.value) || 1,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-deposit-months"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Default Security Deposit (Months)
                </label>
                <input
                  id="ops-deposit-months"
                  type="number"
                  step={0.5}
                  min={0}
                  max={12}
                  value={opsDraft.defaultDepositMonths}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      defaultDepositMonths: Number(e.target.value) || 0,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-vat-pct"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Platform VAT / Service Tax (%)
                </label>
                <input
                  id="ops-vat-pct"
                  type="number"
                  step={0.5}
                  min={0}
                  max={50}
                  value={opsDraft.platformVatPercent}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      platformVatPercent: Number(e.target.value) || 0,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-late-penalty"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Late Rent Penalty (%)
                </label>
                <input
                  id="ops-late-penalty"
                  type="number"
                  step={0.5}
                  min={0}
                  max={50}
                  value={opsDraft.lateRentPenaltyPercent}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      lateRentPenaltyPercent: Number(e.target.value) || 0,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-escrow-hrs"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Escrow Release Window (Hours)
                </label>
                <input
                  id="ops-escrow-hrs"
                  type="number"
                  min={1}
                  max={720}
                  value={opsDraft.escrowReleaseHours}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      escrowReleaseHours: Number(e.target.value) || 24,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>

              <div>
                <label
                  htmlFor="ops-pin-ttl"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Viewing PIN Validity (Minutes)
                </label>
                <input
                  id="ops-pin-ttl"
                  type="number"
                  min={5}
                  max={180}
                  value={opsDraft.viewingPinTtlMinutes}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      viewingPinTtlMinutes: Number(e.target.value) || 30,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>
            </div>

            {/* Operational Policy Switches */}
            <div className="roomee-glass-card divide-y divide-slate-200/60 dark:divide-white/10 rounded-2xl overflow-hidden">
              {(
                [
                  {
                    key: 'requireLandlordKycBeforePublish',
                    title: 'Require Landlord & Host KYC Verification Before Publishing',
                    desc: 'Blocks new property listings from appearing on the Hunter map until identity and title checks pass.',
                  },
                  {
                    key: 'autoApproveVerifiedListings',
                    title: 'Auto-Approve Edits from KYC-Verified Landlords',
                    desc: 'Allows already verified landlords to adjust rent and vacancy status without manual queue delay.',
                  },
                  {
                    key: 'allowGuestBrowsing',
                    title: 'Allow Unauthenticated Guest Browsing',
                    desc: 'Permits hunters to preview verified Nairobi neighborhoods before creating an account.',
                  },
                  {
                    key: 'maintenanceMode',
                    title: 'Platform Maintenance Banner Mode',
                    desc: 'Displays a top advisory banner across user portals during scheduled infrastructure upgrades.',
                  },
                ] as const
              ).map((toggle) => {
                const enabled = Boolean(opsDraft[toggle.key]);
                return (
                  <div
                    key={toggle.key}
                    className="p-3.5 bg-white/40 dark:bg-white/[0.02] flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {toggle.title}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                        {toggle.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() =>
                        setOpsDraft((prev) => ({ ...prev, [toggle.key]: !prev[toggle.key] }))
                      }
                      className={`min-h-9 px-3.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        enabled
                          ? toggle.key === 'maintenanceMode'
                            ? 'bg-amber-600 hover:bg-amber-700 text-white'
                            : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                          : 'bg-white/70 dark:bg-white/10 border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-[#94A3B8]'
                      }`}
                    >
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                );
              })}

              {isSuperAdmin && onOpenKycPolicy && (
                <div className="p-3.5 bg-[#0F766E]/10 dark:bg-[#14B8A6]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      Per-Portal KYC Enablement &amp; Required Document Rules
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Configure which portals require KYC and add, remove, or toggle required documents for Landlord, Agent, Host, Tenant, and Hunter portals.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenKycPolicy}
                    className="min-h-9 px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Manage KYC &amp; Docs</span>
                  </button>
                </div>
              )}
            </div>

            {opsDraft.maintenanceMode && (
              <div>
                <label
                  htmlFor="ops-maintenance-msg"
                  className="font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1"
                >
                  Maintenance Advisory Banner Message
                </label>
                <input
                  id="ops-maintenance-msg"
                  type="text"
                  maxLength={220}
                  value={opsDraft.maintenanceBannerText}
                  onChange={(e) =>
                    setOpsDraft((prev) => ({
                      ...prev,
                      maintenanceBannerText: e.target.value,
                    }))
                  }
                  className="roomee-glass-input w-full min-h-10 px-3 py-2 border-amber-500/40 bg-amber-500/10 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/60 dark:border-white/10">
              <input
                type="text"
                aria-label="Operational Settings Audit Reason"
                value={opsReason}
                onChange={(e) => setOpsReason(e.target.value)}
                placeholder="Audit reason for operational policy update"
                className="roomee-glass-input flex-1 min-h-10 px-3 py-2 rounded-xl text-slate-900 dark:text-[#F8FAFC]"
              />
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleResetScope('operations')}
                  className="roomee-glass-card min-h-10 px-3.5 py-2 rounded-xl hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-[#F8FAFC] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Defaults</span>
                </button>
                <button
                  type="submit"
                  disabled={savingOps}
                  className="min-h-10 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingOps ? 'Saving...' : 'Save Operational Rules'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Activity Log Quick Link */}
          <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <History className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  System Configuration Activity Log ({auditLog.length} events)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                  Inspect before/after field diffs, severity filters, actor origin metadata, and CSV exports across all settings modules.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setActiveTab('activity');
              }}
              className="min-h-9 px-4 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
            >
              <History className="w-3.5 h-3.5" />
              <span>Open Activity Log</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 6: CRITICAL SYSTEM CONFIGURATION ACTIVITY LOG                    */}
      {/* ==================================================================== */}
      {activeTab === 'activity' && (
        <SettingsActivityLogPanel
          refreshTrigger={activityRefreshKey}
          onToast={onToast}
        />
      )}
    </div>
  );
};
