import React, { useState } from 'react';
import { 
  Building2, 
  Home, 
  Plus, 
  Trash2, 
  Copy, 
  Edit3, 
  Check, 
  Lock, 
  Unlock, 
  Info, 
  Sparkles, 
  Calendar, 
  Coins, 
  Camera, 
  FileText,
  Layers,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import { 
  BuildingUnitItem, 
  PropertyListingType, 
  UnitAvailability 
} from '../../types/landlord.ts';
import { isCommercialPropertyType } from '../../utils/propertyLabels.ts';

interface MultiUnitSectionProps {
  hasMultipleUnits: boolean;
  buildingName: string;
  buildingFloors: number;
  units: BuildingUnitItem[];
  onChange: (updates: {
    hasMultipleUnits?: boolean;
    buildingName?: string;
    buildingFloors?: number;
    units?: BuildingUnitItem[];
  }) => void;
  onNotification?: (msg: string) => void;
}

const PROPERTY_TYPES: PropertyListingType[] = [
  'Single Room',
  'Bedsitter',
  'Studio',
  'Apartment',
  'Maisonette',
  'House',
  'Villa',
  'Hostel',
  'Student Housing',
  'Shop',
  'Kiosk',
  'Office',
  'Shelves',
  'Warehouse',
  'Land'
];

export const SUNRISE_APARTMENTS_PRESET: BuildingUnitItem[] = [
  {
    id: 'snr_u_a1',
    unitNumber: 'A1',
    floor: 'Ground Floor',
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    rent: 10000,
    deposit: 10000,
    availability: 'VACANT',
    availableDate: 'Immediately',
    photos: ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80'],
    notes: 'Ground floor corner bedsitter with easy access to garden & parking.',
  },
  {
    id: 'snr_u_a2',
    unitNumber: 'A2',
    floor: 'Ground Floor',
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    rent: 10000,
    deposit: 10000,
    availability: 'OCCUPIED',
    availableDate: '2026-12-01',
    photos: ['https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=600&q=80'],
    notes: 'Occupied on 1-year lease by resident teacher.',
  },
  {
    id: 'snr_u_a3',
    unitNumber: 'A3',
    floor: '1st Floor',
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    rent: 11000,
    deposit: 11000,
    availability: 'VACANT',
    availableDate: 'Immediately',
    photos: ['https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=600&q=80'],
    notes: 'First floor unit with private balcony and abundant morning sunlight.',
  },
  {
    id: 'snr_u_b1',
    unitNumber: 'B1',
    floor: '2nd Floor',
    type: '1 Bedroom',
    bedrooms: 1,
    bathrooms: 1,
    rent: 15000,
    deposit: 15000,
    availability: 'OCCUPIED',
    availableDate: '2026-11-15',
    photos: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80'],
    notes: 'Spacious 1-bedroom with enclosed kitchen plan and built-in wardrobes.',
  },
  {
    id: 'snr_u_b2',
    unitNumber: 'B2',
    floor: '2nd Floor',
    type: '1 Bedroom',
    bedrooms: 1,
    bathrooms: 1,
    rent: 15000,
    deposit: 15000,
    availability: 'VACANT',
    availableDate: 'Immediately',
    photos: ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80'],
    notes: 'Freshly painted 1-bedroom ready for instant occupation with hot shower.',
  },
];

export const MultiUnitSection: React.FC<MultiUnitSectionProps> = ({
  hasMultipleUnits,
  buildingName,
  buildingFloors,
  units,
  onChange,
  onNotification,
}) => {
  // Modal state for editing or creating an individual unit
  const [editingUnit, setEditingUnit] = useState<BuildingUnitItem | null>(null);
  const [isNewUnitModal, setIsNewUnitModal] = useState<boolean>(false);
  const [unitModalError, setUnitModalError] = useState<string | null>(null);
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false);
  const [showGuidanceModal, setShowGuidanceModal] = useState<boolean>(false);

  // Batch generation form state
  const [batchPrefix, setBatchPrefix] = useState<string>('C');
  const [batchCount, setBatchCount] = useState<number>(3);
  const [batchFloor, setBatchFloor] = useState<string>('3rd Floor');
  const [batchType, setBatchType] = useState<PropertyListingType>('1 Bedroom');
  const [batchRent, setBatchRent] = useState<number>(16000);
  const [batchDeposit, setBatchDeposit] = useState<number>(16000);

  // Stats calculation
  const totalUnits = units.length;
  const vacantUnits = units.filter(u => u.availability === 'VACANT').length;
  const occupiedUnits = units.filter(u => u.availability === 'OCCUPIED').length;
  const reservedUnits = units.filter(u => u.availability === 'RESERVED' || u.isLockedByReservation).length;
  const totalRentRoll = units.reduce((sum, u) => sum + (u.rent || 0), 0);

  // Handler for loading preset
  const handleLoadSunrisePreset = () => {
    onChange({
      hasMultipleUnits: true,
      buildingName: 'Sunrise Apartments',
      buildingFloors: 3,
      units: [...SUNRISE_APARTMENTS_PRESET],
    });
    if (onNotification) {
      onNotification('Loaded "Sunrise Apartments" preset (5 units: 3 Vacant, 2 Occupied)');
    }
  };

  // Toggle unit availability between VACANT and OCCUPIED
  const handleToggleAvailability = (unitId: string) => {
    const updated = units.map(u => {
      if (u.id === unitId) {
        const nextAvail: UnitAvailability = u.availability === 'VACANT' ? 'OCCUPIED' : 'VACANT';
        return {
          ...u,
          availability: nextAvail,
          isLockedByReservation: false,
          reservationHoldId: undefined,
        };
      }
      return u;
    });
    onChange({ units: updated });
  };

  // Toggle individual unit reservation lock (Demonstrating unit vs building lock)
  const handleToggleUnitLock = (unitId: string) => {
    const targetUnit = units.find(u => u.id === unitId);
    if (!targetUnit) return;

    const isCurrentlyLocked = targetUnit.isLockedByReservation || targetUnit.availability === 'RESERVED';
    const updated = units.map(u => {
      if (u.id === unitId) {
        if (isCurrentlyLocked) {
          return {
            ...u,
            isLockedByReservation: false,
            availability: 'VACANT' as UnitAvailability,
            reservationHoldId: undefined,
            reservedBy: undefined,
          };
        } else {
          return {
            ...u,
            isLockedByReservation: true,
            availability: 'RESERVED' as UnitAvailability,
            reservationHoldId: `RM-RES-${Math.floor(10000 + Math.random() * 90000)}`,
            reservedBy: 'Maya Wanjiku (M-Pesa STK Hold)',
            reservedAt: new Date().toISOString(),
          };
        }
      }
      return u;
    });
    onChange({ units: updated });

    if (onNotification) {
      if (!isCurrentlyLocked) {
        onNotification(`🔒 Unit ${targetUnit.unitNumber} is now locked by tenant reservation. Parent building "${buildingName || 'Building'}" and remaining ${units.length - 1} units remain unlocked.`);
      } else {
        onNotification(`🔓 Unit ${targetUnit.unitNumber} reservation lock released.`);
      }
    }
  };

  // Duplicate a unit
  const handleDuplicateUnit = (unit: BuildingUnitItem) => {
    const numMatch = unit.unitNumber.match(/(\d+)/);
    const prefix = unit.unitNumber.replace(/\d+/, '');
    const nextNum = numMatch ? parseInt(numMatch[1], 10) + 1 : units.length + 1;
    const newUnitNumber = `${prefix || 'U'}${nextNum}`;

    const newUnit: BuildingUnitItem = {
      ...unit,
      id: `unit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      unitNumber: newUnitNumber,
      availability: 'VACANT',
      isLockedByReservation: false,
      reservationHoldId: undefined,
      notes: `${unit.notes} (Duplicated from ${unit.unitNumber})`,
    };

    onChange({ units: [...units, newUnit] });
    if (onNotification) {
      onNotification(`Created Unit ${newUnitNumber} based on Unit ${unit.unitNumber}`);
    }
  };

  // Delete a unit
  const handleDeleteUnit = (unitId: string) => {
    const updated = units.filter(u => u.id !== unitId);
    onChange({ units: updated });
  };

  // Save edited or created unit
  const handleSaveUnitModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit) return;

    if (!editingUnit.unitNumber.trim()) {
      setUnitModalError('Please provide a unit number (e.g. A1, B2).');
      return;
    }

    setUnitModalError(null);
    if (isNewUnitModal) {
      onChange({ units: [...units, editingUnit] });
      if (onNotification) onNotification(`Added unit ${editingUnit.unitNumber}`);
    } else {
      const updated = units.map(u => u.id === editingUnit.id ? editingUnit : u);
      onChange({ units: updated });
      if (onNotification) onNotification(`Updated unit ${editingUnit.unitNumber}`);
    }

    setEditingUnit(null);
    setIsNewUnitModal(false);
  };

  // Batch generate series of units
  const handleGenerateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    const newUnits: BuildingUnitItem[] = [];
    for (let i = 1; i <= batchCount; i++) {
      newUnits.push({
        id: `unit_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 5)}`,
        unitNumber: `${batchPrefix}${i}`,
        floor: batchFloor,
        type: batchType,
        bedrooms: (batchType === 'Bedsitter' || batchType === 'Single Room' || batchType === 'Studio' || isCommercialPropertyType(batchType)) ? 0 : 1,
        bathrooms: 1,
        rent: batchRent,
        deposit: batchDeposit,
        availability: 'VACANT',
        availableDate: 'Immediately',
        photos: [],
        notes: `Floor ${batchFloor} unit ${batchPrefix}${i}`,
      });
    }

    onChange({ units: [...units, ...newUnits] });
    setShowBatchModal(false);
    if (onNotification) {
      onNotification(`Generated ${batchCount} units on ${batchFloor} (${batchPrefix}1 to ${batchPrefix}${batchCount})`);
    }
  };

  return (
    <div className="space-y-6">
      {/* ========================================================
          QUESTION: "Does this property contain multiple rentable units?"
          YES / NO
          ======================================================== */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden border border-white/15">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#14B8A6]/15 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
        
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#14B8A6] font-mono">
              Property Architecture & Structure
            </span>
            <button
              type="button"
              onClick={() => setShowGuidanceModal(!showGuidanceModal)}
              className="text-xs text-teal-200 hover:text-white flex items-center gap-1 font-bold underline cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Building vs Unit Rules</span>
            </button>
          </div>

          <h3 className="text-lg sm:text-xl font-bold mb-2 leading-snug">
            Does this property contain multiple rentable units?
          </h3>
          <p className="text-xs text-slate-300 mb-5 max-w-xl">
            Choose <strong className="text-[#14B8A6]">YES</strong> if you are listing an apartment building, hostel, or gated compound with multiple doors (e.g. Sunrise Apartments with Units A1, A2, B1...). Choose <strong className="text-white">NO</strong> for a standalone house or single leased unit.
          </p>

          {/* YES / NO Toggle Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* NO: Single Unit */}
            <button
              type="button"
              onClick={() => onChange({ hasMultipleUnits: false })}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-3.5 relative ${
                !hasMultipleUnits
                  ? 'bg-white text-slate-900 border-[#14B8A6] ring-2 ring-[#14B8A6]/50 shadow-md'
                  : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/15'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                !hasMultipleUnits ? 'bg-[#0F766E] text-white' : 'bg-white/10 text-slate-300'
              }`}>
                <Home className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-bold ${!hasMultipleUnits ? 'text-slate-900' : 'text-white'}`}>
                    NO
                  </span>
                  {!hasMultipleUnits && (
                    <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <p className={`text-xs font-bold ${!hasMultipleUnits ? 'text-slate-700' : 'text-slate-300'}`}>
                  Single Unit / Standalone Property
                </p>
                <p className={`text-[11px] mt-0.5 leading-tight ${!hasMultipleUnits ? 'text-slate-500' : 'text-slate-400'}`}>
                  Single private house, villa, individual apartment door, or standalone commercial shop.
                </p>
              </div>
            </button>

            {/* YES: Multiple Rentable Units */}
            <button
              type="button"
              onClick={() => {
                const newUnits = units.length > 0 ? units : SUNRISE_APARTMENTS_PRESET;
                onChange({ 
                  hasMultipleUnits: true,
                  buildingName: buildingName || 'Sunrise Apartments',
                  buildingFloors: buildingFloors || 3,
                  units: newUnits,
                });
              }}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-3.5 relative ${
                hasMultipleUnits
                  ? 'bg-[#0F766E] text-white border-[#14B8A6] ring-2 ring-[#14B8A6]/50 shadow-md'
                  : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/15'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                hasMultipleUnits ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-300'
              }`}>
                <Building2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">
                    YES
                  </span>
                  {hasMultipleUnits && (
                    <div className="w-5 h-5 rounded-full bg-white text-[#0F766E] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <p className={`text-xs font-bold ${hasMultipleUnits ? 'text-teal-100' : 'text-slate-300'}`}>
                  Multi-Unit Property / Building
                </p>
                <p className={`text-[11px] mt-0.5 leading-tight ${hasMultipleUnits ? 'text-teal-100/80' : 'text-slate-400'}`}>
                  Apartment complex, bedsitter block, flats, or commercial building with multiple rented units.
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Guidance explanation collapsible */}
      {showGuidanceModal && (
        <div className="roomee-glass-panel rounded-2xl p-4 text-xs text-slate-800 dark:text-slate-200 space-y-2 animate-fade-in border border-teal-200 dark:border-teal-500/30">
          <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              Roomee Multi-Unit Architecture: Building vs Property vs Unit
            </span>
            <button
              type="button"
              onClick={() => setShowGuidanceModal(false)}
              className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            • <strong>Building / Property (Parent)</strong>: Represents the physical real estate structure (e.g. <em>Sunrise Apartments</em>). It holds shared compound amenities (borehole water, elevator, generator, CCTV), street address, and exterior compound photos.
          </p>
          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            • <strong>Rentable Unit (Child)</strong>: Represents an individual home door (e.g. <em>Unit A1, A2, B1</em>). Each unit has its own rent, floor, bathroom count, vacancy status, and interior photos.
          </p>
          <div className="p-2.5 rounded-xl bg-teal-50/80 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-500/30 font-medium text-[11px] text-teal-950 dark:text-teal-200">
            <strong>🔒 Unit Reservation Guarantee</strong>: When a tenant pays an escrow reservation fee for <em>Unit A1</em>, <strong>ONLY Unit A1 is locked</strong>. Sunrise Apartments and Units A2, A3, B1, B2 remain 100% available and bookable!
          </div>
        </div>
      )}

      {/* ========================================================
          IF YES: CREATE PARENT: PROPERTY / BUILDING & PROPERTY UNITS
          ======================================================== */}
      {hasMultipleUnits && (
        <div className="space-y-6 animate-fade-in">
          {/* SECTION 1: PARENT: PROPERTY / BUILDING */}
          <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  <Building2 className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
                    Parent Listing
                  </h4>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    PROPERTY / BUILDING
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLoadSunrisePreset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/50 border border-teal-200 dark:border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load "Sunrise Apartments" Example</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Building / Estate Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={buildingName}
                  onChange={(e) => onChange({ buildingName: e.target.value })}
                  placeholder="Example: Sunrise Apartments"
                  className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-bold"
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                  This parent title will be shown on the Roomee map and listings header.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Total Floors
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={buildingFloors}
                    onChange={(e) => onChange({ buildingFloors: parseInt(e.target.value, 10) || 1 })}
                    className="w-full h-11 px-3.5 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                  />
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono">Floors</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-50/80 dark:bg-slate-900/50 rounded-2xl p-3 border border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Layers className="w-4 h-4 text-slate-400" />
                <span>Parent structure: <strong className="text-slate-900 dark:text-white">{buildingName || 'Building'}</strong> ({buildingFloors} floors)</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/15 font-bold text-slate-700 dark:text-slate-200">
                  {units.length} Configured Units
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/30 font-bold text-emerald-800 dark:text-emerald-300">
                  {vacantUnits} Vacant
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 border border-slate-300 dark:border-white/15 font-bold text-slate-800 dark:text-slate-200">
                  {occupiedUnits} Occupied
                </span>
              </div>
            </div>
          </div>

          {/* SECTION 2: PROPERTY UNITS */}
          <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-white/10 text-white flex items-center justify-center font-bold text-xs border border-white/10">
                  <Home className="w-4 h-4 text-[#14B8A6]" />
                </span>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
                    Child Units
                  </h4>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    PROPERTY UNITS
                  </h3>
                </div>
              </div>

              {/* Actions: Add Unit & Batch Generate */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/70 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Batch Add</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUnitModalError(null);
                    setEditingUnit({
                      id: `unit_${Date.now()}`,
                      unitNumber: `U${units.length + 1}`,
                      floor: '1st Floor',
                      type: 'Bedsitter',
                      bedrooms: 0,
                      bathrooms: 1,
                      rent: 12000,
                      deposit: 12000,
                      availability: 'VACANT',
                      availableDate: 'Immediately',
                      photos: [],
                      notes: '',
                    });
                    setIsNewUnitModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Unit</span>
                </button>
              </div>
            </div>

            {/* Units Metric Roll Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
              <div className="p-3 rounded-2xl bg-white/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
                  Total Units
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {totalUnits}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-500/30">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-mono">
                  Vacant (Rentable)
                </div>
                <div className="text-lg font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                  {vacantUnits}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 font-mono">
                  Occupied (Leased)
                </div>
                <div className="text-lg font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                  {occupiedUnits}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-500/30">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6] font-mono">
                  Monthly Rent Roll
                </div>
                <div className="text-lg font-bold text-[#0F766E] dark:text-teal-200 mt-0.5">
                  KSh {totalRentRoll.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Units Table / List */}
            {units.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-slate-200 dark:border-white/15 rounded-2xl p-6">
                <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">No units added to this building yet</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-4">
                  Add units individually or load the Sunrise Apartments example with 5 ready-to-use units.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleLoadSunrisePreset}
                    className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs cursor-pointer transition-colors"
                  >
                    Load Sunrise Apartments Preset
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {units.map((unit) => {
                  const isLocked = unit.isLockedByReservation || unit.availability === 'RESERVED';
                  return (
                    <div 
                      key={unit.id}
                      className={`p-4 rounded-2xl border transition-colors ${
                        isLocked 
                          ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50/60 dark:bg-amber-950/25' 
                          : unit.availability === 'VACANT'
                          ? 'border-slate-200 dark:border-white/15 bg-white/80 dark:bg-slate-900/60 hover:border-[#14B8A6]/50 shadow-2xs'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {/* Unit Identity & Specs */}
                        <div className="flex items-start gap-3">
                          <div className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono font-bold ${
                            isLocked 
                              ? 'bg-amber-500 text-slate-950' 
                              : unit.availability === 'VACANT'
                              ? 'bg-[#0F766E] text-white'
                              : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                          }`}>
                            <span className="text-xs">{unit.unitNumber}</span>
                            <span className="text-[9px] opacity-80 uppercase">{unit.floor.split(' ')[0]}</span>
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                {unit.unitNumber} — {unit.type}
                              </h4>

                              {/* Availability Pill */}
                              {isLocked ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider font-mono">
                                  <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                  RESERVED (LOCKED)
                                </span>
                              ) : unit.availability === 'VACANT' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300 text-[10px] font-bold uppercase tracking-wider font-mono">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                                  VACANT
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200 text-[10px] font-bold uppercase tracking-wider font-mono">
                                  OCCUPIED
                                </span>
                              )}

                              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                • {unit.floor}
                              </span>
                            </div>

                            {/* Rent, Deposit & Details */}
                            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                              <span className="font-bold text-slate-900 dark:text-white">
                                KSh {unit.rent.toLocaleString()} <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">/mo</span>
                              </span>
                              <span className="text-slate-300 dark:text-white/20">|</span>
                              <span>Deposit: KSh {unit.deposit.toLocaleString()}</span>
                              <span className="text-slate-300 dark:text-white/20">|</span>
                              <span>
                                {isCommercialPropertyType(unit.type)
                                  ? `${unit.type} · Commercial Unit`
                                  : `${unit.bedrooms === 0 ? 'Studio' : `${unit.bedrooms} Bed`} · ${unit.bathrooms} Bath`}
                              </span>
                              <span className="text-slate-300 dark:text-white/20">|</span>
                              <span className="text-slate-500 dark:text-slate-400">Avail: {unit.availableDate || 'Immediately'}</span>
                            </div>

                            {/* Notes & Photos */}
                            {(unit.notes || (unit.photos && unit.photos.length > 0)) && (
                              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                                {unit.notes && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-white/10 px-2 py-0.5 rounded-md text-slate-700 dark:text-slate-200">
                                    <FileText className="w-3 h-3 text-slate-400" />
                                    {unit.notes}
                                  </span>
                                )}
                                {unit.photos && unit.photos.length > 0 && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-white/10 px-2 py-0.5 rounded-md text-slate-700 dark:text-slate-200">
                                    <Camera className="w-3 h-3 text-slate-400" />
                                    {unit.photos.length} unit photos
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Lock Banner if Reserved */}
                            {isLocked && unit.reservedBy && (
                              <div className="mt-2 text-[11px] text-amber-900 dark:text-amber-200 font-medium bg-amber-100/70 dark:bg-amber-950/50 p-2 rounded-lg border border-amber-200 dark:border-amber-500/30 flex flex-wrap items-center justify-between gap-2">
                                <span>🔒 Locked by: <strong>{unit.reservedBy}</strong> ({unit.reservationHoldId})</span>
                                <span className="text-[10px] text-amber-800 dark:text-amber-300">Other {units.length - 1} units unlocked</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Unit Action Controls */}
                        <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                          {/* Toggle Vacant / Occupied */}
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(unit.id)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                            title="Toggle between Vacant and Occupied"
                          >
                            {unit.availability === 'VACANT' ? 'Mark Occupied' : 'Mark Vacant'}
                          </button>

                          {/* Test Unit Lock button */}
                          <button
                            type="button"
                            onClick={() => handleToggleUnitLock(unit.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                              isLocked 
                                ? 'bg-amber-500 text-slate-950 border-amber-600 hover:bg-amber-400' 
                                : 'bg-white/80 dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10'
                            }`}
                            title="Test reservation lock exclusivity for this unit"
                          >
                            {isLocked ? (
                              <>
                                <Unlock className="w-3 h-3" />
                                <span>Unlock</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                <span>Test Lock</span>
                              </>
                            )}
                          </button>

                          {/* Edit Unit */}
                          <button
                            type="button"
                            onClick={() => {
                              setUnitModalError(null);
                              setEditingUnit({ ...unit });
                              setIsNewUnitModal(false);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                            title="Edit unit details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Duplicate Unit */}
                          <button
                            type="button"
                            onClick={() => handleDuplicateUnit(unit)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                            title="Duplicate this unit"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Unit */}
                          <button
                            type="button"
                            onClick={() => handleDeleteUnit(unit.id)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-white/15 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 text-slate-400 transition-colors cursor-pointer"
                            title="Delete unit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          EDIT / ADD UNIT MODAL DRAWER
          ======================================================== */}
      {editingUnit && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-xs">
                  {editingUnit.unitNumber || 'U'}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isNewUnitModal ? 'Add Rentable Unit' : `Edit Unit ${editingUnit.unitNumber}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUnit(null);
                  setUnitModalError(null);
                }}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {unitModalError && (
              <div className="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs font-semibold">
                {unitModalError}
              </div>
            )}

            <form onSubmit={handleSaveUnitModal} className="space-y-4">
              {/* Unit number & Floor */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Unit Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editingUnit.unitNumber}
                    onChange={(e) => {
                      setUnitModalError(null);
                      setEditingUnit({ ...editingUnit, unitNumber: e.target.value.toUpperCase() });
                    }}
                    placeholder="e.g. A1, B2"
                    required
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Floor
                  </label>
                  <input
                    type="text"
                    value={editingUnit.floor}
                    onChange={(e) => setEditingUnit({ ...editingUnit, floor: e.target.value })}
                    placeholder="e.g. Ground Floor, 1st Floor"
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-semibold"
                  />
                </div>
              </div>

              {/* Type */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Unit Type
                </label>
                <select
                  value={editingUnit.type}
                  onChange={(e) => setEditingUnit({ 
                    ...editingUnit, 
                    type: e.target.value as PropertyListingType,
                    bedrooms: (e.target.value === 'Single Room' || e.target.value === 'Bedsitter' || e.target.value === 'Studio' || isCommercialPropertyType(e.target.value)) ? 0 : (editingUnit.bedrooms || 1)
                  })}
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-bold"
                >
                  {PROPERTY_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {/* Bedrooms & Bathrooms */}
              {isCommercialPropertyType(editingUnit.type) ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Washrooms / Restroom Access (0 = Shared)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={editingUnit.bathrooms}
                    onChange={(e) => setEditingUnit({ ...editingUnit, bedrooms: 0, bathrooms: parseInt(e.target.value, 10) || 0 })}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-mono font-bold tabular-nums"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Bedrooms
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={editingUnit.bedrooms}
                      onChange={(e) => setEditingUnit({ ...editingUnit, bedrooms: parseInt(e.target.value, 10) || 0 })}
                      className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-mono font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Bathrooms
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={editingUnit.bathrooms}
                      onChange={(e) => setEditingUnit({ ...editingUnit, bathrooms: parseInt(e.target.value, 10) || 1 })}
                      className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-mono font-bold tabular-nums"
                    />
                  </div>
                </div>
              )}

              {/* Rent & Deposit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Monthly Rent (KSh) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="500"
                    value={editingUnit.rent}
                    onChange={(e) => setEditingUnit({ ...editingUnit, rent: parseInt(e.target.value, 10) || 0 })}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-mono font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Security Deposit (KSh)
                  </label>
                  <input
                    type="number"
                    step="500"
                    value={editingUnit.deposit}
                    onChange={(e) => setEditingUnit({ ...editingUnit, deposit: parseInt(e.target.value, 10) || 0 })}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-mono font-bold tabular-nums"
                  />
                </div>
              </div>

              {/* Availability & Available Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Availability
                  </label>
                  <select
                    value={editingUnit.availability}
                    onChange={(e) => setEditingUnit({ ...editingUnit, availability: e.target.value as UnitAvailability })}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-bold"
                  >
                    <option value="VACANT">VACANT</option>
                    <option value="OCCUPIED">OCCUPIED</option>
                    <option value="RESERVED">RESERVED (LOCKED)</option>
                    <option value="MAINTENANCE">UNDER MAINTENANCE</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Available Date
                  </label>
                  <input
                    type="text"
                    value={editingUnit.availableDate}
                    onChange={(e) => setEditingUnit({ ...editingUnit, availableDate: e.target.value })}
                    placeholder="e.g. Immediately or 2026-11-01"
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Unit Notes (Features, finishes, layout)
                </label>
                <textarea
                  value={editingUnit.notes}
                  onChange={(e) => setEditingUnit({ ...editingUnit, notes: e.target.value })}
                  placeholder="e.g. Corner unit with extra balcony, tiled bathroom with instant shower..."
                  rows={2}
                  className="w-full p-2.5 rounded-xl roomee-glass-input text-xs"
                />
              </div>

              {/* Photos where different */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Photos where different from building
                  </label>
                  <span className="text-[10px] text-slate-400">Optional</span>
                </div>
                <input
                  type="text"
                  placeholder="Image URL (e.g. https://images.unsplash.com/...)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const val = (e.target as HTMLInputElement).value.trim();
                      if (val) {
                        setEditingUnit({
                          ...editingUnit,
                          photos: [...(editingUnit.photos || []), val]
                        });
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs"
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                  Press Enter to attach a unit photo URL. Falls back to parent building photos if empty.
                </p>

                {editingUnit.photos && editingUnit.photos.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {editingUnit.photos.map((photo, pIdx) => (
                      <div key={pIdx} className="relative group w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-white/15">
                        <img src={photo} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            const newPhotos = editingUnit.photos.filter((_, i) => i !== pIdx);
                            setEditingUnit({ ...editingUnit, photos: newPhotos });
                          }}
                          className="absolute inset-0 bg-slate-950/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setEditingUnit(null);
                    setUnitModalError(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  {isNewUnitModal ? 'Add Unit' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          BATCH GENERATE MODAL
          ======================================================== */}
      {showBatchModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-xs">
                  <Layers className="w-4 h-4" />
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Batch Add Property Units
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateBatch} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Letter Prefix
                  </label>
                  <input
                    type="text"
                    value={batchPrefix}
                    onChange={(e) => setBatchPrefix(e.target.value.toUpperCase())}
                    placeholder="e.g. C, D"
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Number of Units
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={batchCount}
                    onChange={(e) => setBatchCount(parseInt(e.target.value, 10) || 1)}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Floor
                </label>
                <input
                  type="text"
                  value={batchFloor}
                  onChange={(e) => setBatchFloor(e.target.value)}
                  placeholder="e.g. 3rd Floor"
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Unit Type
                </label>
                <select
                  value={batchType}
                  onChange={(e) => setBatchType(e.target.value as PropertyListingType)}
                  className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-bold"
                >
                  {PROPERTY_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Rent (KSh)
                  </label>
                  <input
                    type="number"
                    value={batchRent}
                    onChange={(e) => setBatchRent(parseInt(e.target.value, 10) || 0)}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Deposit (KSh)
                  </label>
                  <input
                    type="number"
                    value={batchDeposit}
                    onChange={(e) => setBatchDeposit(parseInt(e.target.value, 10) || 0)}
                    className="w-full h-10 px-3 rounded-xl roomee-glass-input text-sm font-bold font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="p-3 bg-teal-50/80 dark:bg-teal-950/50 rounded-xl border border-teal-200 dark:border-teal-500/30 text-[11px] text-teal-950 dark:text-teal-200 font-medium">
                Will create: <strong>{batchCount}</strong> units ({batchPrefix}1 to {batchPrefix}{batchCount}) on <strong>{batchFloor}</strong>.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/10 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  Generate Units
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
