import React, { useState, useEffect } from 'react';
import {
  Award,
  DollarSign,
  TrendingUp,
  Users,
  Building,
  Check,
  X,
  Edit3,
  Plus,
  Shield,
  Layers,
  ArrowRight,
  Sparkles,
  Calendar,
  Lock,
  Percent,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Tag,
  Briefcase,
  UserCheck,
  Sliders
} from 'lucide-react';
import {
  SaaSSubscriptionStore,
  SubscriptionPlanConfig,
  SubscriberRecord,
  SubscriptionAuditLog,
  BillingCycle,
  PlanSlug
} from '../../data/saasSubscriptionDb.ts';

interface AdminSaaSSubscriptionsViewProps {
  onToast: (msg: string) => void;
}

export const AdminSaaSSubscriptionsView: React.FC<AdminSaaSSubscriptionsViewProps> = ({ onToast }) => {
  const [plans, setPlans] = useState<SubscriptionPlanConfig[]>(() => SaaSSubscriptionStore.getAllPlans());
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>(() => SaaSSubscriptionStore.getAllSubscribers());
  const [auditLogs, setAuditLogs] = useState<SubscriptionAuditLog[]>(() => SaaSSubscriptionStore.getAuditLogs());
  const [metrics, setMetrics] = useState(() => SaaSSubscriptionStore.getSubscriptionMetrics());

  // UI state
  const [activeTab, setActiveTab] = useState<'plans' | 'subscribers' | 'matrix' | 'audit'>('plans');
  const [matrixBillingCycle, setMatrixBillingCycle] = useState<'monthly' | 'annual'>('monthly');

  // Modals state
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanConfig | null>(null);
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [assigningSubscriber, setAssigningSubscriber] = useState<SubscriberRecord | null>(null);

  // Edit Plan form state
  const [editMonthlyKsh, setEditMonthlyKsh] = useState<number>(0);
  const [editAnnualKsh, setEditAnnualKsh] = useState<number>(0);
  const [editMaxProperties, setEditMaxProperties] = useState<number>(10);
  const [editMaxHosts, setEditMaxHosts] = useState<number>(2);
  const [editMaxAgents, setEditMaxAgents] = useState<number>(1);
  const [editIsCustomQuote, setEditIsCustomQuote] = useState<boolean>(false);
  const [editAuditReason, setEditAuditReason] = useState<string>('');
  const [editFeatures, setEditFeatures] = useState<SubscriptionPlanConfig['features'] | null>(null);
  const [editFormError, setEditFormError] = useState<string>('');

  // Create Plan form state
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanSlug, setNewPlanSlug] = useState('');
  const [newPlanTagline, setNewPlanTagline] = useState('');
  const [newPlanMonthlyKsh, setNewPlanMonthlyKsh] = useState(5000);
  const [newPlanMaxProperties, setNewPlanMaxProperties] = useState(25);
  const [newPlanBadge, setNewPlanBadge] = useState('New Tier');

  // Assign subscriber form state
  const [selectedPlanForAssign, setSelectedPlanForAssign] = useState<string>('plan_pro');
  const [assignBillingCycle, setAssignBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [assignCustomFeeKsh, setAssignCustomFeeKsh] = useState<string>('');
  const [assignReason, setAssignReason] = useState<string>('');

  // Sync with store
  useEffect(() => {
    const unsub = SaaSSubscriptionStore.subscribe(() => {
      setPlans(SaaSSubscriptionStore.getAllPlans());
      setSubscribers(SaaSSubscriptionStore.getAllSubscribers());
      setAuditLogs(SaaSSubscriptionStore.getAuditLogs());
      setMetrics(SaaSSubscriptionStore.getSubscriptionMetrics());
    });
    return unsub;
  }, []);

  const getProgressWidthClass = (pct: number) => {
    if (pct >= 95) return 'w-full';
    if (pct >= 85) return 'w-11/12';
    if (pct >= 75) return 'w-3/4';
    if (pct >= 60) return 'w-3/5';
    if (pct >= 50) return 'w-1/2';
    if (pct >= 33) return 'w-1/3';
    if (pct >= 20) return 'w-1/5';
    if (pct > 0) return 'w-1/12';
    return 'w-0';
  };

  const openEditModal = (plan: SubscriptionPlanConfig) => {
    setEditingPlan(plan);
    setEditMonthlyKsh(plan.pricing.monthlyKsh);
    setEditAnnualKsh(plan.pricing.annualKsh);
    setEditMaxProperties(plan.limits.maxActiveProperties);
    setEditMaxHosts(plan.limits.maxHosts);
    setEditMaxAgents(plan.limits.maxAgents);
    setEditIsCustomQuote(plan.pricing.isCustomQuote);
    setEditFeatures({ ...plan.features });
    setEditAuditReason(`Updated commercial terms for ${plan.name}`);
    setEditFormError('');
  };

  const handleSavePlanEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    if (!editAuditReason.trim()) {
      setEditFormError('A brief reason is required for the audit log.');
      onToast('A brief reason is required for the audit log.');
      return;
    }
    setEditFormError('');

    // 1. Update pricing
    SaaSSubscriptionStore.updatePlanPricing(
      editingPlan.id,
      editMonthlyKsh,
      editAnnualKsh,
      editIsCustomQuote,
      editingPlan.pricing.discountPercentageAnnual,
      'Alex Otieno (Admin Ops)',
      editAuditReason
    );

    // 2. Update limits
    SaaSSubscriptionStore.updatePlanLimits(
      editingPlan.id,
      {
        maxActiveProperties: editMaxProperties,
        maxHosts: editMaxHosts,
        maxAgents: editMaxAgents,
      },
      'Alex Otieno (Admin Ops)',
      editAuditReason
    );

    // 3. Update feature matrix if modified
    if (editFeatures) {
      Object.entries(editFeatures).forEach(([key, val]) => {
        const featureKey = key as keyof SubscriptionPlanConfig['features'];
        if (editingPlan.features[featureKey] !== val) {
          SaaSSubscriptionStore.togglePlanFeature(
            editingPlan.id,
            featureKey,
            val,
            'Alex Otieno (Admin Ops)'
          );
        }
      });
    }

    setEditingPlan(null);
    onToast(`Plan "${editingPlan.name}" updated successfully! Changes active immediately.`);
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim() || !newPlanSlug.trim()) return;

    SaaSSubscriptionStore.createPlan({
      slug: newPlanSlug.toUpperCase(),
      name: newPlanName,
      tagline: newPlanTagline || 'Custom configured tier for expanding property portfolios',
      targetAudience: 'Configured by Admin',
      pricing: {
        monthlyKsh: newPlanMonthlyKsh,
        annualKsh: Math.round(newPlanMonthlyKsh * 12 * 0.8),
        currency: 'KSh',
        isCustomQuote: false,
        discountPercentageAnnual: 20,
      },
      limits: {
        maxActiveProperties: newPlanMaxProperties,
        maxHosts: 4,
        maxAgents: 2,
        maxTeamMembers: 4,
      },
      features: {
        hasVacancyManagement: true,
        hasViewingManagement: true,
        hasBasicAnalytics: true,
        hasMultipleHosts: true,
        hasAdvancedAnalytics: true,
        hasLeadManagement: true,
        hasPriorityTools: false,
        hasTeamAccounts: false,
        hasCrm: false,
        hasAdvancedReporting: false,
        hasMultipleAgents: false,
        hasCustomLimits: false,
        hasCustomPermissions: false,
        hasDedicatedAccountManager: false,
        hasSlaGuarantee: false,
        hasCustomApiAccess: false,
      },
      featureHighlights: [
        `Up to ${newPlanMaxProperties} active property listings`,
        'Vacancy control & verified status badges',
        'Multi-host viewing dispatch authorization',
        'Conversion analytics & lead management',
      ],
      badgeText: newPlanBadge || 'Custom Tier',
      isPopular: false,
      status: 'ACTIVE',
    });

    setIsCreatePlanOpen(false);
    setNewPlanName('');
    setNewPlanSlug('');
    onToast(`New SaaS Plan "${newPlanName}" created and live in catalog!`);
  };

  const handleAssignPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningSubscriber) return;

    const customFee = assignCustomFeeKsh ? parseFloat(assignCustomFeeKsh) : undefined;

    SaaSSubscriptionStore.assignSubscriberPlan(
      assigningSubscriber.id,
      selectedPlanForAssign,
      assignBillingCycle,
      customFee,
      'Alex Otieno (Admin Ops)',
      assignReason || 'Admin upgraded/assigned subscriber plan'
    );

    setAssigningSubscriber(null);
    setAssignCustomFeeKsh('');
    setAssignReason('');
    onToast(`Updated subscription for ${assigningSubscriber.subscriberName}!`);
  };

  return (
    <div className="space-y-6">
      {/* 1. HEADER & KPI CARDS */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] rounded-xl border border-teal-500/25">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
                Roomee SaaS Subscription System
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Configurable commercial pricing engine, multi-tier limits, and portfolio subscription management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreatePlanOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F766E] hover:bg-[#115E59] text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Plan</span>
            </button>
          </div>
        </div>

        {/* Dynamic SaaS Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="roomee-glass-card p-4 rounded-2xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">Monthly Recurring (MRR)</span>
            <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-1 tabular-nums">
              KSh {metrics.mrr.toLocaleString()}
            </div>
            <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold">+18.4% month-over-month</span>
          </div>

          <div className="roomee-glass-card p-4 rounded-2xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">Annual Run Rate (ARR)</span>
            <div className="text-lg font-bold text-[#0F766E] dark:text-[#14B8A6] mt-1 tabular-nums">
              KSh {(metrics.arr / 1000000).toFixed(2)}M
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">12x MRR projection</span>
          </div>

          <div className="roomee-glass-card p-4 rounded-2xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">Active Subscribers</span>
            <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-1 tabular-nums">
              {metrics.totalSubscribersCount} Accounts
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {metrics.payingSubscribersCount} paying commercial tiers
            </span>
          </div>

          <div className="roomee-glass-card p-4 rounded-2xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">Units Licensed</span>
            <div className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] mt-1 tabular-nums">
              {metrics.totalListingsUnderSubscription} Units
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Across all active plans</span>
          </div>

          <div className="roomee-glass-card p-4 rounded-2xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">Avg Revenue / Account</span>
            <div className="text-lg font-bold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
              KSh {metrics.arpu.toLocaleString()}
            </div>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Blended commercial ARPU</span>
          </div>

          <div className="roomee-glass-card p-4 rounded-2xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block">Churn Rate</span>
            <div className="text-lg font-bold text-[#16A34A] dark:text-emerald-400 mt-1 tabular-nums">
              {metrics.churnRate}%
            </div>
            <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold tabular-nums">Benchmark: 3.5%</span>
          </div>
        </div>

        {/* Non-Hardcoded Pricing Architecture Notice */}
        <div className="roomee-glass-panel p-3.5 rounded-2xl border-amber-400/50 dark:border-amber-500/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5 sm:mt-0" />
            <span className="text-[#0F172A] dark:text-slate-200">
              <strong>Configurable Pricing Active:</strong> Commercial prices, property limits, host allowances, and feature entitlements are dynamically managed. No prices are hard-coded into logic.
            </span>
          </div>
          <span className="text-[10px] px-2.5 py-1 rounded-lg bg-amber-500/15 text-[#F59E0B] dark:text-amber-300 font-bold shrink-0 self-start sm:self-center tabular-nums">
            {plans.length} Configurable Plans
          </span>
        </div>
      </div>

      {/* 2. NAVIGATION TABS */}
      <div className="roomee-glass-panel p-2 rounded-2xl overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          <button
            onClick={() => setActiveTab('plans')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'plans'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="tabular-nums">Plan Configuration ({plans.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('subscribers')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'subscribers'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span className="tabular-nums">Active Subscribers ({subscribers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'matrix'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${activeTab === 'matrix' ? 'text-white' : 'text-[#F59E0B]'}`} />
            <span>Feature Comparison Matrix</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Shield className={`w-3.5 h-3.5 ${activeTab === 'audit' ? 'text-white' : 'text-[#14B8A6]'}`} />
            <span>Commercial Pricing Audit Log</span>
          </button>
        </div>
      </div>

      {/* 3. TAB 1: PLAN CONFIGURATION CARDS (ADMIN MASTER) */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {plans.map((plan) => {
              const isPopular = plan.isPopular;
              const isEnterprise = plan.slug === 'ENTERPRISE';

              return (
                <div
                  key={plan.id}
                  className={`p-5 rounded-2xl border flex flex-col justify-between transition-all relative ${
                    isEnterprise
                      ? 'bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white border-teal-500/35 shadow-lg'
                      : isPopular
                      ? 'roomee-glass-card roomee-glass-card-hover border-[#14B8A6] ring-1 ring-teal-500/25'
                      : 'roomee-glass-card roomee-glass-card-hover'
                  }`}
                >
                  {/* Badge Text */}
                  {plan.badgeText && (
                    <div className="absolute -top-2.5 left-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isPopular
                          ? 'bg-[#0F766E] text-white shadow-sm'
                          : isEnterprise
                          ? 'bg-[#F59E0B] text-[#0B1220] font-bold'
                          : 'bg-white dark:bg-[#101B2D] text-[#0F172A] dark:text-[#F8FAFC] border border-slate-200/80 dark:border-white/15'
                      }`}>
                        {plan.badgeText}
                      </span>
                    </div>
                  )}

                  {/* Top: Name & Tagline */}
                  <div className="space-y-3 mt-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className={`text-base font-bold uppercase tracking-wider ${
                        isEnterprise ? 'text-white' : 'text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}>
                        {plan.name}
                      </h3>
                      <span className={`text-[10px] px-2 py-0.5 rounded-lg font-semibold ${
                        isEnterprise ? 'bg-white/10 text-slate-200' : 'bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]'
                      }`}>
                        {plan.slug}
                      </span>
                    </div>

                    <p className={`text-xs min-h-[36px] ${
                      isEnterprise ? 'text-slate-300' : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}>
                      {plan.tagline}
                    </p>

                    {/* Pricing Display */}
                    <div className={`p-3 rounded-xl border ${
                      isEnterprise
                        ? 'bg-white/10 border-white/15'
                        : 'bg-slate-900/5 dark:bg-white/5 border-slate-200/70 dark:border-white/10'
                    }`}>
                      <div className="flex items-baseline gap-1">
                        {plan.pricing.isCustomQuote ? (
                          <span className={`text-xl font-bold ${
                            isEnterprise ? 'text-amber-300' : 'text-[#0F172A] dark:text-[#F8FAFC]'
                          }`}>
                            Custom Quote
                          </span>
                        ) : (
                          <>
                            <span className={`text-xs font-semibold ${isEnterprise ? 'text-slate-300' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>KSh</span>
                            <span className={`text-2xl font-bold tabular-nums ${
                              isEnterprise ? 'text-white' : 'text-[#0F172A] dark:text-[#F8FAFC]'
                            }`}>
                              {plan.pricing.monthlyKsh.toLocaleString()}
                            </span>
                            <span className={`text-xs ${isEnterprise ? 'text-slate-300' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>/mo</span>
                          </>
                        )}
                      </div>

                      {!plan.pricing.isCustomQuote && (
                        <div className={`text-[11px] mt-1 flex items-center justify-between tabular-nums ${isEnterprise ? 'text-slate-300' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                          <span>Annual: KSh {plan.pricing.annualKsh.toLocaleString()}</span>
                          {plan.pricing.discountPercentageAnnual > 0 && (
                            <span className="text-[#16A34A] dark:text-emerald-400 font-bold">
                              Save {plan.pricing.discountPercentageAnnual}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Operational Limits */}
                    <div className="space-y-1.5 text-xs font-semibold">
                      <div className="flex items-center justify-between py-1 border-b border-dashed border-slate-200/50 dark:border-white/10">
                        <span className={isEnterprise ? 'text-slate-300 text-[11px]' : 'text-[#64748B] dark:text-[#94A3B8] text-[11px]'}>Active Properties</span>
                        <span className={`font-bold tabular-nums ${isEnterprise ? 'text-white' : 'text-[#0F172A] dark:text-[#F8FAFC]'}`}>
                          {plan.limits.maxActiveProperties === -1
                            ? 'Unlimited / Custom'
                            : `${plan.limits.maxActiveProperties} units`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-dashed border-slate-200/50 dark:border-white/10">
                        <span className={isEnterprise ? 'text-slate-300 text-[11px]' : 'text-[#64748B] dark:text-[#94A3B8] text-[11px]'}>Hosts Allowed</span>
                        <span className={`font-bold tabular-nums ${isEnterprise ? 'text-white' : 'text-[#0F172A] dark:text-[#F8FAFC]'}`}>
                          {plan.limits.maxHosts === -1 ? 'Unlimited' : `${plan.limits.maxHosts} hosts`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-dashed border-slate-200/50 dark:border-white/10">
                        <span className={isEnterprise ? 'text-slate-300 text-[11px]' : 'text-[#64748B] dark:text-[#94A3B8] text-[11px]'}>Agents Allowed</span>
                        <span className={`font-bold tabular-nums ${isEnterprise ? 'text-white' : 'text-[#0F172A] dark:text-[#F8FAFC]'}`}>
                          {plan.limits.maxAgents === -1 ? 'Unlimited' : `${plan.limits.maxAgents} agents`}
                        </span>
                      </div>
                    </div>

                    {/* Feature Highlights List */}
                    <div className="space-y-1.5 pt-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider block ${isEnterprise ? 'text-slate-300' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                        Included Capabilities
                      </span>
                      {plan.featureHighlights.map((fh, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-[11px]">
                          <Check className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            isEnterprise ? 'text-amber-300' : 'text-[#16A34A] dark:text-emerald-400'
                          }`} />
                          <span className={isEnterprise ? 'text-slate-200' : 'text-[#0F172A] dark:text-slate-200'}>
                            {fh}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bottom: Configure Plan Button */}
                  <div className="pt-5 mt-4 border-t border-slate-200/50 dark:border-white/10">
                    <button
                      onClick={() => openEditModal(plan)}
                      className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        isEnterprise
                          ? 'bg-[#F59E0B] hover:bg-amber-400 text-[#0B1220] shadow-sm'
                          : isPopular
                          ? 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-sm'
                          : 'bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Configure Plan &amp; Pricing</span>
                    </button>
                    <div className={`text-[10px] text-center mt-1.5 tabular-nums ${isEnterprise ? 'text-slate-300' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                      Updated {plan.updatedAt}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. TAB 2: ACTIVE SUBSCRIBERS */}
      {activeTab === 'subscribers' && (
        <div className="roomee-glass-panel rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Active SaaS Subscribers &amp; Portfolio Licenses
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Landlords, agencies, and developers with live subscription contracts
              </p>
            </div>
            <span className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold tabular-nums">
              Total Contracted: KSh {metrics.mrr.toLocaleString()} / month
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[780px]">
              <thead className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                <tr>
                  <th className="py-3 px-4">Subscriber</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Current Plan</th>
                  <th className="py-3 px-4">Cycle</th>
                  <th className="py-3 px-4 text-right">Fee (KSh)</th>
                  <th className="py-3 px-4">Portfolio Utilization</th>
                  <th className="py-3 px-4">Renewal Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                {subscribers.map((sub) => {
                  const isUnlimited = sub.propertyAllowance === -1;
                  const pct = isUnlimited
                    ? 100
                    : Math.min(100, Math.round((sub.activePropertiesCount / (sub.propertyAllowance || 1)) * 100));

                  return (
                    <tr key={sub.id} className="hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4 font-bold">
                        <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{sub.subscriberName}</div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-normal">{sub.contactEmail}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          sub.subscriberType === 'AGENCY'
                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : sub.subscriberType === 'DEVELOPER'
                            ? 'bg-amber-500/15 text-[#F59E0B] dark:text-amber-300'
                            : 'bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]'
                        }`}>
                          {sub.subscriberType}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] px-2.5 py-0.5 rounded-lg bg-slate-900/5 dark:bg-white/10 border border-slate-200/70 dark:border-white/15">
                          {sub.planSlug}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B] dark:text-[#94A3B8]">{sub.billingCycle}</td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                        KSh {sub.currentFeeKsh.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="w-36">
                          <div className="flex justify-between text-[10px] text-[#64748B] dark:text-[#94A3B8] mb-1 tabular-nums">
                            <span>{sub.activePropertiesCount} units</span>
                            <span>{isUnlimited ? 'Unlimited' : `${sub.propertyAllowance} max`}</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-900/10 dark:bg-white/10 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getProgressWidthClass(pct)} ${
                                pct > 85 ? 'bg-[#DC2626]' : pct > 60 ? 'bg-[#F59E0B]' : 'bg-[#16A34A]'
                              }`}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#64748B] dark:text-[#94A3B8] tabular-nums">{sub.renewalDate}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300">
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => {
                            setAssigningSubscriber(sub);
                            setSelectedPlanForAssign(sub.planId);
                            setAssignBillingCycle(sub.billingCycle);
                            setAssignReason(`Tier change for ${sub.subscriberName}`);
                          }}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold roomee-glass-card hover:bg-white/95 dark:hover:bg-white/15 text-[#0F172A] dark:text-[#F8FAFC] transition-colors cursor-pointer"
                        >
                          Change Plan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. TAB 3: FEATURE COMPARISON MATRIX */}
      {activeTab === 'matrix' && (
        <div className="roomee-glass-panel rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-5">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                SaaS Plan Feature Comparison Matrix
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Side-by-side entitlement breakdown as seen by landlords and agencies in the Roomee portal
              </p>
            </div>

            {/* Monthly / Annual Billing Toggle */}
            <div className="flex items-center gap-1.5 bg-slate-900/5 dark:bg-white/5 p-1 rounded-xl self-start sm:self-auto">
              <button
                onClick={() => setMatrixBillingCycle('monthly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  matrixBillingCycle === 'monthly'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                Monthly Billing
              </button>
              <button
                onClick={() => setMatrixBillingCycle('annual')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  matrixBillingCycle === 'annual'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <span>Annual Billing</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#16A34A]/20 text-[#16A34A] dark:text-emerald-300">
                  Save 20%
                </span>
              </button>
            </div>
          </div>

          {/* Matrix Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200/70 dark:border-white/10">
                  <th className="py-4 px-3 w-1/4 text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    Feature &amp; Entitlements
                  </th>
                  {plans.map((p) => {
                    const price = matrixBillingCycle === 'annual' ? p.pricing.annualKsh : p.pricing.monthlyKsh;

                    return (
                      <th key={p.id} className="py-4 px-3 text-center">
                        <div className="text-xs font-bold uppercase text-[#0F172A] dark:text-[#F8FAFC]">{p.name}</div>
                        <div className="text-base font-bold text-[#0F766E] dark:text-[#14B8A6] mt-0.5 tabular-nums">
                          {p.pricing.isCustomQuote ? (
                            'Custom'
                          ) : (
                            <>KSh {price.toLocaleString()} <span className="text-[10px] font-normal text-[#64748B] dark:text-[#94A3B8]">/{matrixBillingCycle === 'annual' ? 'yr' : 'mo'}</span></>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Active Property Allowance</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center font-bold tabular-nums">
                      {p.limits.maxActiveProperties === -1 ? 'Unlimited / Custom' : `${p.limits.maxActiveProperties} units`}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Vacancy Management &amp; Badging</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasVacancyManagement ? (
                        <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Viewing Management &amp; Slots</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasViewingManagement ? (
                        <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Marketplace Analytics Tier</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasAdvancedAnalytics ? (
                        <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold text-[10px]">
                          Advanced (Funnel)
                        </span>
                      ) : p.features.hasBasicAnalytics ? (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-900/5 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8] text-[10px]">
                          Basic Views
                        </span>
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Multiple Host Dispatches</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center font-semibold tabular-nums">
                      {p.features.hasMultipleHosts ? (
                        <span className="text-[#16A34A] dark:text-emerald-400 font-bold">
                          ✓ {p.limits.maxHosts === -1 ? 'Unlimited' : `Up to ${p.limits.maxHosts}`}
                        </span>
                      ) : (
                        <span className="text-[#64748B] dark:text-[#94A3B8]">1 host only</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Lead Management &amp; Auto-Followups</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasLeadManagement ? (
                        <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Priority Tools &amp; Emergency Smart Lock Bypass</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasPriorityTools ? (
                        <Check className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Agency CRM &amp; Team Accounts</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasCrm ? (
                        <Check className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Multi-Agent Commission Sub-Accounts</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center tabular-nums">
                      {p.features.hasMultipleAgents ? (
                        <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">
                          ✓ {p.limits.maxAgents === -1 ? 'Unlimited' : `${p.limits.maxAgents} agents`}
                        </span>
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                  <td className="py-3 px-3 font-semibold">Custom Permissions &amp; Institutional Limits</td>
                  {plans.map((p) => (
                    <td key={p.id} className="py-3 px-3 text-center">
                      {p.features.hasCustomPermissions ? (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-[#F59E0B] dark:text-amber-300 font-bold text-[10px]">
                          Enterprise SLA
                        </span>
                      ) : (
                        <X className="w-4 h-4 text-slate-400 dark:text-slate-600 mx-auto" />
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. TAB 4: COMMERCIAL PRICING AUDIT LOG */}
      {activeTab === 'audit' && (
        <div className="roomee-glass-panel rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Immutable SaaS Pricing &amp; Entitlement Audit Trail
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                All modifications to prices, limits, feature toggles, and subscriber tier assignments
              </p>
            </div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-bold tabular-nums">{auditLogs.length} Logged Events</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[740px]">
              <thead className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                <tr>
                  <th className="py-3 px-4">Log ID</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Admin Operator</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Target Plan / Tenant</th>
                  <th className="py-3 px-4">Reason / Rationale</th>
                  <th className="py-3 px-4">Changes Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 px-4 font-bold tabular-nums">{log.id}</td>
                    <td className="py-3 px-4 text-[#64748B] dark:text-[#94A3B8] tabular-nums">{log.timestamp}</td>
                    <td className="py-3 px-4 font-bold">{log.adminName}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold">{log.targetPlanOrSubscriber}</td>
                    <td className="py-3 px-4 text-[#64748B] dark:text-[#94A3B8] max-w-xs truncate">{log.reason}</td>
                    <td className="py-3 px-4 text-[11px] tabular-nums">
                      {log.previousValue && <span className="line-through text-[#64748B] dark:text-[#94A3B8] mr-2">{log.previousValue}</span>}
                      {log.newValue && <span className="text-[#16A34A] dark:text-emerald-400 font-bold">{log.newValue}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. MODAL: EDIT PLAN & COMMERCIAL PRICING */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/75 backdrop-blur-sm animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-xl w-full overflow-hidden">
            <div className="p-5 border-b border-white/10 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                  Admin Plan Configurator
                </span>
                <h3 className="text-base font-bold">
                  Configure {editingPlan.name} Plan ({editingPlan.slug})
                </h3>
              </div>
              <button
                onClick={() => setEditingPlan(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlanEdit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto no-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                    Monthly Price (KSh)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={editMonthlyKsh}
                    onChange={(e) => setEditMonthlyKsh(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 text-xs font-bold rounded-xl tabular-nums"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                    Annual Price (KSh)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={editAnnualKsh}
                    onChange={(e) => setEditAnnualKsh(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 text-xs font-bold rounded-xl tabular-nums"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="customQuoteCheck"
                  checked={editIsCustomQuote}
                  onChange={(e) => setEditIsCustomQuote(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F766E] cursor-pointer"
                />
                <label htmlFor="customQuoteCheck" className="text-xs text-[#0F172A] dark:text-[#F8FAFC] font-semibold cursor-pointer">
                  Display as &ldquo;Custom Quote&rdquo; (for Developer / Enterprise tiers)
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                    Max Active Props
                  </label>
                  <input
                    type="number"
                    min="-1"
                    value={editMaxProperties}
                    onChange={(e) => setEditMaxProperties(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2 text-xs font-bold rounded-xl tabular-nums"
                  />
                  <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">-1 = unlimited</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                    Max Hosts
                  </label>
                  <input
                    type="number"
                    min="-1"
                    value={editMaxHosts}
                    onChange={(e) => setEditMaxHosts(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2 text-xs font-bold rounded-xl tabular-nums"
                  />
                  <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">-1 = unlimited</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                    Max Agents
                  </label>
                  <input
                    type="number"
                    min="-1"
                    value={editMaxAgents}
                    onChange={(e) => setEditMaxAgents(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2 text-xs font-bold rounded-xl tabular-nums"
                  />
                  <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">-1 = unlimited</span>
                </div>
              </div>

              {editFeatures && (
                <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block">
                    Feature Entitlements
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#0F172A] dark:text-[#F8FAFC]">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasVacancyManagement}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasVacancyManagement: e.target.checked })}
                      />
                      <span>Vacancy Management</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasViewingManagement}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasViewingManagement: e.target.checked })}
                      />
                      <span>Viewing Management</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasMultipleHosts}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasMultipleHosts: e.target.checked })}
                      />
                      <span>Multiple Hosts</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasAdvancedAnalytics}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasAdvancedAnalytics: e.target.checked })}
                      />
                      <span>Advanced Analytics</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasLeadManagement}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasLeadManagement: e.target.checked })}
                      />
                      <span>Lead Management</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasPriorityTools}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasPriorityTools: e.target.checked })}
                      />
                      <span>Priority Tools</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasCrm}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasCrm: e.target.checked })}
                      />
                      <span>Real Estate CRM</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasTeamAccounts}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasTeamAccounts: e.target.checked })}
                      />
                      <span>Team Accounts</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasMultipleAgents}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasMultipleAgents: e.target.checked })}
                      />
                      <span>Multiple Agents</span>
                    </label>

                    <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFeatures.hasCustomPermissions}
                        onChange={(e) => setEditFeatures({ ...editFeatures, hasCustomPermissions: e.target.checked })}
                      />
                      <span>Custom Permissions</span>
                    </label>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                  Mandatory Audit Reason
                </label>
                <input
                  type="text"
                  value={editAuditReason}
                  onChange={(e) => {
                    setEditAuditReason(e.target.value);
                    if (editFormError) setEditFormError('');
                  }}
                  placeholder="e.g. Q1 promotional pricing adjustment for multi-unit landlords"
                  className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                  required
                />
                {editFormError && (
                  <p className="text-[11px] text-[#DC2626] dark:text-rose-400 mt-1 font-medium">
                    {editFormError}
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="flex-1 py-2.5 rounded-xl roomee-glass-card text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
                >
                  Save Commercial Plan Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. MODAL: CREATE NEW PLAN */}
      {isCreatePlanOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/75 backdrop-blur-sm animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-white/10 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Create New SaaS Plan Tier</h3>
                <p className="text-xs text-slate-300">Configure custom limits, pricing, and slug</p>
              </div>
              <button
                onClick={() => setIsCreatePlanOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePlan} className="p-5 space-y-3.5">
              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Plan Display Name</label>
                <input
                  type="text"
                  placeholder="e.g. Developer Growth"
                  value={newPlanName}
                  onChange={(e) => {
                    setNewPlanName(e.target.value);
                    if (!newPlanSlug) setNewPlanSlug(e.target.value.toUpperCase().replace(/\s+/g, '_'));
                  }}
                  className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Plan Slug</label>
                  <input
                    type="text"
                    placeholder="e.g. DEV_GROWTH"
                    value={newPlanSlug}
                    onChange={(e) => setNewPlanSlug(e.target.value.toUpperCase())}
                    className="roomee-glass-input w-full p-2.5 text-xs font-bold rounded-xl"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Monthly Price (KSh)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={newPlanMonthlyKsh}
                    onChange={(e) => setNewPlanMonthlyKsh(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 text-xs font-bold rounded-xl tabular-nums"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Max Active Props</label>
                  <input
                    type="number"
                    min="1"
                    value={newPlanMaxProperties}
                    onChange={(e) => setNewPlanMaxProperties(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 text-xs font-bold rounded-xl tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Badge Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Developers"
                    value={newPlanBadge}
                    onChange={(e) => setNewPlanBadge(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Tagline</label>
                <input
                  type="text"
                  placeholder="e.g. Tailored for commercial developer phases"
                  value={newPlanTagline}
                  onChange={(e) => setNewPlanTagline(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                />
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsCreatePlanOpen(false)}
                  className="flex-1 py-2.5 rounded-xl roomee-glass-card text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
                >
                  Publish New SaaS Tier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. MODAL: ASSIGN / UPGRADE SUBSCRIBER */}
      {assigningSubscriber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/75 backdrop-blur-sm animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-white/10 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                  Subscription Assignment
                </span>
                <h3 className="text-base font-bold">
                  Change Plan for {assigningSubscriber.subscriberName}
                </h3>
              </div>
              <button
                onClick={() => setAssigningSubscriber(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignPlan} className="p-5 space-y-3.5">
              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Select Target Plan</label>
                <select
                  value={selectedPlanForAssign}
                  onChange={(e) => setSelectedPlanForAssign(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.slug}) — KSh {p.pricing.monthlyKsh.toLocaleString()}/mo ({p.limits.maxActiveProperties === -1 ? 'Unlimited' : `${p.limits.maxActiveProperties} units`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Billing Cycle</label>
                <div className="flex gap-2">
                  {(['MONTHLY', 'ANNUAL', 'CUSTOM_TERMS'] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => setAssignBillingCycle(cycle)}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                        assignBillingCycle === cycle
                          ? 'bg-[#0F766E] text-white'
                          : 'roomee-glass-card text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      {cycle.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">
                  Custom Negotiated Fee (Optional KSh)
                </label>
                <input
                  type="number"
                  placeholder="Leave blank to use standard catalog price"
                  value={assignCustomFeeKsh}
                  onChange={(e) => setAssignCustomFeeKsh(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 text-xs rounded-xl tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] block mb-1">Reason / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Landlord portfolio expansion to 50 units"
                  value={assignReason}
                  onChange={(e) => setAssignReason(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                  required
                />
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setAssigningSubscriber(null)}
                  className="flex-1 py-2.5 rounded-xl roomee-glass-card text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
                >
                  Confirm Subscription Upgrade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
