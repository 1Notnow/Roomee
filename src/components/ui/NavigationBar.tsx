import React from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

interface NavigationBarProps {
  items: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
  variant?: 'bottom' | 'top';
}

export const NavigationBar: React.FC<NavigationBarProps> = ({
  items,
  activeId,
  onSelect,
  className = '',
  variant = 'bottom',
}) => {
  const { isDark } = useTheme();

  return (
    <nav
      role="navigation"
      aria-label="Main Navigation"
      className={`select-none transition-colors backdrop-blur-lg ${
        variant === 'bottom'
          ? `w-full border-t flex items-center justify-around px-1.5 sm:px-3 py-1.5 min-h-[58px] ${
              isDark
                ? 'bg-[#0B1220]/84 border-white/10 text-slate-300 shadow-[0_-8px_28px_rgba(2,6,23,0.45)]'
                : 'bg-white/84 border-slate-200/80 text-slate-600 shadow-[0_-6px_24px_rgba(15,23,42,0.06)]'
            }`
          : `w-full border-b flex items-center px-4 py-2 ${
              isDark
                ? 'bg-[#0B1220]/82 border-white/10 text-slate-300'
                : 'bg-white/82 border-slate-200/80 text-slate-600'
            }`
      } ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-[48px] px-2.5 py-1 rounded-2xl transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              isActive
                ? 'text-[#0F766E] dark:text-teal-300 bg-teal-50/85 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-700/50 font-bold shadow-xs'
                : 'text-slate-500 dark:text-slate-400 border border-transparent hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-white/5'
            }`}
          >
            <div className="relative">
              <span className={`transition-transform duration-150 inline-flex ${isActive ? 'scale-105' : ''}`}>
                {item.icon}
              </span>
              {item.badge !== undefined && item.badge !== 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0F766E] text-white text-[9px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-[#0B1220]">
                  {item.badge}
                </span>
              )}
            </div>

            <span className={`text-[10px] mt-1 tracking-tight leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
