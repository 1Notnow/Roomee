import React, { useState } from 'react';
import {
  AlertTriangle,
  X,
  ShieldAlert,
  Clock,
  PhoneCall,
  UserX,
  FileQuestion,
  Car,
  Home,
  Check,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { notificationService } from '../../services/notificationService.ts';

export const HOST_CANCELLATION_REASONS = [
  'Emergency',
  'Unable to reach property',
  'Property unavailable',
  'Customer requested cancellation',
  'Scheduling conflict',
  'Other',
] as const;

export type HostCancellationReason = (typeof HOST_CANCELLATION_REASONS)[number];

interface HostCancellationModalProps {
  viewingId: string;
  propertyTitle: string;
  hostId?: string;
  hostName?: string;
  customerName?: string;
  currentWorkflowState?: string;
  onClose: () => void;
  onSuccess: (result: {
    rematchAttempted: boolean;
    reason: string;
    message: string;
    updatedProfile?: any;
  }) => void;
}

export const HostCancellationModal: React.FC<HostCancellationModalProps> = ({
  viewingId,
  propertyTitle,
  hostId = 'host_james',
  hostName = 'James K.',
  customerName = 'Mohammed K.',
  currentWorkflowState = 'HOST_EN_ROUTE',
  onClose,
  onSuccess,
}) => {
  const [selectedReason, setSelectedReason] = useState<HostCancellationReason>('Emergency');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reasonMetadata: Record<
    HostCancellationReason,
    {
      description: string;
      rematchInfo: string;
      icon: React.ReactNode;
      severity: 'high' | 'medium' | 'low';
    }
  > = {
    Emergency: {
      description: 'Personal, health, or sudden family emergency preventing attendance.',
      rematchInfo: 'Roomee will automatically rematch another verified host so customer is not left waiting.',
      icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
      severity: 'medium',
    },
    'Unable to reach property': {
      description: 'Severe transit obstacle, road blockage, or vehicle breakdown en route.',
      rematchInfo: 'Roomee will automatically dispatch nearby candidate hosts in radius.',
      icon: <Car className="w-4 h-4 text-sky-400" />,
      severity: 'medium',
    },
    'Property unavailable': {
      description: 'Unit is occupied, keys are not accessible, or landlord revoked access today.',
      rematchInfo: 'Rematching is skipped; customer will be offered alternative scheduled viewing slots.',
      icon: <Home className="w-4 h-4 text-rose-400" />,
      severity: 'high',
    },
    'Customer requested cancellation': {
      description: 'Customer called, texted, or notified you that they can no longer attend.',
      rematchInfo: 'No penalty applied to host; customer session cancelled without rematch.',
      icon: <UserX className="w-4 h-4 text-emerald-400" />,
      severity: 'low',
    },
    'Scheduling conflict': {
      description: 'Overlapping viewing assignment or work duty conflict.',
      rematchInfo: 'Roomee will immediately attempt rematching candidate hosts.',
      icon: <Clock className="w-4 h-4 text-amber-400" />,
      severity: 'high',
    },
    Other: {
      description: 'Other unforeseen situation requiring cancellation.',
      rematchInfo: 'Automatic rematching attempted where another host is available.',
      icon: <HelpCircle className="w-4 h-4 text-purple-400" />,
      severity: 'medium',
    },
  };

  const handleConfirmCancellation = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/viewing/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId,
          cancelledBy: 'host',
          role: 'host',
          actorId: hostId,
          actorName: hostName,
          reason: selectedReason,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to process host cancellation.');
      }

      notificationService.addInAppNotification({
        title: 'Viewing Assignment Cancelled',
        message: `Your cancellation for ${propertyTitle} was recorded (${selectedReason}). ${
          data.rematchAttempted
            ? 'Automatic rematching initiated for customer.'
            : 'Viewing closed.'
        }`,
        type: 'reservation',
      });

      onSuccess({
        rematchAttempted: Boolean(data.rematchAttempted),
        reason: selectedReason,
        message: data.message,
        updatedProfile: data.updatedProfile,
      });
      onClose();
    } catch (err: any) {
      console.error('Cancellation error:', err);
      setErrorMessage(err.message || 'Network error processing cancellation.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg roomee-glass-modal rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center border border-rose-500/30 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-wide truncate">
                Host Viewing Cancellation
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                State: <strong className="text-[#14B8A6] font-mono">{currentWorkflowState}</strong> · {customerName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close cancellation modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto no-scrollbar space-y-4 text-slate-800 dark:text-[#F8FAFC]">
          {/* Important Alert Notice */}
          <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Reliability &amp; Rematching Policy</span>
            </div>
            <p className="text-[11px] text-amber-700 dark:text-amber-300/90 leading-relaxed">
              When you cancel, Roomee will automatically attempt rematching with another verified host so{' '}
              <strong>{customerName}</strong> is not stranded. Repeated preventable cancellations impact your host reliability score.
            </p>
          </div>

          {/* 6 Mandatory Reasons */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
              Select Reason for Cancellation <span className="text-rose-500">*</span>
            </label>

            <div className="grid grid-cols-1 gap-2">
              {HOST_CANCELLATION_REASONS.map((r) => {
                const isSelected = selectedReason === r;
                const meta = reasonMetadata[r];
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedReason(r)}
                    className={`w-full p-3 rounded-2xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-md shadow-[#0F766E]/25'
                        : 'roomee-glass-card hover:border-[#14B8A6]/40 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected ? 'bg-white/20' : 'bg-slate-200/70 dark:bg-white/10'
                        }`}
                      >
                        {meta.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold">
                            {r}
                          </span>
                          {r === 'Emergency' && (
                            <span
                              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                isSelected ? 'bg-amber-400 text-slate-950' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              Low Penalty
                            </span>
                          )}
                          {r === 'Customer requested cancellation' && (
                            <span
                              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                isSelected ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              No Penalty
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[11px] mt-0.5 leading-snug ${
                            isSelected ? 'text-teal-100' : 'text-slate-500 dark:text-[#94A3B8]'
                          }`}
                        >
                          {meta.description}
                        </p>
                        <p
                          className={`text-[10px] mt-1 font-medium ${
                            isSelected ? 'text-emerald-200' : 'text-[#0F766E] dark:text-[#14B8A6]'
                          }`}
                        >
                          ↳ {meta.rematchInfo}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-1 ${
                        isSelected
                          ? 'border-white bg-white text-[#0F766E]'
                          : 'border-slate-300 dark:border-white/20 bg-transparent'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional notes */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Provide extra details for audit logging or rematch notes..."
              rows={2}
              className="w-full text-xs p-2.5 rounded-xl roomee-glass-input"
            />
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white/60 dark:bg-[#0B1220]/80 backdrop-blur-md border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2.5 rounded-xl roomee-glass-card text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-white/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            Keep Assignment
          </button>
          <button
            type="button"
            onClick={handleConfirmCancellation}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/25 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Confirm Host Cancellation</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
