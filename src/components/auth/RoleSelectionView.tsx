import React, { useState } from 'react';
import { UserRole } from '../../types/index.ts';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { ArrowRight, Check } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { RoomeeButton } from '../ui/RoomeeButton.tsx';

interface RoleSelectionViewProps {
  onConfirmRole: (role: UserRole) => void;
}

export const RoleSelectionView: React.FC<RoleSelectionViewProps> = ({ onConfirmRole }) => {
  const { isDark } = useTheme();
  const [selectedRole, setSelectedRole] = useState<UserRole>('hunter');

  const cards = [
    {
      id: 'hunter' as UserRole,
      emoji: '🏠',
      title: 'Hunter',
      description: 'I want to search verified homes and book instant viewings.',
      roleBadge: 'HUNTER',
      tagline: 'Spot vacant homes · Instant 10-min viewings · Real Hunter Portal',
    },
    {
      id: 'agent' as UserRole,
      emoji: '💼',
      title: 'Real Estate Agent',
      description: 'Manage agency listings, client leads, viewings & commissions.',
      roleBadge: 'AGENT',
      tagline: 'Active listings · Lead pipeline · Real Agent Portal',
    },
    {
      id: 'landlord' as UserRole,
      emoji: '🔑',
      title: 'Landlord / Owner',
      description: 'List your property, manage units & receive rent payouts.',
      roleBadge: 'LANDLORD',
      tagline: 'Multi-unit setup · Lease issuance · Real Landlord Portal',
    },
  ];

  const handleContinue = () => {
    try {
      const existingProfile = localStorage.getItem('roomee_user_profile');
      const profileData = existingProfile ? JSON.parse(existingProfile) : {};
      profileData.role = selectedRole;
      profileData.updatedAt = new Date().toISOString();
      localStorage.setItem('roomee_user_profile', JSON.stringify(profileData));
      localStorage.setItem('roomee_selected_role', selectedRole);
    } catch (e) {
      console.warn('Could not store user profile in localStorage:', e);
    }

    onConfirmRole(selectedRole);
  };

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col justify-between p-6 select-none overflow-y-auto no-scrollbar animate-fade-in transition-colors ${
        isDark ? 'bg-[#0B1220] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      }`}
    >
      {/* Top Header */}
      <div className="w-full flex items-center justify-between pt-2">
        <RoomeeLogo size="sm" showSubtitle={false} />
        <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest font-mono">
          Account Setup
        </span>
      </div>

      {/* Main Content */}
      <div className="my-auto py-5 max-w-sm w-full mx-auto">
        <div className="text-center mb-6">
          <h2
            className={`text-2xl font-bold tracking-tight ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            How will you use Roomee?
          </h2>
          <p className={`mt-1.5 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Select your account type to personalize your experience.
          </p>
        </div>

        {/* Four Role Cards */}
        <div className="space-y-3">
          {cards.map((card) => {
            const isSelected = selectedRole === card.id;
            return (
              <div
                key={card.id}
                onClick={() => setSelectedRole(card.id)}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                  isSelected
                    ? 'border-teal-600 bg-teal-950/20 dark:bg-teal-950/40 shadow-md ring-2 ring-teal-500/30'
                    : isDark
                    ? 'border-slate-800 bg-[#172033] hover:border-slate-700 text-slate-200'
                    : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${
                        isSelected
                          ? 'bg-teal-700 text-white'
                          : isDark
                          ? 'bg-slate-800 border border-slate-700'
                          : 'bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <span>{card.emoji}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold leading-tight truncate">
                          {card.title}
                        </h3>
                        <span
                          className={`text-[9px] font-bold font-mono px-1.5 py-0.2 rounded uppercase ${
                            isSelected
                              ? 'bg-teal-500/20 text-teal-600 dark:text-teal-300 font-bold'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {card.roleBadge}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-0.5 leading-snug ${
                          isSelected
                            ? isDark ? 'text-teal-200' : 'text-teal-900'
                            : isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {card.description}
                      </p>
                    </div>
                  </div>

                  {/* Radio selection checkmark */}
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      isSelected
                        ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>

                <div
                  className={`mt-2.5 pt-2 border-t text-[10px] truncate ${
                    isSelected
                      ? 'border-teal-800/40 text-teal-600 dark:text-teal-400'
                      : 'border-slate-100 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  <span>{card.tagline}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Primary CTA: Continue */}
        <div className="mt-6">
          <RoomeeButton
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleContinue}
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            Continue
          </RoomeeButton>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pt-2">
        <p className={`text-[11px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
          You can switch roles anytime using the top switcher bar or your profile.
        </p>
      </div>
    </div>
  );
};
