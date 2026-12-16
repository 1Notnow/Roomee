import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  Check, 
  Eye, 
  Bookmark, 
  Calendar, 
  Users, 
  ShieldCheck, 
  Clock, 
  Lock, 
  Unlock, 
  Plus, 
  Edit3, 
  PauseCircle, 
  PlayCircle, 
  UserCheck, 
  Sliders, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  ChevronRight, 
  TrendingUp, 
  DollarSign, 
  ArrowLeft,
  Sparkles,
  Phone,
  MessageSquare,
  Shield,
  Home,
  Bed,
  Bath,
  Maximize2,
  Trash2,
  Share2,
  Star,
  Video,
  Film
} from 'lucide-react';
import { 
  LandlordBuilding, 
  LandlordPropertyUnit, 
  PropertyHostAssignment,
  PropertyVideoMedia
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { ReviewsHubView } from '../reviews/ReviewsHubView.tsx';
import { PublicTrustProfileModal } from '../trust/PublicTrustProfileModal.tsx';
import { PropertyVideoUploadModal } from './PropertyVideoUploadModal.tsx';
import { CaretakerShiftCalendar } from '../common/CaretakerShiftCalendar.tsx';

interface PropertyManagementDetailProps {
  buildingId?: string;
  onBack?: () => void;
  onOpenAddUnit?: () => void;
  onOpenManageHosts?: () => void;
  canListProperties?: boolean;
  onRequireVerification?: () => void;
}

type ManagementTab = 'Overview' | 'Units' | 'Viewings' | 'Hosts' | 'On-Call Shifts' | 'Reviews' | 'Analytics' | 'Settings';

export const PropertyManagementDetail: React.FC<PropertyManagementDetailProps> = ({
  buildingId = 'bld_sunrise_apt',
  onBack,
  onOpenAddUnit,
  onOpenManageHosts,
  canListProperties = true,
  onRequireVerification,
}) => {
  // Building and properties state
  const [building, setBuilding] = useState<LandlordBuilding>(() => {
    return LandlordDb.getBuildingById(buildingId) || LandlordDb.getBuildings()[1] || LandlordDb.getBuildings()[0];
  });

  const [properties, setProperties] = useState<LandlordPropertyUnit[]>(() => {
    return LandlordDb.getProperties();
  });

  // Active Tab: Overview | Units | Viewings | Hosts | Analytics | Settings
  const [activeTab, setActiveTab] = useState<ManagementTab>('Overview');

  // Modals / Action Drawers
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [showAddUnitModal, setShowAddUnitModal] = useState<boolean>(false);
  const [showChangeAvailabilityModal, setShowChangeAvailabilityModal] = useState<boolean>(false);
  const [selectedUnitForAvailability, setSelectedUnitForAvailability] = useState<LandlordPropertyUnit | null>(null);
  const [showManageHostsModal, setShowManageHostsModal] = useState<boolean>(false);
  const [selectedHostForTrustProfile, setSelectedHostForTrustProfile] = useState<{ id: string; name: string } | null>(null);
  const [showVideoModal, setShowVideoModal] = useState<boolean>(false);
  const [selectedUnitForVideo, setSelectedUnitForVideo] = useState<LandlordPropertyUnit | null>(null);
  const [actionToast, setActionToast] = useState<{ message: string; isError?: boolean } | null>(null);

  // Edit building form state
  const [editName, setEditName] = useState(building.name);
  const [editAddress, setEditAddress] = useState(building.address);
  const [editDescription, setEditDescription] = useState(building.description || '');

  // Add Unit form state
  const [newUnitNumber, setNewUnitNumber] = useState('');
  const [newUnitType, setNewUnitType] = useState('Bedsitter');
  const [newUnitRent, setNewUnitRent] = useState(10000);
  const [newUnitFloor, setNewUnitFloor] = useState('1st Floor');
  const [newUnitStatus, setNewUnitStatus] = useState<'vacant' | 'occupied'>('vacant');

  // Subscribe to LandlordDb updates
  useEffect(() => {
    const refreshData = () => {
      const b = LandlordDb.getBuildingById(buildingId) || LandlordDb.getBuildings().find(item => item.name === 'Sunrise Apartments') || LandlordDb.getBuildings()[0];
      if (b) setBuilding(b);
      setProperties(LandlordDb.getProperties());
    };

    const unsub = LandlordDb.subscribe(refreshData);
    return unsub;
  }, [buildingId]);

  const showToast = (message: string, isError = false) => {
    setActionToast({ message, isError });
    setTimeout(() => setActionToast(null), 3500);
  };

  // Filter constituent units of this building
  const buildingUnits = properties.filter(
    p => p.buildingId === building.id || 
         p.estateName?.toLowerCase() === building.name.toLowerCase() || 
         p.buildingName?.toLowerCase() === building.name.toLowerCase()
  );

  // Ensure Unit A1, A2, A3 are always present with prompt exact numbers
  const unitA1 = buildingUnits.find(u => u.unitNumber.replace(/Unit /i, '').toUpperCase() === 'A1') || {
    id: 'prop_sn_a1',
    unitNumber: 'A1',
    title: 'Bedsitter — Unit A1',
    propertyType: 'Bedsitter',
    rentMonthly: 10000,
    deposit: 10000,
    status: 'vacant',
    vacancyStatus: 'VACANT_NOW',
    availability: 'VACANT',
    buildingName: 'Sunrise Apartments',
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    viewsCount: 420,
    savedCount: 38,
    createdAt: new Date().toISOString(),
  } as LandlordPropertyUnit;

  const unitA2 = buildingUnits.find(u => u.unitNumber.replace(/Unit /i, '').toUpperCase() === 'A2') || {
    id: 'prop_sn_a2',
    unitNumber: 'A2',
    title: 'Bedsitter — Unit A2',
    propertyType: 'Bedsitter',
    rentMonthly: 10000,
    deposit: 10000,
    status: 'occupied',
    vacancyStatus: 'OCCUPIED',
    availability: 'OCCUPIED',
    tenantName: 'Hassan Juma',
    buildingName: 'Sunrise Apartments',
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    viewsCount: 380,
    savedCount: 26,
    createdAt: new Date().toISOString(),
  } as LandlordPropertyUnit;

  const unitA3 = buildingUnits.find(u => u.unitNumber.replace(/Unit /i, '').toUpperCase() === 'A3') || {
    id: 'prop_sn_a3',
    unitNumber: 'A3',
    title: 'Bedsitter — Unit A3',
    propertyType: 'Bedsitter',
    rentMonthly: 11000,
    deposit: 11000,
    status: 'occupied',
    vacancyStatus: 'RESERVED',
    availability: 'RESERVED',
    isLockedByReservation: true,
    reservedBy: 'Faith Muthoni (Tenant)',
    reservationHoldId: 'RM-HOLD-SN3',
    buildingName: 'Sunrise Apartments',
    address: 'Riverside Drive, Kileleshwa, Nairobi',
    floor: 'Ground Floor',
    bedrooms: 0,
    bathrooms: 1,
    viewsCount: 448,
    savedCount: 29,
    createdAt: new Date().toISOString(),
  } as LandlordPropertyUnit;

  // Key primary units from the prompt: A1, A2, A3
  const coreDisplayUnits = [unitA1, unitA2, unitA3];
  
  // Any additional units in the building (e.g. Unit B1, B2)
  const otherUnits = buildingUnits.filter(
    u => !['A1', 'A2', 'A3'].includes(u.unitNumber.replace(/Unit /i, '').toUpperCase())
  );

  const allDisplayUnits = [...coreDisplayUnits, ...otherUnits];

  // Assigned viewing hosts for Sunrise Apartments
  const hostAssignments = LandlordDb.getHostAssignments();
  const assignedHosts = hostAssignments.filter(
    h => !h.property_id || h.property_id === '*' || h.property_id === building.id || (h.property_title && h.property_title.includes('Sunrise'))
  );

  // Exact metrics from prompt
  const viewsCount = building.viewsCount || 1248;
  const savesCount = building.savesCount || 93;
  const viewingRequestsCount = building.viewingRequestsCount || 31;
  const completedViewingsCount = building.completedViewingsCount || 18;
  const reservationsCount = building.reservationsCount || 4;

  // Actions: Pause / Resume Listing
  const handleTogglePauseListing = () => {
    const newStatus = building.status === 'PAUSED' ? 'PUBLISHED' : 'PAUSED';
    LandlordDb.updateBuildingStatus(building.id, newStatus);
    setBuilding(prev => ({ ...prev, status: newStatus }));
    showToast(`Property status updated: ${newStatus === 'PAUSED' ? 'Listing Paused (Hidden from new public hunters)' : 'Listing Published (Active on public marketplace)'} ✓`);
  };

  // Actions: Edit Property Save
  const handleSaveEditProperty = (e: React.FormEvent) => {
    e.preventDefault();
    building.name = editName;
    building.address = editAddress;
    building.description = editDescription;
    setShowEditModal(false);
    showToast(`Updated property information for "${editName}" ✓`);
  };

  // Actions: Add Unit
  const handleCreateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = LandlordDb.canAccountListProperties();
    if (!check.allowed || canListProperties === false) {
      if (onRequireVerification) onRequireVerification();
      showToast(check.reason, true);
      return;
    }
    if (!newUnitNumber.trim()) {
      showToast('Please enter a unit number (e.g. B3, C1)', true);
      return;
    }
    try {
      const created = LandlordDb.addUnitToBuilding(building.id, {
        unitNumber: newUnitNumber.trim(),
        propertyType: newUnitType,
        rentMonthly: Number(newUnitRent),
        floor: newUnitFloor,
        status: newUnitStatus,
      });
      setNewUnitNumber('');
      setShowAddUnitModal(false);
      showToast(`Unit ${created.unitNumber} added to ${building.name} ✓`);
    } catch (err: any) {
      showToast(err?.message || 'Verification required before adding units.', true);
    }
  };

  // Actions: Change Availability
  const handleUpdateUnitAvailability = (unitId: string, newVacancy: 'VACANT' | 'OCCUPIED' | 'RESERVED') => {
    if (newVacancy === 'VACANT') {
      LandlordDb.updateUnitVacancy(unitId, 'VACANT_NOW');
      // If was locked, unlock
      const prop = properties.find(p => p.id === unitId);
      if (prop?.isLockedByReservation) {
        LandlordDb.unlockUnitReservation(unitId);
      }
      showToast(`Unit marked 🟢 VACANT NOW ✓`);
    } else if (newVacancy === 'OCCUPIED') {
      LandlordDb.updateUnitVacancy(unitId, 'OCCUPIED');
      showToast(`Unit marked 🔴 OCCUPIED ✓`);
    } else if (newVacancy === 'RESERVED') {
      LandlordDb.lockUnitReservation(unitId, 'Reserved Tenant');
      showToast(`Unit marked 🟠 RESERVED with escrow lock hold ✓`);
    }
    setShowChangeAvailabilityModal(false);
    setSelectedUnitForAvailability(null);
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 pb-12">
      {/* ========================================================
          TOP NAVIGATION BAR
          ======================================================== */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-[#14B8A6] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Properties Portfolio</span>
        </button>
      )}

      {/* Toast Notification */}
      {actionToast && (
        <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 shadow-md animate-slide-up backdrop-blur-md ${
          actionToast.isError
            ? 'bg-rose-50/90 border-rose-200 text-rose-900 dark:bg-rose-500/15 dark:border-rose-400/30 dark:text-rose-200'
            : 'bg-emerald-50/90 border-emerald-200 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-200'
        }`}>
          <div className="flex items-center gap-2">
            {actionToast.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>{actionToast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            className="w-6 h-6 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================
          HEADER: Sunrise Apartments · Verified · Status: PUBLISHED
          ======================================================== */}
      <div className="roomee-glass-card rounded-3xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-900 overflow-hidden shrink-0 relative shadow-md border border-white/15">
              <img
                src={building.coverImage || 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80'}
                alt={building.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-1.5 left-1.5 bg-slate-950/80 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold text-[#14B8A6]">
                {building.floorsCount}F
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {building.name}
                </h1>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-400/30 shadow-2xs">
                  <Check className="w-3.5 h-3.5 stroke-[3] text-emerald-600 dark:text-emerald-400" />
                  <span>Verified</span>
                </span>

                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-mono tracking-wider uppercase border shadow-2xs ${
                  building.status === 'PAUSED'
                    ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/30'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${building.status === 'PAUSED' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  <span>Status: {building.status || 'PUBLISHED'}</span>
                </span>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>{building.address}</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span>{building.estateNeighborhood || 'Kileleshwa'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start md:self-center shrink-0">
            <div className="p-3 bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-2xl flex flex-wrap items-center gap-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block font-bold">Constituent Units</span>
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white text-sm">
                  {allDisplayUnits.length} Doors Registered
                </span>
              </div>
              <span className="text-slate-300 dark:text-white/15 hidden sm:inline">|</span>
              <div className="flex items-center gap-1 text-[11px] font-mono tabular-nums">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">1 Vacant</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-700 dark:text-slate-300 font-bold">1 Occupied</span>
                <span className="text-slate-400">·</span>
                <span className="text-amber-700 dark:text-amber-400 font-bold">1 Reserved</span>
              </div>
            </div>
          </div>
        </div>

        {/* METRICS BAR */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-slate-200/70 dark:border-white/10">
          <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300 flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white block leading-tight">
                {viewsCount.toLocaleString()}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Views</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 flex items-center justify-center shrink-0">
              <Bookmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white block leading-tight">
                {savesCount.toLocaleString()}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Saves</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white block leading-tight">
                {viewingRequestsCount.toLocaleString()}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Viewing Requests</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white block leading-tight">
                {completedViewingsCount.toLocaleString()}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Completed Viewings</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-teal-50/80 dark:bg-[#0F766E]/15 border border-teal-200 dark:border-[#14B8A6]/30 flex items-center gap-3 col-span-2 sm:col-span-1">
            <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white block leading-tight">
                {reservationsCount.toLocaleString()}
              </span>
              <span className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6]">Reservations</span>
            </div>
          </div>
        </div>

        {/* ACTIONS BAR */}
        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/8 hover:bg-slate-100 dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>Edit Property</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const check = LandlordDb.canAccountListProperties();
              if (!check.allowed || canListProperties === false) {
                if (onRequireVerification) onRequireVerification();
                else showToast(check.reason, true);
                return;
              }
              if (onOpenAddUnit) onOpenAddUnit();
              else setShowAddUnitModal(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>Add Unit</span>
          </button>

          <button
            type="button"
            onClick={() => setShowChangeAvailabilityModal(true)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/8 hover:bg-slate-100 dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Sliders className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Change Availability</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onOpenManageHosts) onOpenManageHosts();
              else setShowManageHostsModal(true);
            }}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/8 hover:bg-slate-100 dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Users className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            <span>Manage Hosts</span>
          </button>

          <button
            type="button"
            onClick={handleTogglePauseListing}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs ${
              building.status === 'PAUSED'
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:text-amber-200 dark:border-amber-400/30'
            }`}
          >
            {building.status === 'PAUSED' ? (
              <>
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Resume Listing</span>
              </>
            ) : (
              <>
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Pause Listing</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* TABS */}
      <div className="roomee-glass-panel rounded-2xl p-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['Overview', 'Units', 'Viewings', 'Hosts', 'On-Call Shifts', 'Reviews', 'Analytics', 'Settings'] as ManagementTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2 shrink-0 ${
                activeTab === tab
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <span>{tab}</span>
              {tab === 'Units' && (
                <span className={`text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded-full ${
                  activeTab === tab
                    ? 'bg-[#14B8A6]/25 text-white'
                    : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}>
                  {allDisplayUnits.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'Overview' && (
        <div className="space-y-6">
          <div className="roomee-glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Constituent Units Live Availability
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Individual doors inside {building.name} with tenant reservation lock exclusivity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('Units')}
                className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View Full Units Grid</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Unit A1 */}
              <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-400/25 bg-emerald-50/60 dark:bg-emerald-500/10 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold text-slate-900 dark:text-white">A1</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-400/30">
                    VACANT
                  </span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Bedsitter</div>
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    KSh 10,000<span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">/mo</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-400/20 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-800 dark:text-emerald-300 font-bold">Ready for Tour</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUnitForAvailability(unitA1);
                      setShowChangeAvailabilityModal(true);
                    }}
                    className="text-emerald-700 dark:text-emerald-300 hover:underline font-bold cursor-pointer"
                  >
                    Change Status
                  </button>
                </div>
              </div>

              {/* Unit A2 */}
              <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-400/25 bg-rose-50/60 dark:bg-rose-500/10 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold text-slate-900 dark:text-white">A2</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-400/30">
                    OCCUPIED
                  </span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Bedsitter</div>
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    KSh 10,000<span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">/mo</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-rose-200/60 dark:border-rose-400/20 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300 truncate">Tenant: Hassan Juma</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUnitForAvailability(unitA2);
                      setShowChangeAvailabilityModal(true);
                    }}
                    className="text-rose-700 dark:text-rose-300 hover:underline font-bold cursor-pointer shrink-0"
                  >
                    Mark Vacant
                  </button>
                </div>
              </div>

              {/* Unit A3 */}
              <div className="p-4 rounded-2xl border border-amber-300 dark:border-amber-400/30 bg-amber-50/65 dark:bg-amber-500/10 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold text-slate-900 dark:text-white">A3</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                    <span>RESERVED</span>
                  </span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Bedsitter</div>
                  <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    KSh 11,000<span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">/mo</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-amber-200/60 dark:border-amber-400/20 flex items-center justify-between text-[11px]">
                  <span className="text-amber-900 dark:text-amber-200 font-bold truncate">Hold: Faith Muthoni</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUnitForAvailability(unitA3);
                      setShowChangeAvailabilityModal(true);
                    }}
                    className="text-amber-800 dark:text-amber-300 hover:underline font-bold cursor-pointer shrink-0"
                  >
                    Manage Hold
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="roomee-glass-card rounded-3xl p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                Shared Compound Amenities
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(building.amenities || ['Water Backup', '24/7 Security Guard', 'CCTV Surveillance', 'Parking', 'Balcony', 'Electricity']).map((am, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3] shrink-0" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{am}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="roomee-glass-card rounded-3xl p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">
                Building Location &amp; Access
              </h3>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">{building.address}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{building.nearbyLandmark || 'Near Riverside Square'}</span>
                  </div>
                </div>
                <div className="p-3 bg-slate-50/80 dark:bg-white/5 rounded-2xl border border-slate-200/70 dark:border-white/10 text-[11px] space-y-1">
                  <span className="font-bold text-slate-800 dark:text-slate-100 block">Host Access Protocol:</span>
                  <p>Key box at security gate with instant 15-min viewing response by resident host James Kamau.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: UNITS (Exact User Specification)
          Show units:
          A1 | Bedsitter | KSh 10,000 | 🟢 VACANT
          A2 | Bedsitter | KSh 10,000 | 🔴 OCCUPIED
          A3 | Bedsitter | KSh 11,000 | 🟠 RESERVED
          ======================================================== */}
      {activeTab === 'Units' && (
        <div className="space-y-4">
          <div className="roomee-glass-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Units Directory ({allDisplayUnits.length} Doors)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Each unit operates with independent lock reservation hold exclusivity.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const check = LandlordDb.canAccountListProperties();
                if (!check.allowed || canListProperties === false) {
                  if (onRequireVerification) onRequireVerification();
                  else showToast(check.reason, true);
                  return;
                }
                setShowAddUnitModal(true);
              }}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>Add Unit</span>
            </button>
          </div>

          {/* Prominent Units Display Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Unit A1 Card */}
            <div className="roomee-glass-card rounded-3xl border-2 border-emerald-400/70 dark:border-emerald-500/40 p-5 space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  A1
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                  VACANT
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                  Bedsitter
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  KSh 10,000
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 font-sans"> / month</span>
                </div>
              </div>

              <div className="p-3 bg-slate-500/5 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 text-xs space-y-1">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Floor:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{unitA1.floor || 'Ground Floor'}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Inspection:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">Instant Tour Ready</span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUnitForAvailability(unitA1);
                    setShowChangeAvailabilityModal(true);
                  }}
                  className="flex-1 py-2.5 px-3 min-h-[40px] rounded-xl bg-slate-500/10 hover:bg-slate-500/20 text-slate-800 dark:text-slate-200 text-xs font-bold text-center cursor-pointer transition-colors"
                >
                  Change Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    LandlordDb.updateUnitVacancy(unitA1.id, 'OCCUPIED');
                    showToast('Unit A1 marked Occupied');
                  }}
                  className="py-2.5 px-3 min-h-[40px] rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-500/10 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                >
                  Mark Occupied
                </button>
              </div>

              {/* Unit A1 Video Tour Manager */}
              <button
                type="button"
                onClick={() => {
                  setSelectedUnitForVideo(unitA1);
                  setShowVideoModal(true);
                }}
                className="w-full py-2.5 px-3 min-h-[40px] rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-900 dark:text-purple-200 border border-purple-400/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Video className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>{unitA1.video || unitA1.hasVideoTour ? 'Video Tour (1080p HD)' : '+ Upload Video Tour'}</span>
              </button>
            </div>

            {/* Unit A2 Card */}
            <div className="roomee-glass-card rounded-3xl border-2 border-rose-400/70 dark:border-rose-500/40 p-5 space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  A2
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30">
                  OCCUPIED
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                  Bedsitter
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  KSh 10,000
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 font-sans"> / month</span>
                </div>
              </div>

              <div className="p-3 bg-slate-500/5 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 text-xs space-y-1">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Current Tenant:</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">Hassan Juma</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Rent Status:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">Paid (Escrow active)</span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUnitForAvailability(unitA2);
                    setShowChangeAvailabilityModal(true);
                  }}
                  className="flex-1 py-2.5 px-3 min-h-[40px] rounded-xl bg-slate-500/10 hover:bg-slate-500/20 text-slate-800 dark:text-slate-200 text-xs font-bold text-center cursor-pointer transition-colors"
                >
                  Change Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    LandlordDb.updateUnitVacancy(unitA2.id, 'VACANT_NOW');
                    showToast('Unit A2 marked Vacant Now');
                  }}
                  className="py-2.5 px-3 min-h-[40px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                >
                  Mark Vacant
                </button>
              </div>

              {/* Unit A2 Video Tour Manager */}
              <button
                type="button"
                onClick={() => {
                  setSelectedUnitForVideo(unitA2);
                  setShowVideoModal(true);
                }}
                className="w-full py-2.5 px-3 min-h-[40px] rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-900 dark:text-purple-200 border border-purple-400/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Video className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>{unitA2.video || unitA2.hasVideoTour ? 'Video Tour (1080p HD)' : '+ Upload Video Tour'}</span>
              </button>
            </div>

            {/* Unit A3 Card */}
            <div className="roomee-glass-card rounded-3xl border-2 border-amber-400/70 dark:border-amber-500/40 p-5 space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  A3
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>RESERVED</span>
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider font-mono">
                  Bedsitter
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  KSh 11,000
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 font-sans"> / month</span>
                </div>
              </div>

              <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-400/30 text-xs space-y-1">
                <div className="flex justify-between text-amber-950 dark:text-amber-100 font-medium">
                  <span>Reserved Tenant:</span>
                  <span className="font-bold">Faith Muthoni</span>
                </div>
                <div className="flex justify-between text-amber-950 dark:text-amber-200">
                  <span>Escrow Hold ID:</span>
                  <span className="font-mono font-bold text-amber-800 dark:text-amber-300">RM-HOLD-SN3</span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUnitForAvailability(unitA3);
                    setShowChangeAvailabilityModal(true);
                  }}
                  className="flex-1 py-2.5 px-3 min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold text-center cursor-pointer transition-colors"
                >
                  Manage Hold
                </button>
                <button
                  type="button"
                  onClick={() => {
                    LandlordDb.unlockUnitReservation(unitA3.id);
                    LandlordDb.updateUnitVacancy(unitA3.id, 'VACANT_NOW');
                    showToast('Unit A3 unlocked and marked Vacant Now');
                  }}
                  className="py-2.5 px-3 min-h-[40px] rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-500/10 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                >
                  Release Hold
                </button>
              </div>

              {/* Unit A3 Video Tour Manager */}
              <button
                type="button"
                onClick={() => {
                  setSelectedUnitForVideo(unitA3);
                  setShowVideoModal(true);
                }}
                className="w-full py-2.5 px-3 min-h-[40px] rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-900 dark:text-purple-200 border border-purple-400/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Video className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>{unitA3.video || unitA3.hasVideoTour ? 'Video Tour (1080p HD)' : '+ Upload Video Tour'}</span>
              </button>
            </div>
          </div>

          {/* Additional Units if any */}
          {otherUnits.length > 0 && (
            <div className="pt-4 space-y-3">
              <h4 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Additional Units in Sunrise Apartments
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {otherUnits.map((u) => (
                  <div key={u.id} className="p-4 roomee-glass-card rounded-2xl flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white text-base">{u.unitNumber}</span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{u.propertyType}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          u.status === 'vacant' ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' : 'bg-slate-500/15 text-slate-700 dark:text-slate-300'
                        }`}>
                          {u.status === 'vacant' ? 'VACANT' : 'OCCUPIED'}
                        </span>
                      </div>
                      <span className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 mt-1 block">
                        KSh {u.rentMonthly.toLocaleString()}/mo
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUnitForVideo(u);
                          setShowVideoModal(true);
                        }}
                        className="p-2.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-900 dark:text-purple-200 border border-purple-400/30 text-xs font-bold cursor-pointer transition-colors"
                        title="Manage Video Tour"
                      >
                        <Video className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUnitForAvailability(u);
                          setShowChangeAvailabilityModal(true);
                        }}
                        className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-white/15 hover:bg-slate-500/10 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                      >
                        Change Status
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 3: VIEWINGS
          31 Viewing Requests · 18 Completed Viewings
          ======================================================== */}
      {activeTab === 'Viewings' && (
        <div className="space-y-4">
          <div className="roomee-glass-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Tour Activity Schedule ({viewingRequestsCount} Requests Total)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {completedViewingsCount} viewings successfully completed with on-site host accompaniment.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] border border-teal-500/30 font-mono">
                15-Min Instant Dispatch Active
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                { time: 'Today 2:30 PM', unit: 'Unit A1', hunter: 'Alex Otieno', host: 'James Kamau', status: 'Scheduled', type: 'Instant Walk-in' },
                { time: 'Today 4:00 PM', unit: 'Unit A1', hunter: 'Wanjiku Karanja', host: 'Elena Kiprop', status: 'Confirmed', type: 'Scheduled Tour' },
                { time: 'Yesterday 3:15 PM', unit: 'Unit A3', hunter: 'Faith Muthoni', host: 'James Kamau', status: 'Completed -> Escrow Reserved', type: 'Converted' },
                { time: 'Oct 18, 11:00 AM', unit: 'Unit A2', hunter: 'Hassan Juma', host: 'James Kamau', status: 'Completed -> Lease Signed', type: 'Converted' },
              ].map((v, i) => (
                <div key={i} className="p-3.5 bg-slate-500/5 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center font-bold text-xs tabular-nums">
                      {i + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{v.unit}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-slate-600 dark:text-slate-300">{v.hunter}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{v.time} · Host: {v.host}</span>
                    </div>
                  </div>

                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold font-mono self-start sm:self-center ${
                    v.status.includes('Completed')
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                  }`}>
                    {v.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 4: HOSTS
          ======================================================== */}
      {activeTab === 'Hosts' && (
        <div className="space-y-4">
          <div className="roomee-glass-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Assigned Viewing Hosts for Sunrise Apartments
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Authorized building hosts certified for tenant escort, key custody, and unit access.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('On-Call Shifts')}
                className="px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>On-Call Shift Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setShowManageHostsModal(true)}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                Assign New Host
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {assignedHosts.map((h) => (
              <div key={h.id} className="roomee-glass-card rounded-3xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={h.host_avatar}
                      alt={h.host_name}
                      className="w-12 h-12 rounded-2xl object-cover border border-slate-200/80 dark:border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{h.host_name}</h4>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                          ✓ Verified
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{h.role} · Rating: 4.98</p>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                    h.is_online ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                  }`}>
                    {h.is_online ? 'Online' : 'Offline'}
                  </span>
                </div>

                <div className="p-3 bg-slate-500/5 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 text-xs space-y-1">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Phone:</span>
                    <strong className="text-slate-900 dark:text-slate-100 tabular-nums">{h.host_phone}</strong>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Access Jurisdiction:</span>
                    <strong className="text-slate-900 dark:text-slate-100">All Doors (Units A1 - B2)</strong>
                  </div>
                </div>

                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 font-mono">
                    Verified Host
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedHostForTrustProfile({ id: h.id, name: h.host_name })}
                    className="px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                    <span>View Trust Profile</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 4B: ON-CALL SHIFTS (Caretaker Shift Calendar)
          ======================================================== */}
      {activeTab === 'On-Call Shifts' && (
        <div className="space-y-4">
          <CaretakerShiftCalendar
            mode="property_manager"
            propertyId={building.id}
            propertyTitle={building.name}
            onToast={(msg, isErr) => showToast(msg, Boolean(isErr))}
          />
        </div>
      )}

      {/* ========================================================
          TAB: REVIEWS & REPUTATION
          Verified Viewing Badges, 5 Categories, Host Replies & Tamper-Proof Protection
          ======================================================== */}
      {activeTab === 'Reviews' && (
        <div className="space-y-4">
          <ReviewsHubView
            targetId={building.id}
            targetName={building.name}
            currentUserRole="landlord"
            onToast={(msg) => showToast(msg)}
          />
        </div>
      )}

      {/* ========================================================
          TAB 5: ANALYTICS
          1,248 Views · 93 Saves · 31 Viewing Requests · 18 Completed · 4 Reservations
          ======================================================== */}
      {activeTab === 'Analytics' && (
        <div className="space-y-4">
          <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Listing Performance Funnel (Sunrise Apartments)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Conversion analytics from public marketplace discovery down to completed escrow reservation.
              </p>
            </div>

            {/* Conversion Funnel Bar */}
            <div className="space-y-3">
              {[
                { label: 'Public Marketplace Views', count: viewsCount, pct: 100, color: 'bg-sky-500' },
                { label: 'Saved to Hunter Wishlists', count: savesCount, pct: ((savesCount / viewsCount) * 100).toFixed(1), color: 'bg-purple-500' },
                { label: 'Viewing Tour Requests', count: viewingRequestsCount, pct: ((viewingRequestsCount / viewsCount) * 100).toFixed(1), color: 'bg-amber-500' },
                { label: 'Completed On-site Viewings', count: completedViewingsCount, pct: ((completedViewingsCount / viewingRequestsCount) * 100).toFixed(1), color: 'bg-[#14B8A6]' },
                { label: 'Escrow Lease Reservations', count: reservationsCount, pct: ((reservationsCount / completedViewingsCount) * 100).toFixed(1), color: 'bg-[#0F766E]' },
              ].map((step, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>{step.label}</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white">{step.count.toLocaleString()} ({step.pct}%)</span>
                  </div>
                  <div className="w-full h-3 bg-slate-500/15 dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${step.color} rounded-full transition-all duration-700`}
                      style={{ width: `${Math.max(Number(step.pct), 6)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Revenue estimate callout */}
            <div className="p-4 bg-teal-500/10 border border-teal-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-teal-950 dark:text-teal-100">
              <div className="space-y-0.5">
                <span className="text-xs font-bold uppercase tracking-wider font-mono text-[#0F766E] dark:text-[#14B8A6]">Gross Rent Capacity</span>
                <div className="text-xl font-bold font-mono tabular-nums">
                  KSh 31,000 <span className="text-xs font-normal opacity-80">/ month active across A1 - A3</span>
                </div>
              </div>
              <span className="text-xs font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-xl self-start sm:self-center">
                Average Occupancy Yield: 94%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 6: SETTINGS
          ======================================================== */}
      {activeTab === 'Settings' && (
        <div className="space-y-4">
          <div className="roomee-glass-card rounded-3xl p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Property Management & Listing Settings
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure publishing status, instant viewing parameters, and deposit hold governance.
              </p>
            </div>

            <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs">
              {/* Publication Status toggle */}
              <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 block">Listing Visibility Status</span>
                  <span className="text-slate-500 dark:text-slate-400">Controls whether Sunrise Apartments appears in public search.</span>
                </div>
                <button
                  type="button"
                  onClick={handleTogglePauseListing}
                  className={`px-3 py-2 rounded-xl font-bold font-mono transition-colors cursor-pointer ${
                    building.status === 'PAUSED'
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                      : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                  }`}
                >
                  {building.status === 'PAUSED' ? 'Paused (Hidden)' : 'Published (Public)'}
                </button>
              </div>

              {/* Instant Viewings toggle */}
              <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 block">Instant Viewings Dispatch</span>
                  <span className="text-slate-500 dark:text-slate-400">Allow nearby hunters to request instant 15-minute key walk-in tours.</span>
                </div>
                <span className="px-3 py-1 rounded-full font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                  Enabled
                </span>
              </div>

              {/* Escrow Hold Governance */}
              <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 block">Unit Reservation Exclusivity</span>
                  <span className="text-slate-500 dark:text-slate-400">Guarantees that holding Unit A3 leaves Unit A1 and A2 open for bookings.</span>
                </div>
                <span className="px-3 py-1 rounded-full font-bold bg-[#0F766E] text-white font-mono text-[10px]">
                  Strict Door Lock Enforcement Active
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: EDIT PROPERTY
          ======================================================== */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-lg w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Property Details
              </h3>
              <button onClick={() => setShowEditModal(false)} className="w-8 h-8 rounded-full hover:bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditProperty} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Property Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 rounded-xl font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Address / Street</label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={e => setEditAddress(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-500/10 font-bold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold cursor-pointer transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: ADD UNIT
          ======================================================== */}
      {showAddUnitModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Add Unit to {building.name}
              </h3>
              <button onClick={() => setShowAddUnitModal(false)} className="w-8 h-8 rounded-full hover:bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUnit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Unit Door Identifier</label>
                <input
                  type="text"
                  placeholder="e.g. A4, B3, C1"
                  value={newUnitNumber}
                  onChange={e => setNewUnitNumber(e.target.value)}
                  className="roomee-glass-input w-full p-2.5 rounded-xl font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Unit Type</label>
                  <select
                    value={newUnitType}
                    onChange={e => setNewUnitType(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-slate-900 dark:text-white font-bold"
                  >
                    <option value="Bedsitter">Bedsitter</option>
                    <option value="1 Bedroom">1 Bedroom</option>
                    <option value="2 Bedroom">2 Bedroom</option>
                    <option value="Studio">Studio</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Monthly Rent (KSh)</label>
                  <input
                    type="number"
                    value={newUnitRent}
                    onChange={e => setNewUnitRent(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 rounded-xl font-mono tabular-nums font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Floor Level</label>
                  <input
                    type="text"
                    value={newUnitFloor}
                    onChange={e => setNewUnitFloor(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Initial Status</label>
                  <select
                    value={newUnitStatus}
                    onChange={e => setNewUnitStatus(e.target.value as 'vacant' | 'occupied')}
                    className="roomee-glass-input w-full p-2.5 rounded-xl text-slate-900 dark:text-white font-bold"
                  >
                    <option value="vacant">VACANT</option>
                    <option value="occupied">OCCUPIED</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUnitModal(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-500/10 font-bold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold cursor-pointer transition-colors"
                >
                  Create Unit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: CHANGE AVAILABILITY
          ======================================================== */}
      {showChangeAvailabilityModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Change Unit Availability
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedUnitForAvailability ? `Updating ${selectedUnitForAvailability.unitNumber}` : 'Select a unit to update status'}
                </p>
              </div>
              <button onClick={() => setShowChangeAvailabilityModal(false)} className="w-8 h-8 rounded-full hover:bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="font-bold text-slate-700 dark:text-slate-300 block">Select Unit Door:</label>
              <select
                value={selectedUnitForAvailability?.id || unitA1.id}
                onChange={e => {
                  const target = allDisplayUnits.find(u => u.id === e.target.value);
                  if (target) setSelectedUnitForAvailability(target);
                }}
                className="roomee-glass-input w-full p-2.5 rounded-xl font-bold text-slate-900 dark:text-white"
              >
                <option value={unitA1.id}>Unit A1 — Bedsitter (KSh 10,000)</option>
                <option value={unitA2.id}>Unit A2 — Bedsitter (KSh 10,000)</option>
                <option value={unitA3.id}>Unit A3 — Bedsitter (KSh 11,000)</option>
                {otherUnits.map(u => (
                  <option key={u.id} value={u.id}>{u.unitNumber} — {u.propertyType}</option>
                ))}
              </select>

              <label className="font-bold text-slate-700 dark:text-slate-300 block pt-2">Set New Availability Status:</label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateUnitAvailability(selectedUnitForAvailability?.id || unitA1.id, 'VACANT')}
                  className="p-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>VACANT (Ready for Tenant Tours)</span>
                  </span>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </button>

                <button
                  type="button"
                  onClick={() => handleUpdateUnitAvailability(selectedUnitForAvailability?.id || unitA1.id, 'OCCUPIED')}
                  className="p-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-900 dark:text-rose-200 font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span>OCCUPIED (Tenant Moved In)</span>
                  </span>
                  <X className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                </button>

                <button
                  type="button"
                  onClick={() => handleUpdateUnitAvailability(selectedUnitForAvailability?.id || unitA1.id, 'RESERVED')}
                  className="p-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-950 dark:text-amber-200 font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>RESERVED (Escrow Locked Hold)</span>
                  </span>
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: MANAGE HOSTS
          ======================================================== */}
      {showManageHostsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-lg w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Manage Hosts for {building.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Assign accredited caretakers to conduct tenant walk-throughs.
                </p>
              </div>
              <button onClick={() => setShowManageHostsModal(false)} className="w-8 h-8 rounded-full hover:bg-slate-500/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {assignedHosts.map(h => (
                <div key={h.id} className="p-3 bg-slate-500/5 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img src={h.host_avatar} alt={h.host_name} className="w-9 h-9 rounded-xl object-cover" />
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white block">{h.host_name}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{h.role} · <span className="tabular-nums">{h.host_phone}</span></span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                    Active on Sunrise
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowManageHostsModal(false)}
                className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Public Trust Profile Modal */}
      {selectedHostForTrustProfile && (
        <PublicTrustProfileModal
          profileId={selectedHostForTrustProfile.id}
          hostName={selectedHostForTrustProfile.name}
          onClose={() => setSelectedHostForTrustProfile(null)}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* Property Video Tour Modal for Landlord */}
      {showVideoModal && selectedUnitForVideo && (
        <PropertyVideoUploadModal
          isOpen={showVideoModal}
          onClose={() => {
            setShowVideoModal(false);
            setSelectedUnitForVideo(null);
          }}
          currentVideo={selectedUnitForVideo.video}
          propertyTitle={selectedUnitForVideo.title}
          unitNumber={selectedUnitForVideo.unitNumber}
          onSaveVideo={(video) => {
            LandlordDb.updatePropertyVideo(selectedUnitForVideo.id, video);
            setProperties(LandlordDb.getProperties());
            showToast(`Video tour updated for Unit ${selectedUnitForVideo.unitNumber}`);
            setShowVideoModal(false);
            setSelectedUnitForVideo(null);
          }}
          onToast={(msg) => showToast(msg)}
        />
      )}
    </div>
  );
};
