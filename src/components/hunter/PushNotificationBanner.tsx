import React, { useState, useEffect } from 'react';
import { notificationService, PushBanner } from '../../services/notificationService.ts';
import { Bell, CheckCircle2, ShieldCheck, X, ArrowRight, Eye } from 'lucide-react';

interface PushNotificationBannerProps {
  onOpenProperty?: (propertyId: string) => void;
}

export const PushNotificationBanner: React.FC<PushNotificationBannerProps> = ({ onOpenProperty }) => {
  const [banner, setBanner] = useState<PushBanner | null>(null);

  useEffect(() => {
    const unsubscribe = notificationService.subscribePushBanner((b) => {
      setBanner(b);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  if (!banner) return null;

  const handleCtaClick = () => {
    if (banner.actionType === 'PAY_RENT' || banner.ctaText?.toLowerCase().includes('pay now')) {
      window.dispatchEvent(
        new CustomEvent('roomee:open-pay-rent', {
          detail: {
            invoiceId: banner.metadata?.invoiceId || 'inv_nov_a4',
            amount: banner.metadata?.amount || 18000,
            dueDate: banner.metadata?.dueDate || '1 November 2026',
            propertyName: banner.metadata?.propertyName || 'Sunrise Apartments',
            unitNumber: banner.metadata?.unitNumber || 'Unit A4',
          },
        })
      );
      if (banner.deepLink) {
        window.location.hash = banner.deepLink;
      }
    } else if (banner.propertyId && onOpenProperty) {
      onOpenProperty(banner.propertyId);
    }
    notificationService.dismissPushBanner();
  };

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-80 w-[92%] max-w-md animate-slide-down pointer-events-auto">
      <div className="bg-slate-900/95 backdrop-blur-md text-white border border-emerald-500/50 rounded-2xl p-3.5 shadow-2xl flex items-start gap-3">
        {/* App Icon */}
        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0 text-emerald-400 mt-0.5 text-base">
          {banner.categoryEmoji || <CheckCircle2 className="w-5 h-5" />}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              {banner.appName || 'ROOMEE'} · {banner.timeText}
            </span>
            <span className="text-[9px] font-mono text-slate-400">Push Alert</span>
          </div>
          <h4 className="text-xs font-bold text-white mt-0.5">
            {banner.title}
          </h4>
          <p className="text-[11px] text-slate-300 mt-0.5 leading-snug line-clamp-2">
            {banner.body}
          </p>

          {/* Primary & Secondary CTAs (View Property & View Now) */}
          <div className="pt-2 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCtaClick}
              className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-95"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{banner.ctaText || 'View Property'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {banner.propertyId && banner.ctaText?.toLowerCase() !== 'pay now' && (
              <button
                type="button"
                onClick={handleCtaClick}
                className="px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-bold rounded-xl cursor-pointer transition-all active:scale-95"
              >
                <span>View Now</span>
              </button>
            )}
          </div>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={() => notificationService.dismissPushBanner()}
          className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
