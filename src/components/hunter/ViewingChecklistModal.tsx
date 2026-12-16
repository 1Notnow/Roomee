import React, { useState } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { INITIAL_CHECKLIST } from '../../data/mockData.ts';
import { 
  Check, 
  CheckCircle2, 
  Sparkles, 
  Key, 
  HelpCircle, 
  Lock, 
  ArrowRight, 
  X, 
  Camera, 
  ThumbsUp, 
  ThumbsDown 
} from 'lucide-react';

interface ViewingChecklistModalProps {
  property: Property;
  caretaker: Caretaker;
  onReserve: () => void;
  onPass: () => void;
}

export const ViewingChecklistModal: React.FC<ViewingChecklistModalProps> = ({
  property,
  caretaker,
  onReserve,
  onPass,
}) => {
  const [checklist, setChecklist] = useState(INITIAL_CHECKLIST);
  const [notes, setNotes] = useState('');
  const [ratingExp, setRatingExp] = useState<'love' | 'neutral' | 'no' | null>('love');

  const toggleItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  const completedCount = checklist.filter((i) => i.checked).length;
  const progressPercent = Math.round((completedCount / checklist.length) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end sm:justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Tour In Progress · On-Site</span>
            </div>
            <h2 className="text-base font-bold text-slate-900 leading-tight">
              {property.title} · {property.unitNumber}
            </h2>
          </div>

          <button
            onClick={onPass}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
            title="End Viewing"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Inspection Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {/* Caretaker Companion Badge */}
          <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
            <div className="flex items-center gap-2.5">
              <img
                src={caretaker.avatar}
                alt={caretaker.name}
                className="w-9 h-9 rounded-full object-cover border border-emerald-500"
              />
              <div>
                <p className="text-xs font-bold text-slate-900">{caretaker.name} (Host)</p>
                <p className="text-[11px] text-slate-500">Accompanying you inside the unit</p>
              </div>
            </div>
            <div className="text-xs font-semibold text-sky-600">
              Host Verified
            </div>
          </div>

          {/* Checklist Progress */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
              <span>Digital Room Inspection</span>
              <span className="font-mono tabular-nums">{completedCount}/{checklist.length} verified ({progressPercent}%)</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-slate-900 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Interactive Checklist Items */}
          <div className="space-y-2">
            {checklist.map((item) => (
              <div
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                  item.checked
                    ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 pr-2">
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      item.checked
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border-2 border-slate-300 bg-white'
                    }`}
                  >
                    {item.checked && <Check className="w-4 h-4 stroke-[3]" />}
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      {item.area}
                    </span>
                    <span className={`text-xs font-medium ${item.checked ? 'text-slate-900' : 'text-slate-700'}`}>
                      {item.label}
                    </span>
                  </div>
                </div>

                <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                  {item.checked ? 'Passed' : 'Tap to verify'}
                </span>
              </div>
            ))}
          </div>

          {/* Quick Impression Rating */}
          <div className="pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Your Immediate Impression
            </h4>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRatingExp('love')}
                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                  ratingExp === 'love'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <ThumbsUp className="w-4 h-4 text-emerald-400" />
                <span>Ready to Move</span>
              </button>

              <button
                type="button"
                onClick={() => setRatingExp('neutral')}
                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                  ratingExp === 'neutral'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <span>Considering</span>
              </button>

              <button
                type="button"
                onClick={() => setRatingExp('no')}
                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                  ratingExp === 'no'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <ThumbsDown className="w-4 h-4 text-rose-400" />
                <span>Not Right</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer Decision Bar */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-col gap-2">
          <button
            onClick={onReserve}
            className="w-full h-13 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-slate-900/15 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Lock className="w-4 h-4 text-amber-400" />
            <span>Lock Property & Reserve Lease</span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </button>

          <button
            onClick={onPass}
            className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 text-center"
          >
            End Viewing & Return to Map
          </button>
        </div>
      </div>
    </div>
  );
};
