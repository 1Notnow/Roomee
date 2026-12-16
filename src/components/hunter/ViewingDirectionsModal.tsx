import React from 'react';
import { MapPin, Navigation, Compass, Clock, Footprints, Car, Phone, X, ExternalLink, CheckCircle2 } from 'lucide-react';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';

interface ViewingDirectionsModalProps {
  viewing: ViewingRequestRecord;
  onClose: () => void;
  onStartLiveNavigation?: () => void;
}

export const ViewingDirectionsModal: React.FC<ViewingDirectionsModalProps> = ({
  viewing,
  onClose,
  onStartLiveNavigation,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Navigation className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Directions to Viewing</h3>
              <p className="text-[11px] text-slate-400 font-mono">
                {viewing.scheduledTime || 'TODAY • 4:00 PM'} · {viewing.propertyTitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Destination Badge */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold text-sky-600 uppercase tracking-wider">
                Destination Property
              </span>
              <h4 className="text-sm font-bold text-slate-900">{viewing.propertyTitle} ({viewing.propertyType})</h4>
              <p className="text-xs text-slate-600 mt-0.5">{viewing.propertyAddress}</p>
              <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500 font-mono">
                <span className="flex items-center gap-1 font-semibold text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  ~{viewing.approxTravelTimeMins || 4} mins
                </span>
                <span>•</span>
                <span>{viewing.distanceKm || 0.6} km from your radar</span>
              </div>
            </div>
          </div>

          {/* Interactive Route Preview Card */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 h-44 shadow-inner">
            {/* Simulated Satellite/Map Vector Graphic */}
            <div className="absolute inset-0 bg-linear-to-br from-slate-200 via-slate-100 to-emerald-50">
              {/* Roads graphic */}
              <svg className="w-full h-full opacity-60" viewBox="0 0 400 200">
                <path d="M 20 180 Q 150 150 200 100 T 380 40" fill="none" stroke="#94a3b8" strokeWidth="14" strokeLinecap="round" />
                <path d="M 20 180 Q 150 150 200 100 T 380 40" fill="none" stroke="#10b981" strokeWidth="5" strokeDasharray="6 4" />
                <path d="M 120 20 L 120 180" fill="none" stroke="#cbd5e1" strokeWidth="8" />
                <path d="M 280 20 L 280 180" fill="none" stroke="#cbd5e1" strokeWidth="8" />
              </svg>
            </div>

            {/* Current Position Marker */}
            <div className="absolute bottom-5 left-10 flex items-center gap-1.5 bg-slate-900 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-lg border border-white/20 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              <span>You are here</span>
            </div>

            {/* Destination Pin */}
            <div className="absolute top-6 right-12 flex flex-col items-center">
              <div className="px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-bold rounded-lg shadow-md mb-1 flex items-center gap-1">
                <span>{viewing.propertyTitle}</span>
              </div>
              <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg border-2 border-white ring-2 ring-emerald-500/50">
                <MapPin className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* ETA Overlay */}
            <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-xl border border-slate-200 text-[10px] font-bold text-slate-800 shadow-sm flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5 text-emerald-600" />
              <span>Walk: 4 mins (350m)</span>
            </div>
          </div>

          {/* Turn-by-Turn Steps */}
          <div className="space-y-2">
            <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Step-by-Step Navigation
            </h5>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                <span className="text-slate-700">Walk along Ngara Ring Road towards Stima Sacco building (200m).</span>
              </div>

              <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                <span className="text-slate-700">Turn right at the blue gate opposite QuickMart store.</span>
              </div>

              <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                <span className="text-slate-700 font-semibold">Host {viewing.hostName || 'James K.'} will meet you at the lobby security checkpoint.</span>
              </div>
            </div>
          </div>

          {/* Host Contact Quick Info */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src={viewing.hostAvatar || 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80'}
                alt={viewing.hostName || 'Host'}
                className="w-9 h-9 rounded-full object-cover border border-slate-300"
              />
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Host</span>
                <h5 className="text-xs font-bold text-slate-900">{viewing.hostName || 'James K.'} ({viewing.hostType || 'Caretaker'})</h5>
                <p className="text-[10px] text-emerald-600 font-medium">On-site & ready for inspection</p>
              </div>
            </div>

            <a
              href={`tel:${viewing.hostPhone || '+254721556789'}`}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call</span>
            </a>
          </div>
        </div>

        {/* Footer CTAs */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
          <button
            onClick={() => {
              if (onStartLiveNavigation) onStartLiveNavigation();
              onClose();
            }}
            className="flex-1 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
          >
            <Navigation className="w-4 h-4 text-emerald-400" />
            <span>START TURN-BY-TURN ROUTE</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
