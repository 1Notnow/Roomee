import React, { useEffect, useRef, useState } from 'react';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { UserRole } from '../../types/index.ts';
import { useTheme } from '../../context/ThemeContext.tsx';

interface SplashScreenProps {
  onComplete: (role: UserRole) => void;
  targetRole?: UserRole;
  isManualPreview?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  targetRole = 'guest',
  isManualPreview = false,
}) => {
  const { isDark } = useTheme();
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('Initializing Roomee 2.0 Engine...');

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const duration = 2000;
    const intervalTime = 40;
    const step = 100 / (duration / intervalTime);

    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + step;
        if (next >= 25 && next < 60) {
          setStatusMessage('Locating nearby vacant units & live hosts...');
        } else if (next >= 60 && next < 90) {
          setStatusMessage(
            targetRole === 'guest'
              ? 'Starting guest onboarding...'
              : targetRole === 'hunter'
              ? 'Syncing Hunter radar & verified hosts...'
              : targetRole === 'host'
              ? 'Connecting to Host Dispatch...'
              : 'Verifying Admin credentials...'
          );
        } else if (next >= 100) {
          clearInterval(timer);
          setTimeout(() => {
            onCompleteRef.current(targetRole);
          }, 200);
          return 100;
        }
        return next;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [targetRole]);

  return (
    <div
      className={`relative flex flex-col items-center justify-between min-h-screen w-full px-6 py-12 select-none overflow-hidden transition-colors ${
        isDark ? 'bg-[#0B1220] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      }`}
    >
      {/* Background ambient lighting subtle teal radial */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl"
      />

      {/* Top subtle badge */}
      <div className="z-10 flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-widest pt-2">
        <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
        <span>On-Demand Real Estate · Nairobi</span>
      </div>

      {/* Center: Roomee Logo & Subtitle */}
      <div className="z-10 flex flex-col items-center justify-center my-auto">
        <div className="relative">
          {/* Subtle concentric radar pulse rings */}
          <div className="absolute inset-0 -m-8 rounded-full border border-teal-500/20 animate-pulse-ring pointer-events-none" />
          <div className="absolute inset-0 -m-16 rounded-full border border-teal-500/10 animate-pulse-ring delay-300 pointer-events-none" />

          {/* Core Logo */}
          <RoomeeLogo size="xl" showSubtitle={true} />
        </div>

        {/* Loading Progress Animation */}
        <div className="mt-12 w-52 flex flex-col items-center">
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-teal-700 via-teal-600 to-teal-400 rounded-full transition-all duration-75 ease-out shadow-xs"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>

          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide text-center truncate max-w-xs">
            {statusMessage}
          </p>
        </div>
      </div>

      {/* Bottom Fast-Forward Role Buttons */}
      <div className="z-10 w-full max-w-xs flex flex-col items-center gap-2">
        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold font-mono">
          Fast-Forward Role:
        </div>
        <div className="grid grid-cols-4 gap-1.5 w-full">
          {(['guest', 'hunter', 'host', 'admin'] as const).map((role) => (
            <button
              key={role}
              onClick={() => onComplete(role)}
              className={`py-1.5 px-2 text-xs font-semibold rounded-xl border transition-all active:scale-95 text-center capitalize cursor-pointer ${
                role === 'hunter'
                  ? 'bg-teal-700 hover:bg-teal-800 text-white border-teal-600 shadow-sm'
                  : isDark
                  ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-xs'
              }`}
            >
              {role}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
