import React from 'react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { RoomeeButton } from './RoomeeButton.tsx';
import { Search } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  const { isDark } = useTheme();

  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 rounded-3xl border border-dashed backdrop-blur-md transition-colors ${
        isDark
          ? 'bg-[#101B2D]/60 border-white/15 text-slate-100'
          : 'bg-white/70 border-slate-300/80 text-slate-900'
      } ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-teal-50/90 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-700/50 text-teal-700 dark:text-teal-300 flex items-center justify-center mb-3 shadow-xs">
        {icon || <Search className="w-6 h-6" />}
      </div>

      <h4 className="text-base font-bold mb-1">{title}</h4>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4 leading-relaxed">
        {description}
      </p>

      {actionLabel && onAction && (
        <RoomeeButton variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </RoomeeButton>
      )}
    </div>
  );
};
