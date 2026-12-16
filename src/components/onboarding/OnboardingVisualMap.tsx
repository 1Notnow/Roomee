import React, { useState } from 'react';
import { MapPin, Navigation, Sparkles } from 'lucide-react';

export const OnboardingVisualMap: React.FC = () => {
  const [activePin, setActivePin] = useState<number>(0);

  const markers = [
    { id: 0, title: 'Obsidian Loft', price: 'KSh 75k', x: 48, y: 38, type: '1 Bed' },
    { id: 1, title: 'North Studio', price: 'KSh 45k', x: 72, y: 55, type: 'Studio' },
    { id: 2, title: 'Riverside Flat', price: 'KSh 98k', x: 26, y: 64, type: '2 Bed' },
  ];

  return (
    <div className="relative w-full h-64 max-w-sm mx-auto rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl select-none">
      {/* Stylized vector map background */}
      <svg className="w-full h-full absolute inset-0 opacity-80" viewBox="0 0 300 240">
        <defs>
          <radialGradient id="radar-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.25" />
            <stop offset="60%" stopColor="#0284c7" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Map grid lines */}
        <rect width="100%" height="100%" fill="#0b1120" />
        
        {/* Park area */}
        <path d="M 10 20 Q 50 30 70 80 T 20 120 Z" fill="#064e3b" opacity="0.35" />
        <path d="M 220 150 Q 280 160 290 220 T 210 230 Z" fill="#064e3b" opacity="0.35" />

        {/* River */}
        <path
          d="M 0 190 Q 90 170 160 200 T 300 220"
          fill="none"
          stroke="#0369a1"
          strokeWidth="10"
          opacity="0.4"
        />

        {/* Roads */}
        <path d="M 0 80 L 300 80" stroke="#1e293b" strokeWidth="12" />
        <path d="M 0 150 L 300 150" stroke="#1e293b" strokeWidth="14" />
        <path d="M 90 0 L 90 240" stroke="#1e293b" strokeWidth="12" />
        <path d="M 200 0 L 200 240" stroke="#1e293b" strokeWidth="14" />

        {/* Street dashes */}
        <path d="M 0 150 L 300 150" stroke="#334155" strokeWidth="1.5" strokeDasharray="6,6" />
        <path d="M 200 0 L 200 240" stroke="#334155" strokeWidth="1.5" strokeDasharray="6,6" />

        {/* Radar radar sweep concentric rings */}
        <circle cx="150" cy="120" r="100" fill="url(#radar-glow)" />
        <circle cx="150" cy="120" r="85" fill="none" stroke="#0284c7" strokeWidth="1" strokeDasharray="3,3" opacity="0.3" />
        <circle cx="150" cy="120" r="55" fill="none" stroke="#0284c7" strokeWidth="1" strokeDasharray="3,3" opacity="0.4" />
        <circle cx="150" cy="120" r="25" fill="none" stroke="#0284c7" strokeWidth="1" opacity="0.5" />
      </svg>

      {/* User Center GPS location beacon */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
        <div className="relative flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-sky-500/20 animate-ping absolute" />
          <div className="w-5 h-5 rounded-full bg-sky-500 border-2 border-white shadow-lg flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          </div>
        </div>
      </div>

      {/* Interactive Property Markers */}
      {markers.map((marker) => {
        const isSelected = activePin === marker.id;
        return (
          <div
            key={marker.id}
            className="absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform duration-200"
            style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
            onClick={() => setActivePin(marker.id)}
          >
            <div
              className={`flex items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-bold shadow-lg transition-all ${
                isSelected
                  ? 'bg-white text-slate-900 scale-110 ring-2 ring-emerald-400'
                  : 'bg-slate-800 text-white border border-slate-700 hover:border-slate-500'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono">{marker.price}</span>
            </div>
          </div>
        );
      })}

      {/* Selected Marker Floating Info Chip */}
      <div className="absolute bottom-3 inset-x-3 z-30 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-2xl p-2.5 flex items-center justify-between text-xs text-white">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-white block leading-tight">
              {markers[activePin].title}
            </span>
            <span className="text-[10px] text-slate-400">
              {markers[activePin].type} · 3 min walk away
            </span>
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs font-bold font-mono text-emerald-400">
            {markers[activePin].price}
          </span>
          <span className="text-[9px] text-slate-400 block">/mo</span>
        </div>
      </div>
    </div>
  );
};
