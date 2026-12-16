import React, { useState } from 'react';
import {
  X,
  Building2,
  MapPin,
  CheckCircle2,
  Lock,
  Unlock,
  Key,
  Users,
  Eye,
  Bookmark,
  Calendar,
  Sparkles,
  TrendingUp,
  Plus,
  Edit3,
  PauseCircle,
  PlayCircle,
  Sliders,
  AlertTriangle,
  UserCheck,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  Phone,
  Mail,
  Info
} from 'lucide-react';
import { PortfolioBuilding, PortfolioUnit, PortfolioUnitStatus, PortfolioFilter } from '../../types/agent.ts';
import { AgentDb } from '../../data/agentDb.ts';
import { EditUnitModal } from './EditUnitModal.tsx';
import { AddUnitModal } from './AddUnitModal.tsx';

interface BuildingDetailDrawerProps {
  buildingId: string;
  isAgentVerified?: boolean;
  onRequireVerification?: () => void;
  onClose: () => void;
  onOpenChatWithLandlord: (landlordName: string) => void;
  onUnauthorizedAction: (building: PortfolioBuilding, action: string) => void;
  onToast: (msg: string) => void;
}

export const BuildingDetailDrawer: React.FC<BuildingDetailDrawerProps> = ({
  buildingId,
  isAgentVerified = true,
  onRequireVerification,
  onClose,
  onOpenChatWithLandlord,
  onUnauthorizedAction,
  onToast,
}) => {
  const [building, setBuilding] = useState<PortfolioBuilding | undefined>(() =>
    AgentDb.getPortfolioBuildingById(buildingId)
  );

  const [activeTab, setActiveTab] = useState<'Units' | 'Overview' | 'Analytics' | 'Agreement'>('Units');
  const [unitFilter, setUnitFilter] = useState<PortfolioFilter>('All');
  const [editingUnit, setEditingUnit] = useState<PortfolioUnit | null>(null);
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);

  // Re-subscribe to AgentDb changes
  React.useEffect(() => {
    const unsub = AgentDb.subscribe(() => {
      setBuilding(AgentDb.getPortfolioBuildingById(buildingId));
    });
    return () => unsub();
  }, [buildingId]);

  if (!building) return null;

  const isAuth = building.isAuthorized && isAgentVerified;

  const handleGuardedAction = (actionName: string, callback: () => void) => {
    if (!isAgentVerified) {
      onRequireVerification?.();
      return;
    }
    if (!building.isAuthorized) {
      onUnauthorizedAction(building, actionName);
      return;
    }
    callback();
  };

  const handleTogglePublish = () => {
    handleGuardedAction('change availability/pause listing', () => {
      const newStatus = AgentDb.toggleBuildingListing(building.id);
      onToast(newStatus ? 'Listing Published live on Roomee' : 'Listing Paused from public search');
    });
  };

  const handleQuickStatusChange = (unit: PortfolioUnit, newStatus: PortfolioUnitStatus) => {
    handleGuardedAction('change unit occupancy status', () => {
      AgentDb.updateUnitStatus(building.id, unit.id, newStatus);
      onToast(`Unit ${unit.unitNumber} marked as ${newStatus}`);
    });
  };

  // Filter units
  const filteredUnits = building.units.filter((u) => {
    if (unitFilter === 'All') return true;
    if (unitFilter === 'Vacant') return u.status === 'VACANT';
    if (unitFilter === 'Occupied') return u.status === 'OCCUPIED';
    if (unitFilter === 'Reserved') return u.status === 'RESERVED';
    if (unitFilter === 'Pending Verification') return u.status === 'PENDING_VERIFICATION';
    if (unitFilter === 'Needs Attention') return u.status === 'NEEDS_ATTENTION';
    return true;
  });

  const vacantCount = building.units.filter((u) => u.status === 'VACANT').length;
  const occupiedCount = building.units.filter((u) => u.status === 'OCCUPIED').length;
  const reservedCount = building.units.filter((u) => u.status === 'RESERVED').length;
  const pendingCount = building.units.filter((u) => u.status === 'PENDING_VERIFICATION').length;
  const attentionCount = building.units.filter((u) => u.status === 'NEEDS_ATTENTION').length;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex justify-end animate-fade-in font-sans">
      <div className="w-full max-w-2xl roomee-glass-modal h-full flex flex-col animate-slide-left border-l border-slate-200/80 dark:border-white/12">
        
        {/* DRAWER HEADER */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#14B8A6]">
                Agent Portfolio Detail
              </span>
              {isAuth ? (
                <span className="text-[10px] font-bold bg-[#16A34A]/20 text-emerald-300 border border-[#16A34A]/35 px-2 py-0.5 rounded-lg flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>Authorized Portfolio</span>
                </span>
              ) : (
                <span className="text-[10px] font-bold bg-[#DC2626]/20 text-rose-300 border border-[#DC2626]/35 px-2 py-0.5 rounded-lg flex items-center gap-1">
                  <Lock className="w-3 h-3 text-rose-400" />
                  <span>Unauthorized (Read-Only)</span>
                </span>
              )}
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Building Title & Verification */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tight">
                  {building.name}
                </h2>
                {building.isVerified && (
                  <span className="text-xs text-[#14B8A6] flex items-center gap-0.5 font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verified</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[#94A3B8] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                <span>{building.location}</span>
              </p>
            </div>

            {/* Status Pill */}
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                building.isPublished
                  ? 'bg-[#16A34A]/20 text-emerald-300 border border-[#16A34A]/40'
                  : 'bg-[#F59E0B]/20 text-amber-300 border border-[#F59E0B]/40'
              }`}>
                {building.isPublished ? '● PUBLISHED' : '⏸ PAUSED'}
              </span>
            </div>
          </div>

          {/* Landlord & Authorization Bar */}
          <div className="p-3 rounded-2xl bg-white/8 border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-[10px] text-[#94A3B8] uppercase font-semibold block">Landlord / Owner:</span>
              <strong className="text-[#F8FAFC] font-bold">{building.landlordName}</strong>
              <span className="text-[10px] text-[#94A3B8] tabular-nums ml-2">({building.landlordPhoneMasked})</span>
            </div>

            {building.authorizationAgreement ? (
              <div className="text-left sm:text-right">
                <span className="text-[10px] text-[#14B8A6] font-semibold uppercase block tabular-nums">
                  Mandate #{building.authorizationAgreement.code}
                </span>
                <span className="text-[11px] text-slate-300 tabular-nums">
                  Valid until {building.authorizationAgreement.expiresDate}
                </span>
              </div>
            ) : (
              <div className="text-left sm:text-right text-rose-300 text-[11px] font-medium">
                No active agent delegation
              </div>
            )}
          </div>

          {/* Metrics Ribbon */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1 text-center tabular-nums">
            <div className="bg-white/8 p-2 rounded-xl border border-white/10">
              <span className="text-sm font-bold text-[#F8FAFC] block">{building.viewsCount}</span>
              <span className="text-[9px] text-[#94A3B8] uppercase tracking-wider block">Views</span>
            </div>
            <div className="bg-white/8 p-2 rounded-xl border border-white/10">
              <span className="text-sm font-bold text-amber-300 block">{building.savesCount}</span>
              <span className="text-[9px] text-[#94A3B8] uppercase tracking-wider block">Saves</span>
            </div>
            <div className="bg-white/8 p-2 rounded-xl border border-white/10">
              <span className="text-sm font-bold text-sky-300 block">{building.viewingRequestsCount}</span>
              <span className="text-[9px] text-[#94A3B8] uppercase tracking-wider block">Tours Req.</span>
            </div>
            <div className="bg-white/8 p-2 rounded-xl border border-white/10">
              <span className="text-sm font-bold text-[#14B8A6] block">{building.completedViewingsCount}</span>
              <span className="text-[9px] text-[#94A3B8] uppercase tracking-wider block">Done</span>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-white/8 p-2 rounded-xl border border-white/10">
              <span className="text-sm font-bold text-emerald-300 block">{building.reservationsCount}</span>
              <span className="text-[9px] text-[#94A3B8] uppercase tracking-wider block">Reserved</span>
            </div>
          </div>
        </div>

        {/* ACTIONS BAR */}
        <div className="bg-slate-100/70 dark:bg-[#0B1220]/60 border-b border-slate-200/80 dark:border-white/10 p-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            onClick={() => handleGuardedAction('edit property metadata', () => onToast('Property editor opened'))}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              isAuth
                ? 'roomee-glass-card roomee-glass-card-hover text-slate-800 dark:text-[#F8FAFC]'
                : 'bg-slate-200/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200/70 dark:border-white/10'
            }`}
          >
            {isAuth ? <Edit3 className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3 text-[#DC2626]" />}
            <span>Edit Property</span>
          </button>

          <button
            onClick={() => handleGuardedAction('add unit to property', () => setShowAddUnitModal(true))}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              isAuth
                ? 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-xs'
                : 'bg-slate-200/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200/70 dark:border-white/10'
            }`}
          >
            {isAuth ? <Plus className="w-3.5 h-3.5 text-[#14B8A6]" /> : <Lock className="w-3 h-3 text-[#DC2626]" />}
            <span>Add Unit</span>
          </button>

          <button
            onClick={() => handleGuardedAction('batch change availability', () => onToast('Availability control panel active'))}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              isAuth
                ? 'roomee-glass-card roomee-glass-card-hover text-slate-800 dark:text-[#F8FAFC]'
                : 'bg-slate-200/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200/70 dark:border-white/10'
            }`}
          >
            {isAuth ? <Sliders className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3 text-[#DC2626]" />}
            <span>Change Availability</span>
          </button>

          <button
            onClick={() => handleGuardedAction('manage viewing hosts', () => onToast('Host assignment desk opened'))}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              isAuth
                ? 'roomee-glass-card roomee-glass-card-hover text-slate-800 dark:text-[#F8FAFC]'
                : 'bg-slate-200/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200/70 dark:border-white/10'
            }`}
          >
            {isAuth ? <UserCheck className="w-3.5 h-3.5 text-[#16A34A]" /> : <Lock className="w-3 h-3 text-[#DC2626]" />}
            <span>Manage Hosts</span>
          </button>

          <button
            onClick={handleTogglePublish}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
              isAuth
                ? 'roomee-glass-card roomee-glass-card-hover text-slate-800 dark:text-[#F8FAFC]'
                : 'bg-slate-200/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200/70 dark:border-white/10'
            }`}
          >
            {isAuth ? (
              building.isPublished ? <PauseCircle className="w-3.5 h-3.5 text-[#F59E0B]" /> : <PlayCircle className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Lock className="w-3 h-3 text-[#DC2626]" />
            )}
            <span>{building.isPublished ? 'Pause Listing' : 'Publish Listing'}</span>
          </button>
        </div>

        {/* Warning banner if unauthorized */}
        {!isAuth && (
          <div className="bg-[#DC2626]/10 border-b border-[#DC2626]/25 p-3 px-4 sm:px-5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>
                <strong>Read-Only Mode:</strong> You are not authorized to edit this property.
              </span>
            </div>
            <button
              onClick={() => onUnauthorizedAction(building, 'request management rights')}
              className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer hover:bg-rose-700"
            >
              Request Rights
            </button>
          </div>
        )}

        {/* Filter Pills for Units */}
        <div className="p-3 border-b border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-[#101B2D]/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 text-xs font-bold">
          {(
            [
              { label: 'All', count: building.units.length },
              { label: 'Vacant', count: vacantCount },
              { label: 'Occupied', count: occupiedCount },
              { label: 'Reserved', count: reservedCount },
              { label: 'Pending Verification', count: pendingCount },
              { label: 'Needs Attention', count: attentionCount },
            ] as const
          ).map((f) => (
            <button
              key={f.label}
              onClick={() => setUnitFilter(f.label)}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 border ${
                unitFilter === f.label
                  ? 'bg-[#0F766E] text-white border-[#14B8A6]/50 shadow-xs'
                  : 'bg-slate-100/80 dark:bg-white/5 text-slate-600 dark:text-[#94A3B8] border-slate-200/80 dark:border-white/10 hover:bg-slate-200/70 dark:hover:bg-white/10'
              }`}
            >
              <span>{f.label}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                unitFilter === f.label ? 'bg-white/20 text-white' : 'bg-slate-200/90 dark:bg-white/10 text-slate-700 dark:text-slate-300'
              }`}>
                {f.count}
              </span>
            </button>
          ))}
        </div>

        {/* UNITS LIST */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 no-scrollbar">
          
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8] pb-1">
            <span className="tabular-nums">
              Showing {filteredUnits.length} of {building.units.length} units in {building.name}
            </span>
            {isAuth && (
              <button
                onClick={() => setShowAddUnitModal(true)}
                className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Unit</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200/70 dark:divide-white/10 rounded-2xl overflow-hidden roomee-glass-panel">
            {filteredUnits.map((unit) => {
              const isVacant = unit.status === 'VACANT';
              const isOccupied = unit.status === 'OCCUPIED';
              const isReserved = unit.status === 'RESERVED';
              const isPending = unit.status === 'PENDING_VERIFICATION';
              const isAttention = unit.status === 'NEEDS_ATTENTION';

              return (
                <div
                  key={unit.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/60 dark:hover:bg-white/5 transition-colors"
                >
                  {/* Unit info */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0B1220] to-[#115E59] text-white border border-[#14B8A6]/30 flex flex-col items-center justify-center shrink-0 tabular-nums">
                      <span className="text-[9px] text-[#94A3B8] uppercase">UNIT</span>
                      <span className="text-sm font-bold text-[#14B8A6]">{unit.unitNumber}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                          Unit {unit.unitNumber} • {unit.unitType}
                        </span>
                        
                        {/* Status Badge */}
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 ${
                          isVacant
                            ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                            : isOccupied
                            ? 'bg-[#DC2626]/15 text-[#DC2626] dark:text-rose-300 border border-[#DC2626]/30'
                            : isReserved
                            ? 'bg-[#F59E0B]/15 text-amber-700 dark:text-amber-300 border border-[#F59E0B]/30'
                            : isPending
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                            : 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                        }`}>
                          <span>
                            {isVacant && '● VACANT'}
                            {isOccupied && '● OCCUPIED'}
                            {isReserved && '● RESERVED'}
                            {isPending && '● PENDING VERIFICATION'}
                            {isAttention && '⚠ NEEDS ATTENTION'}
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-xs tabular-nums">
                        <span className="font-bold text-[#0F766E] dark:text-[#14B8A6]">
                          {unit.rentFormatted}/mo
                        </span>
                        <span className="text-slate-400 dark:text-slate-600">•</span>
                        <span className="text-slate-500 dark:text-[#94A3B8]">Floor {unit.floor}</span>
                        {unit.furnishing && (
                          <>
                            <span className="text-slate-400 dark:text-slate-600">•</span>
                            <span className="text-slate-500 dark:text-[#94A3B8]">{unit.furnishing}</span>
                          </>
                        )}
                      </div>

                      {isAttention && unit.attentionReason && (
                        <p className="text-[11px] font-bold text-purple-800 dark:text-purple-300 mt-1.5 flex items-center gap-1 bg-purple-500/10 p-1.5 px-2.5 rounded-lg border border-purple-500/25">
                          <AlertTriangle className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>{unit.attentionReason}</span>
                        </p>
                      )}

                      {isPending && unit.pendingVerificationDetail && (
                        <p className="text-[11px] font-medium text-sky-800 dark:text-sky-300 mt-1.5 flex items-center gap-1 bg-sky-500/10 p-1.5 px-2.5 rounded-lg border border-sky-500/25">
                          <Info className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span>{unit.pendingVerificationDetail}</span>
                        </p>
                      )}

                      {(isOccupied || isReserved) && unit.tenantName && (
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                          <span className="font-bold text-slate-800 dark:text-slate-200">Tenant: {unit.tenantName}</span>
                          {unit.tenantPhoneMasked && (
                            <span className="text-slate-400 dark:text-[#94A3B8]">{unit.tenantPhoneMasked}</span>
                          )}
                          {unit.leaseExpires && (
                            <span className="text-[10px] text-slate-400 dark:text-[#94A3B8]">({unit.leaseExpires})</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions on Unit */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-white/10 shrink-0">
                    <select
                      value={unit.status}
                      disabled={!isAuth}
                      onChange={(e) => handleQuickStatusChange(unit, e.target.value as PortfolioUnitStatus)}
                      className={`text-xs font-bold px-2.5 py-1.5 rounded-xl border focus:outline-none ${
                        !isAuth
                          ? 'bg-slate-100/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 border-slate-200/80 dark:border-white/10 cursor-not-allowed'
                          : 'roomee-glass-input cursor-pointer'
                      }`}
                      title={!isAuth ? 'Cannot edit: Outside assigned portfolio' : 'Change unit occupancy'}
                    >
                      <option value="VACANT">Vacant</option>
                      <option value="OCCUPIED">Occupied</option>
                      <option value="RESERVED">Reserved</option>
                      <option value="PENDING_VERIFICATION">Pending Verification</option>
                      <option value="NEEDS_ATTENTION">Needs Attention</option>
                    </select>

                    <button
                      onClick={() => handleGuardedAction('edit unit', () => setEditingUnit(unit))}
                      disabled={!isAuth}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                        isAuth
                          ? 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-xs'
                          : 'bg-slate-100/70 dark:bg-white/5 text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-white/10 cursor-not-allowed'
                      }`}
                    >
                      {isAuth ? <Edit3 className="w-3 h-3" /> : <Lock className="w-3 h-3 text-[#DC2626]" />}
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredUnits.length === 0 && (
              <div className="p-8 text-center text-slate-400 dark:text-[#94A3B8] space-y-1">
                <Building2 className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No units match filter "{unitFilter}"</p>
                <p className="text-[11px] text-slate-400 dark:text-[#94A3B8]">Switch filter to 'All' to view all {building.units.length} units</p>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Edit Unit Modal */}
      {editingUnit && (
        <EditUnitModal
          building={building}
          unit={editingUnit}
          onClose={() => setEditingUnit(null)}
          onSuccess={(unitNum) => onToast(`Unit ${unitNum} updated successfully`)}
        />
      )}

      {/* Add Unit Modal */}
      {showAddUnitModal && (
        <AddUnitModal
          building={building}
          isAgentVerified={isAgentVerified}
          onRequireVerification={onRequireVerification}
          onClose={() => setShowAddUnitModal(false)}
          onSuccess={(unitNum) => onToast(`Unit ${unitNum} added to ${building.name}`)}
        />
      )}

    </div>
  );
};
