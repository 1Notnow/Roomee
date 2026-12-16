import React from 'react';
import { UserRole } from '../../types/index.ts';
import { RefreshCw, Compass, Building2, ShieldAlert, Key, Briefcase, CreditCard } from 'lucide-react';
import { RealtimeStatusBadge } from '../realtime/RealtimeStatusBadge.tsx';
import { ThemeSwitcher } from '../ui/ThemeSwitcher.tsx';

interface RoleSwitcherProps {
  currentRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  onReplaySplash: () => void;
  onResetOnboarding?: () => void;
  onTriggerRoleSelect?: () => void;
  onTriggerLocationSetup?: () => void;
  onOpenPaymentCenter?: () => void;
  onOpenCheckout?: () => void;
}

export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({
  currentRole,
  onSelectRole,
  onReplaySplash,
  onResetOnboarding,
  onTriggerRoleSelect,
  onTriggerLocationSetup,
  onOpenPaymentCenter,
  onOpenCheckout,
}) => {
  return (
    <div className="w-full bg-[#0B1220] border-b border-slate-800 text-white px-3 py-1.5 flex flex-wrap items-center justify-between text-xs select-none shadow-md z-50 gap-2">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="font-bold tracking-wider text-[11px] text-teal-400 font-['Inter'] hidden sm:inline">
          ROOMEE 2.0
        </span>
        <button
          onClick={onReplaySplash}
          title="Replay Splash Screen"
          className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors text-[10px] cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Splash</span>
        </button>
        {onResetOnboarding && (
          <button
            onClick={onResetOnboarding}
            title="Reset Onboarding to Screen 1"
            className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors text-[10px] cursor-pointer"
          >
            <span>Intro</span>
          </button>
        )}
        {onTriggerRoleSelect && (
          <button
            onClick={onTriggerRoleSelect}
            title="Jump to 'How will you use Roomee?' screen"
            className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 hover:text-teal-200 transition-colors text-[10px] cursor-pointer"
          >
            <span>Roles</span>
          </button>
        )}
        {onTriggerLocationSetup && (
          <button
            onClick={onTriggerLocationSetup}
            title="Jump to Location Setup"
            className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 hover:text-teal-200 transition-colors text-[10px] cursor-pointer"
          >
            <span>Location</span>
          </button>
        )}
        {onOpenPaymentCenter && (
          <button
            onClick={onOpenPaymentCenter}
            title="Unified Roomee Payment Center"
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-teal-800 hover:bg-teal-700 text-teal-200 hover:text-white border border-teal-500/40 transition-colors text-[10px] font-bold cursor-pointer shadow-xs"
          >
            <CreditCard className="w-3 h-3 text-teal-300" />
            <span>Payment Center</span>
          </button>
        )}
        {onOpenCheckout && (
          <button
            onClick={onOpenCheckout}
            title="Payment Method Selection UI"
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-emerald-200 hover:text-white border border-emerald-500/40 transition-colors text-[10px] font-bold cursor-pointer shadow-xs"
          >
            <CreditCard className="w-3 h-3 text-emerald-300" />
            <span>Checkout</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <RealtimeStatusBadge />

        {/* Global Theme Switcher */}
        <ThemeSwitcher variant="segmented" />

        <div className="h-4 w-[1px] bg-slate-800 hidden md:block" />

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            onClick={() => onSelectRole('guest')}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'guest'
                ? 'bg-white text-slate-900 font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Guest
          </button>

          <button
            onClick={() => onSelectRole('hunter')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'hunter'
                ? 'bg-[#0F766E] text-white font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Compass className="w-3 h-3" />
            <span>Hunter</span>
          </button>

          <button
            onClick={() => onSelectRole('host')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'host'
                ? 'bg-[#14B8A6] text-slate-950 font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Building2 className="w-3 h-3" />
            <span>Host</span>
          </button>

          <button
            onClick={() => onSelectRole('landlord')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'landlord'
                ? 'bg-emerald-600 text-white font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Key className="w-3 h-3" />
            <span>Landlord</span>
          </button>

          <button
            onClick={() => onSelectRole('agent')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'agent'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Briefcase className="w-3 h-3" />
            <span>Agent</span>
          </button>

          <button
            onClick={() => onSelectRole('tenant')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'tenant'
                ? 'bg-teal-700 text-white font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Key className="w-3 h-3 text-teal-400" />
            <span>Tenant</span>
          </button>

          <button
            onClick={() => onSelectRole('admin')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              currentRole === 'admin'
                ? 'bg-rose-600 text-white font-bold shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3 h-3" />
            <span>Admin</span>
          </button>
        </div>
      </div>
    </div>
  );
};
