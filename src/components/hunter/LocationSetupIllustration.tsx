import React from 'react';
import { Home, Building2, MapPin } from 'lucide-react';

interface LocationSetupIllustrationProps {
  isLocating?: boolean;
  centeredOnUser?: boolean;
}

export const LocationSetupIllustration: React.FC<LocationSetupIllustrationProps> = ({
  isLocating = false,
  centeredOnUser = false,
}) => {
  return (
    <div className="relative w-full h-52 max-w-sm mx-auto rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl select-none">
      {/* Background vector map grid */}
      <svg className="w-full h-full absolute inset-0 opacity-80" viewBox="0 0 320 220">
        <defs>
          <radialGradient id="radar-pulse-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#0284c7" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Base dark canvas */}
        <rect width="100%" height="100%" fill="#0b1120" />

        {/* Green Parks */}
        <path d="M 15 15 Q 60 25 75 70 T 25 110 Z" fill="#064e3b" opacity="0.3" />
        <path d="M 230 140 Q 295 150 305 210 T 225 215 Z" fill="#064e3b" opacity="0.3" />

        {/* Roads */}
        <path d="M 0 75 L 320 75" stroke="#1e293b" strokeWidth="14" />
        <path d="M 0 145 L 320 145" stroke="#1e293b" strokeWidth="16" />
        <path d="M 95 0 L 95 220" stroke="#1e293b" strokeWidth="14" />
        <path d="M 215 0 L 215 220" stroke="#1e293b" strokeWidth="16" />

        {/* Road centerlines */}
        <path d="M 0 145 L 320 145" stroke="#334155" strokeWidth="1.5" strokeDasharray="6,6" />
        <path d="M 215 0 L 215 220" stroke="#334155" strokeWidth="1.5" strokeDasharray="6,6" />

        {/* Radar radar sweep concentric rings */}
        <circle cx="155" cy="110" r="95" fill="url(#radar-pulse-grad)" />
        <circle
          cx="155"
          cy="110"
          r="80"
          fill="none"
          stroke="#0284c7"
          strokeWidth="1"
          strokeDasharray="4,4"
          opacity="0.35"
          className={isLocating ? 'animate-spin' : ''}
          style={{ transformOrigin: '155px 110px' }}
        />
        <circle cx="155" cy="110" r="50" fill="none" stroke="#0284c7" strokeWidth="1" strokeDasharray="3,3" opacity="0.45" />
        <circle cx="155" cy="110" r="24" fill="none" stroke="#0284c7" strokeWidth="1" opacity="0.6" />
      </svg>

      {/* Nearby House 1 (North-East: Kilimani) */}
      <div className="absolute top-7 right-14 z-20 flex flex-col items-center">
        <div className="bg-slate-800/90 border border-slate-700 p-1.5 rounded-xl shadow-lg flex items-center gap-1">
          <Building2 className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10px] font-mono font-bold text-white">KSh 45k</span>
        </div>
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-0.5 animate-pulse" />
      </div>

      {/* Nearby House 2 (South-West: Riverside) */}
      <div className="absolute bottom-9 left-10 z-20 flex flex-col items-center">
        <div className="bg-slate-800/90 border border-slate-700 p-1.5 rounded-xl shadow-lg flex items-center gap-1">
          <Home className="w-3.5 h-3.5 text-sky-400" />
          <span className="text-[10px] font-mono font-bold text-white">KSh 98k</span>
        </div>
        <div className="w-1.5 h-1.5 rounded-full bg-sky-400 mt-0.5 animate-pulse" />
      </div>

      {/* Nearby House 3 (South-East: Upper Hill) */}
      <div className="absolute bottom-8 right-8 z-20 flex flex-col items-center">
        <div className="bg-slate-800/90 border border-slate-700 p-1.5 rounded-xl shadow-lg flex items-center gap-1">
          <Building2 className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[10px] font-mono font-bold text-white">KSh 180k</span>
        </div>
        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-0.5 animate-pulse" />
      </div>

      {/* Center Location Pin with pulsing beacon (User's location) */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center">
        {/* Pulsing Aura */}
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-sky-500/25 animate-ping absolute" />
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-sky-600 to-sky-400 border-2 border-white shadow-xl flex items-center justify-center text-white">
            <MapPin className="w-5 h-5 fill-current" />
          </div>
        </div>

        {/* Location Label Badge */}
        <div className="mt-1.5 px-2.5 py-0.5 bg-slate-900/95 border border-sky-400/40 rounded-full shadow-md flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
          <span className="text-[10px] font-bold text-sky-200">
            {centeredOnUser ? 'You Are Here' : 'Search Center'}
          </span>
        </div>
      </div>
    </div>
  );
};
