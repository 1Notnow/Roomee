import React from 'react';
import { Loader2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';

export interface RoomeeButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const RoomeeButton: React.FC<RoomeeButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const { isDark } = useTheme();

  const sizeStyles = {
    sm: 'text-xs py-1.5 px-3 min-h-[38px] rounded-xl gap-1.5 font-semibold',
    md: 'text-sm py-2.5 px-4 min-h-[44px] rounded-xl gap-2 font-semibold',
    lg: 'text-base py-3.5 px-6 min-h-[52px] rounded-2xl gap-2.5 font-bold',
  }[size];

  const variantStyles = {
    primary: isDark
      ? 'bg-[#0F766E] hover:bg-[#14B8A6] active:bg-[#115E59] text-white shadow-md shadow-teal-950/45 border border-teal-400/25'
      : 'bg-[#0F766E] hover:bg-[#115E59] active:bg-[#0c5953] text-white shadow-md shadow-teal-900/15 border border-teal-700/20',
    secondary: isDark
      ? 'bg-[#101B2D]/80 hover:bg-[#17263F]/90 text-slate-100 border border-white/12 backdrop-blur-md shadow-xs'
      : 'bg-white/80 hover:bg-white text-slate-800 border border-slate-200/90 backdrop-blur-md shadow-xs',
    accent: isDark
      ? 'bg-[#14B8A6] hover:bg-[#0F766E] text-slate-950 hover:text-white font-bold shadow-md shadow-teal-950/35'
      : 'bg-[#14B8A6] hover:bg-[#0d9488] text-white shadow-md shadow-teal-500/20',
    outline: isDark
      ? 'bg-teal-950/25 border border-teal-400/45 text-teal-300 hover:bg-teal-950/50 backdrop-blur-sm'
      : 'bg-white/50 border border-teal-700/70 text-teal-800 hover:bg-teal-50/80 backdrop-blur-sm',
    danger: isDark
      ? 'bg-[#DC2626] hover:bg-rose-500 text-white shadow-sm border border-rose-400/25'
      : 'bg-[#DC2626] hover:bg-rose-700 text-white shadow-sm shadow-rose-600/20',
    ghost: isDark
      ? 'bg-transparent text-slate-300 hover:bg-white/8 hover:text-white'
      : 'bg-transparent text-slate-700 hover:bg-slate-900/5 hover:text-slate-900',
  }[variant];

  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center transition-all duration-150 cursor-pointer select-none whitespace-nowrap
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2
        disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.98]
        ${sizeStyles} ${variantStyles} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
};
