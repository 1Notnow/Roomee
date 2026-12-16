import React from 'react';

export interface TransactionStatusPillProps {
  status?: string | null;
  size?: 'sm' | 'md';
  showDot?: boolean;
  className?: string;
}

interface StatusStyleConfig {
  label: string;
  pillClasses: string;
  dotClasses: string;
}

const STATUS_STYLE_MAP: Record<string, StatusStyleConfig> = {
  SUCCESS: {
    label: 'Success',
    pillClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotClasses: 'bg-emerald-500',
  },
  SUCCESSFUL: {
    label: 'Success',
    pillClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotClasses: 'bg-emerald-500',
  },
  COMPLETED: {
    label: 'Completed',
    pillClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotClasses: 'bg-emerald-500',
  },
  SETTLED: {
    label: 'Settled',
    pillClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotClasses: 'bg-emerald-500',
  },
  PAID: {
    label: 'Paid',
    pillClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotClasses: 'bg-emerald-500',
  },
  APPROVED: {
    label: 'Approved',
    pillClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/80',
    dotClasses: 'bg-emerald-500',
  },
  PENDING: {
    label: 'Pending',
    pillClasses:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotClasses: 'bg-amber-500',
  },
  PROCESSING: {
    label: 'Processing',
    pillClasses:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotClasses: 'bg-amber-500 animate-pulse',
  },
  INITIATED: {
    label: 'Pending',
    pillClasses:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotClasses: 'bg-amber-500',
  },
  AWAITING_PAYMENT: {
    label: 'Pending',
    pillClasses:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotClasses: 'bg-amber-500',
  },
  PARTIAL: {
    label: 'Partial',
    pillClasses:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotClasses: 'bg-amber-500',
  },
  PARTIALLY_PAID: {
    label: 'Partial',
    pillClasses:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/80',
    dotClasses: 'bg-amber-500',
  },
  FAILED: {
    label: 'Failed',
    pillClasses:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
    dotClasses: 'bg-rose-500',
  },
  REJECTED: {
    label: 'Rejected',
    pillClasses:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
    dotClasses: 'bg-rose-500',
  },
  DECLINED: {
    label: 'Declined',
    pillClasses:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
    dotClasses: 'bg-rose-500',
  },
  TIMED_OUT: {
    label: 'Timed Out',
    pillClasses:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
    dotClasses: 'bg-rose-500',
  },
  OVERDUE: {
    label: 'Overdue',
    pillClasses:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
    dotClasses: 'bg-rose-500',
  },
  UNPAID: {
    label: 'Unpaid',
    pillClasses:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/80',
    dotClasses: 'bg-rose-500',
  },
  REFUNDED: {
    label: 'Refunded',
    pillClasses:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800/80',
    dotClasses: 'bg-purple-500',
  },
  PARTIALLY_REFUNDED: {
    label: 'Partial Refund',
    pillClasses:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800/80',
    dotClasses: 'bg-purple-500',
  },
  ESCROW_HELD: {
    label: 'Escrow Held',
    pillClasses:
      'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/80',
    dotClasses: 'bg-indigo-500',
  },
  UNMATCHED: {
    label: 'Unmatched',
    pillClasses:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800/80',
    dotClasses: 'bg-purple-500 animate-pulse',
  },
  CANCELLED: {
    label: 'Cancelled',
    pillClasses:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClasses: 'bg-slate-400',
  },
};

function formatFallbackLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split('_')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

export const TransactionStatusPill: React.FC<TransactionStatusPillProps> = ({
  status,
  size = 'sm',
  showDot = true,
  className = '',
}) => {
  const normalized = String(status || 'PENDING').trim().toUpperCase();
  const config = STATUS_STYLE_MAP[normalized] || {
    label: formatFallbackLabel(normalized),
    pillClasses:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClasses: 'bg-slate-400',
  };

  const sizeClasses =
    size === 'md'
      ? 'px-3 py-1 text-xs'
      : 'px-2.5 py-0.5 text-[11px]';

  return (
    <span
      title={`Status: ${normalized}`}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border whitespace-nowrap ${sizeClasses} ${config.pillClasses} ${className}`}
    >
      {showDot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${config.dotClasses}`} />
      )}
      <span>{config.label}</span>
    </span>
  );
};
