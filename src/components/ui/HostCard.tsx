import React, { useState } from 'react';
import { Caretaker } from '../../types/index.ts';
import { useTheme } from '../../context/ThemeContext.tsx';
import { Star, ShieldCheck, Clock, MapPin, Phone, MessageSquare, User } from 'lucide-react';

interface HostCardProps {
  host: Caretaker;
  onCall?: () => void;
  onMessage?: () => void;
  className?: string;
  compact?: boolean;
}

export const HostCard: React.FC<HostCardProps> = ({
  host,
  onCall,
  onMessage,
  className = '',
  compact = false,
}) => {
  const { isDark } = useTheme();
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className={`rounded-2xl border backdrop-blur-md p-4 transition-all duration-200 ${
        isDark
          ? 'bg-[#101B2D]/78 border-white/12 text-slate-100 shadow-[0_8px_28px_rgba(2,6,23,0.4)]'
          : 'bg-white/82 border-slate-200/80 text-slate-900 shadow-[0_6px_24px_rgba(15,23,42,0.05)]'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Avatar with Online Presence Dot */}
          <div className="relative shrink-0">
            {host.avatar && !imgError ? (
              <img
                src={host.avatar}
                alt={host.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-12 h-12 rounded-full object-cover ring-2 ring-teal-500/35"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-teal-950/60 border border-teal-500/30 flex items-center justify-center text-teal-300">
                <User className="w-5 h-5" />
              </div>
            )}
            <span
              className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 ${
                isDark ? 'border-[#101B2D]' : 'border-white'
              } ${host.isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`}
              title={host.isOnline ? 'Online now' : 'Offline'}
            />
          </div>

          {/* Info */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h4 className="font-bold text-sm truncate">{host.name}</h4>
              <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{host.role}</p>

            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mt-1">
              <span className="flex items-center gap-0.5 font-bold text-amber-500 tabular-nums">
                <Star className="w-3 h-3 fill-amber-500" />
                <span>{host.rating}</span>
              </span>
              <span className="text-slate-400 tabular-nums">({host.reviewsCount} tours)</span>
            </div>
          </div>
        </div>

        {(onCall || onMessage) && !compact && (
          <div className="flex items-center gap-1.5 shrink-0">
            {onMessage && (
              <button
                type="button"
                onClick={onMessage}
                className="p-2.5 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-white/5 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Message Host"
                aria-label="Message Host"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            )}
            {onCall && (
              <button
                type="button"
                onClick={onCall}
                className="p-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white shadow-xs transition-colors cursor-pointer"
                title="Call Host"
                aria-label="Call Host"
              >
                <Phone className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {!compact && (
        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>
              Response: <strong className="text-slate-800 dark:text-slate-200">{host.responseTime}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>
              Eta: <strong className="text-slate-800 dark:text-slate-200">{host.distanceMins} mins</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
