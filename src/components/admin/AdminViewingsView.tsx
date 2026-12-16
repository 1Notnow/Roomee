import React, { useState } from 'react';
import {
  Eye,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Unlock,
  MapPin,
  Calendar,
  ShieldAlert,
  ArrowRight,
  Users
} from 'lucide-react';
import {
  AdminInstantRequest,
  AdminViewingDispute,
  ViewingSubcategory,
  AdminControlCenterStore
} from '../../data/adminControlCenterDb.ts';
import { AdminHostCoverageAnalyticsView } from './AdminHostCoverageAnalyticsView.tsx';

interface AdminViewingsViewProps {
  currentSubcat: ViewingSubcategory;
  onSelectSubcat: (subcat: ViewingSubcategory) => void;
  instantRequests: AdminInstantRequest[];
  disputes: AdminViewingDispute[];
  emergencyOverride: boolean;
  onToggleEmergencyOverride: () => void;
  onToast: (msg: string) => void;
}

export const AdminViewingsView: React.FC<AdminViewingsViewProps> = ({
  currentSubcat,
  onSelectSubcat,
  instantRequests,
  disputes,
  emergencyOverride,
  onToggleEmergencyOverride,
  onToast,
}) => {
  const [selectedDispute, setSelectedDispute] = useState<AdminViewingDispute | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  const handleResolveDispute = (
    disputeId: string,
    decision: 'REFUNDED_TO_HUNTER' | 'RELEASED_TO_HOST' | 'DISMISSED'
  ) => {
    const notes = resolutionNotes || `Admin resolved dispute as ${decision}`;
    AdminControlCenterStore.resolveDispute(disputeId, decision, notes);
    onToast(`Dispute resolved: ${decision}`);
    setSelectedDispute(null);
    setResolutionNotes('');
  };

  return (
    <div className="space-y-4">
      {/* Subcategory Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 roomee-glass-panel p-3 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => onSelectSubcat('instant_requests')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'instant_requests'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="tabular-nums">Instant Requests ({instantRequests.length})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('scheduled_viewings')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'scheduled_viewings'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Scheduled Viewings</span>
          </button>

          <button
            onClick={() => onSelectSubcat('disputes')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'disputes'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />
            <span className="tabular-nums">Disputes ({disputes.filter((d) => d.status === 'OPEN').length})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('host_coverage')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'host_coverage'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Host Coverage</span>
            <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-md bg-[#DC2626] text-white font-bold">
              4 Deficits
            </span>
          </button>
        </div>

        {/* Master Lock Override button */}
        <button
          onClick={onToggleEmergencyOverride}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
            emergencyOverride
              ? 'bg-[#DC2626] text-white shadow-lg shadow-red-600/20'
              : 'roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#0F766E]/40'
          }`}
        >
          {emergencyOverride ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          <span>{emergencyOverride ? 'Master Lock ACTIVE' : 'Master Lock Standby'}</span>
        </button>
      </div>

      {/* 1. INSTANT REQUESTS */}
      {currentSubcat === 'instant_requests' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-bold uppercase tracking-wider">
              Live Instant On-Demand Dispatches (15m SLA)
            </span>
            <span className="font-medium">Real-time GPS Tracking</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {instantRequests.map((req) => (
              <div
                key={req.id}
                className="roomee-glass-card p-4 rounded-2xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">{req.id}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-[#F59E0B] border border-amber-500/25 font-bold truncate">
                      {req.neighborhood}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                      req.status === 'IN_VIEWING'
                        ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                        : req.status === 'HOST_EN_ROUTE'
                        ? 'bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#0F766E]/30'
                        : req.status === 'COMPLETED'
                        ? 'bg-slate-500/15 text-[#64748B] dark:text-[#94A3B8] border border-slate-500/25'
                        : 'bg-amber-500/15 text-amber-800 dark:text-[#F59E0B] border border-amber-500/30'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                <div>
                  <h4 className="font-bold text-[#0F172A] dark:text-[#F8FAFC] text-xs">{req.propertyTitle}</h4>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Hunter: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{req.hunterName}</strong> · Host: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{req.hostName}</strong>
                  </div>
                </div>

                <div className="p-2.5 roomee-glass-panel rounded-xl flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[#64748B] dark:text-[#94A3B8] text-[11px]">{req.eta}</span>
                  <span className="font-bold text-[#0F766E] dark:text-[#14B8A6]">KSh {req.escrowFee} Fee</span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-white/10 text-[11px]">
                  <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">Requested {req.requestedAt}</span>
                  {req.lockOverrideAvailable && (
                    <button
                      onClick={() => onToast(`Pinging concierge gate smart lock for ${req.propertyTitle}...`)}
                      className="text-[#0F766E] dark:text-[#14B8A6] hover:underline font-semibold cursor-pointer"
                    >
                      Ping Lock Telemetry
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. SCHEDULED VIEWINGS */}
      {currentSubcat === 'scheduled_viewings' && (
        <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
            <div>
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
                Confirmed Scheduled Viewings Pipeline
              </h4>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Booked physical walkthroughs with verified caretakers &amp; accredited agents.
              </p>
            </div>
            <span className="text-[11px] tabular-nums text-[#16A34A] dark:text-emerald-400 font-bold">
              34 Tours Scheduled This Week
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                id: 'SCH-101',
                time: 'Today, 2:30 PM',
                hunter: 'Maya Wanjiku',
                host: 'James K. (Accredited)',
                property: 'Sunrise Apartments 2B, Westlands',
                status: 'CONFIRMED',
              },
              {
                id: 'SCH-102',
                time: 'Today, 4:00 PM',
                hunter: 'Jordan Kariuki',
                host: 'Elena Kiprop',
                property: 'The Obsidian Loft 4B, Kilimani',
                status: 'CONFIRMED',
              },
              {
                id: 'SCH-103',
                time: 'Tomorrow, 10:00 AM',
                hunter: 'Faith Muthoni',
                host: 'Sarah M. Wambui (Agent)',
                property: 'Parklands Executive Residency 7C',
                status: 'PENDING_HOST_CHECKIN',
              },
            ].map((tour) => (
              <div
                key={tour.id}
                className="p-3.5 roomee-glass-card rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">{tour.id}</span>
                    <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">{tour.time}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30">
                      {tour.status}
                    </span>
                  </div>
                  <div className="text-[#0F172A] dark:text-[#F8FAFC] font-bold mt-1">{tour.property}</div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Hunter: {tour.hunter} · Host: {tour.host}
                  </div>
                </div>

                <button
                  onClick={() => onToast(`Dispatched reminder SMS to ${tour.hunter} and ${tour.host}`)}
                  className="px-3 py-1.5 roomee-glass-card hover:border-[#0F766E]/40 rounded-xl text-[#0F172A] dark:text-[#F8FAFC] font-semibold self-start sm:self-center cursor-pointer transition-colors"
                >
                  Send Reminder
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. DISPUTES */}
      {currentSubcat === 'disputes' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-bold uppercase tracking-wider">
              Viewing Access &amp; Tardiness Dispute Desk
            </span>
            <span className="tabular-nums">Fair Settlement SLA &lt; 2h</span>
          </div>

          <div className="space-y-3">
            {disputes.map((dispute) => (
              <div
                key={dispute.id}
                className="roomee-glass-card border-red-500/30 p-4 rounded-2xl space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">{dispute.id}</span>
                    <span className="text-[10px] tabular-nums px-2 py-0.5 rounded-md roomee-glass-panel text-[#64748B] dark:text-[#94A3B8]">
                      Ref: {dispute.viewingId}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                        dispute.status === 'OPEN'
                          ? 'bg-red-500/15 text-[#DC2626] dark:text-red-300 border border-red-500/30'
                          : dispute.status === 'INVESTIGATING'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-[#F59E0B] border border-amber-500/30'
                          : 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                      }`}
                    >
                      {dispute.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">{dispute.filedAt}</span>
                </div>

                <div>
                  <h4 className="font-bold text-xs text-[#0F172A] dark:text-[#F8FAFC]">{dispute.propertyTitle}</h4>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Hunter: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{dispute.hunterName}</strong> vs Host: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{dispute.hostName}</strong>
                  </div>
                </div>

                <div className="p-3 bg-red-500/10 dark:bg-red-950/30 border border-red-500/25 rounded-xl text-xs text-[#0F172A] dark:text-[#F8FAFC]">
                  <span className="font-bold text-[#DC2626] dark:text-red-300 block text-[10px] uppercase mb-0.5">Dispute Reason:</span>
                  {dispute.disputeReason}
                </div>

                {dispute.notes && (
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] italic">
                    Note: {dispute.notes}
                  </div>
                )}

                {dispute.status !== 'REFUNDED_TO_HUNTER' && dispute.status !== 'RELEASED_TO_HOST' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                    <button
                      onClick={() => handleResolveDispute(dispute.id, 'REFUNDED_TO_HUNTER')}
                      className="px-3 py-1.5 bg-[#DC2626] hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums"
                    >
                      Refund KSh {dispute.claimedAmount} to Hunter
                    </button>
                    <button
                      onClick={() => handleResolveDispute(dispute.id, 'RELEASED_TO_HOST')}
                      className="px-3 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Release to Host
                    </button>
                    <button
                      onClick={() => handleResolveDispute(dispute.id, 'DISMISSED')}
                      className="px-3 py-1.5 roomee-glass-card text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. HOST COVERAGE ANALYTICS */}
      {currentSubcat === 'host_coverage' && (
        <AdminHostCoverageAnalyticsView onToast={onToast} />
      )}
    </div>
  );
};
