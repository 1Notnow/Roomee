import React, { useState, useEffect } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { 
  SafetyIncidentsDb, 
  SafetyIncidentRecord, 
  SafetyIssueType,
  TrustedContactShareRecord,
  isIssueTypeHighRisk,
  maskName,
  maskPhone
} from '../../data/safetyIncidentsDb.ts';
import { notificationService } from '../../services/notificationService.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { 
  ShieldAlert, 
  ShieldCheck, 
  Phone, 
  PhoneCall, 
  Share2, 
  AlertTriangle, 
  Clock, 
  MapPin, 
  User, 
  UserCheck, 
  X, 
  Check, 
  CheckCircle2, 
  ExternalLink, 
  Copy, 
  MessageSquare, 
  Send, 
  EyeOff, 
  Lock, 
  Radio, 
  Info, 
  Flame, 
  ArrowRight,
  Shield,
  LifeBuoy,
  FileText,
  AlertOctagon
} from 'lucide-react';

interface RoomeeSafetyCenterModalProps {
  property: Property;
  caretaker: Caretaker;
  viewingId?: string;
  startTimeText?: string;
  onClose: () => void;
  onEmergencyTriggered?: () => void;
}

type SafetyTab = 'details' | 'share' | 'report' | 'emergency' | 'admin';

