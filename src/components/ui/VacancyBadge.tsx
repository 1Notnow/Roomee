import React from 'react';

export type VacancyStatusType = 'VACANT_NOW' | 'AVAILABLE_SOON' | 'RESERVED' | 'OCCUPIED' | 'OFF_MARKET' | 'vacant_now' | 'viewing_in_progress' | 'reserved' | 'occupied';

interface VacancyBadgeProps {
  status: VacancyStatusType;
  freshness?: string;
  className?: string;
  showDot?: boolean;
}

export const VacancyBadge: React.FC<VacancyBadgeProps> = ({
  status,
  freshness,
  className = '',
  showDot = true,
}) => {
  const normalized = status.toUpperCase();

  const getStatusConfig = () => {
    switch (normalized) {
      case 'VACANT_NOW':
        return {
          label: 'Vacant Now',
          dotColor: 'bg-emerald-500 ring-2 ring-emerald-500/25',
          textColor: 'text-emerald-700 dark:text-emerald-400 font-bold',
        };
      case 'AVAILABLE_SOON':
        return {
          label: 'Available Soon',
          dotColor: 'bg-amber-500',
          textColor: 'text-amber-700 dark:text-amber-400 font-medium',
        };
      case 'RESERVED':
      case 'VIEWING_IN_PROGRESS':
        return {
          label: 'Reserved',
          dotColor: 'bg-sky-500',
          textColor: 'text-sky-700 dark:text-sky-400 font-medium',
        };
      case 'OCCUPIED':
      case 'OFF_MARKET':
      default:
        return {
          label: 'Occupied',
          dotColor: 'bg-slate-400',
          textColor: 'text-slate-600 dark:text-slate-400 font-medium',
        };
    }
  };

  const config = getStatusConfig();

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${config.textColor} ${className}`}>
      {showDot && (
        <span className={`inline-flex rounded-full h-2 w-2 shrink-0 ${config.dotColor}`} />
      )}
      <span>{config.label}</span>
      {freshness && (
        <>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">{freshness}</span>
        </>
      )}
    </span>
  );
};
