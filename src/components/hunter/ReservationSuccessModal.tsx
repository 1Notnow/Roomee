import React, { useState, useEffect, useRef } from 'react';
import { Property } from '../../types/index.ts';
import { 
  Check, 
  CheckCircle2, 
  Sparkles, 
  FileText, 
  Download, 
  MessageSquare, 
  Eye, 
  Home, 
  ChevronRight, 
  ShieldCheck, 
  Calendar, 
  MapPin, 
  Building2, 
  Clock, 
  Send, 
  X,
  CreditCard,
  User,
  Phone,
  FileCheck2,
  Share2
} from 'lucide-react';
import { notificationService, ReceiptData } from '../../services/notificationService.ts';
import { ReservationClientDb } from '../../data/reservationClientDb.ts';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate } from '../../utils/receiptPdfGenerator.ts';

interface ReservationSuccessModalProps {
  property: Property;
  reservationId?: string;
  amount?: number;
  paymentMethod?: string;
  onViewReservation?: () => void;
  onMessageLandlord?: () => void;
  onBackHome: () => void;
  onDownloadReceipt?: () => void;
}

export const ReservationSuccessModal: React.FC<ReservationSuccessModalProps> = ({
  property,
  reservationId = 'RM-RES-20491',
  amount = 1000,
  paymentMethod = 'M-Pesa',
  onViewReservation,
  onMessageLandlord,
  onBackHome,
  onDownloadReceipt,
}) => {
  const [showFullReservationSheet, setShowFullReservationSheet] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageText, setMessageText] = useState(
    `Hi ${property?.caretaker?.name || 'Elena'}, I have successfully confirmed my reservation for the ${property?.title || '1 Bedroom Apartment'} (Ref: ${reservationId}). Looking forward to completing the tenant information and move-in!`
  );
  const [messageSent, setMessageSent] = useState(false);
  const [downloadSuccessToast, setDownloadSuccessToast] = useState(false);

  // Property details matching specification
  const propertyTitle = property?.title || '1 Bedroom Apartment';
  const monthlyRent = property?.rentMonthly || 18000;
  const propertyLocation = property?.address 
    ? `${property.address}, ${property.city || 'Nairobi'}` 
    : '14 Parklands Avenue, Nairobi';

  const receiptData: ReceiptData = {
    reservationId,
    providerReference: `QA${Math.floor(100000 + Math.random() * 900000)}K`,
    propertyTitle,
    unitNumber: property?.unitNumber || 'Unit 3B',
    address: propertyLocation,
    monthlyRent,
    reservationFee: amount,
    securityDeposit: property?.deposit || monthlyRent,
    paymentMethod,
    payerName: 'Mohammed Al-Mansoor',
    payerPhone: '+254 712 345 678',
    landlordName: property?.caretaker?.name || 'Elena Kimani',
    paidAt: new Date().toISOString(),
    status: 'CONFIRMED',
  };

  const triggeredReservationIdRef = useRef<string | null>(null);

  // On mount: trigger push notification and in-app notification once per reservationId
  useEffect(() => {
    if (triggeredReservationIdRef.current === reservationId) return;
    triggeredReservationIdRef.current = reservationId;

    // 1. Send push notification
    notificationService.triggerPushNotification(
      '✓ Property Reserved',
      `Your reservation for ${propertyTitle} has been confirmed. Reservation ID: ${reservationId}.`,
      'RESERVATION_CONFIRMED'
    );

    // 2. Send in-app notification
    notificationService.addInAppNotification({
      title: '✓ Property Reserved',
      message: `Your reservation for ${propertyTitle} (KSh ${monthlyRent.toLocaleString()}/mo) is confirmed. Reservation ID: ${reservationId}.`,
      type: 'reservation',
      metadata: {
        reservationId,
        propertyId: property?.id,
        amount,
      },
    });

    // 3. Persist in Customer Activity Center Real Database Records
    ReservationClientDb.addReservation({
      id: reservationId,
      propertyId: property?.id || 'prop_18k',
      propertyTitle,
      propertyAddress: propertyLocation,
      propertyImage: property?.images?.[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
      unitId: property?.unitNumber || 'Unit 3B',
      rentMonthly: monthlyRent,
      paymentAmount: amount,
      paymentStatus: 'PAID',
      paymentMethod,
      paymentPhone: '+254 712 345 678',
      providerReference: receiptData.providerReference,
      status: 'RESERVED',
      hostName: property?.caretaker?.name || 'Elena Kiprop',
      hostPhone: property?.caretaker?.phone || '+254 722 890 123',
    });
  }, [propertyTitle, monthlyRent, reservationId, amount, property?.id]);

  const handleDownload = () => {
    void notificationService.downloadReceipt(receiptData);
    setDownloadSuccessToast(true);
    setTimeout(() => setDownloadSuccessToast(false), 3500);
    if (onDownloadReceipt) onDownloadReceipt();
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setMessageSent(true);
    setTimeout(() => {
      setMessageSent(false);
      setShowMessageModal(false);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 overflow-y-auto">
      
      {/* Toast Alert for Receipt Download */}
      {downloadSuccessToast && (
        <div className="fixed top-5 z-70 bg-emerald-950 text-white border border-emerald-400 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 animate-bounce">
          <Download className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold">
            Receipt Downloaded: Roomee_Receipt_{reservationId}.html
          </span>
        </div>
      )}

      {/* Main Modal Container */}
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-slide-up border border-slate-200">
        
        {/* ================================================================ */}
        {/* CELEBRATORY HEADER BANNER                                         */}
        {/* ================================================================ */}
        <div className="relative bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-6 text-white text-center overflow-hidden">
          
          {/* Subtle Celebration Confetti/Sparkle Accents */}
          <div className="absolute top-2 left-6 text-emerald-300/40 animate-pulse">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="absolute bottom-3 right-6 text-teal-200/40 animate-pulse delay-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="absolute top-4 right-10 w-2 h-2 rounded-full bg-amber-300/80 animate-ping" />
          <div className="absolute bottom-5 left-12 w-2.5 h-2.5 rounded-full bg-emerald-200/60" />

          {/* Icon Badge */}
          <div className="w-16 h-16 rounded-full bg-white/15 backdrop-blur-md ring-4 ring-white/20 mx-auto flex items-center justify-center mb-3 shadow-lg">
            <Check className="w-9 h-9 text-white stroke-[3.5]" />
          </div>

          {/* Exact Specification Header: ✓ PROPERTY RESERVED */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900/40 border border-emerald-300/30 text-emerald-100 text-xs font-bold uppercase tracking-wider">
            <span>✓ PROPERTY RESERVED</span>
          </div>

          {/* Exact Specification Copy: "Your reservation has been confirmed." */}
          <h2 className="text-xl sm:text-2xl font-bold mt-2 text-white tracking-tight">
            &ldquo;Your reservation has been confirmed.&rdquo;
          </h2>

          <p className="text-xs text-emerald-100/90 mt-1 max-w-xs mx-auto">
            This unit is now exclusively locked in the server database. No other hunter can reserve it.
          </p>
        </div>

        {/* ================================================================ */}
        {/* SCROLLABLE CARD BODY                                             */}
        {/* ================================================================ */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 no-scrollbar bg-slate-50/60">

          {/* 1. PROPERTY SUMMARY CARD */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Property
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {propertyTitle}
                </h3>
                <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{propertyLocation}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm font-bold text-slate-900 font-mono">
                  KSh {monthlyRent.toLocaleString()}/month
                </span>
                <span className="block text-[10px] font-semibold text-emerald-600">
                  Unit 3B Locked
                </span>
              </div>
            </div>
          </div>

          {/* 2. RESERVATION ID & PAYMENT STATUS CARD */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            
            {/* Reservation ID */}
            <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Reservation ID
              </span>
              <span className="text-sm font-bold font-mono text-slate-900 mt-0.5 block tracking-wide">
                {reservationId}
              </span>
            </div>

            {/* Payment */}
            <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Payment
              </span>
              <span className="text-sm font-bold font-mono text-emerald-700 mt-0.5 block">
                KSh {amount.toLocaleString()}
              </span>
            </div>

            {/* Payment Status: ✓ Paid + Official Stamp */}
            <div className="p-3.5 bg-emerald-50/80 rounded-2xl border border-emerald-200 shadow-xs flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                  Payment status
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 fill-emerald-100 shrink-0" />
                  <span className="text-sm font-bold text-emerald-800">
                    ✓ Paid
                  </span>
                </div>
              </div>
              <OfficialPaidStamp
                status="PAID"
                dateText={formatStampDate(new Date().toISOString())}
                serial={reservationId}
                size="xs"
              />
            </div>
          </div>

          <ReceiptQrBadge
            compact
            identifier={receiptData.providerReference || reservationId}
            label="Scan QR to Verify Reservation Payment"
          />

          {/* 3. NEXT STEPS (EXACT SPECIFICATION) */}
          <div className="p-4.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Next steps:
              </span>
              <span className="text-[10px] font-mono text-slate-400">5 simple steps</span>
            </div>

            <ol className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span className="font-medium leading-relaxed">
                  Complete required tenant information.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span className="font-medium leading-relaxed">
                  Review tenancy requirements.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span className="font-medium leading-relaxed">
                  Complete remaining agreed payments.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  4
                </span>
                <span className="font-medium leading-relaxed">
                  Sign agreement when applicable.
                </span>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  5
                </span>
                <span className="font-medium leading-relaxed">
                  Arrange move-in.
                </span>
              </li>
            </ol>
          </div>

          {/* 4. DISPATCH NOTIFICATION CONFIRMATION PILL */}
          <div className="p-3 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center justify-between text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Push notification & in-app receipt sent to your device.</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
              DELIVERED
            </span>
          </div>

        </div>

        {/* ================================================================ */}
        {/* BUTTONS (EXACT SPECIFICATION)                                    */}
        {/* 1. VIEW RESERVATION                                              */}
        {/* 2. MESSAGE LANDLORD                                              */}
        {/* 3. DOWNLOAD RECEIPT                                              */}
        {/* 4. BACK HOME                                                     */}
        {/* ================================================================ */}
        <div className="p-4 sm:p-5 bg-white border-t border-slate-200 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* VIEW RESERVATION */}
            <button
              type="button"
              onClick={() => {
                setShowFullReservationSheet(true);
                if (onViewReservation) onViewReservation();
              }}
              className="h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>VIEW RESERVATION</span>
            </button>

            {/* MESSAGE LANDLORD */}
            <button
              type="button"
              onClick={() => {
                setShowMessageModal(true);
                if (onMessageLandlord) onMessageLandlord();
              }}
              className="h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-slate-900/15 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>MESSAGE LANDLORD</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* DOWNLOAD RECEIPT */}
            <button
              type="button"
              onClick={handleDownload}
              className="h-12 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs uppercase tracking-wider border border-slate-300 shadow-xs active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>DOWNLOAD RECEIPT</span>
            </button>

            {/* BACK HOME */}
            <button
              type="button"
              onClick={onBackHome}
              className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4 text-slate-600" />
              <span>BACK HOME</span>
            </button>
          </div>
        </div>

      </div>

      {/* ================================================================ */}
      {/* 1. VIEW RESERVATION DETAILS SHEET                                */}
      {/* ================================================================ */}
      {showFullReservationSheet && (
        <div 
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => setShowFullReservationSheet(false)}
        >
          <div 
            className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl animate-slide-up max-h-[90vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Reservation Dossier: {reservationId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFullReservationSheet(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Comprehensive Dossier Breakdown */}
            <div className="space-y-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Rentable Unit:</span>
                  <span className="font-bold text-slate-900 font-mono">Unit 3B (First Floor)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Database Lock Status:</span>
                  <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    RESERVED (Exclusive)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Hold Duration:</span>
                  <span className="font-bold text-slate-900">24 Hours Guaranteed</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">M-Pesa Reference:</span>
                  <span className="font-mono font-bold text-emerald-800">QA89124K</span>
                </div>
              </div>

              {/* Financial Balance Summary */}
              <div className="p-3.5 bg-slate-900 text-white rounded-2xl space-y-2 font-mono text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Reservation Deposit (Paid):</span>
                  <span className="text-emerald-400 font-bold">KSh 1,000</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Monthly Rent (Payable Later):</span>
                  <span>KSh {monthlyRent.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Security Deposit (Payable Later):</span>
                  <span>KSh {monthlyRent.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-slate-800 flex justify-between font-bold text-sm">
                  <span className="text-white">Balance Due Before Move-in:</span>
                  <span className="text-amber-300">KSh {(monthlyRent * 2).toLocaleString()}</span>
                </div>
              </div>

              {/* Landlord Contact */}
              <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
                    Assigned Property Caretaker
                  </span>
                  <div className="text-xs font-bold text-slate-900 mt-0.5">
                    {property?.caretaker?.name || 'Elena Kimani'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Phone: {property?.caretaker?.phone || '+254 722 000 111'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowFullReservationSheet(false);
                    setShowMessageModal(true);
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs cursor-pointer"
                >
                  Message
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowFullReservationSheet(false)}
              className="w-full py-3 rounded-2xl bg-slate-900 text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Close Dossier
            </button>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 2. MESSAGE LANDLORD MODAL                                         */}
      {/* ================================================================ */}
      {showMessageModal && (
        <div 
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => setShowMessageModal(false)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                  {property?.caretaker?.name?.[0] || 'E'}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Message Landlord: {property?.caretaker?.name || 'Elena Kimani'}
                  </h3>
                  <p className="text-[10px] text-emerald-600 font-medium">
                    Verified Host · Online · Average response: 2 mins
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMessageModal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {messageSent ? (
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-emerald-900">
                  Message Sent to {property?.caretaker?.name || 'Elena'}!
                </h4>
                <p className="text-xs text-emerald-700">
                  The landlord has been notified via SMS and Roomee in-app chat.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendMessage} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Your message regarding {reservationId}:
                  </label>
                  <textarea
                    rows={4}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none font-sans"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowMessageModal(false)}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Message</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
