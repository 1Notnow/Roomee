import React, { useState } from 'react';
import { X, Plus, Key, Building2, Check } from 'lucide-react';
import { PortfolioBuilding, PortfolioUnit, PortfolioUnitStatus } from '../../types/agent.ts';
import { AgentDb } from '../../data/agentDb.ts';
import { isCommercialPropertyType } from '../../utils/propertyLabels.ts';

interface AddUnitModalProps {
  building: PortfolioBuilding;
  isAgentVerified?: boolean;
  onRequireVerification?: () => void;
  onClose: () => void;
  onSuccess: (unitNumber: string) => void;
}

export const AddUnitModal: React.FC<AddUnitModalProps> = ({
  building,
  isAgentVerified = true,
  onRequireVerification,
  onClose,
  onSuccess,
}) => {
  const [unitNumber, setUnitNumber] = useState('');
  const [unitType, setUnitType] = useState<PortfolioUnit['unitType']>('1 Bedroom');
  const [rentMonthly, setRentMonthly] = useState<number>(15000);
  const [depositMonthly, setDepositMonthly] = useState<number>(15000);
  const [floor, setFloor] = useState<number>(1);
  const [status, setStatus] = useState<PortfolioUnitStatus>('VACANT');
  const [furnishing, setFurnishing] = useState<PortfolioUnit['furnishing']>('Unfurnished');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isAgentVerified) {
      setErrorMsg('Complete agent account & EARB verification first before adding or listing units.');
      onRequireVerification?.();
      return;
    }
    if (!unitNumber.trim()) return;

    try {
      AgentDb.addUnitToBuilding(building.id, {
        unitNumber: unitNumber.trim().toUpperCase(),
        unitType,
        rentMonthly: Number(rentMonthly),
        rentFormatted: `KSh ${Number(rentMonthly).toLocaleString()}`,
        depositMonthly: Number(depositMonthly),
        depositFormatted: `KSh ${Number(depositMonthly).toLocaleString()}`,
        floor: Number(floor),
        status,
        furnishing,
        bedrooms: (unitType === 'Bedsitter' || unitType === 'Studio' || isCommercialPropertyType(unitType)) ? 0 : unitType === '1 Bedroom' ? 1 : 2,
        bathrooms: 1,
      });

      onSuccess(unitNumber.trim().toUpperCase());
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
            <div className="w-10 h-10 rounded-2xl bg-[#14B8A6]/20 border border-[#14B8A6]/40 text-[#14B8A6] flex items-center justify-center font-bold shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#14B8A6] block">
                Portfolio Inventory Expansion
              </span>
              <h3 className="text-base font-bold text-white truncate">
                Add Unit to {building.name}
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
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Unit Number / Code
              </label>
              <input
                type="text"
                value={unitNumber}
                onChange={(e) => setUnitNumber(e.target.value)}
                placeholder="e.g. A5, 304, PH-C"
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-bold"
                autoFocus
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Floor Number
              </label>
              <input
                type="number"
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                min={0}
                max={50}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-bold tabular-nums"
                required
              />
            </div>
          </div>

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
                <option value="Shop">Shop</option>
                <option value="Kiosk">Kiosk</option>
                <option value="Office">Office</option>
                <option value="Shelves">Shelves</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Initial Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-semibold"
              >
                <option value="VACANT">VACANT</option>
                <option value="OCCUPIED">OCCUPIED</option>
                <option value="RESERVED">RESERVED</option>
                <option value="PENDING_VERIFICATION">PENDING VERIFICATION</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                Monthly Rent (KSh)
              </label>
              <input
                type="number"
                value={rentMonthly}
                onChange={(e) => setRentMonthly(Number(e.target.value))}
                min={1000}
                step={500}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-bold tabular-nums"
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
                min={0}
                step={500}
                className="w-full h-10 px-3 rounded-xl roomee-glass-input font-mono font-bold tabular-nums"
                required
              />
            </div>
          </div>

          <div className="p-3 rounded-2xl roomee-glass-card text-slate-600 dark:text-[#94A3B8] text-[11px]">
            <p>
              Listing under <strong className="text-slate-900 dark:text-[#F8FAFC]">{building.name}</strong> • Landlord: <strong className="text-slate-900 dark:text-[#F8FAFC]">{building.landlordName}</strong>. This unit will be immediately published to verified renters on Roomee.
            </p>
          </div>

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
              <Plus className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>Add Unit to Portfolio</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
