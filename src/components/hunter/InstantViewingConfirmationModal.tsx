import React, { useState } from 'react';
import { Property } from '../../types/index.ts';
import { CURRENT_HUNTER } from '../../data/mockData.ts';
import { ViewingRequestDb, ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { 
  X, 
  MapPin, 
  Clock, 
  Navigation, 
  Check, 
  ShieldCheck, 
  Zap, 
  Calendar, 
  UserCheck, 
  Building2, 
  Briefcase, 
  Home, 
  Lock, 
  AlertCircle,
  ArrowRight
} from 'lucide-react';

interface InstantViewingConfirmationModalProps {
  property: Property;
  onClose: () => void;
  onConfirmed: (requestRecord: ViewingRequestRecord) => void;
  onScheduleInstead: () => void;
}

export const InstantViewingConfirmationModal: React.FC<InstantViewingConfirmationModalProps> = ({
  property,
  onClose,
  onConfirmed,
  onScheduleInstead,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Formatted details
  const propertyType = property.propertyType || (property.bedrooms === 0 ? 'Studio Bedsitter' : `${property.bedrooms} Bedroom Apartment`);
  const distanceKmFormatted = property.distanceKm
    ? `${property.distanceKm} km away`
    : `${(property.distanceMiles * 1.6).toFixed(1)} km away`;
  const travelTimeMins = property.distanceMins || 3;

  // Viewing fee clearly stated before confirmation
  const viewingFeeKSh = 100;

  // Possible authorized host types
  const hostTypes = [
    { title: 'Landlord', icon: Home, desc: 'Direct property owner with pre-verified land title' },
    { title: 'Caretaker', icon: UserCheck, desc: 'Licensed resident building host on-site' },
    { title: 'Agent', icon: Briefcase, desc: 'Accredited estate agent with digital credentials' },
    { title: 'Property Manager', icon: Building2, desc: 'Authorized building management representative' },
  ];

  const handleRequestViewingNow = () => {
    setIsSubmitting(true);

    // Create a real viewing_request database record with status 'SEARCHING'
    const newRecord = ViewingRequestDb.create({
      property,
      viewingFee: viewingFeeKSh,
      hostType: 'Caretaker',
      user: {
        id: CURRENT_HUNTER.id,
        name: CURRENT_HUNTER.name,
        phone: CURRENT_HUNTER.phone,
      },
    });

    // Provide brief realistic feedback and navigate to Host Matching
    setTimeout(() => {
      setIsSubmitting(false);
      onConfirmed(newRecord);
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] animate-slide-up overflow-hidden">
        {/* Top Handle / Header */}
        <div className="pt-2 px-5 pb-3 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <Zap className="w-4 h-4 fill-current animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Instant Viewing Confirmation
              </h2>
              <span className="text-[10px] text-slate-400 font-medium">
                Step 1 of 2: Dispatch Authorization
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
            title="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-800 no-scrollbar">
          {/* Property Card Snapshot */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-3 flex gap-3.5 shadow-2xs">
            <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-slate-200">
              <img
                src={property.images[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                alt={property.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-1 left-1 bg-slate-900/85 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                {distanceKmFormatted}
              </div>
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {propertyType}
                </span>
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {property.title}
                </h3>
                <div className="flex items-baseline gap-1 text-sm font-bold text-slate-900 font-mono mt-0.5">
                  <span>KSh {property.rentMonthly.toLocaleString()}</span>
                  <span className="text-[10px] text-slate-400 font-sans font-normal">/month</span>
                </div>
              </div>

              {/* Status: 🟢 Available for viewing now */}
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-200 px-2 py-0.5 rounded-full w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                <span>Available for viewing now</span>
              </div>
            </div>
          </div>

          {/* Metrics Grid: Estimated Distance, Approximate Travel Time, Viewing Availability */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
              <Navigation className="w-4 h-4 text-sky-600 mx-auto mb-1 rotate-45" />
              <span className="text-[10px] text-slate-400 block font-medium">Distance</span>
              <span className="text-xs font-bold text-slate-900">{distanceKmFormatted}</span>
            </div>

            <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
              <Clock className="w-4 h-4 text-amber-500 mx-auto mb-1" />
              <span className="text-[10px] text-slate-400 block font-medium">Travel Time</span>
              <span className="text-xs font-bold text-slate-900">~{travelTimeMins} mins</span>
            </div>

            <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
              <Zap className="w-4 h-4 text-emerald-600 mx-auto mb-1 fill-current" />
              <span className="text-[10px] text-slate-400 block font-medium">Availability</span>
              <span className="text-xs font-bold text-emerald-700">Immediate</span>
            </div>
          </div>

          {/* Explanation Box */}
          <div className="p-3.5 bg-sky-50/70 border border-sky-200 rounded-2xl space-y-2">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Authorized Verification Guarantee
                </h4>
                <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                  &ldquo;Roomee will connect you with an available verified person authorized to show this property.&rdquo;
                </p>
              </div>
            </div>

            {/* Possible Host Types */}
            <div className="pt-2 border-t border-sky-100">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                Possible Authorized Host Types:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {hostTypes.map((ht) => {
                  const Icon = ht.icon;
                  return (
                    <div
                      key={ht.title}
                      className="p-2 rounded-xl bg-white border border-sky-100 flex items-center gap-2"
                    >
                      <div className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 block truncate">
                          {ht.title}
                        </span>
                        <span className="text-[9px] text-slate-400 block truncate">
                          Verified ID
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Display Applicable Viewing Fee BEFORE Confirmation */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-900 text-xs">Viewing fee</span>
                <span className="text-[10px] text-slate-400">(Payable upon escort)</span>
              </div>
              <span className="font-mono font-bold text-sm text-slate-900">
                KSh {viewingFeeKSh}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[10px] text-slate-500 bg-white p-2 rounded-xl border border-slate-100">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 stroke-[3]" />
              <span>
                <strong>Zero hidden charges later.</strong> 100% money-back guarantee if host fails to arrive within 15 minutes.
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons Area */}
        <div className="p-4 border-t border-slate-100 bg-white shrink-0 space-y-2">
          {/* Primary CTA: REQUEST VIEWING NOW */}
          <button
            onClick={handleRequestViewingNow}
            disabled={isSubmitting}
            className="w-full h-14 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 hover:from-slate-900 hover:to-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xl shadow-slate-900/20 ring-2 ring-sky-400/40 active:scale-95 transition-all cursor-pointer relative overflow-hidden group"
          >
            <div className="w-7 h-7 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md shrink-0">
              <Zap className="w-4 h-4 fill-current animate-pulse" />
            </div>

            <span className="text-sm font-bold tracking-tight">
              {isSubmitting ? 'CREATING VIEWING REQUEST...' : 'REQUEST VIEWING NOW'}
            </span>
            <ArrowRight className="w-4 h-4 text-sky-400 ml-1" />
          </button>

          {/* Secondary CTA: Schedule Instead */}
          <button
            onClick={onScheduleInstead}
            className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span>Schedule Instead</span>
          </button>
        </div>
      </div>
    </div>
  );
};
