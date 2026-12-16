import React, { forwardRef } from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { AlertCircle, X } from 'lucide-react';

export interface RoomeeInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
  fullWidth?: boolean;
}

export const RoomeeInput = forwardRef<HTMLInputElement, RoomeeInputProps>(
  (
    {
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      onClear,
      fullWidth = true,
      className = '',
      value,
      id,
      ...props
    },
    ref
  ) => {
    const { isDark } = useTheme();
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className={`flex flex-col gap-1.5 ${fullWidth ? 'w-full' : ''}`}>
        {label && (
          <label
            htmlFor={inputId}
            className={`text-xs font-semibold tracking-wide ${
              isDark ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {leftIcon && (
            <div
              className={`absolute left-3.5 flex items-center justify-center pointer-events-none ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {leftIcon}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            value={value}
            className={`w-full min-h-[44px] px-3.5 text-sm rounded-xl transition-all duration-150 backdrop-blur-sm
              ${leftIcon ? 'pl-10' : ''}
              ${rightIcon || (onClear && value) ? 'pr-10' : ''}
              ${
                isDark
                  ? 'bg-[#0B1220]/75 text-slate-100 placeholder-slate-400 border-white/12 focus:bg-[#0F192B]'
                  : 'bg-white/92 text-slate-900 placeholder-slate-400 border-slate-200/90 focus:bg-white'
              }
              border focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500/70
              ${error ? 'border-rose-500 focus:ring-rose-500/30' : ''}
              disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
            {...props}
          />

          {onClear && value && !props.disabled && (
            <button
              type="button"
              onClick={onClear}
              className="absolute right-3 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              aria-label="Clear input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {rightIcon && !(onClear && value) && (
            <div
              className={`absolute right-3.5 flex items-center justify-center pointer-events-none ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {rightIcon}
            </div>
          )}
        </div>

        {error ? (
          <div className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-medium">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{error}</span>
          </div>
        ) : helperText ? (
          <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

RoomeeInput.displayName = 'RoomeeInput';
