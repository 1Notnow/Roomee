import React, { useState, useEffect } from 'react';
import { LandlordProfile } from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { AuthSessionUser, authClient } from '../../services/authClient.ts';
import { LandlordOnboardingView } from './LandlordOnboardingView.tsx';
import { LandlordDashboard } from './LandlordDashboard.tsx';

interface LandlordPortalProps {
  onLogout: () => void;
  onSwitchToHunter?: () => void;
  initialMode?: 'onboarding' | 'dashboard';
  sessionUser?: AuthSessionUser | null;
}

export const LandlordPortal: React.FC<LandlordPortalProps> = ({
  onLogout,
  onSwitchToHunter,
  initialMode,
  sessionUser,
}) => {
  const [profile, setProfile] = useState<LandlordProfile>(() => {
    if (sessionUser) {
      return LandlordDb.syncWithSessionUser(sessionUser);
    }
    return LandlordDb.getProfile();
  });
  const [landlordKycEnabled, setLandlordKycEnabled] = useState<boolean>(true);
  const [isEditingOnboarding, setIsEditingOnboarding] = useState<boolean>(() => {
    if (initialMode === 'onboarding') return true;
    if (initialMode === 'dashboard') return false;
    const initial = sessionUser ? LandlordDb.syncWithSessionUser(sessionUser) : LandlordDb.getProfile();
    return initial.status === 'INCOMPLETE';
  });

  useEffect(() => {
    let active = true;
    authClient
      .getPortalKycPolicy('LANDLORD')
      .then((res) => {
        if (!active || !res?.policy) return;
        const enabled = Boolean(res.policy.kycEnabled);
        setLandlordKycEnabled(enabled);
        if (!enabled && initialMode !== 'onboarding') {
          setIsEditingOnboarding(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialMode]);

  useEffect(() => {
    if (sessionUser) {
      const synced = LandlordDb.syncWithSessionUser(sessionUser);
      setProfile(synced);
      if (synced.status === 'INCOMPLETE' && landlordKycEnabled) {
        setIsEditingOnboarding(true);
      }
      if (sessionUser.verificationStatus !== 'verified') {
        void LandlordDb.refreshVerificationFromServer();
      }
    }
  }, [sessionUser?.id, sessionUser?.verificationStatus, sessionUser?.kycStatus, landlordKycEnabled]);

  useEffect(() => {
    const unsub = LandlordDb.subscribe((updated?: LandlordProfile) => {
      if (updated) setProfile(updated);
    });
    return () => unsub();
  }, []);

  if (isEditingOnboarding) {
    return (
      <LandlordOnboardingView
        onComplete={() => {
          setIsEditingOnboarding(false);
        }}
        onExit={() => {
          setIsEditingOnboarding(false);
        }}
      />
    );
  }

  return (
    <LandlordDashboard
      sessionUser={sessionUser}
      onLogout={onLogout}
      onEditOnboarding={() => setIsEditingOnboarding(true)}
      onSwitchToHunter={onSwitchToHunter}
    />
  );
};
