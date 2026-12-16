import React from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  change?: string | number;
  isPositive?: boolean;
  subtitle?: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  change,
  isPositive = true,
  subtitle,
  icon,
  onClick,
  className = '',
}) => {
  const { isDark } = useTheme();

  return (
    <div
      onClick={onClick}
      className={`rounded-2xl p-4 border backdrop-blur-md transition-all duration-200 ${
        isDark
          ? 'bg-[#101B2D]/78 border-white/12 text-slate-100 shadow-[0_8px_28px_rgba(2,6,23,0.4)] hover:border-teal-400/35 hover:bg-[#14233A]/85'
          : 'bg-white/82 border-slate-200/80 text-slate-900 shadow-[0_6px_24px_rgba(15,23,42,0.05)] hover:border-teal-500/35 hover:bg-white/95'
      } ${onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''} ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate">
          {title}
        </span>
        {icon && (
          <div className="p-2 rounded-xl bg-teal-50/90 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-700/50 text-teal-700 dark:text-teal-300 shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-baseline gap-2 flex-wrap">
        <span className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
          {value}
        </span>

        {change !== undefined && (
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-bold tabular-nums ${
              isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            <span>{typeof change === 'number' ? `${change > 0 ? '+' : ''}${change}%` : change}</span>
          </span>
        )}
      </div>

      {subtitle && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
};
