import React from 'react';
import { ShieldCheck, Lock, CheckCircle2, Key, QrCode, Sparkles } from 'lucide-react';

export const OnboardingVisualReserve: React.FC = () => {
  return (
    <div className="relative w-full h-64 max-w-sm mx-auto rounded-3xl bg-slate-900 border border-slate-800 p-4 shadow-xl select-none flex flex-col justify-between overflow-hidden">
      {/* Ambient gradient glow */}
      <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Card */}
      <div className="flex items-center justify-between z-10">
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950/80 border border-emerald-800 rounded-full text-[10px] font-bold text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>RESERVATION CONFIRMED</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-400 font-bold">
          24-HR HOLD ACTIVE
        </span>
      </div>

      {/* Main Reservation Pass Graphic */}
      <div className="relative my-auto bg-slate-800/90 border border-slate-700/80 rounded-2xl p-3.5 shadow-lg z-10">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-700">
          <div>
            <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
              The Obsidian Loft 4B
            </span>
            <h4 className="text-xs font-bold text-white leading-tight">
              Westlands Commercial Hub
            </h4>
          </div>

          <div className="text-right">
            <span className="text-xs font-bold font-mono text-emerald-400 block">
              KSh 75,000
            </span>
            <span className="text-[9px] text-slate-400">Escrow Hold</span>
          </div>
        </div>

        {/* Digital Smart Lock Passcode preview */}
        <div className="pt-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-sky-400">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Digital Smart Passcode</span>
              <span className="text-xs font-mono font-bold text-white tracking-widest">
                4284#
              </span>
            </div>
          </div>

          <div className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-300">
            <QrCode className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Bottom Guarantee Banner */}
      <div className="bg-emerald-950/40 border border-emerald-900/60 rounded-2xl p-2.5 flex items-center justify-between text-xs z-10">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <span className="text-[11px] text-emerald-300 font-semibold">
            Off-market for 24 hours
          </span>
        </div>
        <span className="text-[10px] text-slate-400">100% Refundable</span>
      </div>
    </div>
  );
};
