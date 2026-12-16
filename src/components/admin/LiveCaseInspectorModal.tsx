import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  AlertTriangle,
  Clock,
  MapPin,
  Building,
  User,
  Phone,
  Radio,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Zap,
  Send,
  FileText,
  AlertOctagon
} from 'lucide-react';
import {
  LiveMarketplaceCase,
  LiveOnlineHost,
  LiveMarketplaceDb
} from '../../data/liveMarketplaceDb.ts';
import { CURRENT_ADMIN } from '../../data/mockData.ts';

interface LiveCaseInspectorModalProps {
  caseItem: LiveMarketplaceCase;
  onlineHosts: LiveOnlineHost[];
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const LiveCaseInspectorModal: React.FC<LiveCaseInspectorModalProps> = ({
  caseItem,
  onlineHosts,
  onClose,
  onToast,
}) => {
  // Sensitive uncloak modal state
  const [showUncloakPrompt, setShowUncloakPrompt] = useState(false);
  const [uncloakReason, setUncloakReason] = useState('INCIDENT_INVESTIGATION');
  const [uncloakNotes, setUncloakNotes] = useState('');

  // Rematch modal state
  const [showRematchModal, setShowRematchModal] = useState(false);
  const [selectedHostId, setSelectedHostId] = useState(onlineHosts[0]?.id || '');

  // Issue investigation state
  const [showInvestigationDesk, setShowInvestigationDesk] = useState(false);
  const [investigationNotes, setInvestigationNotes] = useState('');
  const [resolutionAction, setResolutionAction] = useState('MANUAL_HOST_DISPATCH');

  // Cancel & refund modal state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Matching timeout SLA exceeded');

  // Handle Uncloak Customer Location
  const handleConfirmUncloak = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uncloakNotes.trim()) return;

