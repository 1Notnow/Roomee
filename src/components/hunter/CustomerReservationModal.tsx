import React, { useState } from 'react';
import { 
  Check, 
  CheckCircle2, 
  Download, 
  MessageSquare, 
  MapPin, 
  ShieldCheck, 
  X, 
  FileText, 
  Phone,
  Home,
  Clock,
  Sparkles
} from 'lucide-react';
import { CustomerReservationRecord } from '../../data/reservationClientDb.ts';
import { notificationService } from '../../services/notificationService.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate } from '../../utils/receiptPdfGenerator.ts';

interface CustomerReservationModalProps {
  reservation: CustomerReservationRecord;
  onClose: () => void;
  onMessageLandlord?: () => void;
}

export const CustomerReservationModal: React.FC<CustomerReservationModalProps> = ({
  reservation,
  onClose,
  onMessageLandlord,
}) => {
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const handleDownloadReceipt = () => {
    void notificationService.downloadReceipt({
      reservationId: reservation.id,
      providerReference: reservation.providerReference,
      propertyTitle: reservation.propertyTitle,
      unitNumber: reservation.unitId,
      address: reservation.propertyAddress,
      monthlyRent: reservation.rentMonthly,
      reservationFee: reservation.paymentAmount,
      securityDeposit: reservation.rentMonthly,
      paymentMethod: reservation.paymentMethod,
      payerName: 'Maya Wanjiku',
      payerPhone: reservation.paymentPhone,
      landlordName: reservation.hostName,
      paidAt: reservation.confirmedAt,
      status: 'CONFIRMED',
    });
    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                  RESERVED ✓
                </span>
                <span className="text-[11px] font-mono text-slate-300">
                  {reservation.id}
                </span>
              </div>
              <h3 className="text-sm font-bold">Reservation Details</h3>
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
          {/* Confirmed Banner */}
          <div className="p-4 bg-linear-to-r from-emerald-500/10 via-emerald-500/5 to-transparent rounded-2xl border border-emerald-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-emerald-800 uppercase">
                  Exclusivity Locked
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <p className="text-xs text-slate-700 mt-0.5">
                Your reservation hold is confirmed on the server. Double booking is strictly prevented.
              </p>
            </div>
          </div>

          {/* Property Card */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex gap-3">
            <img
              src={reservation.propertyImage}
              alt={reservation.propertyTitle}
              className="w-20 h-20 rounded-xl object-cover shrink-0 border border-slate-200"
            />
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Reserved Unit
              </span>
              <h4 className="text-sm font-bold text-slate-900 truncate">
                {reservation.propertyTitle}
              </h4>
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{reservation.propertyAddress}</span>
              </p>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200 text-xs">
                <span className="font-bold text-slate-900 font-mono">
                  KSh {reservation.rentMonthly.toLocaleString()}/month
                </span>
                <span className="text-[10px] text-emerald-700 bg-emerald-100 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                  {reservation.status} ✓
                </span>
              </div>
            </div>
          </div>

          {/* Payment Details Card */}
          <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
              <span className="font-bold text-slate-800">Reservation Payment</span>
              <span className="text-emerald-700 font-bold font-mono flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>KSh {reservation.paymentAmount.toLocaleString()} Paid</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 flex-1 min-w-0">
                <div>
                  <span className="text-slate-400 block text-[10px]">Payment Method</span>
                  <strong className="text-slate-900">{reservation.paymentMethod}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Reference</span>
                  <strong className="text-slate-900 font-mono truncate block">{reservation.providerReference}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Phone Number</span>
                  <span className="text-slate-800 font-mono">{reservation.paymentPhone}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Host / Landlord</span>
                  <span className="text-slate-800 font-semibold">{reservation.hostName}</span>
                </div>
              </div>
              <OfficialPaidStamp
                status="PAID"
                dateText={formatStampDate(reservation.confirmedAt || new Date().toISOString())}
                serial={reservation.id}
                size="sm"
              />
            </div>

            <ReceiptQrBadge
              compact
              identifier={reservation.providerReference || reservation.id}
              label="Scan QR to Verify Reservation Payment"
              className="mt-2"
            />
          </div>

          {/* Next Steps (Exact User Specs) */}
          <div className="space-y-2">
            <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Next Steps</span>
            </h5>

            <div className="space-y-2 text-xs">
              {[
                '1. Complete required tenant information.',
                '2. Review tenancy requirements.',
                '3. Complete remaining agreed payments.',
                '4. Sign agreement when applicable.',
                '5. Arrange move-in.',
              ].map((step, idx) => (
                <div
                  key={idx}
                  className="p-2.5 bg-slate-50 hover:bg-slate-100/80 transition-colors rounded-xl border border-slate-200 flex items-center gap-2.5"
                >
                  <div className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </div>
                  <span className="text-slate-700 font-medium">{step.replace(/^\d+\.\s*/, '')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-slate-50 border-t border-slate-200 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadReceipt}
              className="flex-1 min-w-0 py-2.5 px-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{downloadSuccess ? 'DOWNLOADED ✓' : 'RECEIPT'}</span>
            </button>

            <button
              onClick={() => {
                if (onMessageLandlord) onMessageLandlord();
              }}
              className="flex-1 min-w-0 py-2.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">MESSAGE LANDLORD</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="w-full py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-200 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
