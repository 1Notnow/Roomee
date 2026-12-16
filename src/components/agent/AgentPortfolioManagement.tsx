import React, { useState, useEffect } from 'react';
import {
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
  Filter,
  Search,
  Layers,
  ArrowRight,
  Check,
  Briefcase
} from 'lucide-react';
import {
  PortfolioBuilding,
  PortfolioUnit,
  PortfolioFilter,
  PortfolioGroupBy,
  PortfolioUnitStatus
} from '../../types/agent.ts';
import { AgentDb } from '../../data/agentDb.ts';
import { BuildingDetailDrawer } from './BuildingDetailDrawer.tsx';
import { UnauthorizedPropertyModal } from './UnauthorizedPropertyModal.tsx';
import { AddUnitModal } from './AddUnitModal.tsx';

interface AgentPortfolioManagementProps {
  isAgentVerified?: boolean;
  onRequireVerification?: () => void;
  onOpenChat?: (clientName: string) => void;
  onPromoteBuilding?: (building: PortfolioBuilding) => void;
  onToast: (msg: string) => void;
}

export const AgentPortfolioManagement: React.FC<AgentPortfolioManagementProps> = ({
  isAgentVerified = true,
  onRequireVerification,
  onOpenChat,
  onPromoteBuilding,
  onToast,
}) => {
  const [buildings, setBuildings] = useState<PortfolioBuilding[]>(() =>
    AgentDb.getPortfolioBuildings()
  );

  // Filters: All | Vacant | Occupied | Reserved | Pending Verification | Needs Attention
  const [activeFilter, setActiveFilter] = useState<PortfolioFilter>('All');

  // Group by: Landlord | Building | Location
  const [activeGroupBy, setActiveGroupBy] = useState<PortfolioGroupBy>('Landlord');

  // Scope: 'assigned' (Sarah's 84 units) vs 'all' (Includes external/unauthorized)
  const [portfolioScope, setPortfolioScope] = useState<'assigned' | 'all'>('assigned');

  // Search query
  const [searchQuery, setSearchQuery] = useState('');

  // Selected building for deep management
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);

  // Security guard modal state
  const [unauthorizedTarget, setUnauthorizedTarget] = useState<{
    building: PortfolioBuilding;
    action: string;
  } | null>(null);

  // Quick Add Unit state
  const [addingUnitForBuilding, setAddingUnitForBuilding] = useState<PortfolioBuilding | null>(null);

  useEffect(() => {
    const unsub = AgentDb.subscribe(() => {
      setBuildings(AgentDb.getPortfolioBuildings());
    });
    return () => unsub();
  }, []);

  // Filter buildings by scope and search
  const visibleBuildings = buildings.filter((b) => {
    if (portfolioScope === 'assigned' && !b.isAuthorized) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = b.name.toLowerCase().includes(q);
      const matchLandlord = b.landlordName.toLowerCase().includes(q);
      const matchLoc = b.location.toLowerCase().includes(q);
      const matchUnit = b.units.some((u) => u.unitNumber.toLowerCase().includes(q));
      return matchName || matchLandlord || matchLoc || matchUnit;
    }
    return true;
  });

  // Calculate dynamic stats across assigned portfolio
  const assignedBuildings = buildings.filter((b) => b.isAuthorized);
  const totalAssignedUnits = assignedBuildings.reduce((sum, b) => sum + b.units.length, 0);
  const totalVacantUnits = assignedBuildings.reduce(
    (sum, b) => sum + b.units.filter((u) => u.status === 'VACANT').length,
    0
  );
  const totalOccupiedUnits = assignedBuildings.reduce(
    (sum, b) => sum + b.units.filter((u) => u.status === 'OCCUPIED').length,
    0
  );
  const totalReservedUnits = assignedBuildings.reduce(
    (sum, b) => sum + b.units.filter((u) => u.status === 'RESERVED').length,
    0
  );
  const totalPendingUnits = assignedBuildings.reduce(
    (sum, b) => sum + b.units.filter((u) => u.status === 'PENDING_VERIFICATION').length,
    0
  );
  const totalAttentionUnits = assignedBuildings.reduce(
    (sum, b) => sum + b.units.filter((u) => u.status === 'NEEDS_ATTENTION').length,
    0
  );

  // Guarded actions
  const handleAttemptAction = (building: PortfolioBuilding, actionName: string, actionFn: () => void) => {
    if (!isAgentVerified) {
      onRequireVerification?.();
      return;
    }
    if (!building.isAuthorized) {
      setUnauthorizedTarget({ building, action: actionName });
      return;
    }
    actionFn();
  };

  // Helper to filter units of a building according to activeFilter
  const getBuildingFilteredUnits = (building: PortfolioBuilding) => {
    if (activeFilter === 'All') return building.units;
    if (activeFilter === 'Vacant') return building.units.filter((u) => u.status === 'VACANT');
    if (activeFilter === 'Occupied') return building.units.filter((u) => u.status === 'OCCUPIED');
    if (activeFilter === 'Reserved') return building.units.filter((u) => u.status === 'RESERVED');
    if (activeFilter === 'Pending Verification')
      return building.units.filter((u) => u.status === 'PENDING_VERIFICATION');
    if (activeFilter === 'Needs Attention')
      return building.units.filter((u) => u.status === 'NEEDS_ATTENTION');
    return building.units;
  };

  return (
    <div className="space-y-4 font-sans">
      
      {/* 1. HEADER & METRICS BAR */}
      <div className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
                Agent Portfolio Management
              </h2>
              <span className="text-[10px] font-bold bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Authorized Agency Portfolio</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Manage buildings & units explicitly authorized under verified Landlord representation mandates
            </p>
          </div>

          {/* Scope Selector */}
          <div className="flex items-center bg-slate-100/80 dark:bg-[#0B1220]/70 p-1 rounded-xl border border-slate-200/80 dark:border-white/10 text-xs font-bold self-start sm:self-auto">
            <button
              onClick={() => setPortfolioScope('assigned')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                portfolioScope === 'assigned'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Assigned ({totalAssignedUnits} Units)</span>
            </button>
            <button
              onClick={() => setPortfolioScope('all')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                portfolioScope === 'all'
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Lock className="w-3.5 h-3.5 text-[#DC2626] dark:text-rose-400" />
              <span>All Market (+External)</span>
            </button>
          </div>
        </div>

        {/* 2. UNIT OCCUPANCY FILTERS */}
        <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8]">
              Unit Occupancy Filters
            </span>
            <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Viewing: <strong className="text-slate-900 dark:text-[#F8FAFC]">{activeFilter} Units</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs font-bold">
            {(
              [
                { label: 'All', count: totalAssignedUnits, badge: 'bg-slate-900 dark:bg-white/20 text-white' },
                { label: 'Vacant', count: totalVacantUnits, badge: 'bg-[#16A34A] text-white' },
                { label: 'Occupied', count: totalOccupiedUnits, badge: 'bg-slate-600 text-white' },
                { label: 'Reserved', count: totalReservedUnits, badge: 'bg-[#F59E0B] text-slate-950' },
                { label: 'Pending Verification', count: totalPendingUnits, badge: 'bg-sky-600 text-white' },
                { label: 'Needs Attention', count: totalAttentionUnits, badge: 'bg-purple-600 text-white' },
              ] as const
            ).map((filter) => {
              const isSelected = activeFilter === filter.label;
              return (
                <button
                  key={filter.label}
                  onClick={() => setActiveFilter(filter.label)}
                  className={`px-3 py-2 rounded-xl whitespace-nowrap cursor-pointer transition-colors flex items-center gap-2 border ${
                    isSelected
                      ? 'bg-[#0F766E] text-white border-[#14B8A6]/50 shadow-xs'
                      : 'roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span>{filter.label}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold tabular-nums ${
                      isSelected ? 'bg-white/20 text-white' : filter.badge
                    }`}
                  >
                    {filter.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. GROUP BY & SEARCH */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
          
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-500 dark:text-[#94A3B8] uppercase tracking-wider">
              Group by:
            </span>
            <div className="flex items-center bg-slate-100/80 dark:bg-[#0B1220]/70 p-1 rounded-xl border border-slate-200/80 dark:border-white/10 text-xs font-bold">
              {(['Landlord', 'Building', 'Location'] as const).map((group) => (
                <button
                  key={group}
                  onClick={() => setActiveGroupBy(group)}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    activeGroupBy === group
                      ? 'bg-[#0F766E] text-white shadow-xs font-bold'
                      : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {group}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by building, landlord, unit, area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="roomee-glass-input w-full h-9 pl-8 pr-3 text-xs rounded-xl"
            />
          </div>

        </div>

      </div>

      {visibleBuildings.length === 0 && (
        <div className="roomee-glass-panel rounded-3xl p-8 text-center space-y-2.5">
          <Building2 className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
            {isAgentVerified ? 'No Authorized Portfolio Buildings Yet' : 'Portfolio Actions Locked Until Verified'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] max-w-md mx-auto">
            {isAgentVerified
              ? 'Once a landlord delegates a building mandate to your agency account, properties and units will appear here.'
              : 'Complete agent account & EARB verification first. Unverified accounts cannot list properties or add units.'}
          </p>
          {!isAgentVerified && onRequireVerification && (
            <button
              type="button"
              onClick={onRequireVerification}
              className="mt-2 h-11 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Complete Agent Verification</span>
            </button>
          )}
        </div>
      )}

      {/* GROUP BY: LANDLORD */}
      {visibleBuildings.length > 0 && activeGroupBy === 'Landlord' && (
        <div className="space-y-4">
          {Array.from(new Set(visibleBuildings.map((b) => b.landlordName))).map((landlordName) => {
            const landlordBuildings = visibleBuildings.filter((b) => b.landlordName === landlordName);
            const isAuthorizedLandlord = landlordBuildings.some((b) => b.isAuthorized);
            const totalLandlordUnits = landlordBuildings.reduce((sum, b) => sum + b.units.length, 0);
            const totalLandlordVacant = landlordBuildings.reduce(
              (sum, b) => sum + b.units.filter((u) => u.status === 'VACANT').length,
              0
            );

            return (
              <div
                key={landlordName}
                className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-[#94A3B8] block">
                      LANDLORD:
                    </span>
                    <div className="flex items-center gap-2 flex-wrap mt-0.5">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
                        {landlordName}
                      </h3>
                      {isAuthorizedLandlord ? (
                        <span className="text-[10px] font-bold bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Check className="w-3 h-3 stroke-[3]" />
                          <span>Authorized Mandate</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold bg-[#DC2626]/10 text-[#DC2626] dark:text-rose-300 border border-[#DC2626]/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Outside Assigned Portfolio</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 text-xs tabular-nums flex-wrap">
                    <span className="text-slate-600 dark:text-[#94A3B8]">
                      <strong className="text-slate-900 dark:text-[#F8FAFC]">{landlordBuildings.length}</strong> Buildings
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">•</span>
                    <span className="text-slate-600 dark:text-[#94A3B8]">
                      <strong className="text-slate-900 dark:text-[#F8FAFC]">{totalLandlordUnits}</strong> Total Units
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">•</span>
                    <span className="text-[#16A34A] dark:text-emerald-400 font-bold">
                      {totalLandlordVacant} Vacant
                    </span>
                  </div>
                </div>

                {/* Buildings grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {landlordBuildings.map((building) => {
                    const bUnits = building.units;
                    const vacantCount = bUnits.filter((u) => u.status === 'VACANT').length;
                    const occupiedCount = bUnits.filter((u) => u.status === 'OCCUPIED').length;
                    const reservedCount = bUnits.filter((u) => u.status === 'RESERVED').length;
                    const filteredUnits = getBuildingFilteredUnits(building);

                    return (
                      <div
                        key={building.id}
                        className={`p-4 rounded-2xl border transition-colors space-y-3 relative ${
                          building.isAuthorized
                            ? 'roomee-glass-card roomee-glass-card-hover'
                            : 'bg-[#DC2626]/5 border-[#DC2626]/25'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight truncate">
                              {building.name}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-[#94A3B8] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#14B8A6] shrink-0" />
                              <span className="truncate">{building.location}</span>
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                              building.isPublished
                                ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                                : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                            }`}>
                              {building.isPublished ? 'Published' : 'Paused'}
                            </span>
                            {!building.isAuthorized && (
                              <span className="text-[9px] text-[#DC2626] dark:text-rose-400 mt-0.5 font-bold flex items-center gap-0.5 justify-end">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Read-Only</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-100/70 dark:bg-[#0B1220]/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10 text-center tabular-nums">
                          <div className="p-1">
                            <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] block">{building.totalUnits} units</span>
                            <span className="text-[9px] text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider block">Total</span>
                          </div>
                          <div className="p-1 bg-[#16A34A]/10 rounded-lg border border-[#16A34A]/20">
                            <span className="text-sm font-bold text-[#16A34A] dark:text-emerald-300 block">{vacantCount} vacant</span>
                            <span className="text-[9px] text-[#16A34A] dark:text-emerald-400 uppercase tracking-wider block">Available</span>
                          </div>
                          <div className="p-1">
                            <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block">{occupiedCount} occupied</span>
                            <span className="text-[9px] text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider block">Rented</span>
                          </div>
                          <div className="p-1">
                            <span className="text-sm font-bold text-[#F59E0B] block">{reservedCount} reserved</span>
                            <span className="text-[9px] text-slate-400 dark:text-[#94A3B8] uppercase tracking-wider block">Escrow</span>
                          </div>
                        </div>

                        {/* Unit Preview pills */}
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#94A3B8]">
                            <span className="font-bold tabular-nums">
                              Units Preview ({filteredUnits.length} shown):
                            </span>
                            <button
                              onClick={() => setSelectedBuildingId(building.id)}
                              className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Manage All Units</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto no-scrollbar">
                            {filteredUnits.slice(0, 6).map((u) => (
                              <button
                                key={u.id}
                                onClick={() => setSelectedBuildingId(building.id)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold tabular-nums border flex items-center gap-1 cursor-pointer transition-colors ${
                                  u.status === 'VACANT'
                                    ? 'bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300 border-[#16A34A]/25 hover:bg-[#16A34A]/20'
                                    : u.status === 'OCCUPIED'
                                    ? 'bg-slate-100/80 dark:bg-white/10 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
                                    : u.status === 'RESERVED'
                                    ? 'bg-[#F59E0B]/10 text-amber-700 dark:text-amber-300 border-[#F59E0B]/25'
                                    : u.status === 'NEEDS_ATTENTION'
                                    ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25'
                                    : 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25'
                                }`}
                              >
                                <span>{u.unitNumber}</span>
                                <span className="opacity-70 text-[9px]">{u.unitType}</span>
                              </button>
                            ))}
                            {filteredUnits.length > 6 && (
                              <button
                                onClick={() => setSelectedBuildingId(building.id)}
                                className="px-2 py-1 rounded-lg text-[10px] font-bold tabular-nums bg-slate-100/80 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 cursor-pointer hover:bg-slate-200/80 dark:hover:bg-white/15"
                              >
                                +{filteredUnits.length - 6} more
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Quick action buttons */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                          <button
                            onClick={() => setSelectedBuildingId(building.id)}
                            className="py-2 px-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-xs"
                          >
                            <Building2 className="w-3.5 h-3.5 text-[#14B8A6]" />
                            <span>Manage</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleAttemptAction(building, 'promote listing', () =>
                                onPromoteBuilding?.(building)
                              )
                            }
                            className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                              building.isAuthorized && isAgentVerified && building.isPublished
                                ? 'bg-[#115E59] hover:bg-[#0F766E] text-white shadow-xs'
                                : 'bg-slate-200/80 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-white/10'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>Promote</span>
                          </button>

                          <button
                            onClick={() =>
                              handleAttemptAction(building, 'add unit', () => setAddingUnitForBuilding(building))
                            }
                            className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                              building.isAuthorized && isAgentVerified
                                ? 'bg-[#F59E0B] hover:bg-amber-600 text-slate-950 shadow-xs'
                                : 'bg-slate-200/80 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-200/70 dark:border-white/10'
                            }`}
                          >
                            {building.isAuthorized && isAgentVerified ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3 text-[#DC2626]" />}
                            <span>Add Unit</span>
                          </button>
                        </div>

                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* GROUP BY: BUILDING */}
      {activeGroupBy === 'Building' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleBuildings.map((building) => {
            const vacantCount = building.units.filter((u) => u.status === 'VACANT').length;

            return (
              <div
                key={building.id}
                onClick={() => setSelectedBuildingId(building.id)}
                className={`rounded-3xl p-4 sm:p-5 cursor-pointer space-y-3 relative ${
                  building.isAuthorized ? 'roomee-glass-card roomee-glass-card-hover' : 'roomee-glass-card border-[#DC2626]/30'
                }`}
              >
                <div className="relative h-36 rounded-2xl overflow-hidden">
                  <img src={building.image} alt={building.name} className="w-full h-full object-cover" />
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase bg-[#0B1220]/85 backdrop-blur-sm text-white border border-white/15">
                      {building.neighborhood}
                    </span>
                    {!building.isAuthorized && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-[#DC2626] text-white flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Unauthorized</span>
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">{building.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">{building.location}</p>
                  <span className="text-[11px] text-slate-400 dark:text-[#94A3B8] mt-0.5 block">
                    Landlord: <strong className="text-slate-800 dark:text-slate-200">{building.landlordName}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-100/70 dark:bg-[#0B1220]/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/10 text-xs text-center tabular-nums">
                  <div>
                    <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block uppercase">Total Units</span>
                    <strong className="text-slate-900 dark:text-[#F8FAFC] text-sm">{building.totalUnits}</strong>
                  </div>
                  <div className="bg-[#16A34A]/10 rounded-lg py-0.5 border border-[#16A34A]/20">
                    <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 block uppercase">Vacant</span>
                    <strong className="text-[#16A34A] dark:text-emerald-300 text-sm">{vacantCount} Units</strong>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs gap-2">
                  <span className="text-[11px] text-slate-400 dark:text-[#94A3B8] tabular-nums">{building.viewsCount} views</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAttemptAction(building, 'promote listing', () =>
                          onPromoteBuilding?.(building)
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>Promote</span>
                    </button>
                    <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] flex items-center gap-0.5">
                      <span>Manage Units</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* GROUP BY: LOCATION */}
      {activeGroupBy === 'Location' && (
        <div className="space-y-4">
          {Array.from(new Set(visibleBuildings.map((b) => b.neighborhood))).map((neighborhood) => {
            const areaBuildings = visibleBuildings.filter((b) => b.neighborhood === neighborhood);
            const totalAreaUnits = areaBuildings.reduce((sum, b) => sum + b.units.length, 0);
            const totalAreaVacant = areaBuildings.reduce(
              (sum, b) => sum + b.units.filter((u) => u.status === 'VACANT').length,
              0
            );

            return (
              <div
                key={neighborhood}
                className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center">
                      <MapPin className="w-4 h-4 text-[#14B8A6]" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">{neighborhood}</h3>
                      <p className="text-[11px] text-slate-400 dark:text-[#94A3B8] tabular-nums">
                        {areaBuildings.length} Buildings • {totalAreaUnits} Total Units
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-bold tabular-nums bg-[#16A34A]/10 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/25 px-3 py-1 rounded-full">
                    {totalAreaVacant} Vacant Units
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {areaBuildings.map((building) => (
                    <div
                      key={building.id}
                      onClick={() => setSelectedBuildingId(building.id)}
                      className="p-3.5 rounded-2xl roomee-glass-card roomee-glass-card-hover cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] truncate">{building.name}</h4>
                        <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-bold tabular-nums shrink-0">
                          {building.units.filter((u) => u.status === 'VACANT').length} Vacant
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">{building.landlordName}</p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-[#94A3B8] pt-1.5 border-t border-slate-200/70 dark:border-white/10 tabular-nums">
                        <span>{building.totalUnits} Units Total</span>
                        <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">Manage →</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Building Management Detail Drawer */}
      {selectedBuildingId && (
        <BuildingDetailDrawer
          buildingId={selectedBuildingId}
          isAgentVerified={isAgentVerified}
          onRequireVerification={onRequireVerification}
          onClose={() => setSelectedBuildingId(null)}
          onOpenChatWithLandlord={(name) => onOpenChat?.(name)}
          onUnauthorizedAction={(building, action) => setUnauthorizedTarget({ building, action })}
          onToast={onToast}
        />
      )}

      {/* Security Enforcement Modal for Unauthorized Properties */}
      {unauthorizedTarget && (
        <UnauthorizedPropertyModal
          building={unauthorizedTarget.building}
          actionAttempted={unauthorizedTarget.action}
          onClose={() => setUnauthorizedTarget(null)}
          onRequestRepresentation={(buildingName) =>
            onToast(`Agency representation proposal dispatched to landlord of ${buildingName}`)
          }
        />
      )}

      {/* Quick Add Unit Modal */}
      {addingUnitForBuilding && (
        <AddUnitModal
          building={addingUnitForBuilding}
          isAgentVerified={isAgentVerified}
          onRequireVerification={onRequireVerification}
          onClose={() => setAddingUnitForBuilding(null)}
          onSuccess={(unitNum) => onToast(`Unit ${unitNum} added to ${addingUnitForBuilding.name}`)}
        />
      )}

    </div>
  );
};
