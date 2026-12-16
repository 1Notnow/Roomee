import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  MessageCircle,
  Send,
  MessageSquare,
  Mail,
  Share2,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  copyTextToClipboard,
  getMessagingShareLinks,
} from '../../utils/propertyShare.ts';

interface SharePropertyModalProps {
  property: Property;
  onClose: () => void;
  onCopied?: () => void;
}

export const SharePropertyModal: React.FC<SharePropertyModalProps> = ({
  property,
  onClose,
  onCopied,
}) => {
  const { payload, whatsappUrl, telegramUrl, smsUrl, emailUrl } =
    getMessagingShareLinks(property);
  const [copied, setCopied] = useState(false);

  const displayRate =
    property.mode === 'bnb'
      ? property.nightlyRate || property.rentMonthly
      : property.rentMonthly;

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(payload.url);
    if (ok) {
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share property listing"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl border-t sm:border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-slide-up"
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Share {property.mode === 'bnb' ? 'BNB Stay' : 'Property'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Property Preview Summary */}
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-slate-700/80">
            <img
              src={property.images[0]}
              alt={property.title}
              className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {property.title}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {property.neighborhood}, {property.city}
              </p>
              <p className="text-xs font-extrabold text-[#0F766E] dark:text-teal-300 tabular-nums mt-0.5">
                KSh {displayRate.toLocaleString()}
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {property.mode === 'bnb' ? ' /night' : ' /month'}
                </span>
              </p>
            </div>
          </div>

          {/* Direct Messaging Channels */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              Send via messaging app
            </span>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>WhatsApp</span>
              </a>

              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Telegram</span>
              </a>

              <a
                href={smsUrl}
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                <span>SMS / Messages</span>
              </a>

              <a
                href={emailUrl}
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <span>Email</span>
              </a>
            </div>
          </div>

          {/* Copy Direct Property URL */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              Direct listing link
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={payload.url}
                aria-label="Shareable listing URL"
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
