import React from 'react';
import { X, Smartphone, Mail, Send, Check, ShieldCheck, Copy } from 'lucide-react';
import { RoomeeNotification } from '../../types/notifications.ts';

interface ChannelPreviewModalProps {
  notification: RoomeeNotification;
  channel: 'sms' | 'email';
  onClose: () => void;
}

export const ChannelPreviewModal: React.FC<ChannelPreviewModalProps> = ({
  notification,
  channel,
  onClose,
}) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-60 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
              {channel === 'sms' ? (
                <Smartphone className="w-4 h-4 text-emerald-400" />
              ) : (
                <Mail className="w-4 h-4 text-sky-400" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  {channel === 'sms' ? 'SMS-Ready Payload' : 'Email-Ready Template'}
                </h3>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.2 rounded">
                  Live Dispatch Ready
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                {channel === 'sms' ? 'TalkSasa Bulk SMS API v3 / Multichannel Gateway' : 'Transactional SMTP Delivery'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          
          {/* 1. SMS-Ready View */}
          {channel === 'sms' && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Sender ID:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {notification.smsTemplate?.senderId || 'ROOMEE'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Recipient (Masked):</span>
                  <span className="font-mono text-slate-900">
                    {notification.smsTemplate?.recipientMasked || '+254 7•• ••• 419'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Gateway Routing:</span>
                  <span className="font-semibold text-emerald-700">
                    {notification.smsTemplate?.gateway || 'TalkSasa API v3'}
                  </span>
                </div>
              </div>

              {/* Simulated Mobile SMS Bubble */}
              <div className="border border-slate-200 rounded-3xl p-4 bg-slate-900 text-white shadow-inner relative">
                <div className="text-center mb-3">
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono">
                    Text Message • {notification.smsTemplate?.senderId || 'ROOMEE'}
                  </span>
                </div>

                <div className="bg-emerald-600/90 text-white p-3.5 rounded-2xl rounded-br-xs text-xs leading-relaxed shadow-sm">
                  <p>{notification.smsTemplate?.text || `Roomee Alert: ${notification.message}`}</p>
                </div>

                <div className="flex items-center justify-between mt-3 text-[10px] text-slate-400 font-mono">
                  <span>Characters: {notification.smsTemplate?.characterCount || 110} / 160</span>
                  <span>Segments: {notification.smsTemplate?.segmentCount || 1} SMS</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Compliant with CAK & CBK telecommunication standards.
                </span>
                <button
                  onClick={() => handleCopy(notification.smsTemplate?.text || notification.message)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy SMS'}</span>
                </button>
              </div>
            </div>
          )}

          {/* 2. Email-Ready View */}
          {channel === 'email' && (
            <div className="space-y-4">
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>To:</span>
                  <span className="font-mono text-slate-900">
                    {notification.emailTemplate?.recipient || 'mohammed.k@example.com'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Subject:</span>
                  <span className="font-bold text-slate-900 truncate max-w-xs">
                    {notification.emailTemplate?.subject || notification.title}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>Preview Text:</span>
                  <span className="text-slate-600 truncate max-w-xs">
                    {notification.emailTemplate?.previewText || notification.message}
                  </span>
                </div>
              </div>

              {/* Rendered HTML Email Container */}
              <div className="border border-slate-200 rounded-2xl p-5 bg-white shadow-xs space-y-4 text-xs text-slate-800">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <div className="font-bold text-sm text-slate-900">ROOMEE</div>
                  <span className="text-[10px] text-slate-400 font-mono">Transactional Notice</span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{notification.categoryEmoji}</span>
                    <h4 className="font-bold text-sm text-slate-900">{notification.title}</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {notification.message}
                  </p>
                </div>

                {notification.emailTemplate?.ctaText && (
                  <div className="pt-2">
                    <a
                      href={notification.emailTemplate.ctaUrl || '#'}
                      onClick={(e) => e.preventDefault()}
                      className="inline-block px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-slate-800"
                    >
                      {notification.emailTemplate.ctaText}
                    </a>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 text-[10px] text-slate-400 leading-relaxed">
                  You received this email because of your Roomee notification preferences. 
                  Roomee Real Estate Technologies Ltd · Westlands, Nairobi.
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Responsive HTML compatible with Gmail, Apple Mail, and Outlook.
                </span>
                <button
                  onClick={() => handleCopy(notification.emailTemplate?.subject || notification.title)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied Subject' : 'Copy Subject'}</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Close Preview
          </button>
        </div>

      </div>
    </div>
  );
};
