import React from 'react';
import { X, Phone, MessageCircle, CheckCircle2, ExternalLink } from 'lucide-react';
import { SecureMessagingView } from '../messaging/SecureMessagingView.tsx';
import type { PropertyContextData, UserRoleType } from '../../types/messaging.ts';
import { buildWhatsAppUrl, launchWhatsAppUrl } from '../../utils/whatsappHelper.ts';

interface HostContactModalProps {
  hostUserId?: string;
  hostName: string;
  hostAvatar?: string;
  hostPhone?: string;
  hostRole?: UserRoleType;
  property?: PropertyContextData;
  mode: 'chat' | 'call';
  onClose: () => void;
}

export const HostContactModal: React.FC<HostContactModalProps> = ({
  hostUserId,
  hostName,
  hostAvatar,
  hostPhone,
  hostRole = 'host',
  property,
  mode,
  onClose,
}) => {
  const handleLaunchWhatsApp = () => {
    const url = buildWhatsAppUrl({
      phone: hostPhone,
      recipientName: hostName,
      propertyTitle: property?.title,
      propertyLocation: property?.neighborhood || property?.address,
    });
    launchWhatsAppUrl(url);
  };

  if (mode === 'chat') {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-fade-in select-none">
        <div className="w-full max-w-4xl h-[90vh] bg-white dark:bg-[#0B1220] rounded-3xl overflow-hidden shadow-2xl flex flex-col animate-slide-up border border-slate-200 dark:border-slate-800">
          <SecureMessagingView
            targetUserId={hostUserId}
            targetName={hostName}
            targetRole={hostRole}
            targetPhone={hostPhone}
            targetProperty={property}
            isEmbedded={true}
            onClose={onClose}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-white dark:bg-[#172033] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[85vh] animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-emerald-500">
              <img
                src={
                  hostAvatar ||
                  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80'
                }
                alt={hostName}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border border-white" />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">{hostName}</h3>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <span className="text-[10px] text-slate-400 font-medium">
                Verified Host · Online
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-8 px-6 text-center space-y-4">
          <div className="relative w-20 h-20 mx-auto rounded-full p-1 border-2 border-emerald-500 animate-pulse">
            <img
              src={
                hostAvatar ||
                'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80'
              }
              alt={hostName}
              className="w-full h-full rounded-full object-cover"
            />
          </div>

          <div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Calling {hostName}...
            </h4>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Encrypted in-app audio · Connected via Roomee Shield Proxy
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-[#0B1220] p-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-left text-xs space-y-1">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Masked Phone Relay:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                +254 700 000 000
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Personal SIM Number:</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                Masked In-App
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleLaunchWhatsApp}
              className="px-5 py-3 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-xs shadow-md transition-colors flex items-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Open WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-md transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Phone className="w-4 h-4 rotate-135" />
              <span>End Call</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
