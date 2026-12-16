import React from 'react';
import { BadgeCheck, Clock } from 'lucide-react';

export type HostVerificationState = 'verified' | 'pending' | 'unverified';

export interface HostVerificationSource {
  verificationStatus?: string | null;
  kycStatus?: string | null;
  status?: string | null;
  isVerified?: boolean;
  badges?: {
    identityVerified?: boolean;
    propertyHostVerified?: boolean;
  } | null;
}

/**
 * Resolves a host/user object's verification status from its data fields.
 */
export function resolveHostVerificationStatus(
  user?: HostVerificationSource | null,
  explicitStatus?: string | null,
  explicitVerified?: boolean
): HostVerificationState {
  const rawStatus = (
    explicitStatus ??
    user?.verificationStatus ??
    user?.kycStatus ??
    ''
  )
    .toString()
    .trim()
    .toLowerCase();

  if (
    rawStatus === 'verified' ||
    rawStatus === 'approved' ||
    rawStatus === 'clear'
  ) {
    return 'verified';
  }

  if (
    rawStatus === 'pending' ||
    rawStatus === 'pending_review' ||
    rawStatus === 'under_review' ||
    rawStatus === 'in_review'
  ) {
    return 'pending';
  }

  if (
    rawStatus === 'unverified' ||
    rawStatus === 'rejected' ||
    rawStatus === 'suspended' ||
    rawStatus === 'not_submitted'
  ) {
    return 'unverified';
  }

  if (typeof explicitVerified === 'boolean') {
    return explicitVerified ? 'verified' : 'unverified';
  }

  if (typeof user?.isVerified === 'boolean') {
    return user.isVerified ? 'verified' : 'unverified';
  }

  if (user?.badges) {
    if (user.badges.identityVerified && user.badges.propertyHostVerified) {
      return 'verified';
    }
    if (user.badges.identityVerified || user.badges.propertyHostVerified) {
      return 'pending';
    }
  }

  return 'unverified';
}

interface VerifiedHostBadgeProps {
  user?: HostVerificationSource | null;
  verificationStatus?: string | null;
  isVerified?: boolean;
  size?: 'sm' | 'md';
  showPending?: boolean;
  className?: string;
}

export const VerifiedHostBadge: React.FC<VerifiedHostBadgeProps> = ({
  user,
  verificationStatus,
  isVerified,
  size = 'md',
  showPending = false,
  className = '',
}) => {
  const status = resolveHostVerificationStatus(
    user,
    verificationStatus,
    isVerified
  );

  if (status === 'verified') {
    const sizeClasses =
      size === 'sm'
        ? 'px-2 py-0.5 text-[11px] gap-1 rounded-md'
        : 'px-2.5 py-1 text-xs gap-1.5 rounded-lg';
    const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

    return (
      <span
        aria-label="Verified Host"
        title="Verified Host"
        className={`inline-flex items-center font-bold bg-emerald-600 dark:bg-emerald-500 text-white border border-emerald-700/40 dark:border-emerald-300/40 shadow-xs whitespace-nowrap shrink-0 leading-none ${sizeClasses} ${className}`}
      >
        <BadgeCheck className={`${iconSize} shrink-0 text-white`} />
        <span>Verified Host</span>
      </span>
    );
  }

  if (status === 'pending' && showPending) {
    const sizeClasses =
      size === 'sm'
        ? 'px-2 py-0.5 text-[11px] gap-1 rounded-md'
        : 'px-2.5 py-1 text-xs gap-1.5 rounded-lg';
    const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

    return (
      <span
        aria-label="Verification Pending"
        title="Host verification pending review"
        className={`inline-flex items-center font-semibold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 whitespace-nowrap shrink-0 leading-none ${sizeClasses} ${className}`}
      >
        <Clock className={`${iconSize} shrink-0`} />
        <span>Verification Pending</span>
      </span>
    );
  }

  return null;
};
