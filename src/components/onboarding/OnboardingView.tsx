import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Compass,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { RoomeeButton } from '../ui/RoomeeButton.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { usePlatformSettings } from '../../context/PlatformSettingsContext.tsx';
import verifiedHomesImg from '../../assets/images/intro_verified_homes_1798047612926.jpg';
import virtualTourImg from '../../assets/images/intro_virtual_tour_1798047614823.jpg';
import secureEscrowImg from '../../assets/images/intro_secure_escrow_1798047614227.jpg';

interface OnboardingViewProps {
  onCompleteOnboarding: () => void;
  onBrowseGuest?: () => void;
  allowGuestBrowsing?: boolean;
}

interface IntroSlide {
  id: string;
  indexLabel: string;
  label: string;
  headline: string;
  description: string;
  caption: string;
  points: [string, string, string];
  imageSrc: string;
  imageAlt: string;
  fallbackIcon: React.ReactNode;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  onCompleteOnboarding,
  onBrowseGuest,
  allowGuestBrowsing = true,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { brand } = usePlatformSettings();
  const [currentScreen, setCurrentScreen] = useState<number>(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);

  const regionName = brand.regionLabel || 'Nairobi';

  const slides: IntroSlide[] = [
    {
      id: 'verified-homes',
      indexLabel: '01',
      label: 'Verified Listings',
      headline: 'Find verified homes around you',
      description: `Discover active apartments, studios, and BNBs across ${regionName}, confirmed directly with landlords and site caretakers so every listing reflects real availability.`,
      caption: `Sunlit residential spaces across ${regionName}`,
      points: ['Confirmed vacancy', 'Map radius search', 'Direct host contact'],
      imageSrc: verifiedHomesImg,
      imageAlt: `Sunlit modern apartment living room overlooking a green courtyard in ${regionName}`,
      fallbackIcon: <Building2 className="w-12 h-12 text-teal-600 dark:text-teal-400" />,
    },
    {
      id: 'virtual-tours',
      indexLabel: '02',
      label: '3D & Live Tours',
      headline: 'Explore in 3D or book a live tour',
      description:
        'Inspect room flow and layout clarity with interactive 3D floor plans, or schedule a real-time video or in-person viewing with a verified caretaker.',
      caption: 'Interactive room layouts before you step inside',
      points: ['3D floor plans', 'Live video walkthroughs', 'Instant slot booking'],
      imageSrc: virtualTourImg,
      imageAlt: 'Isometric architectural cutaway floor plan of a modern one-bedroom apartment',
      fallbackIcon: <Compass className="w-12 h-12 text-teal-600 dark:text-teal-400" />,
    },
    {
      id: 'secure-escrow',
      indexLabel: '03',
      label: 'Escrow & Receipts',
      headline: 'Reserve securely with peace of mind',
      description:
        'Complete deposits and rent payments through protected M-Pesa escrow, sign digital lease records, and receive instant QR-verified receipts.',
      caption: 'Protected payments and verifiable digital receipts',
      points: ['M-Pesa escrow protection', 'Digital lease records', 'QR-verified receipts'],
      imageSrc: secureEscrowImg,
      imageAlt: 'Brushed brass apartment keys resting on a honed stone entryway console',
      fallbackIcon: <ShieldCheck className="w-12 h-12 text-teal-600 dark:text-teal-400" />,
    },
  ];

  const isFinalScreen = currentScreen === slides.length - 1;
  const activeSlide = slides[currentScreen];