export const RoomeeSafetyCenterModal: React.FC<RoomeeSafetyCenterModalProps> = ({
  property,
  caretaker,
  viewingId = 'VR-2026-9812',
  startTimeText = '10:42 AM',
  onClose,
  onEmergencyTriggered,
}) => {
  const [activeTab, setActiveTab] = useState<SafetyTab>('details');

  // Share Viewing State
  const [trustedName, setTrustedName] = useState<string>('');
  const [trustedPhone, setTrustedPhone] = useState<string>('');
  const [shareSuccessMessage, setShareSuccessMessage] = useState<string | null>(null);
  const [sharesList, setSharesList] = useState<TrustedContactShareRecord[]>(
    SafetyIncidentsDb.getSharesForViewing(viewingId)
  );

  // Report Issue State
  const issueOptions: SafetyIssueType[] = [
    'Property does not exist',
    'Different property shown',
    'Host identity concern',
    'Unsafe location',
    'Harassment',
    'Asked for unauthorized cash payment',
    'Fraud/scam',
    'Other',
  ];

  const [selectedIssue, setSelectedIssue] = useState<SafetyIssueType>('Asked for unauthorized cash payment');
  const [reportDetails, setReportDetails] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState<boolean>(true);
  const [reportSubmittedSuccess, setReportSubmittedSuccess] = useState<string | null>(null);

  // Emergency SOS State
  const [sosSent, setSosSent] = useState<boolean>(false);
  const [sosConfirming, setSosConfirming] = useState<boolean>(false);

  // High-Risk Reports feed for Safety Personnel
  const [highRiskIncidents, setHighRiskIncidents] = useState<SafetyIncidentRecord[]>(
    SafetyIncidentsDb.getHighRiskIncidents()
  );

  useEffect(() => {
    const unsub = SafetyIncidentsDb.subscribe(() => {
      setSharesList(SafetyIncidentsDb.getSharesForViewing(viewingId));
      setHighRiskIncidents(SafetyIncidentsDb.getHighRiskIncidents());
    });
    return () => unsub();
  }, [viewingId]);

  // Construct message for sharing with trusted contact
  const shareMessageText = `Roomee Safety Tracking:\nI am on an active property tour.\n• Property: ${property.title} (${property.address})\n• Host: ${caretaker.name} (${caretaker.role})\n• Viewing ID: ${viewingId}\n• Started: ${startTimeText}\nRoomee 24/7 Safety Command is actively monitoring this session. Track verified session: https://roomee.co.ke/safety/session/${viewingId}`;

  const handleShareViaWhatsApp = () => {
    if (!trustedName || !trustedPhone) {
      setShareSuccessMessage('Please enter contact name and phone number');
      setTimeout(() => setShareSuccessMessage(null), 3000);
      return;
    }

    SafetyIncidentsDb.recordShare({
      viewingId,
      propertyTitle: property.title,
      hostName: caretaker.name,
      contactName: trustedName,
      contactPhone: trustedPhone,
      shareMethod: 'WHATSAPP',
    });

    const encoded = encodeURIComponent(shareMessageText);
    const cleanPhone = trustedPhone.replace(/[^0-9]/g, '');
    const url = `https://wa.me/${cleanPhone}?text=${encoded}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareMessageText).catch(() => {});
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    setShareSuccessMessage(`Viewing details shared with ${trustedName} via WhatsApp (copied to clipboard too).`);
    setTimeout(() => setShareSuccessMessage(null), 4000);
  };

  const handleShareViaSMS = () => {
    if (!trustedName || !trustedPhone) {
      setShareSuccessMessage('Please enter contact name and phone number');
      setTimeout(() => setShareSuccessMessage(null), 3000);
      return;
    }

    SafetyIncidentsDb.recordShare({
      viewingId,
      propertyTitle: property.title,
      hostName: caretaker.name,
      contactName: trustedName,
      contactPhone: trustedPhone,
      shareMethod: 'SMS',
    });

    const encoded = encodeURIComponent(shareMessageText);
    const cleanPhone = trustedPhone.replace(/[^0-9]/g, '');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareMessageText).catch(() => {});
    }
    const anchor = document.createElement('a');
    anchor.href = `sms:${cleanPhone}?body=${encoded}`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    setShareSuccessMessage(`Viewing details prepared for ${trustedName} via SMS (copied to clipboard).`);
    setTimeout(() => setShareSuccessMessage(null), 4000);
  };

  const handleCopyShareLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareMessageText);
    }
    SafetyIncidentsDb.recordShare({
      viewingId,
      propertyTitle: property.title,
      hostName: caretaker.name,
      contactName: trustedName || 'Clipboard Share',
      contactPhone: trustedPhone || 'Direct Link',
      shareMethod: 'LINK_COPY',
    });

    setShareSuccessMessage('Safety viewing link copied to clipboard.');
    setTimeout(() => setShareSuccessMessage(null), 4000);
  };

  // Submit Safety Report
  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();

    const isHighRisk = isIssueTypeHighRisk(selectedIssue);

    const record = SafetyIncidentsDb.createIncident({
      viewingId,
      propertyId: property.id,
      propertyTitle: property.title,
      propertyAddress: property.address,
      hostId: caretaker.id,
      hostName: caretaker.name,
      hostRole: caretaker.role,
      issueType: selectedIssue,
      notes: reportDetails || `Customer reported issue: ${selectedIssue} during active viewing.`,
      isAnonymous,
      reporterName: 'Maya Kamau',
      reporterPhone: '+254712345678',
    });

    // Notify user & trigger safety banner if high risk
    if (isHighRisk) {
      notificationService.triggerPushNotification(
        'Roomee Safety Alert Received',
        `Incident ${record.id} logged. A senior safety specialist has been alerted. Your identity is strictly protected.`,
        'SAFETY_ALERT'
      );
    }

    setReportSubmittedSuccess(
      `Safety Report ${record.id} created successfully. Roomee Safety personnel have been notified. Reporter identity is strictly protected.`
    );
    setReportDetails('');
  };

  // Trigger Instant Emergency SOS
  const handleTriggerSos = () => {
    setSosConfirming(false);
    setSosSent(true);

    const record = SafetyIncidentsDb.createIncident({
      viewingId,
      propertyId: property.id,
      propertyTitle: property.title,
      propertyAddress: property.address,
      hostId: caretaker.id,
      hostName: caretaker.name,
      hostRole: caretaker.role,
      issueType: 'Unsafe location',
      notes: 'EMERGENCY SOS TRIGGERED BY CUSTOMER. Customer requested immediate intervention.',
      isAnonymous: false,
      reporterName: 'Maya Kamau',
      reporterPhone: '+254712345678',
      emergencyTriggered: true,
    });

    notificationService.triggerPushNotification(
      'EMERGENCY SOS DISPATCHED',
      `Emergency Ticket ${record.id}: Roomee 24/7 Rapid Response team and police contact initiated.`,
      'EMERGENCY'
    );

    if (onEmergencyTriggered) {
      onEmergencyTriggered();
    }
  };

  return (
    <div className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200 font-sans">
      <div 
        className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================================= */}
        {/* 1. HEADER                                                                 */}
        {/* ========================================================================= */}
        <div className="bg-slate-950 text-white p-4.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-5 h-5 text-rose-400 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
                    24/7 Roomee Protection
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-full text-[9px] font-mono font-bold bg-emerald-950 text-emerald-400 border border-emerald-500/40">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    LIVE VIEWING ACTIVE
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white tracking-wide">
                  Roomee Safety Center
                </h2>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="grid grid-cols-5 gap-1 pt-3.5 border-t border-slate-800 mt-3 text-xs">
            <button
              onClick={() => setActiveTab('details')}
              className={`py-2 px-1 rounded-xl font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                activeTab === 'details'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="text-[10px] truncate">Details</span>
            </button>

            <button
              onClick={() => setActiveTab('share')}
              className={`py-2 px-1 rounded-xl font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                activeTab === 'share'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="text-[10px] truncate">Share Tour</span>
            </button>

            <button
              onClick={() => setActiveTab('report')}
              className={`py-2 px-1 rounded-xl font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                activeTab === 'report'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="text-[10px] truncate">Report</span>
            </button>

            <button
              onClick={() => setActiveTab('emergency')}
              className={`py-2 px-1 rounded-xl font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                activeTab === 'emergency'
                  ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-400/50'
                  : 'text-rose-400 hover:text-white hover:bg-rose-950/40'
              }`}
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              <span className="text-[10px] truncate font-bold">SOS Help</span>
            </button>

            <button
              onClick={() => setActiveTab('admin')}
              className={`py-2 px-1 rounded-xl font-bold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="text-[10px] truncate">Safety Feed</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. TAB BODIES                                                             */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 no-scrollbar bg-slate-50">

          {/* ======================================================================= */}
          {/* TAB 1: VIEWING DETAILS                                                  */}
          {/* ======================================================================= */}
          {activeTab === 'details' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    ACTIVE VIEWING PASSPORT
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    VERIFIED SESSION
                  </span>
                </div>

                {/* 1. Property Details */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-sky-600 uppercase tracking-wider">
                    PROPERTY
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {property.title}
                  </h3>
                  <p className="text-xs text-slate-600 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{property.address}, {property.neighborhood}</span>
                  </p>
                  <p className="text-xs font-mono font-bold text-slate-700 pt-0.5">
                    Monthly Rent: KSh {property.rentMonthly.toLocaleString()}
                  </p>
                </div>

                {/* 2. Host Details */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      HOST
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{caretaker.name}</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 fill-emerald-100" />
                    </h4>
                    <p className="text-xs text-slate-500">
                      {caretaker.role} · Rating {caretaker.rating} ★
                    </p>
                  </div>

                  <a
                    href={`tel:${caretaker.phone}`}
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5 text-xs font-bold"
                  >
                    <Phone className="w-3.5 h-3.5 text-sky-600" />
                    <span>Call Host</span>
                  </a>
                </div>

                {/* 3. Viewing ID & Start Time */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      VIEWING ID
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-900">
                      {viewingId}
                    </span>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      START TIME
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-900 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span>{startTimeText}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Safety Shield Guarantee Card */}
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Roomee Safety Protocol Active</span>
                </div>
                <p className="text-[11px] text-emerald-900 leading-relaxed">
                  Your coordinates, viewing timestamps, and host identity are recorded with Roomee Safety Command in Nairobi. All viewings are 100% free; never give cash to caretakers or agents.
                </p>
              </div>

              {/* Action shortcuts */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => setActiveTab('share')}
                  className="p-3 bg-white hover:bg-slate-100 rounded-2xl border border-slate-200 font-bold text-slate-800 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                >
                  <Share2 className="w-4 h-4 text-sky-600" />
                  <span>Share With Contact</span>
                </button>

                <button
                  onClick={() => setActiveTab('report')}
                  className="p-3 bg-white hover:bg-slate-100 rounded-2xl border border-slate-200 font-bold text-rose-600 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  <span>Report an Issue</span>
                </button>
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 2: SHARE VIEWING                                                    */}
          {/* ======================================================================= */}
          {activeTab === 'share' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Share Viewing with Trusted Contact
                    </h3>
                    <p className="text-xs text-slate-500">
                      Send your live viewing passport, property address, and host info.
                    </p>
                  </div>
                </div>

                {shareSuccessMessage && (
                  <div className="p-2.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{shareSuccessMessage}</span>
                  </div>
                )}

                {/* Form fields */}
                <div className="space-y-2 pt-1">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Trusted Contact Name
                    </label>
                    <input
                      type="text"
                      value={trustedName}
                      onChange={(e) => setTrustedName(e.target.value)}
                      placeholder="e.g. Mum, Brian, Grace"
                      className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-hidden focus:border-slate-900 focus:bg-white"
                    />
                  </div>

                  <div>
                    <PhoneInput
                      id="safety-trusted-phone"
                      label="Trusted Contact Phone (M-Pesa / WhatsApp)"
                      compact
                      defaultCountryIso="KE"
                      value={trustedPhone}
                      onChange={(val) => setTrustedPhone(normalizePhoneToE164(val, 'KE') || val)}
                    />
                  </div>
                </div>

                {/* Quick Contact Presets */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                  {['Mum', 'Partner', 'Roommate', 'Colleague'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTrustedName(preset)}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>

                {/* Live Message Preview Card */}
                <div className="p-3 bg-slate-900 text-slate-300 rounded-xl text-[11px] font-mono leading-relaxed space-y-1">
                  <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest block">
                    SHARE MESSAGE PREVIEW:
                  </span>
                  <p className="line-clamp-4">
                    {shareMessageText}
                  </p>
                </div>

                {/* Share Action Buttons */}
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={handleShareViaWhatsApp}
                    className="py-2.5 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                  >
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShareViaSMS}
                    className="py-2.5 px-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                  >
                    <span>SMS</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="py-2.5 px-2 bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 rounded-xl font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    <Copy className="w-3.5 h-3.5 text-slate-600" />
                    <span>Copy Link</span>
                  </button>
                </div>
              </div>

              {/* Previously Shared Contacts Record */}
              {sharesList.length > 0 && (
                <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    ACTIVE SHARES LOG
                  </span>
                  <div className="space-y-2">
                    {sharesList.map((s) => (
                      <div key={s.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-slate-900 block">{s.contactName}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{s.contactPhone}</span>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {s.shareMethod} ✓
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 3: REPORT ISSUE                                                     */}
          {/* ======================================================================= */}
          {activeTab === 'report' && (
            <div className="space-y-4 animate-in fade-in">
              <form onSubmit={handleSubmitReport} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Report a Safety or Property Concern
                    </h3>
                    <p className="text-xs text-slate-500">
                      Dispatched immediately to Roomee Safety Command.
                    </p>
                  </div>
                </div>

                {reportSubmittedSuccess && (
                  <div className="p-3 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl text-xs space-y-1 animate-in fade-in">
                    <div className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Incident Ticket Created</span>
                    </div>
                    <p className="text-[11px] leading-snug">{reportSubmittedSuccess}</p>
                  </div>
                )}

                {/* Issue Type Selector (Exact 8 Options) */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Select Issue Type:
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {issueOptions.map((opt) => {
                      const isSelected = selectedIssue === opt;
                      const isDangerous = isIssueTypeHighRisk(opt);

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSelectedIssue(opt)}
                          className={`p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                          }`}
                        >
                          <span className="truncate pr-1">{opt}</span>
                          {isDangerous && (
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-bold shrink-0 ${
                              isSelected ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-800'
                            }`}>
                              High Risk
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Additional Details */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Describe what happened (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Provide specific details to help Roomee safety investigators take prompt action..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:border-slate-900 focus:bg-white resize-none"
                  />
                </div>

                {/* Privacy Protection Guarantee */}
                <div className="p-3 bg-slate-100 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-900">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="w-4 h-4 rounded text-slate-900 focus:ring-slate-900 border-slate-300 cursor-pointer"
                    />
                    <span className="flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                      <span>Submit Anonymously (Never expose my name to the host)</span>
                    </span>
                  </label>
                  <p className="text-[10px] text-slate-500 leading-snug">
                    <strong>Privacy Guarantee:</strong> Roomee never exposes the reporter&apos;s identity unnecessarily. Incident records mask personal credentials.
                  </p>
                </div>

                {/* Submit CTA */}
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-400" />
                  <span>SUBMIT SAFETY REPORT</span>
                </button>
              </form>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 4: EMERGENCY HELP                                                   */}
          {/* ======================================================================= */}
          {activeTab === 'emergency' && (
            <div className="space-y-4 animate-in fade-in">
              {/* Emergency Banner */}
              <div className="p-4 bg-linear-to-b from-rose-950 to-slate-950 text-white rounded-3xl border border-rose-500/40 shadow-xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
                      IMMEDIATE DANGER / THREAT
                    </span>
                    <h3 className="text-base font-bold mt-0.5">
                      Are you in immediate danger?
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Exit the property immediately to a public street. Our emergency lines are open 24/7.
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0 border border-rose-500/40">
                    <AlertOctagon className="w-6 h-6 animate-pulse" />
                  </div>
                </div>

                {/* Silent Emergency SOS Trigger */}
                {!sosSent ? (
                  <div>
                    {!sosConfirming ? (
                      <button
                        type="button"
                        onClick={() => setSosConfirming(true)}
                        className="w-full py-3.5 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-bold text-xs uppercase tracking-wider shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
                      >
                        <Flame className="w-4 h-4 fill-white animate-bounce" />
                        <span>SEND SILENT EMERGENCY SOS</span>
                      </button>
                    ) : (
                      <div className="p-3 bg-rose-900/90 rounded-2xl border border-rose-400 space-y-2 text-center animate-in zoom-in-95">
                        <p className="text-xs font-bold text-white">
                          Confirm SOS dispatch to Roomee Rapid Response?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setSosConfirming(false)}
                            className="flex-1 py-2 bg-slate-800 text-slate-200 text-xs font-bold rounded-xl cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleTriggerSos}
                            className="flex-1 py-2 bg-rose-500 text-white text-xs font-bold rounded-xl uppercase cursor-pointer shadow-md"
                          >
                            Yes, Dispatch SOS
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-950/90 border border-emerald-500 text-emerald-300 rounded-2xl text-xs space-y-1 animate-in fade-in">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>SOS DISPATCHED TO ROPEE SAFETY COMMAND</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Incident logged as CRITICAL. Roomee emergency dispatch team is tracking your coordinates at {property.address}. Please walk towards a public or guarded area.
                    </p>
                  </div>
                )}
              </div>

              {/* Local Emergency Calling Options in Nairobi, Kenya */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  OFFICIAL KENYA EMERGENCY & SAFETY HOTLINES
                </span>

                <div className="space-y-2">
                  {/* 1. National Police: 999 / 112 / 911 */}
                  <a
                    href="tel:999"
                    className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-xs transition-colors group cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block group-hover:text-rose-600">
                        Kenya National Police Service (Emergency)
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Toll-Free 24/7 Command Center · 999 / 112 / 911
                      </span>
                    </div>
                    <span className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold text-xs font-mono flex items-center gap-1 shadow-xs">
                      <PhoneCall className="w-3 h-3" />
                      <span>Call 999</span>
                    </span>
                  </a>

                  {/* 2. Roomee 24/7 Rapid Safety Response Team */}
                  <a
                    href="tel:+254700766633"
                    className="p-3 bg-emerald-50/70 hover:bg-emerald-100/70 rounded-xl border border-emerald-200 flex items-center justify-between text-xs transition-colors group cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-emerald-950 block group-hover:text-emerald-700">
                        Roomee 24/7 Rapid Safety Patrol Dispatch
                      </span>
                      <span className="text-[10px] text-emerald-800">
                        Direct security escort & physical assistance in Nairobi
                      </span>
                    </div>
                    <span className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-xs font-mono flex items-center gap-1 shadow-xs">
                      <PhoneCall className="w-3 h-3" />
                      <span>Call Safety</span>
                    </span>
                  </a>

                  {/* 3. National GBV Helpline: 1195 */}
                  <a
                    href="tel:1195"
                    className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-xs transition-colors group cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">
                        National Gender-Based Violence & Harassment Hotline
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Toll-free, confidential psychosocial counseling & intervention · 1195
                      </span>
                    </div>
                    <span className="px-3 py-1.5 bg-slate-900 text-white rounded-lg font-bold text-xs font-mono flex items-center gap-1 shadow-xs">
                      <PhoneCall className="w-3 h-3" />
                      <span>Call 1195</span>
                    </span>
                  </a>

                  {/* 4. St John Ambulance: 0721 225 285 */}
                  <a
                    href="tel:0721225285"
                    className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between text-xs transition-colors group cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">
                        St. John Ambulance Medical Emergency
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Nairobi medical response & paramedic dispatch
                      </span>
                    </div>
                    <span className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 rounded-lg font-bold text-xs font-mono flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      <span>0721 225285</span>
                    </span>
                  </a>
                </div>
              </div>

              {/* Guidance Protocol */}
              <div className="p-4 bg-slate-100 rounded-2xl border border-slate-200 text-xs text-slate-700 space-y-2">
                <span className="font-bold uppercase tracking-wider text-slate-900 block text-[10px]">
                  PRACTICAL SAFETY GUIDELINES DURING VIEWINGS:
                </span>
                <ul className="space-y-1.5 text-[11px] list-disc list-inside text-slate-600">
                  <li><strong>Trust your instincts:</strong> If you feel uncomfortable, terminate the tour immediately.</li>
                  <li><strong>Stay in sight of exits:</strong> Do not let someone position themselves between you and the door.</li>
                  <li><strong>Never pay in cash:</strong> Never send deposits outside Roomee escrow.</li>
                </ul>
              </div>
            </div>
          )}

          {/* ======================================================================= */}
          {/* TAB 5: AUTHORIZED SAFETY PERSONNEL (Officer Feed)                      */}
          {/* ======================================================================= */}
          {activeTab === 'admin' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-bold">
                      Authorized Safety Officer Portal
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-500/30">
                    LIVE INCIDENT QUEUE
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  High-risk reports are prioritized immediately. Reporter identities remain strictly masked in compliance with Roomee privacy rules.
                </p>
              </div>

              {/* High-Risk Incident Feed */}
              <div className="space-y-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  HIGH-RISK INCIDENTS REQUIRING IMMEDIATE ATTENTION ({highRiskIncidents.length}):
                </div>

                {highRiskIncidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="p-4 bg-white rounded-2xl border-2 border-rose-200 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200">
                        {inc.id}
                      </span>
                      <span className="text-[10px] font-bold font-mono text-slate-500">
                        {new Date(inc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold uppercase text-rose-600 block">
                        ISSUE: {inc.issueType}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 mt-0.5">
                        Property: {inc.propertyTitle}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Host: {inc.hostName} ({inc.hostRole})
                      </p>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl text-[11px] text-slate-700 font-medium">
                      &quot;{inc.notes}&quot;
                    </div>

                    {/* Masked Reporter Identity */}
                    <div className="p-2 bg-slate-100 rounded-lg flex items-center justify-between text-[10px]">
                      <span className="text-slate-500 flex items-center gap-1 font-bold">
                        <EyeOff className="w-3 h-3 text-slate-400" />
                        <span>Reporter: {inc.maskedReporterName}</span>
                      </span>
                      <span className="font-mono text-slate-400 font-bold">
                        {inc.maskedReporterPhone}
                      </span>
                    </div>

                    {/* Officer Action Buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          SafetyIncidentsDb.updateIncidentStatus(
                            inc.id,
                            'ACTION_TAKEN',
                            'Host account flagged and emergency review initiated.'
                          );
                        }}
                        className="py-1.5 px-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-[10px] uppercase cursor-pointer"
                      >
                        Suspend Host
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          SafetyIncidentsDb.updateIncidentStatus(
                            inc.id,
                            'RESOLVED',
                            'Investigated and safely resolved.'
                          );
                        }}
                        className="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[10px] uppercase cursor-pointer"
                      >
                        Resolve & Document
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* ========================================================================= */}
        {/* 3. FOOTER QUICK ACTION                                                    */}
        {/* ========================================================================= */}
        <div className="p-3.5 bg-white border-t border-slate-200 shrink-0 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-500 text-[11px]">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Roomee Safety Network · Nairobi, Kenya</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl font-bold cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
