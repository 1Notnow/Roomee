import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface VerifiedBadgeProps {
  label?: string;
  size?: 'sm' | 'md';
  onClick?: () => void;
  className?: string;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  label = 'Verified',
  size = 'sm',
  onClick,
  className = '',
}) => {
  const isSm = size === 'sm';

  const content = (
    <span
      className={`inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-400 ${
        isSm ? 'text-[11px]' : 'text-xs'
      } ${onClick ? 'cursor-pointer hover:underline' : ''} ${className}`}
      onClick={onClick}
    >
      <ShieldCheck className={`${isSm ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-teal-600 dark:text-teal-400 shrink-0`} />
      <span>{label}</span>
    </span>
  );

  return content;
};
