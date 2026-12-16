import React, { useState } from 'react';
import {
  Users,
  Search,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Lock,
  Unlock,
  Eye,
  MoreVertical,
  Filter,
  Check,
  X,
  ExternalLink,
  Award
} from 'lucide-react';
import {
  AdminUserRecord,
  UserSubcategory,
  AdminControlCenterStore
} from '../../data/adminControlCenterDb.ts';
import { PublicTrustProfileModal } from '../trust/PublicTrustProfileModal.tsx';

interface AdminUsersViewProps {
  currentSubcat: UserSubcategory;
  onSelectSubcat: (subcat: UserSubcategory) => void;
  users: AdminUserRecord[];
  onToast: (msg: string) => void;
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  currentSubcat,
  onSelectSubcat,
  users,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'VERIFIED' | 'PENDING' | 'SUSPENDED'>('ALL');
  const [selectedTrustProfileId, setSelectedTrustProfileId] = useState<string | null>(null);

  // Subcategory filter mapping
  const roleMap: Record<UserSubcategory, string> = {
    hunters: 'HUNTER',
    landlords: 'LANDLORD',
    hosts: 'HOST',
    agents: 'AGENT',
    agencies: 'AGENCY',
  };

  const filteredUsers = users.filter((u) => {
    const matchesSubcat = u.role === roleMap[currentSubcat];
    const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.location.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSubcat && matchesStatus && matchesSearch;
  });

  const handleToggleStatus = (u: AdminUserRecord) => {
    const nextStatus = u.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    AdminControlCenterStore.updateUserStatus(
      u.id,
      nextStatus,
      nextStatus === 'SUSPENDED' ? 'Administrative suspension applied' : 'Account reactivated'
    );
    onToast(`User ${u.name} status updated to ${nextStatus}`);
  };

  const handleGrantVerified = (u: AdminUserRecord) => {
    AdminControlCenterStore.updateUserStatus(
      u.id,
      'VERIFIED',
      'Verified credential granted by Ops team'
    );
    onToast(`Verified badge awarded to ${u.name}`);
  };

