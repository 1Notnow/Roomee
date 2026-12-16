import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Home, 
  Check, 
  AlertTriangle, 
  Clock, 
  RefreshCw, 
  Lock, 
  Unlock, 
  Calendar, 
  ShieldCheck, 
  Filter, 
  Search, 
  Info, 
  Bell, 
  Sparkles,
  MapPin,
  CheckCircle2,
  X,
  ChevronRight,
  Eye,
  SlidersHorizontal,
  ChevronDown,
  History,
  CheckCheck,
  UserCheck,
  Flame,
  ArrowUpRight,
  TrendingDown,
  CheckCircle,
  HelpCircle,
  Activity
} from 'lucide-react';
import { 
  LandlordPropertyUnit, 
  VacancyControlStatus, 
  FreshnessCategory,
  AvailabilityHistoryEntry,
  classifyVacancyFreshness,
  formatAvailabilityFreshness,
  FreshnessInfo
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';

interface VacancyControlViewProps {
  onOpenUnitDetail?: (unit: LandlordPropertyUnit) => void;
  onSwitchToHunterView?: () => void;
  onPromoteUnit?: (unit: LandlordPropertyUnit) => void;
}

type FilterOption = 'all' | 'vacant' | 'reserved' | 'occupied' | 'available_soon' | 'stale';

export const VacancyControlView: React.FC<VacancyControlViewProps> = ({
  onOpenUnitDetail,
  onSwitchToHunterView,
  onPromoteUnit,
}) => {
  const [properties, setProperties] = useState<LandlordPropertyUnit[]>(() => LandlordDb.getProperties());
  const [activeFilter, setActiveFilter] = useState<FilterOption>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('all');
  
  // Pending VACANT NOW confirmation modal state
  const [pendingVacantUnit, setPendingVacantUnit] = useState<LandlordPropertyUnit | null>(null);
  const [confirmationNotes, setConfirmationNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  
  // Available Soon date prompt modal state
  const [pendingAvailableSoonUnit, setPendingAvailableSoonUnit] = useState<LandlordPropertyUnit | null>(null);
  const [availableSoonDate, setAvailableSoonDate] = useState<string>('2026-11-01');

  // History timeline drawer/modal state
  const [historyModalUnit, setHistoryModalUnit] = useState<LandlordPropertyUnit | null>(null);

  // Success toast notice
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'warning' | 'info' } | null>(null);

  // Active target unit for the Manager Reconfirmation prompt banner ("Is Unit A4 still vacant?")
  const [activePromptUnitId, setActivePromptUnitId] = useState<string>('prop_u_a4');

  // Subscribe to updates from LandlordDb
  useEffect(() => {
    const unsub = LandlordDb.subscribe(() => {
      setProperties(LandlordDb.getProperties());
    });
    return () => unsub();
  }, []);

  const showToast = (text: string, type: 'success' | 'warning' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Compute counts
  const totalUnits = properties.length;
  const vacantUnits = properties.filter(p => p.vacancyStatus === 'VACANT_NOW' || (p.status === 'vacant' && p.vacancyStatus !== 'AVAILABLE_SOON' && p.vacancyStatus !== 'RESERVED' && p.vacancyStatus !== 'OFF_MARKET')).length;
  const reservedUnits = properties.filter(p => p.vacancyStatus === 'RESERVED' || p.isLockedByReservation).length;
  const occupiedUnits = properties.filter(p => p.vacancyStatus === 'OCCUPIED' || (p.status === 'occupied' && p.vacancyStatus !== 'OFF_MARKET')).length;
  const availableSoonUnits = properties.filter(p => p.vacancyStatus === 'AVAILABLE_SOON').length;
  
  const staleVacancies = LandlordDb.getStaleVacancies();
  const needsConfirmationVacancies = LandlordDb.getNeedsConfirmationVacancies();

  // Distinct buildings
  const buildingsList = Array.from(new Set(properties.map(p => p.estateName || p.buildingName || 'Other'))).filter(Boolean);

  // Determine current unit for the Property Manager Reconfirmation Prompt banner
  const targetPromptUnit = properties.find(p => p.id === activePromptUnitId) || 
                           properties.find(p => p.unitNumber === 'Unit A4') || 
                           staleVacancies[0] || 
                           properties[0];

  // Filter properties according to spec:
  // Filters: All, Vacant, Reserved, Occupied, Available Soon
  const filteredUnits = properties.filter(p => {
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match = 
        p.unitNumber.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        (p.estateName && p.estateName.toLowerCase().includes(q)) ||
        p.propertyType.toLowerCase().includes(q) ||
        (p.tenantName && p.tenantName.toLowerCase().includes(q));
      if (!match) return false;
    }

    // Building filter
    if (selectedBuilding !== 'all') {
      const bName = p.estateName || p.buildingName;
      if (bName !== selectedBuilding) return false;
    }

    // Filter tabs
    const vStatus = p.vacancyStatus || (p.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW');
    const isLocked = p.isLockedByReservation || vStatus === 'RESERVED';

    if (activeFilter === 'vacant') {
      return (vStatus === 'VACANT_NOW' || p.status === 'vacant') && !isLocked && vStatus !== 'AVAILABLE_SOON' && vStatus !== 'OFF_MARKET';
    }
    if (activeFilter === 'reserved') {
      return isLocked;
    }
    if (activeFilter === 'occupied') {
      return vStatus === 'OCCUPIED';
    }
    if (activeFilter === 'available_soon') {
      return vStatus === 'AVAILABLE_SOON';
    }
    if (activeFilter === 'stale') {
      return staleVacancies.some(s => s.id === p.id);
    }

    return true; // 'all'
  });

  // Handle status selection click
  const handleSelectStatus = (unit: LandlordPropertyUnit, newStatus: VacancyControlStatus) => {
    // When landlord marks: VACANT NOW -> require confirmation modal
    if (newStatus === 'VACANT_NOW') {
      setPendingVacantUnit(unit);
      setConfirmationNotes(unit.unitNotes || '');
      return;
    }

    // When landlord marks: AVAILABLE SOON -> prompt for expected date
    if (newStatus === 'AVAILABLE_SOON') {
      setPendingAvailableSoonUnit(unit);
      return;
    }

    // For RESERVED, OCCUPIED, OFF_MARKET: update immediately with timestamp
    LandlordDb.updateUnitVacancy(unit.id, newStatus, {
      confirmedBy: 'Ahmed Al-Mansoor (Authorized Property Manager)',
    });
    const label = newStatus === 'OCCUPIED' ? '🔴 OCCUPIED' : newStatus === 'RESERVED' ? '🟠 RESERVED' : '⚫ OFF MARKET';
    showToast(`Unit ${unit.unitNumber} marked as ${label}. Freshness timestamp recorded.`, 'info');
  };

  // Confirm VACANT NOW modal submission
  const handleConfirmVacantNow = () => {
    if (!pendingVacantUnit) return;
    setIsSubmitting(true);

    setTimeout(() => {
      LandlordDb.updateUnitVacancy(pendingVacantUnit.id, 'VACANT_NOW', {
        confirmedBy: 'Ahmed Al-Mansoor (Authorized Property Manager)',
        notes: confirmationNotes.trim() || undefined,
        actionType: 'MANUAL_VACANT_NOW',
      });
      setIsSubmitting(false);
      setPendingVacantUnit(null);
      showToast(`🟢 Unit ${pendingVacantUnit.unitNumber} confirmed VACANT NOW. Freshness timestamp published.`);
    }, 350);
  };

  // Confirm AVAILABLE SOON modal submission
  const handleConfirmAvailableSoon = () => {
    if (!pendingAvailableSoonUnit) return;
    LandlordDb.updateUnitVacancy(pendingAvailableSoonUnit.id, 'AVAILABLE_SOON', {
      availableDate: availableSoonDate,
      confirmedBy: 'Ahmed Al-Mansoor (Authorized Property Manager)',
      actionType: 'AVAILABLE_SOON_SET',
    });
    setPendingAvailableSoonUnit(null);
    showToast(`🟡 Unit ${pendingAvailableSoonUnit.unitNumber} set to AVAILABLE SOON (Ready: ${availableSoonDate}).`, 'info');
  };

  // ONE-TAP RECONFIRMATION HANDLER
  // As requested:
  // Ask authorized property manager: "Is Unit A4 still vacant?"
  // Buttons: [YES, STILL VACANT] [NO, OCCUPIED]
  // One tap should update availability!
  const handleOneTapReconfirm = (unitId: string, isStillVacant: boolean) => {
    const result = LandlordDb.oneTapReconfirm(unitId, isStillVacant, 'Ahmed Al-Mansoor (Authorized Property Manager)');
    if (result.success) {
      showToast(result.message, isStillVacant ? 'success' : 'info');
    }
  };

  // Batch reconfirm all stale vacancies
  const handleReconfirmAllStale = () => {
    const count = LandlordDb.reconfirmAllStaleVacancies('Ahmed Al-Mansoor (Authorized Property Manager)');
    showToast(`✓ All ${count} stale vacancies reconfirmed! Real-time freshness updated to "just now" (LIVE).`);
  };

  // Simulation: Age Unit A4 to 76 hours ago (Stale) to demonstrate the drop in ranking & manager prompt
  const handleSimulateStaleA4 = () => {
    const target = properties.find(p => p.unitNumber === 'Unit A4') || properties[0];
    if (target) {
      LandlordDb.simulateStaleUnit(target.id, 76);
      setActivePromptUnitId(target.id);
      showToast(`⚠️ Simulated: ${target.unitNumber} availability aged to 76 hours ago. Freshness dropped to Stale (Confidence: 15%). Ranking reduced by 75%.`, 'warning');
    }
  };

  // Simulation: Trigger customer reservation on unit to show automatic availability transition
  const handleSimulateReservation = (unit: LandlordPropertyUnit) => {
    LandlordDb.completeReservation(unit.id, {
      hunterName: 'Maya Wanjiku',
      reservationCode: `RM-RES-${Math.floor(10000 + Math.random() * 90000)}`,
      isMoveIn: false,
    });
    showToast(`🔒 Reservation completed for ${unit.unitNumber}! Unit automatically updated to RESERVED with history logged.`, 'info');
  };

  // Simulation: Trigger customer move-in rental completion
  const handleSimulateMoveIn = (unit: LandlordPropertyUnit) => {
    LandlordDb.completeReservation(unit.id, {
      hunterName: 'Kevin Mwangi',
      isMoveIn: true,
    });
    showToast(`🔑 Move-in finalized for ${unit.unitNumber}! Availability automatically updated to OCCUPIED with history logged.`, 'success');
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full min-w-0">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`fixed top-16 right-4 z-50 max-w-md px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 animate-fade-in font-medium text-xs ${
          toastMessage.type === 'warning'
            ? 'bg-amber-950 text-amber-200 border-amber-700'
            : toastMessage.type === 'info'
            ? 'bg-slate-900 text-slate-100 border-slate-700'
            : 'bg-emerald-950 text-emerald-100 border-emerald-700'
        }`}>
          {toastMessage.type === 'warning' ? (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span className="flex-1">{toastMessage.text}</span>
          <button 
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================
          1. REAL-TIME PROPERTY MANAGER RECONFIRMATION CARD
          "Ask authorized property manager: Is Unit A4 still vacant?"
          Buttons: [YES, STILL VACANT] [NO, OCCUPIED]
          One tap should update availability!
          ======================================================== */}
      {targetPromptUnit && (
        <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#0F766E]/45 backdrop-blur-md rounded-3xl p-5 sm:p-6 text-white shadow-xl border border-teal-400/25 relative overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-teal-500/12 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

          <div className="relative z-10 space-y-4">
            {/* Top row: Authority pill & target selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center font-bold text-xs">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                      Authorized Property Manager Freshness Verification
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-mono font-bold border border-emerald-500/30 whitespace-nowrap">
                      ONE-TAP RECONFIRMATION
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Ahmed Al-Mansoor (Authorized Property Manager)
                  </p>
                </div>
              </div>

              {/* Selector to ask for Unit A4 or any other vacant unit */}
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[11px] text-slate-400 font-mono whitespace-nowrap">Verify Unit:</label>
                <select
                  value={targetPromptUnit.id}
                  onChange={(e) => setActivePromptUnitId(e.target.value)}
                  className="max-w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-2.5 py-1 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-400"
                >
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.unitNumber} ({p.propertyType}) — {p.vacancyStatus || p.status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Central Reconfirmation Prompt: "Is Unit A4 still vacant?" */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5 bg-slate-800/90 p-4 sm:p-5 rounded-2xl border border-slate-700/80">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-white">
                    "Is {targetPromptUnit.unitNumber} still vacant?"
                  </h2>
                  
                  {/* Current Freshness Badge */}
                  {(() => {
                    const fresh = classifyVacancyFreshness(targetPromptUnit.availability_confirmed_at || targetPromptUnit.availability_updated_at);
                    return (
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${fresh.badgeClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${fresh.dotColor}`} />
                        <span>{fresh.label}</span>
                      </span>
                    );
                  })()}
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong>{targetPromptUnit.unitNumber} ({targetPromptUnit.propertyType})</strong> at {targetPromptUnit.estateName || 'Al-Noor Residency'}. 
                  Rent: <span className="font-mono text-emerald-400 font-bold">KSh {targetPromptUnit.rentMonthly.toLocaleString()}/mo</span>.
                  {targetPromptUnit.floor && <span> · {targetPromptUnit.floor}</span>}
                </p>

                {/* Freshness Category & Search Ranking Indicator */}
                {(() => {
                  const fresh = classifyVacancyFreshness(targetPromptUnit.availability_confirmed_at || targetPromptUnit.availability_updated_at);
                  return (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1">
                      <span className="font-mono text-slate-400">
                        Category: <strong className="text-white">{fresh.category}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-400">
                        Confidence: <strong className={fresh.isStale ? 'text-rose-400' : 'text-emerald-400'}>{fresh.confidenceScore}/100</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`text-[10px] font-bold ${fresh.isStale ? 'text-rose-300' : 'text-emerald-300'}`}>
                        {fresh.rankingLabel}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* The Two Mandatory One-Tap Buttons: [YES, STILL VACANT] [NO, OCCUPIED] */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 self-stretch md:self-center">
                <button
                  type="button"
                  onClick={() => handleOneTapReconfirm(targetPromptUnit.id, true)}
                  className="flex-1 md:flex-initial px-4 sm:px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-slate-950 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer whitespace-nowrap"
                  title="One tap confirms unit is genuinely vacant for new tenant right now"
                >
                  <Check className="w-4 h-4 stroke-[3] shrink-0" />
                  <span>YES, STILL VACANT</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOneTapReconfirm(targetPromptUnit.id, false)}
                  className="flex-1 md:flex-initial px-4 sm:px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-98 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-600/20 cursor-pointer whitespace-nowrap"
                  title="One tap marks unit as occupied"
                >
                  <X className="w-4 h-4 stroke-[3] shrink-0" />
                  <span>NO, OCCUPIED</span>
                </button>
              </div>
            </div>

            {/* Quick Testing & Demonstration Tool Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Simulate edge cases:</span>
                <button
                  type="button"
                  onClick={handleSimulateStaleA4}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-[10px] border border-amber-500/30 transition-colors cursor-pointer"
                >
                  Simulate Unit A4 Stale (3 days ago)
                </button>
                <button
                  type="button"
                  onClick={() => handleSimulateReservation(targetPromptUnit)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-[10px] border border-sky-500/30 transition-colors cursor-pointer"
                >
                  Simulate Customer Reservation
                </button>
              </div>

              <button
                type="button"
                onClick={() => setHistoryModalUnit(targetPromptUnit)}
                className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-bold text-xs transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>View {targetPromptUnit.unitNumber} Audit History</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          2. VACANCY CONTROL HEADER, FRESHNESS CATEGORIES & STALE BANNER
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-white" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Vacancy Control
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-900 dark:bg-slate-800 text-white border border-slate-700/60 text-[10px] font-mono font-bold whitespace-nowrap tabular-nums">
                {totalUnits} Units Total
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-xl leading-relaxed">
              Real-time door-level vacancy management. Marking units as <strong>VACANT NOW</strong> stores a freshness timestamp (<code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-1 py-0.5 rounded font-mono text-[10px] break-all">availability_updated_at</code>) broadcast directly to prospective home hunters.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            {onSwitchToHunterView && (
              <button
                type="button"
                onClick={onSwitchToHunterView}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                title="See how freshness is displayed to customers"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>Customer Freshness View</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 ROOmee VACANCY FRESHNESS CATEGORIES SUMMARY BAR */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          {/* 1. LIVE */}
          <div className="p-3 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                LIVE
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            </div>
            <div className="text-base font-bold text-emerald-950 dark:text-emerald-100 font-mono tabular-nums">
              {properties.filter(p => classifyVacancyFreshness(p.availability_confirmed_at || p.availability_updated_at).category === 'LIVE' && p.status === 'vacant').length} Units
            </div>
            <p className="text-[10px] text-emerald-700 dark:text-emerald-300/90 font-medium">
              Confirmed &le; 2 hours ago. <strong>+25% Search Boost</strong>
            </p>
          </div>

          {/* 2. Recently Confirmed */}
          <div className="p-3 rounded-2xl bg-teal-50/80 dark:bg-teal-950/35 border border-teal-200 dark:border-teal-800/70 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                Recently Confirmed
              </span>
              <span className="w-2 h-2 rounded-full bg-teal-500 shrink-0" />
            </div>
            <div className="text-base font-bold text-teal-950 dark:text-teal-100 font-mono tabular-nums">
              {properties.filter(p => classifyVacancyFreshness(p.availability_confirmed_at || p.availability_updated_at).category === 'Recently Confirmed' && p.status === 'vacant').length} Units
            </div>
            <p className="text-[10px] text-teal-700 dark:text-teal-300/90 font-medium">
              Confirmed 2-24 hours ago. High confidence rank.
            </p>
          </div>

          {/* 3. Needs Confirmation */}
          <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                Needs Confirmation
              </span>
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            </div>
            <div className="text-base font-bold text-amber-950 dark:text-amber-100 font-mono tabular-nums">
              {properties.filter(p => classifyVacancyFreshness(p.availability_confirmed_at || p.availability_updated_at).category === 'Needs Confirmation' && p.status === 'vacant').length} Units
            </div>
            <p className="text-[10px] text-amber-800 dark:text-amber-300/90 font-medium">
              24-48 hours old. Rank reduced by 30%.
            </p>
          </div>

          {/* 4. Stale */}
          <div className="p-3 rounded-2xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-300">
                Stale Vacancies
              </span>
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            </div>
            <div className="text-base font-bold text-rose-950 dark:text-rose-100 font-mono tabular-nums">
              {staleVacancies.length} Units
            </div>
            <p className="text-[10px] text-rose-800 dark:text-rose-300/90 font-medium">
              &gt; 48 hours old. Rank penalized -75%.
            </p>
          </div>
        </div>

        {/* STALE VACANCIES REMINDER BANNER */}
        {staleVacancies.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                <AlertTriangle className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100">
                    Reconfirmation Reminder: {staleVacancies.length} {staleVacancies.length === 1 ? 'Unit Has' : 'Units Have'} Stale Vacancy Data
                  </h4>
                  <span className="px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 text-[10px] font-mono font-bold whitespace-nowrap">
                    Action Needed
                  </span>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-200/85 leading-relaxed">
                  Vacant units not reconfirmed in over <strong>48 hours</strong> lose the live real-time badge and suffer severe search ranking penalties. Roomee prohibits indefinitely presenting stale vacancy data to renters.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start md:self-center shrink-0">
              <button
                type="button"
                onClick={() => setActiveFilter('stale')}
                className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 hover:bg-amber-200 dark:hover:bg-amber-900 text-amber-900 dark:text-amber-100 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Filter {staleVacancies.length} Stale
              </button>
              <button
                type="button"
                onClick={handleReconfirmAllStale}
                className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-amber-400 hover:bg-slate-800 dark:hover:bg-amber-300 text-amber-400 dark:text-slate-950 font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reconfirm All Now</span>
              </button>
            </div>
          </div>
        )}

        {/* POLICY CALLOUT ON DATA FRESHNESS */}
        <div className="p-3 bg-slate-50 dark:bg-[#121c2d] border border-slate-200/80 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Marketplace Freshness Guarantee:</strong> Customers see <span className="font-mono bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 px-1 py-0.5 rounded text-[10px] font-bold">"Availability confirmed 35 minutes ago"</span> badges on active listings.
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
            Authorized by: Ahmed Al-Mansoor (Authorized Property Manager)
          </span>
        </div>
      </div>

      {/* ========================================================
          3. FILTERS & SEARCH ROW
          Filters: All, Vacant, Reserved, Occupied, Available Soon
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Main Filter Pills: All, Vacant, Reserved, Occupied, Available Soon */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* All */}
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeFilter === 'all'
                  ? 'bg-slate-900 dark:bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>All</span>
              <span className="font-mono text-[10px] opacity-75 tabular-nums">({totalUnits})</span>
            </button>

            {/* Vacant */}
            <button
              onClick={() => setActiveFilter('vacant')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeFilter === 'vacant'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span>Vacant</span>
              <span className="font-mono text-[10px] font-bold tabular-nums">({vacantUnits})</span>
            </button>

            {/* Reserved */}
            <button
              onClick={() => setActiveFilter('reserved')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeFilter === 'reserved'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span>Reserved</span>
              <span className="font-mono text-[10px] font-bold tabular-nums">({reservedUnits})</span>
            </button>

            {/* Occupied */}
            <button
              onClick={() => setActiveFilter('occupied')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeFilter === 'occupied'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span>Occupied</span>
              <span className="font-mono text-[10px] font-bold tabular-nums">({occupiedUnits})</span>
            </button>

            {/* Available Soon */}
            <button
              onClick={() => setActiveFilter('available_soon')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeFilter === 'available_soon'
                  ? 'bg-yellow-500 text-slate-950 shadow-xs'
                  : 'bg-yellow-50 dark:bg-yellow-950/40 text-yellow-900 dark:text-yellow-300 hover:bg-yellow-100 dark:hover:bg-yellow-900/50 border border-yellow-200 dark:border-yellow-800/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-yellow-400 shrink-0" />
              <span>Available Soon</span>
              <span className="font-mono text-[10px] font-bold tabular-nums">({availableSoonUnits})</span>
            </button>

            {/* Stale Vacancy Quick Filter (if any) */}
            {staleVacancies.length > 0 && (
              <button
                onClick={() => setActiveFilter('stale')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  activeFilter === 'stale'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-100 dark:bg-rose-950/50 text-rose-900 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-800'
                }`}
              >
                <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Stale Vacancies</span>
                <span className="font-mono text-[10px] font-bold tabular-nums">({staleVacancies.length})</span>
              </button>
            )}
          </div>

          {/* Search & Building Selector */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
            <div className="relative flex-1 min-w-0 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search unit, type, tenant..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 text-xs roomee-glass-input rounded-xl"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {buildingsList.length > 1 && (
              <select
                value={selectedBuilding}
                onChange={(e) => setSelectedBuilding(e.target.value)}
                className="text-xs roomee-glass-input rounded-xl px-2.5 py-1.5 font-bold max-w-full"
              >
                <option value="all">All Buildings</option>
                {buildingsList.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================
          4. ALL UNITS LIST (Vacancy Control Cards)
          Each unit has:
          - Status controls: 🟢 VACANT NOW, 🟡 AVAILABLE SOON, 🟠 RESERVED, 🔴 OCCUPIED, ⚫ OFF MARKET
          - Freshness badge & classification
          - Inline Manager Reconfirmation buttons if Stale
          - History button to view full audit log
          ======================================================== */}
      <div className="space-y-3">
        {filteredUnits.length === 0 ? (
          <div className="roomee-glass-card rounded-3xl p-8 sm:p-10 text-center space-y-3">
            <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
              No Units Match Current Filter
            </h3>
            <p className="text-xs text-slate-400">
              Try selecting "All" or clearing the search query to view all property units.
            </p>
            <button
              onClick={() => {
                setActiveFilter('all');
                setSearchQuery('');
                setSelectedBuilding('all');
              }}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 text-white text-xs font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredUnits.map((unit) => {
            const vStatus: VacancyControlStatus = unit.availability_status || unit.vacancyStatus || (unit.status === 'occupied' ? 'OCCUPIED' : 'VACANT_NOW');
            const isLocked = unit.isLockedByReservation || vStatus === 'RESERVED';
            const freshness = classifyVacancyFreshness(unit.availability_confirmed_at || unit.availability_updated_at);
            const isStale = (vStatus === 'VACANT_NOW' || unit.status === 'vacant') && freshness.isStale;
            const needsConfirm = (vStatus === 'VACANT_NOW' || unit.status === 'vacant') && freshness.isNeedsConfirmation;

            return (
              <div
                key={unit.id}
                className={`roomee-glass-card rounded-3xl p-4 sm:p-5 flex flex-col gap-4 ${
                  isStale
                    ? 'border-rose-300 dark:border-rose-800 ring-1 ring-rose-200 dark:ring-rose-900/50 bg-rose-50/20 dark:bg-rose-950/20'
                    : isLocked
                    ? 'border-amber-300 dark:border-amber-800 ring-1 ring-amber-200 dark:ring-amber-900/50 bg-amber-50/20 dark:bg-amber-950/20'
                    : needsConfirm
                    ? 'border-amber-300/80 dark:border-amber-800/80 ring-1 ring-amber-200/50 dark:ring-amber-900/40 bg-amber-50/15 dark:bg-amber-950/15'
                    : ''
                }`}
              >
                {/* Main Row */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left: Unit Identity & Freshness */}
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center shrink-0 font-mono font-bold shadow-xs ${
                      vStatus === 'VACANT_NOW'
                        ? 'bg-emerald-600 text-white'
                        : vStatus === 'AVAILABLE_SOON'
                        ? 'bg-yellow-400 text-slate-950'
                        : isLocked
                        ? 'bg-amber-500 text-slate-950'
                        : vStatus === 'OCCUPIED'
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-500 text-white'
                    }`}>
                      <span className="text-xs">{unit.unitNumber.replace('Unit ', '')}</span>
                      <span className="text-[8px] font-sans font-bold uppercase opacity-80">
                        {unit.floor ? unit.floor.replace(' Floor', '') : 'Unit'}
                      </span>
                    </div>

                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                          {unit.unitNumber} — {unit.propertyType}
                        </h3>

                        {/* Freshness Badge (Customer Facing Freshness) */}
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${freshness.badgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${freshness.dotColor}`} />
                          <span>{freshness.displayBadge}</span>
                        </span>

                        {/* Search Ranking / Confidence score pill */}
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${
                          freshness.isLive 
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300' 
                            : freshness.isStale 
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-900 dark:text-rose-300' 
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}>
                          {freshness.rankingLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">KSh {unit.rentMonthly.toLocaleString()}/mo</span>
                        <span>·</span>
                        <span className="text-slate-600 dark:text-slate-300 font-sans font-medium flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {unit.estateName || unit.buildingName || 'Al-Noor Residency'}
                        </span>
                        {unit.floor && (
                          <>
                            <span>·</span>
                            <span>{unit.floor}</span>
                          </>
                        )}
                        <span>·</span>
                        <span className="tabular-nums">Deposit: KSh {unit.deposit.toLocaleString()}</span>
                        <span>·</span>
                        <span className="text-slate-400">By: {unit.availability_confirmed_by || 'Authorized Manager'}</span>
                      </div>

                      {/* Tenant or Reservation subtext */}
                      {unit.tenantName && vStatus === 'OCCUPIED' && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Current Tenant: <strong className="text-slate-900 dark:text-white">{unit.tenantName}</strong> ({unit.tenantPhone})
                        </p>
                      )}
                      {isLocked && unit.reservedBy && (
                        <p className="text-[11px] text-amber-900 dark:text-amber-300 font-bold flex items-center gap-1">
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>Reserved by {unit.reservedBy} (Hold Ref: {unit.reservationHoldId || 'RM-RES-92811'})</span>
                        </p>
                      )}
                      {vStatus === 'AVAILABLE_SOON' && unit.availableDate && (
                        <p className="text-[11px] text-yellow-900 dark:text-yellow-300 font-medium">
                          Expected Move-in Availability: <strong>{unit.availableDate}</strong>
                        </p>
                      )}
                      {vStatus === 'OFF_MARKET' && unit.unitNotes && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">
                          Maintenance notes: {unit.unitNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: STATUS CONTROL BUTTONS (Responsive grid so 5 buttons never overflow horizontally) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:justify-end gap-1.5 self-stretch lg:self-center shrink-0">
                    <div className="col-span-2 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest sm:hidden mb-0.5">
                      Select Unit Status:
                    </div>

                    {/* VACANT NOW */}
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(unit, 'VACANT_NOW')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        vStatus === 'VACANT_NOW' && !isLocked
                          ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700'
                      }`}
                      title="Mark VACANT NOW (Requires confirmation)"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      <span>VACANT NOW</span>
                    </button>

                    {/* AVAILABLE SOON */}
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(unit, 'AVAILABLE_SOON')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        vStatus === 'AVAILABLE_SOON'
                          ? 'bg-yellow-400 text-slate-950 shadow-md ring-2 ring-yellow-400'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-yellow-50 dark:hover:bg-yellow-950/50 text-slate-700 dark:text-slate-200 hover:text-yellow-800 dark:hover:text-yellow-300 border border-slate-200 dark:border-slate-700'
                      }`}
                      title="Mark AVAILABLE SOON"
                    >
                      <span className="w-2 h-2 rounded-full bg-yellow-400 shrink-0" />
                      <span>AVAILABLE SOON</span>
                    </button>

                    {/* RESERVED */}
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(unit, 'RESERVED')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        isLocked
                          ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-slate-700 dark:text-slate-200 hover:text-amber-800 dark:hover:text-amber-300 border border-slate-200 dark:border-slate-700'
                      }`}
                      title="Mark RESERVED"
                    >
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      <span>RESERVED</span>
                    </button>

                    {/* OCCUPIED */}
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(unit, 'OCCUPIED')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        vStatus === 'OCCUPIED'
                          ? 'bg-rose-600 text-white shadow-md ring-2 ring-rose-400'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-700 dark:text-slate-200 hover:text-rose-800 dark:hover:text-rose-300 border border-slate-200 dark:border-slate-700'
                      }`}
                      title="Mark OCCUPIED"
                    >
                      <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                      <span>OCCUPIED</span>
                    </button>

                    {/* OFF MARKET */}
                    <button
                      type="button"
                      onClick={() => handleSelectStatus(unit, 'OFF_MARKET')}
                      className={`col-span-2 sm:col-span-1 px-2.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        vStatus === 'OFF_MARKET'
                          ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-md ring-2 ring-slate-700'
                          : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                      }`}
                      title="Mark OFF MARKET"
                    >
                      <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" />
                      <span>OFF MARKET</span>
                    </button>
                  </div>
                </div>

                {/* Sub-bar: If unit is Stale or Needs Confirmation, show direct ONE-TAP Manager Buttons! */}
                {(isStale || needsConfirm) && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/80 dark:bg-[#121c2d] p-3 rounded-2xl">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Manager Check: "Is {unit.unitNumber} still vacant?"
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        ({freshness.category} · {freshness.hoursAgo}h ago)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleOneTapReconfirm(unit.id, true)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>YES, STILL VACANT</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOneTapReconfirm(unit.id, false)}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5 stroke-[3]" />
                        <span>NO, OCCUPIED</span>
                      </button>

                      {onPromoteUnit && (vStatus === 'VACANT_NOW' || vStatus === 'AVAILABLE_SOON') && (
                        <button
                          type="button"
                          onClick={() => onPromoteUnit(unit)}
                          className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs transition-colors flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Promote</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setHistoryModalUnit(unit)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-bold text-xs transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="View history"
                      >
                        <History className="w-3 h-3" />
                        <span>History</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Footer bar with audit log link and Promote Listing action */}
                {!isStale && !needsConfirm && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>Last reconfirmed: {freshness.label}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {onPromoteUnit && (vStatus === 'VACANT_NOW' || vStatus === 'AVAILABLE_SOON') && (
                        <button
                          type="button"
                          onClick={() => onPromoteUnit(unit)}
                          className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-600 text-white font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Promote Listing</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setHistoryModalUnit(unit)}
                        className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <History className="w-3 h-3 text-slate-400" />
                        <span>Audit History ({unit.availability_history?.length || 1})</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ========================================================
          5. REQUIRED CONFIRMATION MODAL FOR "VACANT NOW"
          When landlord marks: VACANT NOW
          Require confirmation:
          "Is this unit genuinely available for a new tenant?"
          [YES, MARK VACANT]
          Store: availability_updated_at & availability_confirmed_at
          ======================================================== */}
      {pendingVacantUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-5 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header with Green Badge */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-emerald-500 text-white flex items-center justify-center font-bold text-base shadow-sm">
                  🟢
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Confirm Unit Vacancy
                  </h3>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                    Real-Time Availability Broadcast
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPendingVacantUnit(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Unit Details Card */}
            <div className="p-3.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200 dark:border-white/10 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white text-sm">
                  {pendingVacantUnit.unitNumber} — {pendingVacantUnit.propertyType}
                </span>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-teal-300 tabular-nums">
                  KSh {pendingVacantUnit.rentMonthly.toLocaleString()}/mo
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{pendingVacantUnit.estateName || pendingVacantUnit.buildingName || 'Al-Noor Residency'}</span>
                {pendingVacantUnit.floor && <span>· {pendingVacantUnit.floor}</span>}
              </div>
            </div>

            {/* The Mandatory Confirmation Prompt */}
            <div className="p-4 bg-emerald-50/85 dark:bg-emerald-950/40 rounded-2xl border border-emerald-300 dark:border-emerald-700/70 space-y-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                    "Is this unit genuinely available for a new tenant?"
                  </h4>
                  <p className="text-xs text-emerald-800 dark:text-emerald-200/90 leading-relaxed mt-1">
                    By clicking <strong>[YES, MARK VACANT]</strong>, you certify under Roomee Landlord Terms that keys or smartlock codes are accessible, the unit is vacated and inspected, and hunters can reserve or schedule instant viewings immediately.
                  </p>
                </div>
              </div>
            </div>

            {/* Optional inspection / readiness note */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Readiness Notes (Optional)</span>
                <span className="text-[10px] text-slate-400 font-mono">e.g. repainted, keys with Elena</span>
              </label>
              <input
                type="text"
                placeholder="e.g., Cleaned, keys with caretaker Elena Kiprop on-site"
                value={confirmationNotes}
                onChange={(e) => setConfirmationNotes(e.target.value)}
                className="w-full px-3.5 py-2 text-xs roomee-glass-input rounded-xl"
              />
            </div>

            {/* Audit Timestamp Guarantee */}
            <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between px-1">
              <span>Timestamp to store:</span>
              <strong className="text-slate-700 dark:text-slate-200">availability_updated_at: Now</strong>
            </div>

            {/* Action Buttons: [YES, MARK VACANT] & Cancel */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleConfirmVacantNow}
                disabled={isSubmitting}
                className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>{isSubmitting ? 'Recording Timestamp...' : 'YES, MARK VACANT'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPendingVacantUnit(null)}
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          6. AVAILABLE SOON MODAL
          ======================================================== */}
      {pendingAvailableSoonUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-4 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-yellow-400 text-slate-950 flex items-center justify-center font-bold text-sm shadow-xs">
                  🟡
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Set Available Soon
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingAvailableSoonUnit(null)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Specify the expected readiness date for <strong className="text-slate-900 dark:text-white">{pendingAvailableSoonUnit.unitNumber} ({pendingAvailableSoonUnit.propertyType})</strong> so renters can pre-book viewings.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Expected Available Date
              </label>
              <input
                type="date"
                value={availableSoonDate}
                onChange={(e) => setAvailableSoonDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs roomee-glass-input rounded-xl font-mono"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmAvailableSoon}
                className="flex-1 h-10 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                Set Available Soon
              </button>
              <button
                type="button"
                onClick={() => setPendingAvailableSoonUnit(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          7. AVAILABILITY AUDIT HISTORY MODAL
          Displays the complete chronological audit timeline of all
          vacancy confirmations, reconfirmations, and reservation completions.
          ======================================================== */}
      {historyModalUnit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fade-in select-none">
          <div 
            className="roomee-glass-modal rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-slate-900 dark:bg-white/10 text-amber-400 flex items-center justify-center">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Availability Audit History
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {historyModalUnit.unitNumber} ({historyModalUnit.propertyType}) · {historyModalUnit.estateName || 'Al-Noor Residency'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHistoryModalUnit(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Freshness Snapshot */}
            {(() => {
              const fresh = classifyVacancyFreshness(historyModalUnit.availability_confirmed_at || historyModalUnit.availability_updated_at);
              return (
                <div className="p-3.5 bg-slate-50/90 dark:bg-white/[0.04] rounded-2xl border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 font-mono uppercase block">Current Classification</span>
                    <span className={`inline-flex items-center gap-1 font-bold ${fresh.isLive ? 'text-emerald-700 dark:text-emerald-400' : fresh.isStale ? 'text-rose-700 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'}`}>
                      <span className={`w-2 h-2 rounded-full ${fresh.dotColor}`} />
                      <span>{fresh.category} · {fresh.label}</span>
                    </span>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[10px] text-slate-400 font-mono uppercase block">Search Rank Impact</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      Score: {fresh.confidenceScore}/100 ({fresh.rankingLabel})
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Timeline of Availability History Entries */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1">
              {(!historyModalUnit.availability_history || historyModalUnit.availability_history.length === 0) ? (
                <div className="text-center py-8 text-xs text-slate-400 space-y-1">
                  <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p>Initial system availability record active.</p>
                </div>
              ) : (
                historyModalUnit.availability_history.map((entry, idx) => {
                  const entryDate = new Date(entry.timestamp);
                  const isRecent = idx === 0;

                  return (
                    <div 
                      key={entry.id || idx}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        isRecent 
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70' 
                          : 'bg-white/90 dark:bg-white/[0.04] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${
                            entry.newStatus === 'VACANT_NOW' 
                              ? 'bg-emerald-500' 
                              : entry.newStatus === 'OCCUPIED' 
                              ? 'bg-rose-500' 
                              : entry.newStatus === 'RESERVED' 
                              ? 'bg-amber-500' 
                              : 'bg-yellow-400'
                          }`} />
                          <span className="font-bold text-slate-900 dark:text-white font-mono">
                            {entry.newStatus}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[10px] font-mono font-bold">
                            {entry.actionType}
                          </span>
                        </div>

                        <span className="text-[11px] font-mono text-slate-400">
                          {entryDate.toLocaleDateString()} {entryDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5">
                        {entry.note || 'Availability updated'}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        <span>Confirmed by: <strong className="text-slate-800 dark:text-slate-200">{entry.confirmedBy}</strong></span>
                        <span>Confidence: <strong className="text-emerald-700 dark:text-emerald-400">{entry.confidenceScore}/100</strong></span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-2 border-t border-slate-100 dark:border-white/10 flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-mono">
                Immutable Roomee Freshness Audit Log
              </span>
              <button
                type="button"
                onClick={() => setHistoryModalUnit(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white font-bold text-xs cursor-pointer"
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
