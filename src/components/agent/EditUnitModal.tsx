import React, { useState } from 'react';
import { X, Check, DollarSign, Building2, AlertTriangle, Key, Layers, Bed, Bath, User } from 'lucide-react';
import { PortfolioBuilding, PortfolioUnit, PortfolioUnitStatus } from '../../types/agent.ts';
import { AgentDb } from '../../data/agentDb.ts';

interface EditUnitModalProps {
  building: PortfolioBuilding;
  unit: PortfolioUnit;
  onClose: () => void;
  onSuccess: (unitNumber: string) => void;
}

export const EditUnitModal: React.FC<EditUnitModalProps> = ({
  building,
  unit,
  onClose,
  onSuccess,
}) => {
  const [status, setStatus] = useState<PortfolioUnitStatus>(unit.status);
  const [rentMonthly, setRentMonthly] = useState<number>(unit.rentMonthly);
  const [depositMonthly, setDepositMonthly] = useState<number>(unit.depositMonthly);
  const [unitType, setUnitType] = useState(unit.unitType);
  const [tenantName, setTenantName] = useState(unit.tenantName || '');
  const [tenantPhoneMasked, setTenantPhoneMasked] = useState(unit.tenantPhoneMasked || '');
  const [attentionReason, setAttentionReason] = useState(unit.attentionReason || '');
  const [furnishing, setFurnishing] = useState(unit.furnishing || 'Unfurnished');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      AgentDb.updateUnitDetails(building.id, unit.id, {
        status,
        rentMonthly: Number(rentMonthly),
        rentFormatted: `KSh ${Number(rentMonthly).toLocaleString()}`,
        depositMonthly: Number(depositMonthly),
        depositFormatted: `KSh ${Number(depositMonthly).toLocaleString()}`,
        unitType,
        tenantName: tenantName.trim() || undefined,
        tenantPhoneMasked: tenantPhoneMasked.trim() || undefined,
        attentionReason: status === 'NEEDS_ATTENTION' ? attentionReason : undefined,
        furnishing,
      });

      onSuccess(unit.unitNumber);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification or authorization failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in font-sans">
      <div className="w-full max-w-lg roomee-glass-modal rounded-3xl overflow-hidden max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] p-5 text-[#F8FAFC] flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#14B8A6]/20 border border-[#14B8A6]/40 flex items-center justify-center text-[#14B8A6] shrink-0">
              <Key className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#14B8A6] block truncate">
                Unit Management • {building.name}
              </span>
              <h3 className="text-base font-bold text-white truncate">
                Edit Unit {unit.unitNumber}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-[#DC2626] dark:text-rose-300 text-[11px] font-semibold">
              {errorMsg}
            </div>
          )}
          
          {/* Status Selector */}
          <div>
            <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1.5">
              Unit Occupancy Status
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  { val: 'VACANT', label: 'VACANT', cls: 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300' },
                  { val: 'OCCUPIED', label: 'OCCUPIED', cls: 'border-rose-500/50 bg-rose-500/15 text-[#DC2626] dark:text-rose-300' },
                  { val: 'RESERVED', label: 'RESERVED', cls: 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300' },
                  { val: 'PENDING_VERIFICATION', label: 'PENDING VERIFY', cls: 'border-[#14B8A6]/50 bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]' },
                  { val: 'NEEDS_ATTENTION', label: 'NEEDS ATTN', cls: 'border-purple-500/50 bg-purple-500/15 text-purple-700 dark:text-purple-300' },
                ] as const
              ).map((s) => (
                <button
                  type="button"
                  key={s.val}
                  onClick={() => setStatus(s.val)}
                  className={`p-2 rounded-xl border text-center font-bold text-[11px] font-mono cursor-pointer transition-colors ${
                    status === s.val
                      ? `${s.cls} ring-2 ring-[#0F766E] dark:ring-[#14B8A6]`
                      : 'roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-teal-500/35'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Unit Type & Furnishing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Unit Type
              </label>
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as any)}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-semibold"
              >
                <option value="Bedsitter">Bedsitter</option>
                <option value="Studio">Studio</option>
                <option value="1 Bedroom">1 Bedroom</option>
                <option value="2 Bedroom">2 Bedroom</option>
                <option value="Executive Suite">Executive Suite</option>
                <option value="Penthouse">Penthouse</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Furnishing
              </label>
              <select
                value={furnishing}
                onChange={(e) => setFurnishing(e.target.value as any)}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-semibold"
              >
                <option value="Unfurnished">Unfurnished</option>
                <option value="Semi-Furnished">Semi-Furnished</option>
                <option value="Fully Furnished">Fully Furnished</option>
              </select>
            </div>
          </div>

          {/* Rent and Deposit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Monthly Rent (KSh)
              </label>
              <input
                type="number"
                value={rentMonthly}
                onChange={(e) => setRentMonthly(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-bold tabular-nums"
                min={1000}
                step={500}
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Security Deposit (KSh)
              </label>
              <input
                type="number"
                value={depositMonthly}
                onChange={(e) => setDepositMonthly(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-bold tabular-nums"
                min={0}
                step={500}
                required
              />
            </div>
          </div>

          {/* Attention Reason if status === NEEDS_ATTENTION */}
          {status === 'NEEDS_ATTENTION' && (
            <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/30 space-y-1.5 animate-fade-in">
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-800 dark:text-purple-300 block">
                Reason Attention is Required
              </label>
              <input
                type="text"
                value={attentionReason}
                onChange={(e) => setAttentionReason(e.target.value)}
                placeholder="e.g. Move-out inspection required, water pump service..."
                className="w-full h-9 px-3 rounded-xl roomee-glass-input text-xs"
                required
              />
            </div>
          )}

          {/* Tenant Info if Occupied or Reserved */}
          {(status === 'OCCUPIED' || status === 'RESERVED') && (
            <div className="p-3 rounded-2xl roomee-glass-card space-y-2 animate-fade-in">
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8] block">
                Assigned Tenant Information
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  placeholder="Tenant Full Name"
                  className="w-full h-9 px-3 rounded-xl roomee-glass-input text-xs"
                />
                <input
                  type="text"
                  value={tenantPhoneMasked}
                  onChange={(e) => setTenantPhoneMasked(e.target.value)}
                  placeholder="+254 7•• ••• •••"
                  className="w-full h-9 px-3 rounded-xl roomee-glass-input text-xs font-mono tabular-nums"
                />
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <Check className="w-3.5 h-3.5 text-[#14B8A6] stroke-[3]" />
              <span>Save Unit Changes</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
