import React, { useState } from 'react';
import { Property } from '../../types/index.ts';
import { X, Calendar, Clock, Check, ShieldCheck } from 'lucide-react';

interface ScheduleViewingModalProps {
  property: Property;
  hostName: string;
  onClose: () => void;
  onConfirm: (date: string, timeSlot: string) => void;
}

export const ScheduleViewingModal: React.FC<ScheduleViewingModalProps> = ({
  property,
  hostName,
  onClose,
  onConfirm,
}) => {
  const dates = [
    { label: 'Today', date: 'Oct 4' },
    { label: 'Tomorrow', date: 'Oct 5' },
    { label: 'Saturday', date: 'Oct 6' },
    { label: 'Sunday', date: 'Oct 7' },
  ];

  const timeSlots = [
    '9:00 AM - 10:00 AM',
    '11:30 AM - 12:30 PM',
    '2:00 PM - 3:00 PM',
    '4:30 PM - 5:30 PM',
    '6:00 PM - 7:00 PM',
  ];

  const [selectedDate, setSelectedDate] = useState(dates[0].label);
  const [selectedSlot, setSelectedSlot] = useState(timeSlots[1]);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleBooking = () => {
    setIsSuccess(true);
    setTimeout(() => {
      onConfirm(selectedDate, selectedSlot);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-white dark:bg-[#172033] text-[#0F172A] dark:text-[#F1F5F9] rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 animate-slide-up flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
                Schedule Viewing
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Escorted on-site tour with {hostName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSuccess ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#16A34A] dark:text-emerald-400 mx-auto flex items-center justify-center">
              <Check className="w-7 h-7 stroke-[3]" />
            </div>
            <h4 className="text-base font-semibold text-[#0F172A] dark:text-white">
              Viewing Scheduled!
            </h4>
            <p className="text-xs text-[#475569] dark:text-slate-300 max-w-xs mx-auto">
              {hostName} will meet you at {property.title} on {selectedDate} at {selectedSlot}.
            </p>
          </div>
        ) : (
          <div className="py-4 space-y-4 text-xs">
            {/* Pick Date */}
            <div>
              <span className="font-semibold text-[#0F172A] dark:text-slate-200 block mb-2">Select Day</span>
              <div className="grid grid-cols-4 gap-2">
                {dates.map((d) => (
                  <button
                    key={d.label}
                    onClick={() => setSelectedDate(d.label)}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      selectedDate === d.label
                        ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220]/40 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-200'
                    }`}
                  >
                    <span className="text-[11px] block opacity-85">{d.label}</span>
                    <span className="text-xs font-semibold block mt-0.5">{d.date}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Pick Time Slot */}
            <div>
              <span className="font-semibold text-[#0F172A] dark:text-slate-200 block mb-2">Select Time Window</span>
              <div className="space-y-1.5">
                {timeSlots.map((slot) => (
                  <button
                    key={slot}
                    onClick={() => setSelectedSlot(slot)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                      selectedSlot === slot
                        ? 'border-[#0F766E] bg-teal-50/70 dark:bg-teal-950/50 text-[#0F766E] dark:text-[#14B8A6] font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220]/40 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs">{slot}</span>
                    </div>
                    {selectedSlot === slot && (
                      <Check className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] stroke-[3]" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Note */}
            <div className="p-3 bg-slate-50 dark:bg-[#0B1220]/60 rounded-xl flex items-center gap-2 text-xs text-[#475569] dark:text-slate-300 border border-slate-200 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>Free cancellation up to 1 hour before scheduled viewing.</span>
            </div>

            {/* Submit */}
            <button
              onClick={handleBooking}
              className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs shadow-sm transition-colors cursor-pointer"
            >
              Confirm Viewing for {selectedDate}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
