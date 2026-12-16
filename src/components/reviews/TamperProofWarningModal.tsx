import React from 'react';
import { ShieldAlert, Lock, X, MessageSquare, FileText } from 'lucide-react';
import { ReviewItem } from '../../types/reviews.ts';

interface TamperProofWarningModalProps {
  review: ReviewItem;
  actorRole: 'landlord' | 'host' | 'agent';
  onClose: () => void;
  onOpenReply: () => void;
  onDispute: () => void;
}

export const TamperProofWarningModal: React.FC<TamperProofWarningModalProps> = ({
  review,
  actorRole,
  onClose,
  onOpenReply,
  onDispute,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-3xl overflow-hidden shadow-2xl border border-amber-300 dark:border-amber-700/70 animate-scale-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-slate-900 p-5 text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300 shrink-0">
              <Lock className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-amber-200 font-bold bg-amber-950/60 px-2 py-0.5 rounded border border-amber-700">
                Integrity Protection Policy
              </span>
              <h3 className="text-base font-bold text-white mt-1">
                Reviews Cannot Be Deleted
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-950 dark:text-amber-100 space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>Independent &amp; Tamper-Proof Reviews</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200/90">
              Under Roomee's Trust Charter, <strong>{actorRole.toUpperCase()}S ARE STRICTLY PROHIBITED FROM DELETING REVIEWS</strong>. This ensures renters can trust verified experiences and property feedback.
            </p>
          </div>

          {/* Review excerpt */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-slate-400 font-mono text-[10px]">
              <span>Review by {review.authorName}</span>
              <span className="text-amber-600 dark:text-amber-400 font-bold">
                ★ {review.rating.toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-slate-800 dark:text-slate-200 italic">"{review.content}"</p>
            {review.isVerifiedViewing && (
              <span className="text-[9px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded font-bold inline-block">
                ✓ Verified Viewing
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white text-xs">
              What you can do instead:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <MessageSquare className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Post Official Response</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Address tenant feedback constructively. Renters value proactive landlords.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <FileText className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Dispute to Admin</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  If this review contains defamation or fraud, request neutral admin investigation.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
            >
              Understood
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDispute();
                }}
                className="px-3.5 py-2 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 text-purple-900 dark:text-purple-200 text-xs font-bold cursor-pointer"
              >
                Dispute to Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReply();
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-[#0F766E] hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
                <span>Write Official Reply</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
