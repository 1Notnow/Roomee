import React, { useEffect, useState } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { 
  Zap, 
  MapPin, 
  Check, 
  X, 
  Clock, 
  Star, 
  Phone, 
  ShieldCheck, 
  ArrowRight 
} from 'lucide-react';

interface InstantViewingModalProps {
  property: Property;
  onCancel: () => void;
  onAccepted: (caretaker: Caretaker) => void;
}

export const InstantViewingModal: React.FC<InstantViewingModalProps> = ({
  property,
  onCancel,
  onAccepted,
}) => {
  const [matchStatus, setMatchStatus] = useState<'searching' | 'contacting' | 'accepted'>('searching');
  const [countdown, setCountdown] = useState(15);

  useEffect(() => {
    // Stage 1: Searching nearby caretakers on radar (1.5s)
    const t1 = setTimeout(() => {
      setMatchStatus('contacting');
    }, 1400);

    // Stage 2: Host accepts viewing request (3.2s)
    const t2 = setTimeout(() => {
      setMatchStatus('accepted');
    }, 3200);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col items-center text-center animate-slide-up">
        {/* Top Cancel button */}
        <div className="w-full flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
            {matchStatus === 'accepted' ? 'Host Confirmed' : 'Instant Dispatch'}
          </span>
          <button
            onClick={onCancel}
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {matchStatus !== 'accepted' ? (
          <>
            {/* Pulsing Radar Visual */}
            <div className="relative w-36 h-36 my-6 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-sky-400/40 animate-ping" />
              <div className="absolute inset-0 m-4 rounded-full border-2 border-slate-900/30 animate-pulse-ring" />
              <div className="relative w-20 h-20 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-xl">
                <Zap className="w-10 h-10 text-sky-400 fill-current animate-bounce" />
              </div>
            </div>

            <h3 className="text-xl font-bold text-slate-900">
              {matchStatus === 'searching'
                ? 'Connecting to nearest caretaker...'
                : `Pinging ${property.caretaker.name}...`}
            </h3>

            <p className="mt-2 text-xs text-slate-500 max-w-xs leading-relaxed">
              {matchStatus === 'searching'
                ? `Scanning verified caretakers within 500m of ${property.address}.`
                : 'Host is currently at the building lobby and has 15 seconds to accept.'}
            </p>

            <div className="mt-6 p-3 bg-slate-50 rounded-2xl border border-slate-100 w-full flex items-center justify-between text-left">
              <div className="flex items-center gap-2.5">
                <img
                  src={property.images[0]}
                  alt={property.title}
                  className="w-12 h-12 rounded-xl object-cover"
                />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{property.title}</h4>
                  <p className="text-[11px] text-slate-500">{property.unitNumber} · {property.address}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                  KSh {property.rentMonthly.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block">/mo</span>
              </div>
            </div>

            <button
              onClick={onCancel}
              className="mt-6 text-xs font-semibold text-rose-600 hover:text-rose-700 py-2"
            >
              Cancel Request
            </button>
          </>
        ) : (
          /* Host Accepted State! */
          <div className="w-full flex flex-col items-center animate-fade-in py-2">
            <div className="relative w-24 h-24 mb-4">
              <img
                src={property.caretaker.avatar}
                alt={property.caretaker.name}
                className="w-full h-full rounded-full object-cover border-4 border-emerald-500 shadow-lg"
              />
              <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
                <Check className="w-5 h-5 stroke-[3]" />
              </div>
            </div>

            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
              Tour Accepted & Confirmed
            </span>

            <h3 className="text-xl font-bold text-slate-900">
              {property.caretaker.name} is ready!
            </h3>

            <p className="mt-1 text-xs text-slate-500 max-w-xs">
              Elena has unlocked the building gates and is waiting at the main entrance to tour {property.unitNumber}.
            </p>

            {/* Host badge stats */}
            <div className="mt-4 p-3 bg-slate-50 rounded-2xl border border-slate-100 w-full flex items-center justify-around">
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 text-xs font-bold text-slate-900">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                  <span>{property.caretaker.rating}</span>
                </div>
                <span className="text-[10px] text-slate-400">Rating</span>
              </div>

              <div className="w-px h-7 bg-slate-200" />

              <div className="text-center">
                <div className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                  {property.distanceMins} mins
                </div>
                <span className="text-[10px] text-slate-400">Walking ETA</span>
              </div>

              <div className="w-px h-7 bg-slate-200" />

              <div className="text-center">
                <div className="text-xs font-bold text-emerald-600">
                  Lobby
                </div>
                <span className="text-[10px] text-slate-400">Host Location</span>
              </div>
            </div>

            {/* Action to start walking navigation */}
            <button
              onClick={() => onAccepted(property.caretaker)}
              className="mt-6 w-full h-13 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-slate-900/15 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span>Start Navigation to Property</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
