import React, { useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { X } from 'lucide-react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: string;
  children: React.ReactNode;
  maxHeightClass?: string;
  className?: string;
  showHandle?: boolean;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxHeightClass = 'max-h-[85vh]',
  className = '',
  showHandle = true,
}) => {
  const { isDark } = useTheme();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col justify-end pointer-events-auto"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm transition-opacity animate-fade-in"
      />

      {/* Glass Sheet Modal Container */}
      <div
        className={`relative z-10 w-full rounded-t-3xl border-t backdrop-blur-xl shadow-[0_-20px_60px_rgba(2,6,23,0.45)] flex flex-col overflow-hidden transition-transform animate-slide-up ${
          isDark
            ? 'bg-[#101B2D]/92 border-white/14 text-slate-100'
            : 'bg-white/92 border-slate-200/90 text-slate-900'
        } ${maxHeightClass} ${className}`}
      >
        {showHandle && (
          <div className="w-full flex items-center justify-center pt-3 pb-1 cursor-grab">
            <span className="w-12 h-1 rounded-full bg-slate-300/90 dark:bg-white/20" />
          </div>
        )}

        {title && (
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200/75 dark:border-white/10">
            <div className="min-w-0">
              <h3 className="font-bold text-base leading-tight truncate">{title}</h3>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200/75 dark:border-white/10 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Close bottom sheet"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 no-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};
