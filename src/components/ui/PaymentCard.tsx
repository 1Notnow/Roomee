import React from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { CreditCard, CheckCircle2, Clock, AlertTriangle, FileText, ArrowRight } from 'lucide-react';

export interface PaymentTransactionItem {
  id: string;
  referenceId: string;
  amount: number;
  status: 'CONFIRMED' | 'HELD' | 'PENDING' | 'REFUNDED' | 'FAILED';
  method: 'M-PESA' | 'CARD' | 'BANK';
  phoneNumber?: string;
  propertyTitle?: string;
  timestamp: string;
}

interface PaymentCardProps {
  transaction: PaymentTransactionItem;
  onViewReceipt?: (transaction: PaymentTransactionItem) => void;
  className?: string;
}

export const PaymentCard: React.FC<PaymentCardProps> = ({
  transaction,
  onViewReceipt,
  className = '',
}) => {
  const { isDark } = useTheme();

  const getStatusBadge = () => {
    switch (transaction.status) {
      case 'CONFIRMED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>CONFIRMED</span>
          </span>
        );
      case 'HELD':
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
            <Clock className="w-3.5 h-3.5" />
            <span>ESCROW HELD</span>
          </span>
        );
      case 'REFUNDED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 dark:text-sky-400">
            <span>REFUNDED</span>
          </span>
        );
      case 'FAILED':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>FAILED</span>
          </span>
        );
    }
  };

  return (
    <div
      className={`rounded-2xl border backdrop-blur-md p-4 transition-all duration-200 ${
        isDark
          ? 'bg-[#101B2D]/78 border-white/12 text-slate-100 shadow-[0_8px_28px_rgba(2,6,23,0.4)] hover:border-teal-400/30'
          : 'bg-white/82 border-slate-200/80 text-slate-900 shadow-[0_6px_24px_rgba(15,23,42,0.05)] hover:border-teal-500/30'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-50/90 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-700/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-xs shrink-0">
            {transaction.method === 'M-PESA' ? 'MP' : <CreditCard className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <span className="text-xs font-mono font-bold block truncate">{transaction.referenceId}</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">{transaction.timestamp}</span>
          </div>
        </div>

        <div className="shrink-0">{getStatusBadge()}</div>
      </div>

      <div className="flex items-center justify-between pt-3 gap-2">
        <div className="min-w-0">
          {transaction.propertyTitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
              {transaction.propertyTitle}
            </p>
          )}
          <div className="text-base sm:text-lg font-bold tabular-nums text-[#0F766E] dark:text-teal-400">
            KSh {transaction.amount.toLocaleString()}
          </div>
        </div>

        {onViewReceipt && (
          <button
            type="button"
            onClick={() => onViewReceipt(transaction)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-white/5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Receipt</span>
            <ArrowRight className="w-3 h-3 text-slate-400" />
          </button>
        )}
      </div>
    </div>
  );
};
