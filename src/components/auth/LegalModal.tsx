import React from 'react';
import { X, ShieldCheck, FileText, ExternalLink } from 'lucide-react';
import { useCmsContent } from '../../context/CmsContentContext.tsx';
import type { LegalDocumentConfig } from '../../types/cms.ts';

interface LegalModalProps {
  type: 'terms' | 'privacy';
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ type, onClose }) => {
  const { cms, openPublicPage } = useCmsContent();
  const doc = type === 'terms' ? cms.terms : cms.privacy;
  const activeDoc = doc.enabled ? (doc as LegalDocumentConfig) : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-[#172033] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            {type === 'terms' ? (
              <FileText className="w-5 h-5 text-slate-900 dark:text-teal-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {activeDoc
                  ? activeDoc.title
                  : type === 'terms'
                  ? 'Terms & Conditions'
                  : 'Privacy Policy'}
              </h3>
              {activeDoc && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeDoc.version} · Effective {activeDoc.effectiveDate}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                openPublicPage(type);
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#0F766E] dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
              title="Open full page view"
            >
              <span>Full Page</span>
              <ExternalLink className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Legal Text Scroll Area */}
        <div className="overflow-y-auto py-4 space-y-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed no-scrollbar">
          {!activeDoc ? (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 text-center space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-white">
                Document Temporarily Disabled
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                This legal document is currently disabled by the platform administrator.
              </p>
            </div>
          ) : (
            <>
              {activeDoc.introText && (
                <p className="text-slate-700 dark:text-slate-200 pb-2 border-b border-slate-100 dark:border-slate-800">
                  {activeDoc.introText}
                </p>
              )}

              {activeDoc.sections.map((section) => (
                <div key={section.id}>
                  <h4 className="font-bold text-slate-900 dark:text-white mb-1">
                    {section.title}
                  </h4>
                  <p className="whitespace-pre-line">{section.body}</p>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Footer Button */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
};
