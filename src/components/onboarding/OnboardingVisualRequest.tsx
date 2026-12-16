import React, { useState, useEffect } from 'react';
import { Zap, Clock, Star, CheckCircle2, User, Key, ArrowRight } from 'lucide-react';

export const OnboardingVisualRequest: React.FC = () => {
  const [stage, setStage] = useState<'requesting' | 'matched' | 'confirmed'>('matched');

  useEffect(() => {
    const cycle = setInterval(() => {
      setStage((prev) => (prev === 'requesting' ? 'matched' : prev === 'matched' ? 'confirmed' : 'requesting'));
    }, 2800);
    return () => clearInterval(cycle);
  }, []);

  return (
    <div className="relative w-full h-64 max-w-sm mx-auto rounded-3xl bg-slate-900 border border-slate-800 p-4 shadow-xl select-none flex flex-col justify-between overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-36 h-36 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Top Request Status Pill */}
      <div className="flex items-center justify-between z-10">
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-full text-[10px] font-semibold text-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>ON-DEMAND DISPATCH</span>
        </div>
        <span className="text-[10px] font-mono text-sky-400">
          {stage === 'requesting' ? 'Broadcasting...' : stage === 'matched' ? 'Host Pinging...' : 'Confirmed (0:12s)'}
        </span>
      </div>

      {/* Center Dynamic Visual: House Hunter <-> Caretaker Link */}
      <div className="relative my-auto flex items-center justify-between px-2 z-10">
        {/* Hunter Node */}
        <div className="flex flex-col items-center">
          <div className="relative w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 p-1 flex items-center justify-center shadow-lg">
            <img
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80"
              alt="Maya"
              className="w-full h-full rounded-xl object-cover"
            />
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center text-[10px]">
              <Zap className="w-3 h-3 fill-current" />
            </div>
          </div>
          <span className="text-[11px] font-bold text-white mt-1.5">Maya W.</span>
          <span className="text-[9px] text-slate-400">House Hunter</span>
        </div>

        {/* Animated Connecting Beam / Dispatch Radar */}
        <div className="flex-1 mx-3 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-center relative">
            <div className="w-full h-0.5 bg-slate-800" />
            <div className="absolute h-0.5 bg-gradient-to-r from-sky-400 to-emerald-400 w-3/4 animate-pulse" />
            <div className="absolute w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400 shadow-md">
              <Key className="w-3.5 h-3.5" />
            </div>
          </div>
          <span className="text-[9px] font-mono text-emerald-400 mt-2 font-bold uppercase tracking-wider">
            {stage === 'confirmed' ? 'Keys Dispatched' : '2 Min Walk ETA'}
          </span>
        </div>

        {/* Caretaker / Host Node */}
        <div className="flex flex-col items-center">
          <div className="relative w-14 h-14 rounded-2xl bg-slate-800 border-2 border-emerald-500 p-1 flex items-center justify-center shadow-lg">
            <img
              src="https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80"
              alt="Elena"
              className="w-full h-full rounded-xl object-cover"
            />
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
              <CheckCircle2 className="w-3 h-3 stroke-[3]" />
            </div>
          </div>
          <span className="text-[11px] font-bold text-white mt-1.5">Elena K.</span>
          <span className="text-[9px] text-emerald-400">Host (★ 4.98)</span>
        </div>
      </div>

      {/* Bottom Live Status Card */}
      <div className="bg-slate-800/80 backdrop-blur-md border border-slate-700/80 rounded-2xl p-2.5 flex items-center justify-between text-xs z-10">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-[11px] text-slate-200 font-semibold">
            {stage === 'confirmed'
              ? 'Elena is waiting at the lobby'
              : 'Instant tour request accepted'}
          </span>
        </div>
        <span className="text-[10px] font-mono text-slate-400 font-bold bg-slate-900 px-2 py-0.5 rounded">
          Unit 4B
        </span>
      </div>
    </div>
  );
};
