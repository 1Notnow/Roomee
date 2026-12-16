import React from 'react';
import { useTheme, ThemeMode } from '../../context/ThemeContext.tsx';
import { Sun, Moon, Laptop } from 'lucide-react';

interface ThemeSwitcherProps {
  variant?: 'compact' | 'segmented' | 'dropdown';
  className?: string;
  showLabels?: boolean;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  variant = 'segmented',
  className = '',
  showLabels = false,
}) => {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const options: Array<{ mode: ThemeMode; label: string; icon: React.ReactNode }> = [
    { mode: 'light', label: 'Light', icon: <Sun className="w-3.5 h-3.5" /> },
    { mode: 'dark', label: 'Dark', icon: <Moon className="w-3.5 h-3.5" /> },
    { mode: 'system', label: 'System', icon: <Laptop className="w-3.5 h-3.5" /> },
  ];

  if (variant === 'compact') {
    const nextMode: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    return (
      <button
        type="button"
        onClick={() => setTheme(nextMode)}
        title={`Current: ${theme} (${resolvedTheme}). Switch to ${nextMode}`}
        className={`p-2 rounded-xl transition-all cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center backdrop-blur-md ${
          resolvedTheme === 'dark'
            ? 'bg-[#101B2D]/80 text-teal-400 hover:bg-[#14233A] border border-white/12'
            : 'bg-white/80 text-teal-700 hover:bg-white border border-slate-200/80 shadow-xs'
        } ${className}`}
        aria-label="Toggle theme mode"
      >
        {resolvedTheme === 'dark' ? (
          <Moon className="w-4 h-4" />
        ) : (
          <Sun className="w-4 h-4" />
        )}
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Theme selection"
      className={`inline-flex items-center p-1 rounded-xl transition-colors backdrop-blur-md ${
        resolvedTheme === 'dark'
          ? 'bg-[#0B1220]/80 border border-white/12'
          : 'bg-white/75 border border-slate-200/85'
      } ${className}`}
    >
      {options.map((opt) => {
        const isActive = theme === opt.mode;
        return (
          <button
            type="button"
            key={opt.mode}
            role="radio"
            aria-checked={isActive}
            onClick={() => setTheme(opt.mode)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer min-h-[36px] sm:min-h-[32px] whitespace-nowrap ${
              isActive
                ? resolvedTheme === 'dark'
                  ? 'bg-[#0F766E] text-white shadow-xs font-semibold'
                  : 'bg-[#0F766E] text-white shadow-xs font-semibold'
                : resolvedTheme === 'dark'
                ? 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
            }`}
            title={`Switch to ${opt.label} mode`}
          >
            {opt.icon}
            {(showLabels || variant === 'segmented') && (
              <span className="text-[11px]">{opt.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
