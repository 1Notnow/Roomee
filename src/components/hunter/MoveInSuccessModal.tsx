import React, { useState, useEffect } from 'react';
import { Property } from '../../types/index.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { 
  Key, 
  CheckCircle2, 
  Sparkles, 
  FileText, 
  QrCode, 
  ShieldCheck, 
  Lock, 
  Unlock, 
  Share2, 
  ArrowRight 
} from 'lucide-react';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate } from '../../utils/receiptPdfGenerator.ts';

interface MoveInSuccessModalProps {
  property: Property;
  transactionId: string;
  amount: number;
  onFinish: () => void;
}

export const MoveInSuccessModal: React.FC<MoveInSuccessModalProps> = ({
  property,
  transactionId,
  amount,
  onFinish,
}) => {
  const [doorUnlocked, setDoorUnlocked] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Automatically update unit availability to OCCUPIED with complete audit history
  useEffect(() => {
    LandlordDb.completeReservation(property.id, {
      hunterName: 'Maya Wanjiku',
      reservationCode: transactionId,
      isMoveIn: true,
    });
  }, [property.id, transactionId]);

  const handleSimulateUnlock = () => {
    setDoorUnlocked(true);
    setTimeout(() => {
      setDoorUnlocked(false);
    }, 4000);
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(property.lockPasscode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex flex-col justify-end sm:justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-slide-up">
        {/* Confetti & Success Banner */}
        <div className="bg-gradient-to-b from-emerald-500 to-emerald-600 p-6 text-white text-center relative overflow-hidden">
          <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-md mx-auto flex items-center justify-center mb-3">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-100">
            Lease Reserved & Keys Issued
          </span>
          <h2 className="text-xl font-bold mt-1">
            Welcome to {property.title}!
          </h2>
          <p className="text-xs text-emerald-50 mt-1 max-w-xs mx-auto">
            Your 24-hr exclusive hold is confirmed. Your digital smart key is now active.
          </p>
        </div>

        {/* Scrollable Key Fob & Access Details */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 no-scrollbar">
          {/* Interactive Digital Key Fob Box */}
          <div className="p-4 bg-slate-900 text-white rounded-3xl shadow-xl flex flex-col items-center text-center relative overflow-hidden">
            <div className="absolute top-3 left-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              SMART ACCESS FOB
            </div>
            <div className="absolute top-3 right-4 text-[10px] font-mono text-emerald-400">
              ● ACTIVE
            </div>

            {/* Big Unlock Button */}
            <button
              onClick={handleSimulateUnlock}
              className={`mt-6 w-24 h-24 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-300 active:scale-95 shadow-lg cursor-pointer ${
                doorUnlocked
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-sky-400 bg-slate-800 hover:bg-slate-700 text-sky-400'
              }`}
            >
              {doorUnlocked ? (
                <>
                  <Unlock className="w-8 h-8 animate-bounce" />
                  <span className="text-[10px] font-bold mt-1 uppercase tracking-wider text-emerald-300">
                    Unlocked
                  </span>
                </>
              ) : (
                <>
                  <Key className="w-8 h-8" />
                  <span className="text-[9px] font-bold mt-1 uppercase tracking-wider">
                    Tap Unlock
                  </span>
                </>
              )}
            </button>

            <p className="mt-3 text-xs text-slate-300">
              {doorUnlocked
                ? 'Signal sent: Smart lock disengaged for 30s'
                : 'Hold phone near door reader to unlock via Bluetooth/NFC'}
            </p>

            {/* Backup Keypad Passcode */}
            <div className="mt-4 pt-3 border-t border-slate-800 w-full flex items-center justify-between text-xs">
              <span className="text-slate-400">Keypad Passcode:</span>
              <button
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 font-mono text-sm font-bold text-white bg-slate-800 px-3 py-1 rounded-xl hover:bg-slate-700"
              >
                <span>{property.lockPasscode}</span>
                <span className="text-[10px] text-sky-400">{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Unit & Host Details */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
            <div>
              <div className="font-bold text-slate-900">{property.unitNumber} · {property.address}</div>
              <div className="text-slate-500 mt-0.5">Host: {property.caretaker.name}</div>
            </div>
            <button
              onClick={() => setShowQr(!showQr)}
              className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 flex items-center gap-1 text-slate-700 font-semibold"
            >
              <QrCode className="w-4 h-4 text-slate-900" />
              <span>Gate QR</span>
            </button>
          </div>

          {showQr && (
            <div className="p-4 bg-white border border-slate-200 rounded-2xl flex flex-col items-center text-center animate-fade-in">
              <div className="w-32 h-32 bg-slate-100 rounded-xl p-2 flex items-center justify-center border">
                {/* SVG QR Code representation */}
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <rect width="100" height="100" fill="white" />
                  <rect x="10" y="10" width="30" height="30" fill="black" />
                  <rect x="15" y="15" width="20" height="20" fill="white" />
                  <rect x="20" y="20" width="10" height="10" fill="black" />
                  
                  <rect x="60" y="10" width="30" height="30" fill="black" />
                  <rect x="65" y="15" width="20" height="20" fill="white" />
                  <rect x="70" y="20" width="10" height="10" fill="black" />

                  <rect x="10" y="60" width="30" height="30" fill="black" />
                  <rect x="15" y="65" width="20" height="20" fill="white" />
                  <rect x="20" y="70" width="10" height="10" fill="black" />

                  <circle cx="50" cy="50" r="8" fill="black" />
                  <rect x="55" y="60" width="15" height="15" fill="black" />
                  <rect x="75" y="75" width="15" height="15" fill="black" />
                </svg>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Scan at building concierge or parking barrier
              </p>
            </div>
          )}

          {/* Receipt & Legal Summary */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3 text-xs">
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex justify-between gap-2 text-slate-600">
                <span>Receipt Ref:</span>
                <span className="font-mono text-slate-900 font-semibold truncate">{transactionId}</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-600">
                <span>Escrow Hold:</span>
                <span className="font-mono text-slate-900 font-bold whitespace-nowrap">KSh {amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-600">
                <span>Digital Lease:</span>
                <span className="text-sky-600 font-semibold flex items-center gap-1 cursor-pointer">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>Standard RME Agreement</span>
                </span>
              </div>
            </div>
            <OfficialPaidStamp
              status="PAID"
              dateText={formatStampDate(new Date().toISOString())}
              serial={transactionId}
              size="sm"
            />
          </div>

          <ReceiptQrBadge
            compact
            identifier={transactionId}
            label="Scan QR to Verify Escrow Payment"
          />
        </div>

        {/* Bottom Finish Button */}
        <div className="p-4 bg-white border-t border-slate-200">
          <button
            onClick={onFinish}
            className="w-full h-13 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-slate-900/15 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>Return to Map & Active Leases</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
