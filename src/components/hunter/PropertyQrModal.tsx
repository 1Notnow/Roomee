import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Property } from '../../types/index.ts';
import { createPropertyQrPass } from '../../utils/propertyQrPass.ts';
import { ScannedPropertyEmergencyView } from './ScannedPropertyEmergencyView.tsx';
import {
  X,
  Download,
  Copy,
  Check,
  QrCode,
  Phone,
  ShieldCheck,
  ExternalLink,
  Wrench,
} from 'lucide-react';

interface PropertyQrModalProps {
  property: Property;
  onClose: () => void;
}

export const PropertyQrModal: React.FC<PropertyQrModalProps> = ({
  property,
  onClose,
}) => {
  const qrPass = useMemo(() => createPropertyQrPass(property), [property]);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [showScannedPreview, setShowScannedPreview] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPass.scanUrl, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError(null);
        }
      })
      .catch(() => {
        if (active) {
          setQrError('Unable to render QR matrix for this unit.');
        }
      });

    return () => {
      active = false;
    };
  }, [qrPass.scanUrl]);

  const handleCopyScanUrl = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(qrPass.scanUrl).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  if (showScannedPreview) {
    return (
      <ScannedPropertyEmergencyView
        property={property}
        scannedQrRef={qrPass.qrCodeId}
        isPreviewModal={true}
        onClose={() => setShowScannedPreview(false)}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[65] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#0B1220]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Property Contact & Emergency QR
              </h2>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {qrPass.qrCodeId}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close property QR modal"
            className="w-8 h-8 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto no-scrollbar">
          {/* Property Identification */}
          <div className="text-center space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {qrPass.propertyTitle} · {qrPass.unitNumber}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {qrPass.address}, {qrPass.neighborhood}
            </p>
          </div>

          {/* Scannable QR Code Matrix Frame */}
          <div className="flex flex-col items-center justify-center">
            <div className="p-3.5 rounded-2xl bg-white border-2 border-slate-200 dark:border-slate-600 shadow-sm flex flex-col items-center">
              {qrError ? (
                <div className="w-56 h-56 flex items-center justify-center text-xs text-rose-600 text-center p-4">
                  {qrError}
                </div>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${qrPass.propertyTitle} caretaker and emergency lines`}
                  className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                />
              ) : (
                <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-xs text-slate-400">
                  Generating QR code...
                </div>
              )}

              <div className="mt-2 pt-2 border-t border-slate-100 w-full flex items-center justify-between text-[10px] font-mono text-slate-500 tabular-nums">
                <span>Scan with camera</span>
                <span className="font-bold text-slate-800">
                  {qrPass.qrCodeId}
                </span>
              </div>
            </div>
          </div>

          {/* Instant Contacts Included on Scan */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <span className="font-bold text-slate-900 dark:text-white block truncate">
                    Caretaker: {qrPass.caretaker.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {qrPass.caretaker.phone} · Avg {qrPass.caretaker.responseTime}
                  </span>
                </div>
              </div>
              <Phone className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {qrPass.emergencyLines.length} Emergency Maintenance &amp; 24/7 Dispatch Lines
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                24/7 Live
              </span>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowScannedPreview(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Scanned Caretaker &amp; Emergency View</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyScanUrl}
                className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Scan Link</span>
                  </>
                )}
              </button>

              {qrDataUrl ? (
                <a
                  href={qrDataUrl}
                  download={`${qrPass.qrCodeId}.png`}
                  className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 text-xs font-semibold flex items-center justify-center gap-1.5 opacity-60 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
