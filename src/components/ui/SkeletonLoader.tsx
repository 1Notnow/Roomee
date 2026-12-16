import React from 'react';

interface SkeletonLoaderProps {
  variant?: 'card' | 'list' | 'metric' | 'text' | 'avatar';
  count?: number;
  className?: string;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  variant = 'card',
  count = 1,
  className = '',
}) => {
  const items = Array.from({ length: count });

  if (variant === 'card') {
    return (
      <div className={`space-y-4 ${className}`} aria-busy="true" aria-live="polite">
        {items.map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#101B2D]/75 backdrop-blur-md p-3 space-y-3"
          >
            <div className="w-full h-44 rounded-xl roomee-skeleton" />
            <div className="space-y-2">
              <div className="h-4 w-3/4 rounded-md roomee-skeleton" />
              <div className="h-3 w-1/2 rounded-md roomee-skeleton" />
            </div>
            <div className="flex justify-between pt-2">
              <div className="h-5 w-24 rounded-md roomee-skeleton" />
              <div className="h-8 w-20 rounded-xl roomee-skeleton" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'metric') {
    return (
      <div className={`grid grid-cols-2 gap-3 ${className}`} aria-busy="true" aria-live="polite">
        {items.map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#101B2D]/75 backdrop-blur-md p-4 space-y-3"
          >
            <div className="h-3 w-1/2 rounded roomee-skeleton" />
            <div className="h-7 w-3/4 rounded-md roomee-skeleton" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div className={`space-y-3 ${className}`} aria-busy="true" aria-live="polite">
        {items.map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#101B2D]/75 backdrop-blur-md"
          >
            <div className="w-12 h-12 rounded-xl roomee-skeleton shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded roomee-skeleton" />
              <div className="h-3 w-1/3 rounded roomee-skeleton" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'avatar') {
    return (
      <div className={`w-10 h-10 rounded-full roomee-skeleton ${className}`} />
    );
  }

  return <div className={`h-4 rounded roomee-skeleton ${className}`} />;
};

interface PropertyListingGridSkeletonProps {
  count?: number;
  layout?: 'feed' | 'estate-grid';
  className?: string;
}

/**
 * Responsive skeleton grid matching both the Hunter List Feed and Explore Estate Grids
 * to prevent cumulative layout shift while property results are being fetched.
 */
export const PropertyListingGridSkeleton: React.FC<PropertyListingGridSkeletonProps> = ({
  count = 6,
  layout = 'feed',
  className = '',
}) => {
  const items = Array.from({ length: count });

  if (layout === 'estate-grid') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading property listings"
        className={`grid grid-cols-1 md:grid-cols-2 gap-3.5 ${className}`}
      >
        {items.map((_, idx) => (
          <div
            key={idx}
            className="bg-white/80 dark:bg-[#101B2D]/75 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-xs flex flex-col"
          >
            <div className="relative h-40 w-full roomee-skeleton">
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                <div className="h-5 w-20 rounded-full bg-white/60 dark:bg-slate-900/50" />
                <div className="h-5 w-16 rounded-full bg-white/50 dark:bg-slate-900/40" />
              </div>
              <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/60 dark:bg-slate-900/50" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 w-2/3 rounded bg-white/70 dark:bg-slate-900/60" />
                  <div className="h-2.5 w-1/2 rounded bg-white/55 dark:bg-slate-900/45" />
                </div>
                <div className="h-4 w-24 rounded bg-white/70 dark:bg-slate-900/60 shrink-0" />
              </div>
            </div>

            <div className="p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="h-3.5 w-14 rounded roomee-skeleton" />
                <div className="h-3.5 w-14 rounded roomee-skeleton" />
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-7 w-22 rounded-lg roomee-skeleton" />
                <div className="h-7 w-16 rounded-lg roomee-skeleton" />
              </div>
            </div>
          </div>
        ))}
        <span className="sr-only">Loading properties...</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading property listing grid"
      className={`grid grid-cols-1 md:grid-cols-2 gap-3.5 ${className}`}
    >
      {items.map((_, idx) => (
        <div
          key={idx}
          className="bg-white/80 dark:bg-[#101B2D]/75 backdrop-blur-md rounded-2xl p-3.5 border border-slate-200/80 dark:border-white/10 flex flex-col gap-3 shadow-xs"
        >
          <div className="flex gap-3">
            <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 roomee-skeleton">
              <div className="absolute top-1.5 left-1.5 h-4 w-10 rounded bg-white/60 dark:bg-slate-900/50" />
              <div className="absolute bottom-1.5 left-1.5 h-3.5 w-11 rounded bg-white/60 dark:bg-slate-900/50" />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-5 w-32 rounded-md roomee-skeleton" />
                  <div className="h-5 w-12 rounded-md roomee-skeleton shrink-0" />
                </div>
                <div className="h-4 w-4/5 rounded roomee-skeleton" />
                <div className="h-3 w-3/5 rounded roomee-skeleton" />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <div className="h-3 w-20 rounded roomee-skeleton" />
                <div className="h-3 w-16 rounded roomee-skeleton" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="h-[38px] w-28 rounded-xl roomee-skeleton" />
            <div className="h-[38px] w-24 rounded-xl roomee-skeleton" />
            <div className="h-[38px] w-20 rounded-xl roomee-skeleton" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading properties...</span>
    </div>
  );
};

interface RecommendationCarouselSkeletonProps {
  count?: number;
  className?: string;
}

export const RecommendationCarouselSkeleton: React.FC<RecommendationCarouselSkeletonProps> = ({
  count = 3,
  className = '',
}) => {
  const items = Array.from({ length: count });

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading personalized recommendations"
      className={`space-y-3 pt-2 ${className}`}
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl roomee-skeleton" />
          <div className="h-4 w-40 rounded-md roomee-skeleton" />
        </div>
        <div className="h-7 w-24 rounded-xl roomee-skeleton" />
      </div>

      <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 pt-1 -mx-4 px-4">
        {items.map((_, idx) => (
          <div
            key={idx}
            className="w-[290px] sm:w-[310px] shrink-0 bg-white/82 dark:bg-[#101B2D]/78 backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-white/10 overflow-hidden flex flex-col justify-between shadow-xs"
          >
            <div>
              <div className="h-36 w-full roomee-skeleton" />
              <div className="p-3.5 space-y-2.5">
                <div className="space-y-1.5">
                  <div className="h-3.5 w-3/4 rounded roomee-skeleton" />
                  <div className="h-3 w-1/2 rounded roomee-skeleton" />
                </div>
                <div className="flex items-baseline justify-between pt-0.5">
                  <div className="h-4 w-24 rounded roomee-skeleton" />
                  <div className="h-3.5 w-20 rounded roomee-skeleton" />
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-1.5">
                  <div className="h-3 w-5/6 rounded roomee-skeleton" />
                  <div className="h-3 w-2/3 rounded roomee-skeleton" />
                </div>
              </div>
            </div>
            <div className="p-3 pt-0 flex gap-2">
              <div className="flex-1 h-9 rounded-xl roomee-skeleton" />
              <div className="w-9 h-9 rounded-xl roomee-skeleton shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface MapPreviewCarouselSkeletonProps {
  count?: number;
}

/**
 * Glassmorphic horizontal card skeleton tray matching the floating map preview carousel.
 */
export const MapPreviewCarouselSkeleton: React.FC<MapPreviewCarouselSkeletonProps> = ({
  count = 3,
}) => {
  const items = Array.from({ length: count });

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading map preview property cards"
      className="space-y-1.5"
    >
      <div className="flex justify-center px-4">
        <div className="h-6 w-28 rounded-full bg-white/85 dark:bg-[#101B2D]/85 backdrop-blur-md border border-slate-200/80 dark:border-white/12 shadow-md px-2.5 py-1 flex items-center justify-center">
          <div className="h-2.5 w-20 rounded roomee-skeleton" />
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 py-1 no-scrollbar pointer-events-auto">
        {items.map((_, idx) => (
          <div
            key={idx}
            className="w-[calc(100vw-2.25rem)] max-w-[336px] sm:w-[356px] shrink-0 snap-center bg-white/88 dark:bg-[#101B2D]/88 backdrop-blur-lg rounded-2xl p-2.5 sm:p-3 border border-slate-200/85 dark:border-white/12 shadow-2xl overflow-hidden"
          >
            <div className="flex gap-2.5 sm:gap-3 items-stretch">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl shrink-0 roomee-skeleton" />
              <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="h-4 w-28 rounded roomee-skeleton" />
                  <div className="h-5 w-11 rounded-md roomee-skeleton shrink-0" />
                </div>
                <div className="h-3.5 w-4/5 rounded roomee-skeleton" />
                <div className="h-3 w-3/5 rounded roomee-skeleton" />
                <div className="h-3 w-2/5 rounded roomee-skeleton" />
              </div>
            </div>

            <div className="pt-2 mt-2 border-t border-slate-100 dark:border-white/10 flex items-center gap-1.5">
              <div className="flex-1 min-h-[40px] rounded-xl roomee-skeleton" />
              <div className="min-h-[40px] w-18 rounded-xl roomee-skeleton shrink-0" />
              <div className="min-h-[40px] w-10 rounded-xl roomee-skeleton shrink-0" />
              <div className="min-h-[40px] w-10 rounded-xl roomee-skeleton shrink-0" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading map property previews...</span>
    </div>
  );
};

interface SearchMapSkeletonProps {
  mode?: 'initial' | 'refresh';
  label?: string;
  className?: string;
}

const SKELETON_CLUSTERS = [
  { top: '26%', left: '24%', width: 'w-28' },
  { top: '42%', left: '62%', width: 'w-24' },
  { top: '57%', left: '34%', width: 'w-28' },
];

const SKELETON_PINS = [
  { top: '21%', left: '54%' },
  { top: '34%', left: '38%' },
  { top: '49%', left: '76%' },
  { top: '61%', left: '56%' },
  { top: '31%', left: '72%' },
];

/**
 * Interactive Search Map skeleton screen:
 * - 'initial': Full cartographic placeholder + HUD skeletons + cluster/pin placeholders while SDK/tiles/initial listings load.
 * - 'refresh': Non-destructive translucent overlay over the live map when "Search this area" or filter fetches run.
 */
export const SearchMapSkeleton: React.FC<SearchMapSkeletonProps> = ({
  mode = 'initial',
  label,
  className = '',
}) => {
  const statusText =
    label ||
    (mode === 'refresh'
      ? 'Updating map listings...'
      : 'Loading map & nearby listings...');

  if (mode === 'refresh') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        className={`absolute inset-0 z-[25] pointer-events-none select-none overflow-hidden ${className}`}
      >
        <div className="absolute inset-0 bg-slate-100/30 dark:bg-slate-950/35 backdrop-blur-[1.5px] transition-opacity" />

        {/* Subtle status pill below top-left HUD on mobile, centered top on desktop */}
        <div className="absolute top-[116px] sm:top-3 left-1/2 -translate-x-1/2 bg-white/90 dark:bg-[#101B2D]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/12 rounded-full px-3.5 py-1.5 shadow-lg flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E] dark:bg-teal-400" />
          <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            {statusText}
          </span>
        </div>

        {/* Ghost cluster & pin placeholders over the map area */}
        {SKELETON_CLUSTERS.map((pos, idx) => (
          <div
            key={`cluster-refresh-${idx}`}
            style={{ top: pos.top, left: pos.left }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-white/90 dark:bg-[#101B2D]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/12 shadow-lg"
          >
            <div className="w-6 h-6 rounded-full roomee-skeleton shrink-0" />
            <div className="space-y-1">
              <div className="h-2.5 w-16 rounded roomee-skeleton" />
              <div className="h-2 w-12 rounded roomee-skeleton" />
            </div>
          </div>
        ))}

        {SKELETON_PINS.map((pos, idx) => (
          <div
            key={`pin-refresh-${idx}`}
            style={{ top: pos.top, left: pos.left }}
            className="hidden sm:flex absolute -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-[#101B2D]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/12 shadow-md"
          >
            <div className="w-2 h-2 rounded-full roomee-skeleton" />
            <div className="h-2.5 w-11 rounded roomee-skeleton" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`absolute inset-0 z-[25] bg-slate-100 dark:bg-[#0B1220] overflow-hidden select-none ${className}`}
    >
      {/* Subtle Cartographic Vector Grid Backdrop (Zero Broken Images) */}
      <svg
        className="absolute inset-0 w-full h-full opacity-55 dark:opacity-35 pointer-events-none"
        viewBox="0 0 1200 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="roomee-map-grid"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 96 0 L 0 0 0 96"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              className="text-slate-200 dark:text-slate-800"
            />
          </pattern>
        </defs>
        <rect width="1200" height="720" fill="url(#roomee-map-grid)" />

        {/* Subtle Park / Greenbelt Zones */}
        <path
          d="M 110 90 Q 250 40 340 160 T 220 290 Z"
          className="fill-emerald-200/35 dark:fill-emerald-950/35"
        />
        <path
          d="M 790 420 Q 940 370 1050 490 T 860 610 Z"
          className="fill-teal-200/30 dark:fill-teal-950/30"
        />

        {/* Arterial Road Skeletons */}
        <path
          d="M -40 230 C 260 190, 560 320, 1240 210"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          className="text-white/90 dark:text-slate-800/90"
        />
        <path
          d="M 290 -30 C 330 220, 480 420, 540 760"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="text-white/90 dark:text-slate-800/90"
        />
        <path
          d="M 880 -20 C 780 230, 740 460, 620 750"
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          className="text-white/80 dark:text-slate-800/80"
        />
        <circle
          cx="415"
          cy="255"
          r="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          className="text-white/90 dark:text-slate-800/90"
        />
      </svg>

      {/* Top-Left Unified Floating Map Layers Dock Skeleton */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
        <div className="bg-white/88 dark:bg-[#0F172A]/88 backdrop-blur-xl rounded-2xl border border-slate-200/80 dark:border-white/12 shadow-lg p-1 flex items-center gap-1">
          <div className="h-8 w-24 rounded-xl roomee-skeleton" />
          <div className="h-8 w-20 rounded-xl roomee-skeleton" />
          <div className="h-8 w-20 rounded-xl roomee-skeleton" />
        </div>
      </div>

      {/* Top-Right Map Control Rail Skeleton */}
      <div className="absolute top-3 right-3 flex flex-col rounded-2xl bg-white/88 dark:bg-[#0F172A]/88 backdrop-blur-xl border border-slate-200/80 dark:border-white/12 shadow-lg divide-y divide-slate-200/60 dark:divide-white/10 overflow-hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="w-10 h-10 p-2.5">
            <div className="w-full h-full rounded-md roomee-skeleton" />
          </div>
        ))}
      </div>

      {/* Top-Center Loading Status Pill */}
      <div className="absolute top-[60px] md:top-3.5 left-1/2 -translate-x-1/2 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/12 rounded-full px-3.5 py-1.5 shadow-lg flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[#0F766E] dark:bg-teal-400 shrink-0" />
        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
          {statusText}
        </span>
      </div>

      {/* Cluster & Price Pin Skeleton Placeholders */}
      {SKELETON_CLUSTERS.map((pos, idx) => (
        <div
          key={`cluster-init-${idx}`}
          style={{ top: pos.top, left: pos.left }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/12 shadow-xl"
        >
          <div className="w-6 h-6 rounded-full roomee-skeleton shrink-0" />
          <div className="space-y-1 pr-1">
            <div className="h-2.5 w-14 rounded roomee-skeleton" />
            <div className="h-2 w-10 rounded roomee-skeleton" />
          </div>
        </div>
      ))}

      {SKELETON_PINS.map((pos, idx) => (
        <div
          key={`pin-init-${idx}`}
          style={{ top: pos.top, left: pos.left }}
          className="hidden sm:flex absolute -translate-x-1/2 -translate-y-1/2 flex-col items-center"
        >
          <div className="flex items-center px-3 py-1.5 rounded-full bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/12 shadow-lg">
            <div className="h-3 w-14 rounded roomee-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
};
