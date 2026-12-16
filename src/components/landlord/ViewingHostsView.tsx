import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  ShieldCheck, 
  Building2, 
  Key, 
  CheckCircle2, 
  Clock, 
  Wifi, 
  WifiOff, 
  Sliders, 
  AlertCircle, 
  Trash2, 
  Send, 
  ExternalLink, 
  Search, 
  Filter, 
  Check, 
  X,
  Sparkles,
  Phone,
  Mail,
  Shield,
  Layers,
  Calendar
} from 'lucide-react';
import { 
  PropertyHostAssignment, 
  ViewingHostRole, 
  PropertyHostAssignmentStatus,
  ViewingHostInvitePayload,
  LandlordPropertyUnit,
  LandlordBuilding
} from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { AddViewingHostModal } from './AddViewingHostModal.tsx';
import { HostVerificationModal } from './HostVerificationModal.tsx';
import { HostAuthorizationTesterModal } from './HostAuthorizationTesterModal.tsx';
import { CaretakerShiftCalendar } from '../common/CaretakerShiftCalendar.tsx';

interface ViewingHostsViewProps {
  properties: LandlordPropertyUnit[];
  buildings: LandlordBuilding[];
  onNavigateToSettings?: () => void;
}

export const ViewingHostsView: React.FC<ViewingHostsViewProps> = ({
  properties,
  buildings,
  onNavigateToSettings,
}) => {
  const [hosts, setHosts] = useState<PropertyHostAssignment[]>([]);
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState<string>('all');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewSection, setViewSection] = useState<'roster' | 'shifts'>('roster');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedHostForVerification, setSelectedHostForVerification] = useState<PropertyHostAssignment | null>(null);
  const [showAuthTester, setShowAuthTester] = useState(false);
  const [testerInitialHostId, setTesterInitialHostId] = useState<string | undefined>(undefined);

  // Invitation Sent Banner
  const [recentInviteBanner, setRecentInviteBanner] = useState<{
    hostName: string;
    phone: string;
    inviteCode: string;
    assignmentId: string;
  } | null>(null);

  // Permission Editing State
  const [editingPermissionsHostId, setEditingPermissionsHostId] = useState<string | null>(null);

  useEffect(() => {
    const load = () => {
      setHosts(LandlordDb.getHostAssignments());
    };
    load();
    const unsub = LandlordDb.subscribe(() => {
      load();
    });
    return unsub;
  }, []);

  const handleAddInvite = (payload: ViewingHostInvitePayload) => {
    const newAssn = LandlordDb.addViewingHost(payload);
    setShowAddModal(false);
    setRecentInviteBanner({
      hostName: newAssn.host_name,
      phone: newAssn.host_phone || '+254 7xx xxx xxx',
      inviteCode: newAssn.invitation_code || 'INV-2026',
      assignmentId: newAssn.id,
    });
  };

  const handleAcceptInvite = (assignmentId: string) => {
    const updated = LandlordDb.acceptHostInvitation(assignmentId);
    setHosts(LandlordDb.getHostAssignments());
    if (selectedHostForVerification?.id === assignmentId) {
      setSelectedHostForVerification(updated);
    }
  };

  const handleCompleteVerification = (
    assignmentId: string, 
    docType: 'national_id' | 'estate_agent_license' | 'caretaker_contract' | 'title_deed_authorization',
    notes?: string
  ) => {
    LandlordDb.completeHostVerification(assignmentId, docType, notes);
    setHosts(LandlordDb.getHostAssignments());
    setSelectedHostForVerification(null);
  };

  const handleTogglePresence = (assignmentId: string) => {
    LandlordDb.toggleHostPresence(assignmentId);
    setHosts(LandlordDb.getHostAssignments());
  };

  const handleTogglePermission = (
    assignmentId: string,
    permissionKey: 'can_accept_instant_viewings' | 'can_manage_units' | 'can_edit_property' | 'can_manage_viewings'
  ) => {
    const host = hosts.find((h) => h.id === assignmentId);
    if (!host) return;
    LandlordDb.updateHostPermissions(assignmentId, {
      [permissionKey]: !host[permissionKey],
    });
    setHosts(LandlordDb.getHostAssignments());
  };

  const handleRevoke = (assignmentId: string) => {
    if (confirm('Revoke viewing host authorization? They will no longer be permitted to conduct viewings.')) {
      LandlordDb.revokeHostAssignment(assignmentId, 'Revoked by landlord in management portal');
      setHosts(LandlordDb.getHostAssignments());
    }
  };

  const handleDelete = (assignmentId: string) => {
    if (confirm('Remove host assignment completely?')) {
      LandlordDb.deleteHostAssignment(assignmentId);
      setHosts(LandlordDb.getHostAssignments());
    }
  };

  // Filtered Hosts
  const filteredHosts = hosts.filter((h) => {
    if (selectedPropertyFilter !== 'all') {
      if (h.property_id !== '*' && h.property_id !== selectedPropertyFilter) {
        return false;
      }
    }
    if (selectedRoleFilter !== 'all' && h.role !== selectedRoleFilter) {
      return false;
    }
    if (selectedStatusFilter !== 'all') {
      if (selectedStatusFilter === 'verified' && !h.is_verified) return false;
      if (selectedStatusFilter === 'online' && !h.is_online) return false;
      if (selectedStatusFilter === 'pending' && h.status !== 'pending_invitation' && h.status !== 'pending_verification') return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        h.host_name.toLowerCase().includes(q) ||
        h.role.toLowerCase().includes(q) ||
        (h.property_title && h.property_title.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const onlineCount = hosts.filter((h) => h.is_online).length;
  const verifiedCount = hosts.filter((h) => h.is_verified).length;
  const pendingCount = hosts.filter((h) => h.status === 'pending_invitation' || h.status === 'pending_verification').length;

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* View Header */}
      <div className="roomee-glass-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-3xl">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Viewing Hosts
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
            For every property, landlord can assign authorized people who may conduct viewings. Permissions must be granular. A host cannot conduct a viewing without valid authorization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Security Gate Tester Button */}
          <button
            type="button"
            onClick={() => {
              setTesterInitialHostId(undefined);
              setShowAuthTester(true);
            }}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Audit Authorization Gate</span>
          </button>

          {/* Viewing Settings Shortcut */}
          {onNavigateToSettings && (
            <button
              type="button"
              onClick={onNavigateToSettings}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sliders className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Viewing Settings</span>
            </button>
          )}

          {/* Primary Button: Add Viewing Host */}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Add Viewing Host</span>
          </button>
        </div>
      </div>

      {/* Host Roster vs On-Call Shift Calendar Switch */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/70 dark:border-white/10 pb-2">
        <button
          type="button"
          onClick={() => setViewSection('roster')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            viewSection === 'roster'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'roomee-glass-card text-slate-700 dark:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>Authorized Roster ({hosts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setViewSection('shifts')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            viewSection === 'shifts'
              ? 'bg-teal-700 text-white shadow-sm'
              : 'roomee-glass-card text-slate-700 dark:text-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Caretaker Shift Calendar</span>
        </button>
      </div>

      {viewSection === 'shifts' ? (
        <CaretakerShiftCalendar mode="property_manager" />
      ) : (
        <>

      {/* Recent Invite Notification Banner (if any) */}
      {recentInviteBanner && (
        <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 backdrop-blur-md border border-amber-300 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-3">
            <span className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 mt-0.5">
              <Send className="w-4 h-4" />
            </span>
            <div className="text-xs">
              <h4 className="font-bold text-amber-950 dark:text-amber-200">
                Invitation Dispatched to {recentInviteBanner.hostName}
              </h4>
              <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5">
                SMS sent to <strong>{recentInviteBanner.phone}</strong> with code <code className="font-mono bg-white dark:bg-slate-900 px-1 py-0.5 rounded-sm border border-amber-200 dark:border-amber-500/30 font-bold text-slate-900 dark:text-amber-300">{recentInviteBanner.inviteCode}</code>.
                Invitee must accept and complete required verification before conducting viewings.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const target = hosts.find((h) => h.id === recentInviteBanner.assignmentId);
                if (target) setSelectedHostForVerification(target);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-[11px] font-bold cursor-pointer"
            >
              Simulate Invitee Verification
            </button>
            <button
              type="button"
              onClick={() => setRecentInviteBanner(null)}
              className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="roomee-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            Authorized Hosts
          </span>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {hosts.length}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">Across all properties</span>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Online Now
          </span>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {onlineCount}
          </div>
          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">Ready for instant viewings</span>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
            Verified Status
          </span>
          <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
            {verifiedCount} / {hosts.length}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">National ID & License Matched</span>
        </div>

        <div className="roomee-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
            Pending Onboarding
          </span>
          <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
            {pendingCount}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">Invited or verifying</span>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="roomee-glass-card p-4 rounded-2xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-0 sm:max-w-sm">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name (James Kamau, Mary Wanjiku...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="roomee-glass-input w-full pl-9 pr-3 py-1.5 rounded-xl text-xs font-semibold"
            />
          </div>

          {/* Property Filter Dropdown */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">Property:</span>
            <select
              value={selectedPropertyFilter}
              onChange={(e) => setSelectedPropertyFilter(e.target.value)}
              className="roomee-glass-input p-1.5 rounded-xl text-xs font-bold cursor-pointer w-full sm:max-w-[220px] truncate"
            >
              <option value="all">All Properties & Units</option>
              <option value="*">Portfolio-Wide (*)</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.unitNumber})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Role and Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">Role:</span>
          {['all', 'Caretaker', 'Agent', 'Property Manager', 'Building Manager', 'Landlord'].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setSelectedRoleFilter(role)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                selectedRoleFilter === role
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'bg-slate-100/90 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {role === 'all' ? 'All Roles' : role}
            </button>
          ))}

          <div className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-white/10 mx-1" />

          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">Status:</span>
          {[
            { id: 'all', label: 'All' },
            { id: 'online', label: 'Online' },
            { id: 'verified', label: 'Verified' },
            { id: 'pending', label: 'Pending' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStatusFilter(st.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                selectedStatusFilter === st.id
                  ? 'bg-amber-400 text-slate-950 shadow-2xs font-bold'
                  : 'bg-slate-100/90 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Viewing Host Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredHosts.map((host) => {
          const isPending = host.status === 'pending_invitation' || host.status === 'pending_verification';
          const isRevoked = host.status === 'revoked';

          return (
            <div
              key={host.id}
              className={`roomee-glass-card roomee-glass-card-hover rounded-3xl p-4 sm:p-5 flex flex-col justify-between min-w-0 ${
                isRevoked ? 'border-rose-300 dark:border-rose-500/30 opacity-65' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={host.host_avatar || 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80'}
                        alt={host.host_name}
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-white/10 shadow-2xs"
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-[#101B2D] flex items-center justify-center ${
                          host.is_online ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                        title={host.is_online ? 'Online' : 'Offline'}
                      >
                        {host.is_online && (
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </span>
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-base font-bold text-slate-950 dark:text-white truncate">
                        {host.host_name}
                      </h3>

                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {host.role}
                      </div>

                      <div className="pt-0.5 flex flex-wrap items-center gap-2">
                        {host.is_verified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            ✓ Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-md">
                            ⏳ Pending Verification
                          </span>
                        )}

                        <span className="text-slate-300 dark:text-slate-600">·</span>

                        <span className={`text-xs font-bold flex items-center gap-1 ${
                          host.is_online ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          {host.is_online ? (
                            <>
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              <span>Online</span>
                            </>
                          ) : (
                            <>
                              <span className="w-2 h-2 rounded-full bg-slate-400" />
                              <span>Offline</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Presence Switcher & Test Button */}
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePresence(host.id)}
                      className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
                        host.is_online
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                          : 'bg-slate-50 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                      title="Toggle Online / Offline for testing"
                    >
                      {host.is_online ? <Wifi className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <WifiOff className="w-3 h-3 text-slate-400" />}
                      <span>{host.is_online ? 'Set Offline' : 'Set Online'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTesterInitialHostId(host.host_id);
                        setShowAuthTester(true);
                      }}
                      className="text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 border border-transparent dark:border-white/10 px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Key className="w-3 h-3 text-amber-500" />
                      <span>Test Auth</span>
                    </button>
                  </div>
                </div>

                {/* Property Assignment Meta */}
                <div className="mt-3.5 p-2.5 rounded-xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold truncate min-w-0">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      <strong>property_id:</strong> <code className="font-mono text-[11px] bg-white dark:bg-slate-900 px-1 py-0.2 rounded-sm border border-slate-200 dark:border-white/10 text-slate-900 dark:text-teal-300">{host.property_id}</code>
                      {' — '}{host.property_title || 'Assigned Property'}
                    </span>
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 ${
                    host.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : host.status === 'pending_verification'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      : host.status === 'pending_invitation'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}>
                    {host.status.replace('_', ' ')}
                  </span>
                </div>

                {/* Granular Permissions Section */}
                <div className="mt-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Granular Permissions (Tap to toggle)
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">
                      property_host_assignments
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleTogglePermission(host.id, 'can_accept_instant_viewings')}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                        host.can_accept_instant_viewings
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-200 font-bold'
                          : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-slate-400 line-through'
                      }`}
                    >
                      <span className="truncate">Instant Viewings</span>
                      <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] shrink-0 ${
                        host.can_accept_instant_viewings ? 'bg-emerald-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {host.can_accept_instant_viewings ? '✓' : '✕'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePermission(host.id, 'can_manage_units')}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                        host.can_manage_units
                          ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-500/30 text-blue-950 dark:text-blue-200 font-bold'
                          : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-slate-400 line-through'
                      }`}
                    >
                      <span className="truncate">Manage Units</span>
                      <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] shrink-0 ${
                        host.can_manage_units ? 'bg-blue-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {host.can_manage_units ? '✓' : '✕'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePermission(host.id, 'can_edit_property')}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                        host.can_edit_property
                          ? 'bg-purple-50/80 dark:bg-purple-950/40 border-purple-300 dark:border-purple-500/30 text-purple-950 dark:text-purple-200 font-bold'
                          : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-slate-400 line-through'
                      }`}
                    >
                      <span className="truncate">Edit Property</span>
                      <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] shrink-0 ${
                        host.can_edit_property ? 'bg-purple-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {host.can_edit_property ? '✓' : '✕'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePermission(host.id, 'can_manage_viewings')}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                        host.can_manage_viewings
                          ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-300 dark:border-amber-500/30 text-amber-950 dark:text-amber-200 font-bold'
                          : 'bg-slate-50/80 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 text-slate-400 line-through'
                      }`}
                    >
                      <span className="truncate">Manage Viewings</span>
                      <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] shrink-0 ${
                        host.can_manage_viewings ? 'bg-amber-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {host.can_manage_viewings ? '✓' : '✕'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Host Notes / Contract Details */}
                {host.notes && (
                  <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 italic bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/10 p-2 rounded-xl">
                    "{host.notes}"
                  </p>
                )}
              </div>

              {/* Card Footer: Action Buttons */}
              <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                {isPending ? (
                  <button
                    type="button"
                    onClick={() => setSelectedHostForVerification(host)}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {host.status === 'pending_invitation' ? 'Accept & Verify Host' : 'Complete Verification'}
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 text-[11px] text-emerald-800 dark:text-emerald-300 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Authorized to conduct viewings</span>
                  </div>
                )}

                <div className="flex items-center gap-1">
                  {host.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(host.id)}
                      className="px-2.5 py-1.5 rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold transition-colors cursor-pointer"
                      title="Revoke viewing host authorization"
                    >
                      Revoke
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(host.id)}
                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors cursor-pointer"
                    title="Remove assignment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredHosts.length === 0 && (
        <div className="roomee-glass-card p-10 rounded-3xl text-center space-y-3">
          <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            No Viewing Hosts Found Matching Filters
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Try adjusting your search criteria or invite a new authorized viewing host.
          </p>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
          >
            + ADD VIEWING HOST
          </button>
        </div>
      )}
        </>
      )}

      {/* Add Host Modal */}
      <AddViewingHostModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        properties={properties}
        buildings={buildings}
        onInviteSubmitted={handleAddInvite}
      />

      {/* Host Verification Modal */}
      {selectedHostForVerification && (
        <HostVerificationModal
          isOpen={Boolean(selectedHostForVerification)}
          onClose={() => setSelectedHostForVerification(null)}
          assignment={selectedHostForVerification}
          onAcceptInvite={handleAcceptInvite}
          onCompleteVerification={handleCompleteVerification}
        />
      )}

      {/* Security Authorization Gate Tester Modal */}
      {showAuthTester && (
        <HostAuthorizationTesterModal
          isOpen={showAuthTester}
          onClose={() => setShowAuthTester(false)}
          hosts={hosts}
          properties={properties}
          initialHostId={testerInitialHostId}
        />
      )}
    </div>
  );
};
