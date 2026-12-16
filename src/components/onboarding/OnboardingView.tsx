import React, { useState } from 'react';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { OnboardingVisualMap } from './OnboardingVisualMap.tsx';
import { OnboardingVisualRequest } from './OnboardingVisualRequest.tsx';
import { OnboardingVisualReserve } from './OnboardingVisualReserve.tsx';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { RoomeeButton } from '../ui/RoomeeButton.tsx';

interface OnboardingViewProps {
  onCompleteOnboarding: () => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({ onCompleteOnboarding }) => {
  const { isDark } = useTheme();
  const [currentScreen, setCurrentScreen] = useState<number>(0);

  const screens = [
    {
      headline: 'Find vacant homes around you',
      description: 'Discover verified rooms, apartments and homes available near your current location in real time.',
      renderVisual: () => <OnboardingVisualMap />,
    },
    {
      headline: 'View Now on demand',
      description: 'Request instant viewings and match immediately with verified caretakers and licensed hosts nearby.',
      renderVisual: () => <OnboardingVisualRequest />,
    },
    {
      headline: 'Like it? Reserve it.',
      description: 'Acquire 10-minute lock protection and complete M-Pesa reservations directly from your phone.',
      renderVisual: () => <OnboardingVisualReserve />,
    },
  ];

  const handleNext = () => {
    if (currentScreen < screens.length - 1) {
      setCurrentScreen((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrevious = () => {
    if (currentScreen > 0) {
      setCurrentScreen((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    handleFinish();
  };

  const handleFinish = () => {
    try {
      localStorage.setItem('roomee_onboarding_completed', 'true');
    } catch (e) {
      console.warn('Could not save onboarding completion to localStorage:', e);
    }
    onCompleteOnboarding();
  };

  const isFinalScreen = currentScreen === screens.length - 1;

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col justify-between p-6 select-none overflow-hidden transition-colors ${
        isDark ? 'bg-[#0B1220] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      }`}
    >
      {/* Top Bar with Logo and Skip */}
      <div className="w-full flex items-center justify-between pt-1">
        <RoomeeLogo size="sm" showSubtitle={false} />

        {!isFinalScreen ? (
          <button
            onClick={handleSkip}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-colors cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Skip
          </button>
        ) : (
          <div className="w-12" />
        )}
      </div>

      {/* Center Carousel Area */}
      <div className="my-auto py-4 flex flex-col items-center text-center w-full max-w-sm mx-auto">
        <div className="w-full mb-6">
          {screens[currentScreen].renderVisual()}
        </div>

        <h2
          className={`text-2xl font-bold tracking-tight max-w-xs leading-snug ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {screens[currentScreen].headline}
        </h2>

        <p
          className={`mt-2.5 text-xs leading-relaxed max-w-xs ${
            isDark ? 'text-slate-400' : 'text-slate-600'
          }`}
        >
          {screens[currentScreen].description}
        </p>

        {/* Carousel Pagination Dots */}
        <div className="mt-6 flex items-center justify-center gap-2">
          {screens.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentScreen(idx)}
              aria-label={`Go to screen ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                currentScreen === idx
                  ? 'w-8 bg-teal-600 dark:bg-teal-400'
                  : isDark ? 'w-2 bg-slate-700' : 'w-2 bg-slate-300'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="w-full max-w-sm mx-auto flex flex-col gap-3 pb-2">
        <RoomeeButton
          variant="primary"
          size="lg"
          fullWidth
          onClick={isFinalScreen ? handleFinish : handleNext}
          rightIcon={<ArrowRight className="w-4 h-4" />}
        >
          {isFinalScreen ? 'Get Started' : 'Next'}
        </RoomeeButton>

        {/* Secondary Row: Previous & Skip */}
        <div className="flex items-center justify-between px-1 text-xs">
          {currentScreen > 0 ? (
            <button
              onClick={handlePrevious}
              className={`flex items-center gap-1 font-semibold py-1.5 transition-colors cursor-pointer ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
          ) : (
            <div />
          )}

          {!isFinalScreen && (
            <button
              onClick={handleSkip}
              className="font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 py-1.5 transition-colors ml-auto cursor-pointer"
            >
              Skip
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
