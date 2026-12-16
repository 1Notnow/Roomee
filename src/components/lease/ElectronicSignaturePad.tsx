import React, { useRef, useState, useEffect } from 'react';
import {
  PenTool,
  Type,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  FileCheck2,
  Lock,
  X
} from 'lucide-react';

export interface SignaturePayload {
  signerRole?: 'LANDLORD' | 'TENANT';
  signatureType: 'DRAWN' | 'TYPED';
  signatureData: string;
  signatureValue?: string;
  signerName: string;
  signerIdNumber: string;
  consentAccepted: boolean;
  legalConsent?: boolean;
}

interface ElectronicSignaturePadProps {
  signerRole?: 'LANDLORD' | 'TENANT';
  signerName?: string;
  signerIdNumber?: string;
  agreementTitle?: string;
  leaseId: string;
  onSign: (payload: SignaturePayload) => Promise<void> | void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

const CURSIVE_FONTS = [
  { id: 'dancing', name: 'Dancing Script', style: 'italic font-serif tracking-wider' },
  { id: 'casual', name: 'Formal Cursive', style: 'italic tracking-widest font-mono' },
  { id: 'signature', name: 'Modern Script', style: 'italic tracking-tight font-serif' },
];

export const ElectronicSignaturePad: React.FC<ElectronicSignaturePadProps> = ({
  signerRole = 'TENANT',
  signerName: initialName = '',
  signerIdNumber: initialId = '',
  agreementTitle = 'Residential Tenancy Agreement',
  leaseId,
  onSign,
  onCancel,
  isSubmitting = false,
}) => {
  const isLandlord = signerRole === 'LANDLORD';
  const [mode, setMode] = useState<'DRAWN' | 'TYPED'>('DRAWN');
  const [signerName, setSignerName] = useState(initialName);
  const [signerIdNumber, setSignerIdNumber] = useState(initialId);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [selectedFont, setSelectedFont] = useState(CURSIVE_FONTS[0].id);
  const [validationError, setValidationError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const setupCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isLandlord ? '#0f766e' : '#042f2e';
  };

  useEffect(() => {
    if (mode === 'DRAWN') {
      const timer = setTimeout(() => {
        setupCanvas();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [mode]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const getCanvasCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    } else {
      return {
        x: (e as React.MouseEvent<HTMLCanvasElement>).clientX - rect.left,
        y: (e as React.MouseEvent<HTMLCanvasElement>).clientY - rect.top,
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    isDrawingRef.current = true;
    const point = getCanvasCoordinates(e);
    lastPointRef.current = point;
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentPoint = getCanvasCoordinates(e);

    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(currentPoint.x, currentPoint.y);
    ctx.stroke();

    lastPointRef.current = currentPoint;
    setHasDrawn(true);
  };

  const stopDrawing = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const generateTypedSignatureSvg = (text: string, fontId: string): string => {
    const cleanText = text.trim() || (isLandlord ? 'Landlord Signature' : 'Tenant Signature');
    const inkColor = isLandlord ? '%230f766e' : '%23042f2e';
    return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="120" viewBox="0 0 400 120"><text x="30" y="70" font-family="${fontId === 'dancing' ? 'Georgia, cursive' : 'serif'}" font-style="italic" font-size="34" fill="${inkColor}" font-weight="bold">${encodeURIComponent(cleanText)}</text><line x1="20" y1="88" x2="380" y2="88" stroke="%2394a3b8" stroke-dasharray="4 4" stroke-width="1"/></svg>`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!signerName.trim()) {
      setValidationError('Full name is required.');
      return;
    }

    if (!signerIdNumber.trim()) {
      setValidationError('National ID or Passport number is required.');
      return;
    }

    if (!consentAccepted) {
      setValidationError('Please confirm your consent to sign.');
      return;
    }

    let signatureData = '';
    if (mode === 'DRAWN') {
      if (!hasDrawn || !canvasRef.current) {
        setValidationError('Please draw your signature in the designated pad box.');
        return;
      }
      signatureData = canvasRef.current.toDataURL('image/png');
    } else {
      if (!signerName.trim()) {
        setValidationError('Please enter your legal name to generate your typed signature.');
        return;
      }
      signatureData = generateTypedSignatureSvg(signerName.trim(), selectedFont);
    }

    await onSign({
      signerRole,
      signatureType: mode,
      signatureData,
      signatureValue: signatureData,
      signerName: signerName.trim(),
      signerIdNumber: signerIdNumber.trim(),
      consentAccepted: true,
      legalConsent: true,
    });
  };

  return (
    <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                {isLandlord ? 'Landlord / Lessor E-Signature Capture' : 'Tenant / Lessee E-Signature Execution'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {agreementTitle} · #{leaseId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="p-3 bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 rounded-xl flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-teal-900 dark:text-teal-200 space-y-1">
              <p className="font-bold">
                Kenya Information and Communications Act (Cap 411A) Sec 83B Compliance
              </p>
              <p className="text-teal-800 dark:text-teal-300 text-[10px] leading-relaxed">
                {isLandlord
                  ? 'Executing as Lessor / Authorized Owner binds you to the lease terms and applies a cryptographic SHA-256 Landlord Seal.'
                  : 'Under Kenyan law, a simple checkbox is not sufficient. Provide your legal ID attribution and biometric drawn stroke or styled legal script.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                {isLandlord ? 'Landlord / Signatory Legal Name *' : 'Full Legal Name (as per National ID) *'}
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder={isLandlord ? 'e.g. Peter Mwangi' : 'e.g. Mohammed Kamau'}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 outline-hidden focus:border-teal-600"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Kenya National ID / Passport No. *
              </label>
              <input
                type="text"
                value={signerIdNumber}
                onChange={(e) => setSignerIdNumber(e.target.value)}
                placeholder="e.g. 28491024"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono outline-hidden focus:border-teal-600"
                required
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Signature Method:
              </span>
              <div className="flex bg-slate-100 dark:bg-slate-900 p-0.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('DRAWN')}
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'DRAWN'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <PenTool className="w-3 h-3" />
                  <span>Draw Signature</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('TYPED')}
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    mode === 'TYPED'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Type className="w-3 h-3" />
                  <span>Type Script</span>
                </button>
              </div>
            </div>

            {mode === 'DRAWN' ? (
              <div className="space-y-2">
                <div className="relative border-2 border-dashed border-teal-300 dark:border-teal-800 rounded-2xl bg-slate-50/50 dark:bg-slate-950/40 p-2 overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    className="w-full h-36 bg-white dark:bg-slate-900 rounded-xl cursor-crosshair touch-none shadow-inner"
                  />

                  <div className="absolute bottom-6 left-6 right-6 pointer-events-none flex items-center justify-between text-[10px] font-mono text-slate-400 border-b border-dashed border-slate-300 dark:border-slate-700 pb-1">
                    <span>Sign above this baseline</span>
                    <span className="text-[9px]">X ____________________</span>
                  </div>

                  {!hasDrawn && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <span className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                        <PenTool className="w-3.5 h-3.5 text-teal-600" />
                        Use mouse or finger to sign here
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Biometric stroke vector capture active</span>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear Pad</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {CURSIVE_FONTS.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => setSelectedFont(font.id)}
                      className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                        selectedFont === font.id
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 shadow-xs'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-slate-500 block mb-1">
                        {font.name}
                      </span>
                      <span className={`text-base text-teal-900 dark:text-teal-200 ${font.style}`}>
                        {signerName.trim() || 'Your Signature'}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
                  <span className="text-[10px] text-slate-400 block mb-1 font-mono">
                    Official Document Signature Preview:
                  </span>
                  <div className="h-16 flex items-center justify-center">
                    <span
                      className={`text-2xl text-teal-950 dark:text-teal-100 ${
                        selectedFont === 'dancing'
                          ? 'font-serif italic tracking-wider'
                          : selectedFont === 'casual'
                          ? 'font-mono italic tracking-widest'
                          : 'font-serif italic font-semibold'
                      }`}
                    >
                      {signerName.trim() || 'Mohammed Kamau'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
              />
              <span className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                I, <strong className="text-teal-950 dark:text-teal-200">{signerName.trim() || '[Full Legal Name]'}</strong> (National ID: <strong className="font-mono">{signerIdNumber.trim() || '[ID Number]'}</strong>), confirm that I have read and agree to all terms of this Tenancy Agreement and hereby execute this document electronically with full legal intent and effect.
              </span>
            </label>
          </div>

          {validationError && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || (mode === 'DRAWN' && !hasDrawn) || !consentAccepted || !signerName.trim() || !signerIdNumber.trim()}
              className="flex-1 py-3 px-4 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Sealing Digital Signature & Hash...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Execute & Legally Sign Agreement</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
