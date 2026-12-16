import React, { useState } from 'react';
import { X, Calendar, Clock, MapPin, Check, Building2, UserCheck } from 'lucide-react';
import { AgentDb } from '../../data/agentDb.ts';
import { AgentLead, AgentPropertyItem } from '../../types/agent.ts';

interface ScheduleViewingModalProps {
  lead: AgentLead;
  onClose: () => void;
  onSuccess: (propertyTitle: string, date: string, time: string) => void;
}

export const ScheduleViewingModal: React.FC<ScheduleViewingModalProps> = ({
  lead,
  onClose,
  onSuccess,
}) => {
  const properties = AgentDb.getProperties();
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(properties[0]?.id || 'prop_p1');
  const [selectedDate, setSelectedDate] = useState<string>('Today');
  const [selectedTime, setSelectedTime] = useState<string>('02:30 PM');
  const [selectedHost, setSelectedHost] = useState<string>('James Kariuki (Caretaker)');

  const selectedProp = properties.find((p) => p.id === selectedPropertyId) || properties[0];

  const timeSlots = [
    '09:00 AM',
    '10:30 AM',
    '11:45 AM',
    '01:15 PM',
    '02:30 PM',
    '04:00 PM',
    '05:15 PM',
  ];

  const handleConfirm = () => {
    AgentDb.scheduleViewingForLead(
      lead.id,
      selectedProp ? `${selectedProp.title} (${selectedProp.unitNumber})` : 'Sunrise Apartments',
      selectedDate,
      selectedTime,
      selectedHost
    );
    onSuccess(selectedProp.title, selectedDate, selectedTime);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-60 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in font-sans">
      <div className="w-full max-w-lg roomee-glass-modal rounded-3xl overflow-hidden flex flex-col max-h-[90vh] animate-slide-up">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-[#F8FAFC] flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#14B8A6]/20 text-[#14B8A6] border border-[#14B8A6]/35 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Schedule Viewing
              </h3>
              <p className="text-[11px] text-slate-300 font-medium truncate">
                Client: <strong className="text-white">{lead.clientName}</strong> ({lead.lookingFor} • {lead.budgetFormatted})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          
          {/* 1. Select Managed Property */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] uppercase tracking-wider block mb-1.5 font-mono">
              1. Select Property to Tour:
            </label>
            <div className="space-y-2">
              {properties.map((prop) => {
                const isSelected = selectedPropertyId === prop.id;
                return (
                  <div
                    key={prop.id}
                    onClick={() => setSelectedPropertyId(prop.id)}
                    className={`p-3 rounded-2xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-[#14B8A6] bg-[#0F766E]/12 dark:bg-[#0F766E]/25 text-slate-900 dark:text-[#F8FAFC] ring-1 ring-[#14B8A6]/40'
                        : 'roomee-glass-card roomee-glass-card-hover'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={prop.image}
                        alt={prop.title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200/70 dark:border-white/10"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-xs text-slate-900 dark:text-[#F8FAFC] truncate">{prop.title}</h4>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold shrink-0 ${
                            isSelected ? 'bg-[#0F766E] text-white' : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                          }`}>
                            {prop.unitNumber}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate tabular-nums">
                          {prop.address} • {prop.rentFormatted}
                        </p>
                      </div>
                    </div>

                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected ? 'border-[#14B8A6] bg-[#0F766E] text-white font-bold' : 'border-slate-300 dark:border-white/25'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Tour Date */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] uppercase tracking-wider block mb-1.5 font-mono">
              2. Select Tour Date:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['Today', 'Tomorrow', 'In 2 Days'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`py-2.5 rounded-xl border text-center font-semibold cursor-pointer transition-colors ${
                    selectedDate === d
                      ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-xs'
                      : 'roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Tour Time */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] uppercase tracking-wider block mb-1.5 font-mono">
              3. Select Available Slot:
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {timeSlots.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTime(t)}
                  className={`py-2 rounded-xl border text-center font-mono font-bold text-[11px] tabular-nums cursor-pointer transition-colors ${
                    selectedTime === t
                      ? 'border-[#14B8A6] bg-[#0F766E] text-white shadow-xs'
                      : 'roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Assigned On-Site Host */}
          <div className="roomee-glass-card p-3.5 rounded-2xl space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-[#94A3B8]">Assigned Caretaker / Host:</span>
              <span className="font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#14B8A6]" />
                <span>{selectedHost}</span>
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Host will be on premises with keys and smart access passcode.
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50/80 dark:bg-white/5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-600 dark:text-slate-200 font-semibold text-xs cursor-pointer"
          >
            Cancel
          </button>

          <button
            onClick={handleConfirm}
            className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-xs shadow-xs cursor-pointer transition-colors"
          >
            Confirm &amp; Schedule Tour
          </button>
        </div>

      </div>
    </div>
  );
};