    const fullReason = `${uncloakReason}: ${uncloakNotes}`;
    LiveMarketplaceDb.unlockCustomerLocation(caseItem.id, CURRENT_ADMIN.name, fullReason);
    onToast(`Audited sensitive access granted. Customer coordinates uncloaked.`);
    setShowUncloakPrompt(false);
  };

  // Handle Rematch Host
  const handleConfirmRematch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHostId) return;

    LiveMarketplaceDb.rematchHost(caseItem.id, selectedHostId, CURRENT_ADMIN.name);
    onToast(`Viewing ${caseItem.id} rerouted to chosen online host.`);
    setShowRematchModal(false);
  };

  // Handle Ping Gate Lock
  const handlePingGate = () => {
    LiveMarketplaceDb.pingGateLock(caseItem.id, CURRENT_ADMIN.name);
    onToast(`Pushed remote wake signal to concierge smart lock at ${caseItem.property.title}.`);
  };

  // Handle Cancel & Refund
  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    LiveMarketplaceDb.cancelAndRefund(caseItem.id, cancelReason, CURRENT_ADMIN.name);
    onToast(`Viewing ${caseItem.id} cancelled. KSh 300 M-Pesa refund processed.`);
    setShowCancelModal(false);
  };

  // Handle Resolve Issue Investigation
  const handleConfirmInvestigation = (e: React.FormEvent) => {
    e.preventDefault();
    LiveMarketplaceDb.investigateIssue(
      caseItem.id,
      resolutionAction,
      investigationNotes || 'Staff reviewed logs and restored SLA compliance.',
      CURRENT_ADMIN.name
    );
    onToast(`Incident investigation concluded and logged to audit trail.`);
    setShowInvestigationDesk(false);
  };

  const isIssue = caseItem.status === 'ISSUES';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0B1220]/75 backdrop-blur-md animate-fade-in">
      <div className="roomee-glass-modal relative w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/15 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-[#14B8A6] bg-[#14B8A6]/15 px-2.5 py-1 rounded-lg border border-[#14B8A6]/30 tabular-nums">
              {caseItem.id}
            </span>
            <div>
              <h3 className="text-sm font-bold tracking-tight">
                Authorized Operational Case Inspector
              </h3>
              <p className="text-[11px] text-slate-300">
                Live City Operations Management Desk
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs no-scrollbar">
          {/* Status Ribbon & ETA */}
          <div className="roomee-glass-card p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Current State:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${
                    isIssue
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                      : caseItem.status === 'IN_VIEWING'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : caseItem.status === 'EN_ROUTE'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                      : caseItem.status === 'MATCHED'
                      ? 'bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] border-[#14B8A6]/30'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  }`}
                >
                  {caseItem.status.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-slate-900 dark:text-slate-100 font-semibold mt-1">
                {caseItem.currentStateDescription}
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold block">Live SLA Telemetry</span>
              <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">{caseItem.eta}</span>
            </div>
          </div>

          {/* Issue Alert Banner if in ISSUES state */}
          {isIssue && caseItem.issueDetails && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold">
                  <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>OPERATIONAL INCIDENT: {caseItem.issueDetails.type}</span>
                </div>
                <span className="px-2 py-0.5 bg-rose-600 text-white text-[10px] font-bold rounded-md">
                  {caseItem.issueDetails.severity}
                </span>
              </div>
              <p className="text-[11px] text-rose-800 dark:text-rose-200/90">
                {caseItem.issueDetails.diagnosis}
              </p>
              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowInvestigationDesk(true)}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Investigate &amp; Take Ops Action
                </button>
              </div>
            </div>
          )}

          {/* 2-Column: Property & Host Coordinates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Property Card */}
            <div className="roomee-glass-card p-3.5 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-wider">Property Coordinates</span>
                <Building className="w-3.5 h-3.5" />
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-xs">{caseItem.property.title}</h4>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {caseItem.property.unitNumber} · {caseItem.property.address}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Landlord: {caseItem.property.landlordName}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-white/10 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">Concierge Lock:</span>
                <span
                  className={`font-bold ${
                    caseItem.property.lockStatus === 'ONLINE'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : caseItem.property.lockStatus === 'ACTIVE'
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {caseItem.property.lockStatus}
                </span>
              </div>
            </div>

            {/* Host Card */}
            <div className="roomee-glass-card p-3.5 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-wider">Assigned Host</span>
                <Radio className="w-3.5 h-3.5 text-emerald-500" />
              </div>

              {caseItem.host ? (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full border border-slate-200 dark:border-white/15 overflow-hidden shrink-0">
                    <img
                      src={caseItem.host.avatar}
                      alt={caseItem.host.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      <span>{caseItem.host.name}</span>
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {caseItem.host.phone} · ★ {caseItem.host.rating}
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                      {caseItem.host.completedTours} completed viewings
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-2 text-slate-500 dark:text-slate-400 text-center">
                  <span>No host assigned yet. Dispatch engine actively searching.</span>
                </div>
              )}
            </div>
          </div>

          {/* Customer Account Reference & Privacy Protection Box */}
          <div className="p-4 bg-teal-500/5 dark:bg-[#14B8A6]/10 border border-[#14B8A6]/30 rounded-2xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                  Customer Account Reference &amp; Privacy Protocol
                </span>
              </div>

              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-lg bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 tabular-nums">
                Ref: {caseItem.customer.accountRef}
              </span>
            </div>

            {/* Customer coordinates view */}
            <div className="roomee-glass-card grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3 rounded-xl">
              <div>
                <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold block">Customer Identity</span>
                <strong className="text-slate-900 dark:text-white">
                  {caseItem.customer.isPreciseLocationRevealed
                    ? caseItem.customer.fullNameSensitive
                    : caseItem.customer.nameMasked}
                </strong>
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] tabular-nums">
                  {caseItem.customer.isPreciseLocationRevealed
                    ? caseItem.customer.phoneSensitive
                    : caseItem.customer.phoneMasked}
                </span>
              </div>

              <div>
                <span className="text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold block">Location Data</span>
                {caseItem.customer.isPreciseLocationRevealed ? (
                  <div>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold block text-[11px] tabular-nums">
                      ✓ Exact GPS Uncloaked: {caseItem.customer.preciseCoordinates.lat.toFixed(4)}, {caseItem.customer.preciseCoordinates.lng.toFixed(4)}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Authorized by {caseItem.customer.unlockedBy} at {caseItem.customer.unlockedAt}
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[#0F766E] dark:text-[#14B8A6] font-medium block text-[11px]">
                      {caseItem.customer.approxLocation}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Precise coordinates hidden from ordinary admins
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Sensitive Access Button */}
            {!caseItem.customer.isPreciseLocationRevealed && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Requires legitimate operational need. Access will be audited.
                </span>
                <button
                  type="button"
                  onClick={() => setShowUncloakPrompt(true)}
                  className="px-3 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Unlock className="w-3 h-3 text-amber-300" />
                  <span>Request Geolocation Unlock (Audited)</span>
                </button>
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Incident &amp; Operational Timeline
            </h4>
            <div className="space-y-1.5 border-l-2 border-slate-200 dark:border-white/15 pl-3">
              {caseItem.timeline.map((item, idx) => (
                <div key={idx} className="relative pb-2">
                  <span className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-[#14B8A6] border-2 border-white dark:border-[#0B1220]" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{item.event}</span>
                    <span className="text-slate-400 text-[10px] tabular-nums">{item.time}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    By: <strong className="text-slate-700 dark:text-slate-200">{item.actor}</strong>
                    {item.details && <span> · {item.details}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Relevant Support Controls */}
          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Relevant Operational Support Controls
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRematchModal(true)}
                className="px-3.5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>Rematch Host / Reroute Dispatch</span>
              </button>

              <button
                type="button"
                onClick={handlePingGate}
                className="roomee-glass-card-hover px-3.5 py-2 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                <span>Ping Concierge Smart Lock</span>
              </button>

              <button
                type="button"
                onClick={() => onToast(`Sent priority notification push to ${caseItem.customer.accountRef}`)}
                className="roomee-glass-card-hover px-3.5 py-2 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                <span>Send Push Notice</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-3.5 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Cancel &amp; Issue Full Refund</span>
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-100/70 dark:bg-white/5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Active Case {caseItem.id} · Audit Protocol v2.4
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Close Inspector
          </button>
        </div>
      </div>

      {/* SUB-MODAL 1: SENSITIVE ACCESS JUSTIFICATION PROMPT */}
      {showUncloakPrompt && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/80 backdrop-blur-md animate-fade-in">
          <form
            onSubmit={handleConfirmUncloak}
            className="roomee-glass-modal w-full max-w-md rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-slate-900 dark:text-white">
              <Lock className="w-5 h-5 text-[#0F766E] dark:text-[#14B8A6]" />
              <div>
                <h4 className="font-bold text-sm">
                  Legitimate Operational Need Verification
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Required to protect customer privacy under Platform Constitution.
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-[11px] text-rose-800 dark:text-rose-200 leading-relaxed">
              <strong>MANDATORY AUDIT WARNING:</strong> Uncloaking precise customer geolocation is strictly restricted to active emergency coordination or dispute handling. This event is logged with your Operator ID: <strong>{CURRENT_ADMIN.name}</strong>, IP, and timestamp.
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Operational Need Justification
              </label>
              <select
                value={uncloakReason}
                onChange={(e) => setUncloakReason(e.target.value)}
                className="roomee-glass-input w-full p-2.5 rounded-xl text-xs font-semibold"
              >
                <option value="EMERGENCY_ASSISTANCE">Customer Emergency Assistance / Safety Alert</option>
                <option value="INCIDENT_INVESTIGATION">Failed Matching / Host No-Show Investigation</option>
                <option value="GATE_ACCESS_OBSTRUCTION">Concierge Gate Access Failure Support</option>
                <option value="DISPUTE_VERIFICATION">Viewing Fee Dispute Audit</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Operational Investigation Notes (Mandatory)
              </label>
              <textarea
                rows={2}
                value={uncloakNotes}
                onChange={(e) => setUncloakNotes(e.target.value)}
                placeholder="Describe reason for uncloaking precise GPS coordinates..."
                className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUncloakPrompt(false)}
                className="roomee-glass-card-hover px-3.5 py-2 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                Confirm &amp; Log to Audit Trail
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 2: REMATCH HOST MODAL */}
      {showRematchModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/80 backdrop-blur-md animate-fade-in">
          <form
            onSubmit={handleConfirmRematch}
            className="roomee-glass-modal w-full max-w-md rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                Manual Emergency Host Dispatch
              </h4>
              <button
                type="button"
                onClick={() => setShowRematchModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Select an available accredited host currently patrolling nearby:
            </p>

            <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar">
              {onlineHosts.map((h) => (
                <label
                  key={h.id}
                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                    selectedHostId === h.id
                      ? 'bg-[#0F766E] text-white border-[#14B8A6]/60'
                      : 'roomee-glass-card text-slate-800 dark:text-slate-200 hover:border-[#14B8A6]/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="host"
                      value={h.id}
                      checked={selectedHostId === h.id}
                      onChange={() => setSelectedHostId(h.id)}
                      className="hidden"
                    />
                    <img src={h.avatar} alt={h.name} className="w-8 h-8 rounded-full object-cover" />
                    <div>
                      <div className="font-bold text-xs">{h.name}</div>
                      <div className={`text-[10px] tabular-nums ${selectedHostId === h.id ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                        {h.sector} · ★ {h.rating}
                      </div>
                    </div>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                    selectedHostId === h.id
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  }`}>
                    {h.status}
                  </span>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRematchModal(false)}
                className="roomee-glass-card-hover px-3.5 py-2 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                Dispatch Selected Host
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 3: INVESTIGATION DESK MODAL */}
      {showInvestigationDesk && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/80 backdrop-blur-md animate-fade-in">
          <form
            onSubmit={handleConfirmInvestigation}
            className="roomee-glass-modal w-full max-w-lg rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
                <AlertOctagon className="w-5 h-5" />
                <h4 className="font-bold text-sm">
                  Incident Support &amp; Matching Investigation Desk
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowInvestigationDesk(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="roomee-glass-card p-3 rounded-xl text-xs space-y-1">
              <span className="font-bold text-slate-900 dark:text-white">Automated System Diagnosis:</span>
              <p className="text-slate-600 dark:text-slate-300">{caseItem.issueDetails?.diagnosis}</p>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Resolution Action
              </label>
              <select
                value={resolutionAction}
                onChange={(e) => setResolutionAction(e.target.value)}
                className="roomee-glass-input w-full p-2.5 rounded-xl text-xs font-semibold"
              >
                <option value="MANUAL_HOST_DISPATCH">Emergency Manual Host Dispatch + Priority Alert</option>
                <option value="CANCEL_AND_GOODWILL_CREDIT">Cancel Tour + Full Refund + KSh 500 Goodwill Credit</option>
                <option value="CONCIERGE_TECH_OVERRIDE">Smart Lock Hub Manual Telemetry Reboot</option>
                <option value="RESOLVE_AND_CLOSE">Mark Incident Resolved (Confirmed with Customer)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Investigation Findings &amp; Action Notes
              </label>
              <textarea
                rows={3}
                value={investigationNotes}
                onChange={(e) => setInvestigationNotes(e.target.value)}
                placeholder="Log findings, caretaker contact details, and resolution rationale..."
                className="roomee-glass-input w-full p-2.5 text-xs rounded-xl"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInvestigationDesk(false)}
                className="roomee-glass-card-hover px-3.5 py-2 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                Conclude Investigation &amp; Log Audit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 4: CANCEL & REFUND */}
      {showCancelModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#0B1220]/80 backdrop-blur-md animate-fade-in">
          <form
            onSubmit={handleConfirmCancel}
            className="roomee-glass-modal w-full max-w-md rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold">
              <RotateCcw className="w-5 h-5" />
              <span>Cancel Viewing &amp; Process M-Pesa Reversal</span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              This will immediately terminate viewing <strong>{caseItem.id}</strong> and trigger an automated M-Pesa B2C refund of <span className="tabular-nums font-semibold">KSh 300</span> to customer <strong>{caseItem.customer.accountRef}</strong>.
            </p>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Cancellation Reason
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="roomee-glass-input w-full p-2.5 rounded-xl text-xs"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="roomee-glass-card-hover px-3.5 py-2 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
              >
                Confirm Full M-Pesa Refund
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
