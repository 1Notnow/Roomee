import React from 'react';
import { Check, Clock } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';

export interface TimelineStep {
  id: string;
  label: string;
  description?: string;
  time?: string;
}

interface ViewingTimelineProps {
  steps: TimelineStep[];
  currentStepIndex: number;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}

export const ViewingTimeline: React.FC<ViewingTimelineProps> = ({
  steps,
  currentStepIndex,
  className = '',
  orientation = 'vertical',
}) => {
  const { isDark } = useTheme();

  if (orientation === 'horizontal') {
    return (
      <div className={`w-full py-2 ${className}`}>
        <div className="flex items-center justify-between relative">
          {/* Progress bar background line */}
          <div className="absolute top-3 left-4 right-4 h-0.5 bg-slate-200 dark:bg-slate-700 -z-0" />
          {/* Active progress fill */}
          <div
            className="absolute top-3 left-4 h-0.5 bg-teal-600 transition-all duration-300 -z-0"
            style={{
              width: `${(currentStepIndex / Math.max(1, steps.length - 1)) * 100}%`,
            }}
          />

          {steps.map((step, idx) => {
            const isCompleted = idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            return (
              <div key={step.id} className="relative z-10 flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-200 ${
                    isCompleted
                      ? 'bg-[#0F766E] text-white'
                      : isCurrent
                      ? 'bg-[#14B8A6] text-white ring-4 ring-teal-500/25 shadow-sm'
                      : isDark
                      ? 'bg-[#101B2D]/85 text-slate-400 border border-white/15'
                      : 'bg-white/85 text-slate-400 border border-slate-300/80'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                </div>
                <span
                  className={`text-[10px] mt-1 font-medium text-center truncate max-w-[65px] ${
                    isCurrent
                      ? 'text-teal-700 dark:text-teal-400 font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {steps.map((step, idx) => {
        const isCompleted = idx < currentStepIndex;
        const isCurrent = idx === currentStepIndex;
        const isLast = idx === steps.length - 1;

        return (
          <div key={step.id} className="relative flex items-start gap-3">
            {/* Connecting Line */}
            {!isLast && (
              <div
                className={`absolute left-3.5 top-7 bottom-0 w-0.5 -ml-[1px] ${
                  isCompleted ? 'bg-[#0F766E]' : 'bg-slate-200/80 dark:bg-white/10'
                }`}
              />
            )}

            {/* Step Icon */}
            <div
              className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-all ${
                isCompleted
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : isCurrent
                  ? 'bg-[#14B8A6] text-white ring-4 ring-teal-500/25 shadow-sm'
                  : isDark
                  ? 'bg-[#101B2D]/85 text-slate-400 border border-white/15'
                  : 'bg-white/85 text-slate-400 border border-slate-300/80'
              }`}
            >
              {isCompleted ? (
                <Check className="w-3.5 h-3.5" />
              ) : isCurrent ? (
                <Clock className="w-3.5 h-3.5" />
              ) : (
                idx + 1
              )}
            </div>

            {/* Step Details */}
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    isCurrent
                      ? 'text-teal-700 dark:text-teal-400'
                      : isCompleted
                      ? isDark ? 'text-slate-200' : 'text-slate-800'
                      : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
                {step.time && (
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {step.time}
                  </span>
                )}
              </div>
              {step.description && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {step.description}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
