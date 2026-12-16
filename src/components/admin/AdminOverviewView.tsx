import React from 'react';
import {
  Users,
  Building,
  Home,
  Radio,
  Clock,
  CheckCircle2,
  KeyRound,
  DollarSign,
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Zap,
  MapPin,
  Check
} from 'lucide-react';
import { AdminKPIs, AdminSidebarSection } from '../../data/adminControlCenterDb.ts';

interface AdminOverviewViewProps {
  kpis: AdminKPIs;
  onNavigate: (section: AdminSidebarSection, subcat?: string) => void;
  onResolveAlert: (id: string) => void;
  activeDispatches: Array<{
    id: string;
    hunterName: string;
    hostName: string;
    propertyTitle: string;
    neighborhood: string;
    status: string;
    eta: string;
  }>;
  analyticsSection?: React.ReactNode;
}

export const AdminOverviewView: React.FC<AdminOverviewViewProps> = ({
  kpis,
  onNavigate,
  onResolveAlert,
  activeDispatches,
  analyticsSection,
}) => {
  return (
    <div className="space-y-6">
      {/* City Status Welcome & Operations Banner */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-[#F8FAFC] rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/15 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] shrink-0" />
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#F8FAFC]">
              Roomee City Operations · Nairobi Metro
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-2xl leading-relaxed">
            Live monitoring of on-demand property dispatches, verified host presence, M-Pesa escrow protection, and anti-fraud heuristics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate('viewings', 'instant_requests')}
            className="px-4 py-2.5 bg-[#0F766E] hover:bg-[#14B8A6] hover:text-[#0B1220] text-[#F8FAFC] font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-lg shadow-teal-950/30 border border-white/15 tabular-nums"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Active Dispatches ({activeDispatches.length})</span>
          </button>
          <button
            onClick={() => onNavigate('safety')}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/15 text-[#F8FAFC] font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 border border-white/15 tabular-nums"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <span>Safety Cases ({kpis.openSafetyCases})</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          MAIN DASHBOARD: 11 REQUIRED KPI METRICS CARDS
         ========================================================================= */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
            Platform Key Performance Indicators (Real-Time)
          </h3>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-medium">
            Synced from all active nodes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* 1. Total Users */}
          <div
            onClick={() => onNavigate('users', 'hunters')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Total Users</span>
              <Users className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {kpis.totalUsers.toLocaleString()}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span className="text-[#16A34A] dark:text-emerald-400 font-semibold">+14% MoM</span>
                <span>·</span>
                <span>5 ecosystem roles</span>
              </div>
            </div>
          </div>

          {/* 2. Active Properties */}
          <div
            onClick={() => onNavigate('properties', 'units')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Active Properties</span>
              <Building className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {kpis.activeProperties}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span className="text-[#0F766E] dark:text-[#14B8A6] font-semibold">Verified Listed</span>
                <span>·</span>
                <span>Nairobi Metro</span>
              </div>
            </div>
          </div>

          {/* 3. Vacant Units */}
          <div
            onClick={() => onNavigate('properties', 'vacancies')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Vacant Units</span>
              <Home className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {kpis.vacantUnits}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span className="text-[#16A34A] dark:text-emerald-400 font-semibold">Ready to Tour</span>
                <span>·</span>
                <span>View Now eligible</span>
              </div>
            </div>
          </div>

          {/* 4. Hosts Online */}
          <div
            onClick={() => onNavigate('users', 'hosts')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Hosts Online</span>
              <Radio className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#16A34A] dark:text-emerald-400 tabular-nums">
                {kpis.hostsOnline}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span>Active GPS Patrol</span>
                <span>·</span>
                <span>2m avg response</span>
              </div>
            </div>
          </div>

          {/* 5. View Now Requests Today */}
          <div
            onClick={() => onNavigate('viewings', 'instant_requests')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">View Now Requests Today</span>
              <Clock className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {kpis.viewNowRequestsToday}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span className="text-[#F59E0B] font-semibold">100% matched</span>
                <span>·</span>
                <span>Instant dispatch</span>
              </div>
            </div>
          </div>

          {/* 6. Completed Viewings */}
          <div
            onClick={() => onNavigate('viewings', 'scheduled_viewings')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Completed Viewings</span>
              <CheckCircle2 className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {kpis.completedViewings.toLocaleString()}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span className="text-[#0F766E] dark:text-[#14B8A6] font-semibold">96% verified</span>
                <span>·</span>
                <span>All time</span>
              </div>
            </div>
          </div>

          {/* 7. Reservations */}
          <div
            onClick={() => onNavigate('reservations')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Reservations</span>
              <KeyRound className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                {kpis.reservations}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span className="text-[#0F766E] dark:text-[#14B8A6] font-semibold">Holding Deposits</span>
                <span>·</span>
                <span>24h Grace Active</span>
              </div>
            </div>
          </div>

          {/* 8. Gross Transaction Value */}
          <div
            onClick={() => onNavigate('payments', 'transactions')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Gross Transaction Value</span>
              <DollarSign className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
            </div>
            <div>
              <div className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                KSh {kpis.grossTransactionValue.toLocaleString()}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span>Escrow + Fees</span>
                <span>·</span>
                <span className="text-[#16A34A] dark:text-emerald-400 font-semibold">M-Pesa Cleared</span>
              </div>
            </div>
          </div>

          {/* 9. Platform Revenue */}
          <div
            onClick={() => onNavigate('payments', 'transactions')}
            className="p-4 roomee-glass-card roomee-glass-card-hover rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Platform Revenue</span>
              <TrendingUp className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            </div>
            <div>
              <div className="text-xl font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                KSh {kpis.platformRevenue.toLocaleString()}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                <span>Net Subscriptions + Fees</span>
                <span>·</span>
                <span className="text-[#0F766E] dark:text-[#14B8A6] font-semibold">5.0% Take</span>
              </div>
            </div>
          </div>

          {/* 10. Open Safety Cases */}
          <div
            onClick={() => onNavigate('safety', 'risk_signals')}
            className={`p-4 rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between ${
              kpis.openSafetyCases > 0
                ? 'roomee-glass-card border-red-500/40 bg-red-500/10 dark:bg-red-950/30 hover:border-red-500/60'
                : 'roomee-glass-card roomee-glass-card-hover'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#DC2626] dark:text-red-400">Open Safety Cases</span>
              <ShieldAlert className="w-4 h-4 text-[#DC2626] dark:text-red-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                {kpis.openSafetyCases}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#DC2626]/90 dark:text-red-300 mt-1">
                <span className="font-semibold">Priority Attention</span>
                <span>·</span>
                <span>Zero-Accusation Heuristic</span>
              </div>
            </div>
          </div>

          {/* 11. Pending Verification */}
          <div
            onClick={() => onNavigate('properties', 'verification')}
            className={`p-4 rounded-2xl transition-all duration-200 cursor-pointer group flex flex-col justify-between sm:col-span-2 lg:col-span-2 ${
              kpis.pendingVerification > 0
                ? 'roomee-glass-card border-amber-500/40 bg-amber-500/10 dark:bg-amber-950/30 hover:border-amber-500/60'
                : 'roomee-glass-card roomee-glass-card-hover'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-[#F59E0B]">Pending Verification</span>
              <ShieldCheck className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-700 dark:text-[#F59E0B] tabular-nums">
                {kpis.pendingVerification}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-amber-700/90 dark:text-amber-300 mt-1">
                <span className="font-semibold">KYC & Title Deeds</span>
                <span>·</span>
                <span>Manual Gate Review</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          RECHARTS PERFORMANCE VISUALIZATIONS (Monthly Revenue, Leases, Occupancy)
         ========================================================================= */}
      {analyticsSection}

      {/* =========================================================================
          OPERATIONAL ACTIVITY RADAR & ACTION QUEUE
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Active Dispatches Feed */}
        <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#F59E0B]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Live On-Demand Dispatches ({activeDispatches.length})
              </h4>
            </div>
            <button
              onClick={() => onNavigate('viewings', 'instant_requests')}
              className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {activeDispatches.map((dispatch) => (
              <div
                key={dispatch.id}
                className="p-3 roomee-glass-card rounded-xl text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">{dispatch.id}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/25">
                    {dispatch.status}
                  </span>
                </div>
                <div className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {dispatch.propertyTitle}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[#64748B] dark:text-[#94A3B8] text-[11px]">
                  <span>Hunter: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{dispatch.hunterName}</strong> · Host: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{dispatch.hostName}</strong></span>
                  <span className="tabular-nums text-[#0F766E] dark:text-[#14B8A6] font-semibold">{dispatch.eta}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Priority Action Deck */}
        <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-white/10">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Immediate Action Queue
              </h4>
            </div>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Admin Discretion Required
            </span>
          </div>

          <div className="space-y-2.5">
            {/* Action item 1: Safety Cases */}
            {kpis.openSafetyCases > 0 && (
              <div className="p-3 roomee-glass-card bg-red-500/10 dark:bg-red-950/30 border-red-500/30 rounded-xl flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#DC2626] dark:text-red-300">
                    {kpis.openSafetyCases} Unacknowledged Safety Incidents / Signals
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    High-risk reports received with protected reporter identities.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('safety')}
                  className="px-3 py-1.5 bg-[#DC2626] hover:bg-red-700 text-white font-semibold text-[11px] rounded-xl shrink-0 cursor-pointer transition-colors"
                >
                  Investigate
                </button>
              </div>
            )}

            {/* Action item 2: Pending Verification */}
            {kpis.pendingVerification > 0 && (
              <div className="p-3 roomee-glass-card bg-amber-500/10 dark:bg-amber-950/30 border-amber-500/30 rounded-xl flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-amber-800 dark:text-[#F59E0B]">
                    {kpis.pendingVerification} Property & Landlord Verifications Pending
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    4-Pillar verification requires title deed & liveness review.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('properties', 'verification')}
                  className="px-3 py-1.5 bg-[#F59E0B] hover:bg-amber-600 text-slate-950 font-semibold text-[11px] rounded-xl shrink-0 cursor-pointer transition-colors"
                >
                  Review Desk
                </button>
              </div>
            )}

            {/* Action item 3: Portal KYC & Document Rules */}
            <div className="p-3 roomee-glass-card border-[#0F766E]/30 rounded-xl flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Portal KYC &amp; Required Document Rules
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  Enable or disable KYC per portal and decide which documents are mandatory or optional.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('kyc_policy')}
                className="px-3 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-[11px] rounded-xl shrink-0 cursor-pointer transition-colors"
              >
                Configure Rules
              </button>
            </div>

            {/* Action item 4: Reviews moderation */}
            <div className="p-3 roomee-glass-card rounded-xl flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  Reviews & Verified Viewing Badge Audit
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  Verify reported reviews and enforce anti-tamper deletion policy.
                </p>
              </div>
              <button
                onClick={() => onNavigate('reviews')}
                className="px-3 py-1.5 bg-[#0B1220] dark:bg-white/15 hover:bg-slate-800 dark:hover:bg-white/25 text-white font-semibold text-[11px] rounded-xl shrink-0 cursor-pointer transition-colors"
              >
                Moderate
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
