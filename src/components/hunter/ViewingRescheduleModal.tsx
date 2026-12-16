import React, { useState } from 'react';
import { Calendar, Clock, Check, X, AlertCircle } from 'lucide-react';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { notificationService } from '../../services/notificationService.ts';

interface ViewingRescheduleModalProps {
  viewing: ViewingRequestRecord;
  onClose: () => void;
  onSuccess: (newTime: string) => void;
}

export const ViewingRescheduleModal: React.FC<ViewingRescheduleModalProps> = ({
  viewing,
  onClose,
  onSuccess,
}) => {
  const currentSlot = viewing.scheduledTime || 'TODAY • 4:00 PM';

  const defaultOptions = [
    'TODAY • 5:30 PM',
    'TOMORROW • 10:00 AM',
    'TOMORROW • 2:00 PM',
    'TOMORROW • 4:30 PM',
    'SATURDAY • 11:00 AM',
    'SATURDAY • 3:00 PM',
  ];

  const [selectedSlot, setSelectedSlot] = useState<string>(defaultOptions[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      // Mutate real database record
      ViewingRequestDb.rescheduleViewing(viewing.id, selectedSlot);

      // Trigger notification
      notificationService.addInAppNotification({
        title: 'Viewing Rescheduled',
        message: `Your tour for ${viewing.propertyTitle} with Host ${viewing.hostName || 'James K.'} is now confirmed for ${selectedSlot}.`,
        type: 'reservation',
      });
      notificationService.triggerPushNotification(
        'Viewing Rescheduled',
        `Tour for ${viewing.propertyTitle} updated to ${selectedSlot}.`
      );

      setIsSubmitting(false);
      onSuccess(selectedSlot);
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Reschedule Viewing</h3>
              <p className="text-[11px] text-slate-400">
                Current: <span className="text-white font-mono">{currentSlot}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              Host <strong>{viewing.hostName || 'James K.'}</strong> is on-site and flexible. Choose any vacant slot below to instantly confirm your new inspection pass.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Select New Time Slot
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {defaultOptions.map((slot) => {
                const isSelected = selectedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer text-xs font-bold ${
                      isSelected
                        ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="font-mono">{slot}</span>
                    {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="flex justify-between">
              <span>Property:</span>
              <strong className="text-slate-900">{viewing.propertyTitle} ({viewing.propertyType})</strong>
            </div>
            <div className="flex justify-between">
              <span>Host in Charge:</span>
              <strong className="text-slate-900">{viewing.hostName || 'James K.'} ({viewing.hostType || 'Caretaker'})</strong>
            </div>
            <div className="flex justify-between">
              <span>Viewing Fee:</span>
              <strong className="text-emerald-700 font-mono">Covered (KSh {viewing.viewingFee})</strong>
            </div>
          </div>
        </div>

        {/* Footer CTAs */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
          <button
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-98 transition-all cursor-pointer"
          >
            {isSubmitting ? 'UPDATING SCHEDULE...' : `CONFIRM RESCHEDULE: ${selectedSlot}`}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
