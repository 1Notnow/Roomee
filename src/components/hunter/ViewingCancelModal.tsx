import React, { useState } from 'react';
import { AlertTriangle, X, Check, ShieldAlert, AlertCircle } from 'lucide-react';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { notificationService } from '../../services/notificationService.ts';

interface ViewingCancelModalProps {
  viewing: ViewingRequestRecord;
  onClose: () => void;
  onSuccess: () => void;
}

export const CUSTOMER_CANCELLATION_REASONS = [
  'Found another place',
  'Schedule conflict / unavailable today',
  'Prefer a different location or price',
  'Change of mind / personal reason',
  'Host running late',
  'Other',
];

export const ViewingCancelModal: React.FC<ViewingCancelModalProps> = ({
  viewing,
  onClose,
  onSuccess,
}) => {
  const [selectedReason, setSelectedReason] = useState(CUSTOMER_CANCELLATION_REASONS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Pre-viewing rule: "Customer can cancel before viewing begins."
  const isViewingBegun = viewing.status === 'IN_PROGRESS' || viewing.status === 'COMPLETED';

  const handleCancel = async () => {
    if (isViewingBegun) {
      setErrorNotice(
        'Viewing has already begun. Pre-viewing cancellation is no longer permitted once the tour is in progress.'
      );
      return;
    }

    setIsSubmitting(true);
    setErrorNotice(null);

    try {
      const res = await fetch('/api/viewing/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId: viewing.id,
          cancelledBy: 'customer',
          role: 'customer',
          actorId: viewing.userId || 'user_mohammed',
          actorName: viewing.userName || 'Mohammed K.',
          reason: selectedReason,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to cancel viewing request.');
      }

      // Update local client db
      ViewingRequestDb.cancelViewing(viewing.id, selectedReason);

      notificationService.addInAppNotification({
        title: 'Viewing Cancelled',
        message: `Your viewing for ${viewing.propertyTitle} was cancelled. Host ${
          viewing.hostName || 'James K.'
        } has been notified.`,
        type: 'reservation',
      });
      notificationService.triggerPushNotification(
        'Viewing Cancelled',
        `Tour for ${viewing.propertyTitle} cancelled.`
      );

      setIsSubmitting(false);
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Customer cancellation error:', err);
      // Fallback local update if network issue
      ViewingRequestDb.cancelViewing(viewing.id, selectedReason);
      setIsSubmitting(false);
      onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-rose-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-rose-500/20 text-rose-300 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-rose-300" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Cancel Viewing Tour</h3>
              <p className="text-[11px] text-rose-200">
                {viewing.propertyTitle} · {viewing.scheduledTime || 'TODAY • Instant Tour'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-rose-800 hover:bg-rose-700 text-rose-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {isViewingBegun ? (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-700">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                <span>Pre-Viewing Cancellation Closed</span>
              </div>
              <p className="text-[11px] text-rose-800 leading-relaxed">
                This viewing is already <strong>IN PROGRESS</strong> on site. Customers can only cancel{' '}
                <strong>before the viewing begins</strong>. To conclude the tour, please ask your host to complete the checklist.
              </p>
            </div>
          ) : (
            <>
              <p className="text-xs text-slate-600 leading-relaxed">
                Free pre-viewing cancellation applies. Host{' '}
                <strong>{viewing.hostName || 'James K.'}</strong> will be notified immediately and your tour reservation released.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Reason for Cancellation
                </label>

                <div className="space-y-1.5">
                  {CUSTOMER_CANCELLATION_REASONS.map((r) => {
                    const isSelected = selectedReason === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSelectedReason(r)}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span>{r}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {errorNotice && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorNotice}</span>
            </div>
          )}
        </div>

        {/* Footer CTAs */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
          {!isViewingBegun && (
            <button
              onClick={handleCancel}
              disabled={isSubmitting}
              className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-98 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'CANCELLING...' : 'YES, CANCEL VIEWING'}
            </button>
          )}
          <button
            onClick={onClose}
            className={`py-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              isViewingBegun ? 'w-full' : 'px-4'
            }`}
          >
            {isViewingBegun ? 'Close' : 'Keep Viewing'}
          </button>
        </div>
      </div>
    </div>
  );
};
