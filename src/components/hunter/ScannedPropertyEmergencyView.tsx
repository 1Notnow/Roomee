import React, { useMemo, useState } from 'react';
import { Property } from '../../types/index.ts';
import {
  createPropertyQrPass,
  PropertyEmergencyLine,
} from '../../utils/propertyQrPass.ts';
import {
  Phone,
  Copy,
  Check,
  ShieldCheck,
  MapPin,
  Wrench,
  Zap,
  Lock,
  AlertTriangle,
  MessageSquare,
  Star,
  Clock,
  ArrowLeft,
  Building2,
  QrCode,
  PhoneCall,
} from 'lucide-react';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';

interface ScannedPropertyEmergencyViewProps {
  property: Property;
  scannedQrRef?: string;
  isPreviewModal?: boolean;
  onClose?: () => void;
  onOpenPortal?: () => void;
}

function normalizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

function normalizeSmsHref(phone: string, propertyTitle: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  const body = encodeURIComponent(
    `Hello, I scanned the Roomee QR Pass for ${propertyTitle} and need quick assistance.`
  );
  return `sms:${cleaned}?body=${body}`;
}

function renderEmergencyIcon(category: PropertyEmergencyLine['category']) {
  switch (category) {
    case 'plumbing':
      return <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    case 'electrical':
      return <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    case 'security':
      return <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
    case 'safety':
      return (
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
      );
    case 'national':
      return <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
  }
}

export const ScannedPropertyEmergencyView: React.FC<
  ScannedPropertyEmergencyViewProps
> = ({
  property,
  scannedQrRef,
  isPreviewModal = false,
  onClose,
  onOpenPortal,
}) => {
  const qrPass = useMemo(() => createPropertyQrPass(property), [property]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, value: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1800);
  };

  return (
    <div
      className={
        isPreviewModal
          ? 'fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto'
          : 'min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col'
      }
    >
      <div
        className={
          isPreviewModal
            ? 'w-full max-w-lg max-h-[92vh] bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col my-auto'
            : 'w-full max-w-2xl mx-auto flex-1 flex flex-col p-3 sm:p-6'
        }
      >
        {/* Top Navigation Header */}
        <div className="px-4 py-3 bg-slate-950 text-white flex items-center justify-between gap-2 rounded-t-2xl border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <RoomeeLogo size="sm" variant="dark" showSubtitle={false} />
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-teal-400 block">
                Verified Property QR Pass
              </span>
              <span className="text-xs font-semibold text-white truncate block tabular-nums">
                {scannedQrRef || qrPass.qrCodeId}
              </span>
            </div>
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : onOpenPortal ? (
            <button
              type="button"
              onClick={onOpenPortal}
              className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer shrink-0"
            >
              Open Hunter Portal
            </button>
          ) : null}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-white dark:bg-[#172033] p-4 sm:p-5 space-y-5 rounded-b-2xl border-x border-b border-slate-200 dark:border-slate-800">
          {/* Property Overview Strip */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700/80 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{qrPass.unitNumber}</span>
                  <span>·</span>
                  <span>Zone {qrPass.smartLockZone}</span>
                </div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                  {qrPass.propertyTitle}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>
                    {qrPass.address}, {qrPass.neighborhood}, {qrPass.city}
                  </span>
                </p>
              </div>

              <div className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-1 shrink-0 whitespace-nowrap">
                <QrCode className="w-3 h-3" />
                <span>Verified</span>
              </div>
            </div>
          </div>

          {/* 1. ASSIGNED PROPERTY CARETAKER CONTACT */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Assigned Property Caretaker
              </h2>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3" />
                <span>Avg response {qrPass.caretaker.responseTime}</span>
              </span>
            </div>

            <div className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={qrPass.caretaker.avatar}
                    alt={qrPass.caretaker.name}
                    className="w-12 h-12 rounded-xl object-cover border-2 border-teal-500 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {qrPass.caretaker.name}
                      </h3>
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {qrPass.caretaker.role}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-bold">
                        <Star className="w-3 h-3 fill-current" />
                        {qrPass.caretaker.rating}
                      </span>
                      <span>·</span>
                      <span>{qrPass.caretaker.reviewsCount} viewings</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Direct Phone Display & Actions */}
              <div className="p-2.5 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                    Direct Caretaker Line
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                    {qrPass.caretaker.phone}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleCopy('caretaker_phone', qrPass.caretaker.phone)
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedId === 'caretaker_phone' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={normalizeTelHref(qrPass.caretaker.phone)}
                  className="py-2.5 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Call Caretaker</span>
                </a>
                <a
                  href={normalizeSmsHref(
                    qrPass.caretaker.phone,
                    qrPass.propertyTitle
                  )}
                  className="py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Send SMS</span>
                </a>
              </div>
            </div>
          </section>

          {/* 2. EMERGENCY MAINTENANCE & 24/7 DISPATCH LINES */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Emergency Maintenance Lines
              </h2>
              <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                24/7 Active Dispatch
              </span>
            </div>

            <div className="space-y-2">
              {qrPass.emergencyLines.map((line) => (
                <div
                  key={line.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      {renderEmergencyIcon(line.category)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                          {line.label}
                        </h3>
                        {line.priority === 'critical' && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                            Urgent
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {line.specialty}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[11px] tabular-nums">
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {line.phone}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {line.availableHours}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(line.id, line.phone)}
                      className="p-2 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                      aria-label={`Copy phone number for ${line.label}`}
                      title="Copy Phone Number"
                    >
                      {copiedId === line.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <a
                      href={normalizeTelHref(line.phone)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
                        line.category === 'national'
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white'
                      }`}
                    >
                      <Phone className="w-3 h-3" />
                      <span>Call</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Footer Verification Notice */}
          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2 flex-wrap">
            <span>
              Security Note: Unit keypad passcodes remain private and are never shown on public QR scans.
            </span>
            {onOpenPortal && !isPreviewModal && (
              <button
                type="button"
                onClick={onOpenPortal}
                className="text-xs font-bold text-[#0F766E] dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Explore Property in Roomee →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