  return (
    <div className="space-y-4">
      {/* Subcategory Pills Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 roomee-glass-panel p-3 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
          {(['hunters', 'landlords', 'hosts', 'agents', 'agencies'] as UserSubcategory[]).map((subcat) => (
            <button
              key={subcat}
              onClick={() => onSelectSubcat(subcat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                currentSubcat === subcat
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10'
              }`}
            >
              {subcat}
            </button>
          ))}
        </div>

        {/* Privacy Redaction Guarantee Tag */}
        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400 shrink-0" />
          <span>Zero-Leakage Privacy: National IDs &amp; private addresses redacted</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${currentSubcat}...`}
            className="roomee-glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl outline-hidden"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-semibold uppercase mr-1">Status:</span>
          {(['ALL', 'ACTIVE', 'VERIFIED', 'PENDING', 'SUSPENDED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'roomee-glass-card text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table */}
      <div className="roomee-glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[720px]">
            <thead>
              <tr className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Identity (Redacted)</th>
                <th className="py-3 px-4">Role Data</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B] dark:text-[#94A3B8]">
                    No {currentSubcat} found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors">
                    {/* User Identity */}
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-1.5">
                        <span>{user.name}</span>
                        {user.details.verificationBadge && (
                          <span title="Verified Interaction Badge">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" />
                          </span>
                        )}
                        {user.details.isOnline && (
                          <span className="w-2 h-2 rounded-full bg-[#16A34A]" title="Online now" />
                        )}
                      </div>
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block tabular-nums">
                        {user.location} · Joined {user.joinedDate}
                      </span>
                    </td>

                    {/* Contact Coordinates */}
                    <td className="py-3.5 px-4 text-[11px] tabular-nums">
                      <div className="text-[#0F172A] dark:text-[#F8FAFC] font-medium">{user.email}</div>
                      <div className="text-[#64748B] dark:text-[#94A3B8]">{user.phone}</div>
                    </td>

                    {/* Redacted Identity Guarantee */}
                    <td className="py-3.5 px-4 text-[11px] tabular-nums">
                      <span className="px-2 py-0.5 rounded-lg roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] font-medium">
                        {user.details.nationalIdRedacted}
                      </span>
                    </td>

                    {/* Role Specific Data */}
                    <td className="py-3.5 px-4 text-[11px] tabular-nums">
                      {user.role === 'HOST' && (
                        <div>
                          <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">★ {user.details.rating || 4.8}</span>{' '}
                          <span className="text-[#64748B] dark:text-[#94A3B8]">· {user.details.viewingsCount || 0} tours</span>
                        </div>
                      )}
                      {user.role === 'HUNTER' && (
                        <div>
                          <span className="text-[#0F172A] dark:text-[#F8FAFC]">{user.details.viewingsCount || 0} Tours</span>
                          {user.details.balanceHeldKsh && (
                            <span className="block text-[#16A34A] dark:text-emerald-400 font-semibold">
                              KSh {user.details.balanceHeldKsh.toLocaleString()} Escrow
                            </span>
                          )}
                        </div>
                      )}
                      {user.role === 'LANDLORD' && (
                        <div>
                          <span className="text-[#0F172A] dark:text-[#F8FAFC]">{user.details.propertiesCount || 0} Buildings</span>
                          {user.details.balanceHeldKsh && (
                            <span className="block text-[#64748B] dark:text-[#94A3B8]">
                              KSh {user.details.balanceHeldKsh.toLocaleString()} Escrow
                            </span>
                          )}
                        </div>
                      )}
                      {user.role === 'AGENT' && (
                        <div>
                          <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{user.details.agencyName}</span>
                          <span className="block text-[#64748B] dark:text-[#94A3B8] text-[10px]">{user.details.licenseNumber}</span>
                        </div>
                      )}
                      {user.role === 'AGENCY' && (
                        <div>
                          <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{user.details.propertiesCount} Managed Units</span>
                          <span className="block text-[#64748B] dark:text-[#94A3B8]">Accredited Agency</span>
                        </div>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          user.status === 'VERIFIED'
                            ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                            : user.status === 'ACTIVE'
                            ? 'bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#0F766E]/30'
                            : user.status === 'PENDING'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-[#F59E0B] border border-amber-500/30'
                            : 'bg-red-500/15 text-[#DC2626] dark:text-red-300 border border-red-500/30'
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>

                    {/* Quick Admin Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {user.role === 'HOST' && (
                          <button
                            onClick={() => setSelectedTrustProfileId('ct_james')}
                            className="px-2.5 py-1 rounded-xl roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#0F766E]/40 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                            title="Inspect Public Trust Profile"
                          >
                            <Award className="w-3 h-3 text-[#F59E0B]" />
                            <span>Trust Profile</span>
                          </button>
                        )}

                        {user.status !== 'VERIFIED' && (
                          <button
                            onClick={() => handleGrantVerified(user)}
                            className="px-2.5 py-1 rounded-xl bg-[#16A34A]/15 hover:bg-[#16A34A]/25 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30 text-[11px] font-semibold transition-colors cursor-pointer"
                            title="Grant Verified interaction Badge"
                          >
                            Verify
                          </button>
                        )}

                        <button
                          onClick={() => handleToggleStatus(user)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                            user.status === 'SUSPENDED'
                              ? 'bg-[#16A34A] hover:bg-emerald-600 text-white'
                              : 'bg-red-500/15 hover:bg-[#DC2626] text-[#DC2626] hover:text-white dark:text-red-300 border border-red-500/30'
                          }`}
                        >
                          {user.status === 'SUSPENDED' ? 'Activate' : 'Suspend'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Trust Profile Modal integration if clicked */}
      {selectedTrustProfileId && (
        <PublicTrustProfileModal
          profileId={selectedTrustProfileId}
          hostName="James K."
          onClose={() => setSelectedTrustProfileId(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};