  const persistCompletion = useCallback(() => {
    try {
      localStorage.setItem('roomee_onboarding_completed', 'true');
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, []);

  const handleFinish = useCallback(() => {
    persistCompletion();
    onCompleteOnboarding();
  }, [persistCompletion, onCompleteOnboarding]);

  const handleGuestStart = useCallback(() => {
    persistCompletion();
    if (onBrowseGuest) {
      onBrowseGuest();
    } else {
      onCompleteOnboarding();
    }
  }, [persistCompletion, onBrowseGuest, onCompleteOnboarding]);

  const handleNext = useCallback(() => {
    if (currentScreen < slides.length - 1) {
      setCurrentScreen((prev) => prev + 1);
    } else {
      handleFinish();
    }
  }, [currentScreen, slides.length, handleFinish]);

  const handlePrevious = useCallback(() => {
    if (currentScreen > 0) {
      setCurrentScreen((prev) => prev - 1);
    }
  }, [currentScreen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        handlePrevious();
      } else if (event.key === 'Escape') {
        handleFinish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrevious, handleFinish]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = touchStartXRef.current - endX;
    touchStartXRef.current = null;
    if (delta > 50 && currentScreen < slides.length - 1) {
      setCurrentScreen((prev) => prev + 1);
    } else if (delta < -50 && currentScreen > 0) {
      setCurrentScreen((prev) => prev - 1);
    }
  };

  return (
    <div
      className={`min-h-dvh w-full flex flex-col justify-between roomee-ambient-canvas transition-colors ${
        isDark ? 'text-slate-100' : 'text-slate-900'
      }`}
    >
      {/* Minimal Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-3 pb-2 flex items-center justify-between gap-4">
        <RoomeeLogo size="sm" variant={isDark ? 'dark' : 'light'} showSubtitle={false} />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center border border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-[#101B2D]/75 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#14233A] transition-colors cursor-pointer"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {!isFinalScreen && (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Skip
            </button>
          )}
        </div>
      </header>

      {/* Main Responsive Split Stage */}
      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-8 flex items-center"
      >
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch">
          {/* Editorial Visual Showcase */}
          <div className="lg:col-span-6 relative aspect-[4/3] lg:aspect-auto lg:min-h-[440px] rounded-3xl overflow-hidden bg-slate-200/70 dark:bg-[#101B2D] border border-slate-200/80 dark:border-white/10 shadow-[0_16px_44px_rgb(15,23,42,0.08)] dark:shadow-[0_24px_60px_rgb(0,0,0,0.5)]">
            {slides.map((slide, idx) => {
              const isActive = idx === currentScreen;
              const isBroken = Boolean(brokenImages[slide.id]);
              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 transition-opacity duration-300 ease-out motion-reduce:transition-none ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  {isBroken ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-gradient-to-br from-teal-50 via-slate-100 to-slate-200 dark:from-[#0F2429] dark:via-[#101B2D] dark:to-[#0B1220]">
                      {slide.fallbackIcon}
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {slide.label}
                      </p>
                    </div>
                  ) : (
                    <img
                      src={slide.imageSrc}
                      alt={slide.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [slide.id]: true }))
                      }
                      className={`w-full h-full object-cover transition-transform duration-500 ease-out motion-reduce:transition-none ${
                        isActive ? 'scale-100' : 'scale-105'
                      }`}
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent pointer-events-none"
                  />
                  <p className="absolute bottom-4 inset-x-5 text-xs sm:text-sm font-medium text-white/95 leading-snug">
                    {slide.caption}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Copy, Step Switcher & Actions */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-6 lg:py-2">
            <div className="space-y-4 sm:space-y-5">
              {/* Unboxed Step Index & Label */}
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                  {activeSlide.indexLabel} / 0{slides.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeSlide.label}</span>
              </div>

              <div
                key={activeSlide.id}
                className="space-y-3 animate-in fade-in motion-reduce:animate-none"
              >
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.14] [text-wrap:balance]">
                  {activeSlide.headline}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
                  {activeSlide.description}
                </p>
              </div>

              {/* Clean Hairline Highlight Strip (zero pills, zero nested boxes) */}
              <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-[13px] font-medium text-slate-700 dark:text-slate-200">
                {activeSlide.points.map((point, idx) => (
                  <React.Fragment key={point}>
                    {idx > 0 && (
                      <span
                        aria-hidden="true"
                        className="text-slate-300 dark:text-slate-600"
                      >
                        ·
                      </span>
                    )}
                    <span>{point}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Progress Bars & Thumb-Zone Action Controls */}
            <div className="space-y-4 pt-2">
              {/* Interactive Step Indicator Bars */}
              <div
                className="grid grid-cols-3 gap-2"
                role="tablist"
                aria-label="App intro steps"
              >
                {slides.map((slide, idx) => {
                  const isActive = idx === currentScreen;
                  const isCompleted = idx < currentScreen;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Step ${idx + 1}: ${slide.label}`}
                      onClick={() => setCurrentScreen(idx)}
                      className="min-h-[44px] flex flex-col justify-center gap-1.5 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg px-0.5"
                    >
                      <span
                        className={`block h-1 w-full rounded-full transition-colors duration-200 ${
                          isActive
                            ? 'bg-teal-700 dark:bg-teal-400'
                            : isCompleted
                            ? 'bg-teal-700/40 dark:bg-teal-400/40'
                            : 'bg-slate-200 dark:bg-slate-700/80 group-hover:bg-slate-300 dark:group-hover:bg-slate-600'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-medium truncate transition-colors ${
                          isActive
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                        }`}
                      >
                        {slide.indexLabel} {slide.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {currentScreen > 0 && (
                  <RoomeeButton
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={handlePrevious}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                    className="sm:w-auto order-2 sm:order-1"
                  >
                    Back
                  </RoomeeButton>
                )}

                <RoomeeButton
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={handleNext}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="order-1 sm:order-2 flex-1"
                >
                  {isFinalScreen ? 'Get Started' : 'Next'}
                </RoomeeButton>
              </div>

              {isFinalScreen && onBrowseGuest && allowGuestBrowsing && (
                <div className="text-center sm:text-left">
                  <button
                    type="button"
                    onClick={handleGuestStart}
                    className="min-h-[44px] px-2 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline underline-offset-4 cursor-pointer"
                  >
                    Browse listings as guest first
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
