import React from 'react';
import {
  X,
  Mail,
  ExternalLink,
  CheckCircle2,
  Calendar,
  CreditCard,
  Building,
  ShieldCheck,
  Send,
  Zap,
  ArrowRight
} from 'lucide-react';

interface RentReminderEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  reminder: {
    id?: string;
    title?: string;
    amount?: number;
    due_date?: string;
    property_title?: string;
    unit_id?: string;
    deep_link?: string;
    email_recipient?: string;
    email_subject?: string;
    email_html_body?: string;
    sent_at?: string;
    days_before_due?: number;
  } | null;
  onTriggerPayNow: (invoiceId?: string, amount?: number) => void;
}

export const RentReminderEmailModal: React.FC<RentReminderEmailModalProps> = ({
  isOpen,
  onClose,
  reminder,
  onTriggerPayNow,
}) => {
  if (!isOpen || !reminder) return null;

  const propertyTitle = reminder.property_title || 'Sunrise Apartments';
  const unitId = reminder.unit_id || 'Unit A4';
  const amount = reminder.amount || 18000;
  const dueDate = reminder.due_date || '1 November 2026';
  const recipient = reminder.email_recipient || 'mohammed.k@example.com';
  const subject =
    reminder.email_subject ||
    `⏰ Upcoming Rent Reminder: KSh ${amount.toLocaleString()} Due in 3 Days - ${propertyTitle} ${unitId}`;
  const days = reminder.days_before_due ?? 3;

  const handlePayNowClick = () => {
    onClose();
    onTriggerPayNow('inv_nov_a4', amount);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl roomee-glass-modal rounded-3xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-600/15 flex items-center justify-center text-teal-700 dark:text-teal-400 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Automated Email Reminder (3-Day Notice)
                </h3>
                <span className="text-[9px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-md border border-emerald-500/30">
                  DELIVERED
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Dispatched automatically to tenant inbox with 'Pay Now' deep link
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/60 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Email Metadata Header Bar */}
        <div className="px-5 py-3 bg-white/40 dark:bg-[#0B1220]/40 border-b border-slate-200/75 dark:border-white/10 text-xs space-y-1 font-mono text-slate-600 dark:text-slate-300 shrink-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-slate-400 uppercase text-[10px]">From:</span>{' '}
              <strong className="text-slate-900 dark:text-slate-100">Roomee Automated Billing</strong> &lt;billing@roomee.co.ke&gt;
            </div>
            <span className="text-[10px] text-slate-400">DKIM & SPF Verified ✓</span>
          </div>
          <div>
            <span className="text-slate-400 uppercase text-[10px]">To:</span>{' '}
            <strong className="text-slate-900 dark:text-slate-100">{recipient}</strong>
          </div>
          <div>
            <span className="text-slate-400 uppercase text-[10px]">Subject:</span>{' '}
            <span className="text-slate-800 dark:text-slate-200 font-semibold">{subject}</span>
          </div>
        </div>

        {/* Email Body Rendering */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-slate-100/60 dark:bg-[#0B1220]/60">
          <div className="max-w-md mx-auto roomee-glass-card rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100">
            {/* Branded Banner */}
            <div className="bg-gradient-to-r from-teal-800 to-teal-900 p-6 text-center text-white">
              <span className="text-[10px] font-mono tracking-widest uppercase text-teal-300 font-bold block">
                Roomee Automated Reminder · 3 Days Notice
              </span>
              <h2 className="text-xl font-bold mt-1">
                Upcoming Rent Payment
              </h2>
            </div>

            {/* Email Message Content */}
            <div className="p-5 sm:p-6 space-y-4 text-xs">
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                Dear <strong>Mohammed Kamau</strong>,
              </p>

              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                This is a friendly automated reminder that your monthly rent for{' '}
                <strong>{propertyTitle} ({unitId})</strong> is due in{' '}
                <strong className="text-teal-700 dark:text-teal-300">{days} days</strong> on{' '}
                <strong>{dueDate}</strong>.
              </p>

              {/* Statement Breakdown Box */}
              <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-4 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                  <span>Property & Unit:</span>
                  <strong className="text-slate-900 dark:text-slate-100">{propertyTitle} — {unitId}</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                  <span>Payment Due Date:</span>
                  <strong className="text-slate-900 dark:text-slate-100">{dueDate} (in {days} days)</strong>
                </div>
                <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                  <span>Late Fee Grace Period:</span>
                  <span className="text-slate-500">5 calendar days</span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline font-mono">
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">Total Amount Due:</span>
                  <strong className="text-teal-700 dark:text-teal-400 text-base font-bold">
                    KSh {amount.toLocaleString()}
                  </strong>
                </div>
              </div>

              {/* Primary 'Pay Now' Deep Link Button */}
              <div className="text-center pt-2 pb-1">
                <button
                  type="button"
                  onClick={handlePayNowClick}
                  className="w-full py-3 px-6 bg-teal-700 hover:bg-teal-600 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Pay Now (M-Pesa · Paystack · DPO)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-[10px] text-slate-400 mt-2 block">
                  Clicking opens your secure Roomee checkout modal instantly.
                </span>
              </div>

              {/* Footer disclaimers */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 space-y-1 text-center">
                <p>Protected by Roomee Tenant Rights & Instant Digital Ledger Escrow.</p>
                <p>Nairobi, Kenya · Questions? Contact your caretaker in the app.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Bottom Controls */}
        <div className="p-4 border-t border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Automated Cron Sweep Verified</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
            >
              Close Preview
            </button>
            <button
              type="button"
              onClick={handlePayNowClick}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Execute 'Pay Now' Deep Link</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
