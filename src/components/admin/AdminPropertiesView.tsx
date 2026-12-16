import React, { useState } from 'react';
import {
  Building,
  Home,
  ShieldCheck,
  Check,
  Filter,
  Search,
  Eye,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  Layers
} from 'lucide-react';
import { AdminPropertyUnit, PropertySubcategory, AdminControlCenterStore } from '../../data/adminControlCenterDb.ts';
import { AdminVerificationCenterView } from './AdminVerificationCenterView.tsx';
import { AdminDuplicateDetectionView } from './AdminDuplicateDetectionView.tsx';
import { AdminSearchRankingEngineView } from './AdminSearchRankingEngineView.tsx';
import { DuplicateListingStore } from '../../data/duplicateListingEngine.ts';

interface AdminPropertiesViewProps {
  currentSubcat: PropertySubcategory;
  onSelectSubcat: (subcat: PropertySubcategory) => void;
  units: AdminPropertyUnit[];
  onToast: (msg: string) => void;
}

export const AdminPropertiesView: React.FC<AdminPropertiesViewProps> = ({
  currentSubcat,
  onSelectSubcat,
  units,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUnits = units.filter((u) => {
    const matchesSearch =
      u.propertyTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.unitNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.unitType.toLowerCase().includes(searchQuery.toLowerCase());

    if (currentSubcat === 'vacancies') {
      return matchesSearch && u.status === 'VACANT';
    }
    return matchesSearch;
  });

  const handleUpdateStatus = (unitId: string, status: AdminPropertyUnit['status']) => {
    AdminControlCenterStore.updateUnitStatus(unitId, status);
    onToast(`Unit status updated to ${status}`);
  };

  return (
    <div className="space-y-4">
      {/* Subcategory Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 roomee-glass-panel p-3 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => onSelectSubcat('units')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'units'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span className="tabular-nums">Units ({units.length})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('vacancies')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'vacancies'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span className="tabular-nums">Vacancies ({units.filter((u) => u.status === 'VACANT').length})</span>
          </button>

          <button
            onClick={() => onSelectSubcat('verification')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'verification'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Property Verification Desk</span>
          </button>

          <button
            onClick={() => onSelectSubcat('duplicates')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'duplicates'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Duplicate Detection</span>
            {DuplicateListingStore.getPendingCount() > 0 && (
              <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-md bg-[#F59E0B] text-slate-950 font-bold">
                {DuplicateListingStore.getPendingCount()}
              </span>
            )}
          </button>

          <button
            onClick={() => onSelectSubcat('ranking')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              currentSubcat === 'ranking'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Search Ranking</span>
            <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-md bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold">
              11 Signals
            </span>
          </button>
        </div>

        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] hidden xl:block font-medium">
          4-Pillar Physical Inspection Standard
        </div>
      </div>

      {/* Subcat 1 & 2: Units or Vacancies Table */}
      {(currentSubcat === 'units' || currentSubcat === 'vacancies') && (
        <div className="space-y-3">
          {/* Search bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search unit number, property name..."
                className="roomee-glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl outline-hidden"
              />
            </div>
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              Showing {filteredUnits.length} of {units.length} recorded units
            </div>
          </div>

          <div className="roomee-glass-panel rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    <th className="py-3 px-4">Unit &amp; Property</th>
                    <th className="py-3 px-4">Layout / Type</th>
                    <th className="py-3 px-4">Monthly Rent</th>
                    <th className="py-3 px-4">Features</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Ops Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
                  {filteredUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{u.unitNumber}</div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{u.propertyTitle} (Floor {u.floor})</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {u.unitType}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                        KSh {u.monthlyRent.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 text-[10px]">
                          {u.featuredAmenities.map((am, idx) => (
                            <span key={idx} className="roomee-glass-card text-[#64748B] dark:text-[#94A3B8] px-1.5 py-0.5 rounded-md">
                              {am}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                            u.status === 'VACANT'
                              ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                              : u.status === 'RESERVED'
                              ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                              : u.status === 'OCCUPIED'
                              ? 'bg-slate-500/15 text-[#64748B] dark:text-[#94A3B8] border border-slate-500/25'
                              : 'bg-amber-500/15 text-amber-700 dark:text-[#F59E0B] border border-amber-500/30'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <select
                          value={u.status}
                          onChange={(e) => handleUpdateStatus(u.id, e.target.value as any)}
                          className="roomee-glass-input text-[11px] font-semibold rounded-xl px-2.5 py-1.5 outline-hidden cursor-pointer"
                        >
                          <option value="VACANT">Set VACANT</option>
                          <option value="OCCUPIED">Set OCCUPIED</option>
                          <option value="RESERVED">Set RESERVED</option>
                          <option value="MAINTENANCE">Set MAINTENANCE</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Subcat 3: Verification (Admin Verification Center) */}
      {currentSubcat === 'verification' && (
        <AdminVerificationCenterView onToast={onToast} />
      )}

      {/* Subcat 4: Duplicate Detection (8-Point Comparator & Resolution) */}
      {currentSubcat === 'duplicates' && (
        <AdminDuplicateDetectionView onToast={onToast} />
      )}

      {/* Subcat 5: Search Ranking Engine (11 Legit Signals & Organic/Ad Separation) */}
      {currentSubcat === 'ranking' && (
        <AdminSearchRankingEngineView onToast={onToast} />
      )}
    </div>
  );
};
