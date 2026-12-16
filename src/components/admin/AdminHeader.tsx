import React from 'react';
import {
  Menu,
  Search,
  Lock,
  Unlock,
  RefreshCw,
  Bell,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { RealtimeStatusBadge } from '../realtime/RealtimeStatusBadge.tsx';
import { ThemeSwitcher } from '../ui/ThemeSwitcher.tsx';

interface AdminHeaderProps {
  breadcrumbs: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  emergencyOverride: boolean;
  onToggleEmergencyOverride: () => void;
  onRefresh: () => void;
  onOpenMobileSidebar: () => void;
  adminUser?: { fullName: string; role: string } | null;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  breadcrumbs,
  searchQuery,
  onSearchChange,
  emergencyOverride,
  onToggleEmergencyOverride,
  onRefresh,
  onOpenMobileSidebar,
  adminUser,
}) => {
  return (
    <header className="h-14 roomee-glass-nav border-b border-slate-200/70 dark:border-white/10 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-20 transition-colors">
      {/* Left: Mobile hamburger & Breadcrumb Trail */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-1.5 text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-900/5 dark:hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
          title="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8] font-medium truncate">
          <span className="text-[#0F172A] dark:text-[#F8FAFC] font-bold whitespace-nowrap">Ops Console</span>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] shrink-0" />
              <span className={`whitespace-nowrap truncate ${idx === breadcrumbs.length - 1 ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                {crumb}
              </span>
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Center: Search input */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-2">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search users, units, viewing IDs, M-Pesa refs..."
            className="roomee-glass-input w-full pl-9 pr-3 py-1.5 text-xs rounded-xl outline-hidden transition-all"
          />
        </div>
      </div>

      {/* Right: Signed-in Admin Role Badge, Theme Switcher, Master lock bypass, Realtime badge & Refresh */}
      <div className="flex items-center gap-2 shrink-0">
        {adminUser && (
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl roomee-glass-card text-[11px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            <ShieldCheck className={`w-3.5 h-3.5 ${adminUser.role === 'SUPER_ADMIN' ? 'text-[#14B8A6]' : 'text-[#16A34A]'}`} />
            <span>{adminUser.fullName}</span>
            <span className="text-[10px] tabular-nums px-1.5 py-0.5 rounded-md bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold">
              {adminUser.role}
            </span>
          </div>
        )}

        {/* Compact Theme Switcher */}
        <ThemeSwitcher variant="compact" />

        {/* Real-time WebSocket Status */}
        <div className="hidden sm:block">
          <RealtimeStatusBadge />
        </div>

        {/* Master Lock Override Quick Toggle */}
        <button
          onClick={onToggleEmergencyOverride}
          title={emergencyOverride ? 'Emergency Smart Lock Override ACTIVE' : 'Master Lock Override Standby'}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            emergencyOverride
              ? 'bg-[#DC2626] hover:bg-red-700 text-white shadow-lg shadow-red-600/20'
              : 'roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#0F766E]/40'
          }`}
        >
          {emergencyOverride ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />}
          <span className="hidden xl:inline text-[11px]">
            {emergencyOverride ? 'Bypass Active' : 'Master Lock'}
          </span>
        </button>

        {/* Refresh button */}
        <button
          onClick={onRefresh}
          title="Sync & Refresh Dashboard"
          className="p-1.5 roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#0F766E]/40 rounded-xl transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
