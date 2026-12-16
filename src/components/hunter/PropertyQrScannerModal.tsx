import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Flashlight,
  ImagePlus,
  KeyRound,
  MapPin,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  SwitchCamera,
  X,
  AlertCircle,
  ArrowRight,
  BedDouble,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import {
  buildUniquePropertyQrId,
  buildPropertyQrScanUrl,
  resolvePropertyFromQrPayload,
  QrPayloadMatch,
} from '../../utils/propertyQrPass.ts';
import {
  openPaymentVerifyModal,
  parsePaymentVerifyIdentifier,
} from '../../utils/receiptPdfGenerator.ts';

interface PropertyQrScannerModalProps {
  properties: Property[];
  onClose: () => void;
  onPropertyFound: (property: Property, qrRef?: string) => void;
  onOpenEmergencyPass?: (property: Property) => void;
}

type CameraStatus =
  | 'initializing'
  | 'scanning'
  | 'permission_denied'
  | 'no_camera'
  | 'unsupported'
  | 'error';

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
}

export const PropertyQrScannerModal: React.FC<PropertyQrScannerModalProps> = ({
  properties,
  onClose,
  onPropertyFound,
  onOpenEmergencyPass,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanTimestampRef = useRef<number>(0);
  const sessionCounterRef = useRef<number>(0);

  const [activeMode, setActiveMode] = useState<'camera' | 'manual'>('camera');
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('initializing');
  const [cameraErrorMsg, setCameraErrorMsg] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [manualInput, setManualInput] = useState('');
  const [decodeFeedback, setDecodeFeedback] = useState<{
    type: 'error' | 'info';
    message: string;
  } | null>(null);
  const [matchedResult, setMatchedResult] = useState<QrPayloadMatch | null>(null);

  const stopCameraStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const handleDecodedPayload = useCallback(
    (rawValue: string) => {
      const cleaned = rawValue.trim();
      if (!cleaned) return;

      const paymentRef = parsePaymentVerifyIdentifier(cleaned);
      if (paymentRef) {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(60);
          } catch {
            // Ignore vibration restrictions
          }
        }
        stopCameraStream();
        onClose();
        openPaymentVerifyModal(paymentRef);
        return;
      }

      const resolved = resolvePropertyFromQrPayload(cleaned, properties);
      if (resolved) {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(60);
          } catch {
            // Ignore vibration restrictions
          }
        }
        stopCameraStream();
        setDecodeFeedback(null);
        setMatchedResult(resolved);
      } else {
        setDecodeFeedback({
          type: 'error',
          message: `Scanned QR code "${cleaned.slice(0, 48)}${
            cleaned.length > 48 ? '...' : ''
          }" is not linked to a registered Roomee unit sign or payment receipt.`,
        });
      }
    },
    [onClose, properties, stopCameraStream]
  );

  // Auto-open property details shortly after a match unless user interacts first
  useEffect(() => {
    if (!matchedResult) return;
    const timer = window.setTimeout(() => {
      onPropertyFound(matchedResult.property, matchedResult.qrRef);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [matchedResult, onPropertyFound]);

  const startCameraAndScan = useCallback(async () => {
    stopCameraStream();
    setDecodeFeedback(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraStatus('unsupported');
      setCameraErrorMsg(
        'Live camera access is unavailable in this browser context. Upload a sign photo or enter the Roomee QR reference code below.'
      );
      return;
    }

    const currentSession = ++sessionCounterRef.current;
    setCameraStatus('initializing');
    setCameraErrorMsg('');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        // Fallback if exact facingMode constraints fail on desktop webcams
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      // If modal closed or restarted while awaiting permission, immediately release camera
      if (currentSession !== sessionCounterRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        try {
          const caps = videoTrack.getCapabilities() as ExtendedTrackCapabilities;
          setTorchSupported(Boolean(caps?.torch));
        } catch {
          setTorchSupported(false);
        }
      }

      const videoEl = videoRef.current;
      if (!videoEl) {
        stopCameraStream();
        return;
      }

      videoEl.srcObject = stream;
      await videoEl.play();

      if (currentSession !== sessionCounterRef.current) {
        stopCameraStream();
        return;
      }

      setCameraStatus('scanning');

      const scanFrame = (timestamp: number) => {
        if (currentSession !== sessionCounterRef.current) return;

        const video = videoRef.current;
        if (!video || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
          rafRef.current = requestAnimationFrame(scanFrame);
          return;
        }

        // Throttle QR decoding to ~8 fps to keep UI smooth and save battery
        if (timestamp - lastScanTimestampRef.current >= 120) {
          lastScanTimestampRef.current = timestamp;

          const vw = video.videoWidth;
          const vh = video.videoHeight;

          if (vw > 0 && vh > 0) {
            const canvas = canvasRef.current || document.createElement('canvas');
            canvasRef.current = canvas;

            const scale = Math.min(1, 720 / Math.max(vw, vh));
            const targetW = Math.max(1, Math.floor(vw * scale));
            const targetH = Math.max(1, Math.floor(vh * scale));

            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }

            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, targetW, targetH);
              const imageData = ctx.getImageData(0, 0, targetW, targetH);
              const code = jsQR(imageData.data, targetW, targetH, {
                inversionAttempts: 'attemptBoth',
              });

              if (code && code.data) {
                const paymentRef = parsePaymentVerifyIdentifier(code.data);
                const match = resolvePropertyFromQrPayload(code.data, properties);
                if (paymentRef || match) {
                  handleDecodedPayload(code.data);
                  return;
                } else {
                  setDecodeFeedback({
                    type: 'error',
                    message: `Detected unrecognized QR ("${code.data.slice(
                      0,
                      36
                    )}"). Aim at a Roomee unit sign or receipt QR code.`,
                  });
                }
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err: any) {
      if (currentSession !== sessionCounterRef.current) return;
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraStatus('permission_denied');
        setCameraErrorMsg(
          'Camera permission was denied. Enable camera access in browser settings, upload a photo of the sign, or enter the Roomee QR code manually.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraStatus('no_camera');
        setCameraErrorMsg(
          'No active camera was found on this device. Upload a photo of the Roomee sign or enter the QR ID manually.'
        );
      } else {
        setCameraStatus('error');
        setCameraErrorMsg(
          err?.message ||
            'Could not access the camera stream. Try switching camera lens, uploading a photo, or entering the unit code manually.'
        );
      }
    }
  }, [facingMode, handleDecodedPayload, properties, stopCameraStream]);

  useEffect(() => {
    if (activeMode === 'camera' && !matchedResult) {
      startCameraAndScan();
    } else {
      stopCameraStream();
    }
    return () => {
      sessionCounterRef.current += 1;
      stopCameraStream();
    };
  }, [activeMode, matchedResult, startCameraAndScan, stopCameraStream]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const nextState = !torchOn;
    try {
      const constraint: ExtendedConstraintSet = { torch: nextState };
      await track.applyConstraints({ advanced: [constraint] });
      setTorchOn(nextState);
    } catch {
      setDecodeFeedback({
        type: 'info',
        message: 'Flashlight control is not supported on this lens.',
      });
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setDecodeFeedback({ type: 'info', message: 'Scanning uploaded sign photo...' });

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvasRef.current = canvas;
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.floor(img.width * scale));
        const h = Math.max(1, Math.floor(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setDecodeFeedback({
            type: 'error',
            message: 'Unable to process image canvas in this browser.',
          });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imageData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          handleDecodedPayload(code.data);
        } else {
          setDecodeFeedback({
            type: 'error',
            message:
              'No QR code was detected in that photo. Ensure the Roomee QR square is well-lit and in focus.',
          });
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setDecodeFeedback({
        type: 'error',
        message: 'Could not read that image file.',
      });
    };

    img.src = objectUrl;
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) {
      setDecodeFeedback({
        type: 'error',
        message: 'Enter a Roomee QR code (e.g. RM-QR-...), scan URL, or unit ID.',
      });
      return;
    }
    handleDecodedPayload(manualInput);
  };

  const handleClose = () => {
    sessionCounterRef.current += 1;
    stopCameraStream();
    onClose();
  };

  const quickTestProperties = properties.slice(0, 4);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Scan Roomee Unit QR Sign"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#11192B] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh] animate-slide-up">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                Scan Roomee Unit Sign
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Point camera at a physical property QR placard for instant unit details
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close QR scanner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        {!matchedResult && (
          <div className="px-4 pt-3 pb-2 bg-slate-50 dark:bg-[#0B1220] border-b border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveMode('camera')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeMode === 'camera'
                    ? 'bg-white dark:bg-[#172033] text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera Scan</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('manual')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeMode === 'manual'
                    ? 'bg-white dark:bg-[#172033] text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Enter Sign ID</span>
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {matchedResult ? (
            /* Matched Property Card */
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">
                    Verified Roomee Sign Matched
                  </span>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 block truncate">
                    {matchedResult.qrRef || buildUniquePropertyQrId(matchedResult.property)}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60">
                <div className="flex gap-3.5 p-3.5">
                  <img
                    src={matchedResult.property.images[0]}
                    alt={matchedResult.property.title}
                    className="w-24 h-24 rounded-xl object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {matchedResult.property.title}
                        </span>
                        {matchedResult.property.isVerified && (
                          <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span className="truncate">
                          {matchedResult.property.unitNumber} · {matchedResult.property.neighborhood}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-sm font-extrabold text-teal-700 dark:text-teal-300 tabular-nums">
                        KSh {matchedResult.property.rentMonthly.toLocaleString()}/mo
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <BedDouble className="w-3.5 h-3.5" />
                        {matchedResult.property.bedrooms === 0
                          ? 'Studio'
                          : `${matchedResult.property.bedrooms} Bed`}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onPropertyFound(matchedResult.property, matchedResult.qrRef)
                  }
                  className="flex-1 py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <span>Open Property Details</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {onOpenEmergencyPass && (
                  <button
                    type="button"
                    onClick={() => onOpenEmergencyPass(matchedResult.property)}
                    className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Caretaker Pass
                  </button>
                )}
              </div>
            </div>
          ) : activeMode === 'camera' ? (
            /* Live Camera Scanner Viewfinder */
            <div className="space-y-3.5">
              <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${
                    cameraStatus === 'scanning' ? 'opacity-100' : 'opacity-25'
                  } transition-opacity`}
                />

                {/* Viewfinder Overlay when scanning */}
                {cameraStatus === 'scanning' && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                    <div className="relative w-52 h-52 sm:w-56 sm:h-56">
                      {/* Corner brackets */}
                      <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-teal-400 rounded-tl-xl" />
                      <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-teal-400 rounded-tr-xl" />
                      <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-teal-400 rounded-bl-xl" />
                      <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-teal-400 rounded-br-xl" />
                      {/* Scanning sweep */}
                      <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-teal-400 to-transparent animate-pulse shadow-[0_0_12px_rgba(45,212,191,0.9)]" />
                    </div>
                    <div className="mt-4 px-3 py-1 rounded-full bg-slate-950/75 border border-white/15 backdrop-blur-xs text-[11px] font-semibold text-white flex items-center gap-1.5">
                      <ScanLine className="w-3.5 h-3.5 text-teal-400" />
                      <span>Align Roomee QR sign inside frame</span>
                    </div>
                  </div>
                )}

                {/* Top Camera Controls Overlay */}
                {cameraStatus === 'scanning' && (
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    {torchSupported && (
                      <button
                        type="button"
                        onClick={handleToggleTorch}
                        className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${
                          torchOn
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-slate-950/65 text-white border-white/20 hover:bg-slate-900'
                        }`}
                        title={torchOn ? 'Turn off flashlight' : 'Turn on flashlight'}
                      >
                        <Flashlight className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setFacingMode((prev) =>
                          prev === 'environment' ? 'user' : 'environment'
                        )
                      }
                      className="w-9 h-9 rounded-full bg-slate-950/65 hover:bg-slate-900 text-white border border-white/20 backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer"
                      title="Switch camera lens"
                    >
                      <SwitchCamera className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Initializing / Error States */}
                {cameraStatus === 'initializing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-white gap-2.5">
                    <div className="w-10 h-10 rounded-full border-2 border-teal-400 border-t-transparent animate-spin" />
                    <p className="text-xs font-semibold text-slate-200">
                      Starting camera viewfinder...
                    </p>
                  </div>
                )}

                {cameraStatus !== 'initializing' && cameraStatus !== 'scanning' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-5 bg-slate-950/85 text-white gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 max-w-xs">
                      <p className="text-xs font-bold text-white">
                        {cameraStatus === 'permission_denied'
                          ? 'Camera Permission Required'
                          : cameraStatus === 'no_camera'
                          ? 'No Camera Detected'
                          : 'Camera Unavailable'}
                      </p>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {cameraErrorMsg}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={startCameraAndScan}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retry Camera</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveMode('manual')}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer border border-slate-700"
                      >
                        Enter Sign ID
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Upload Photo of QR Sign button */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Have a photo of the Roomee sign?
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Scan an image from your gallery or screenshots
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer shadow-2xs"
                >
                  <ImagePlus className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Scan Photo</span>
                </button>
              </div>
            </div>
          ) : (
            /* Manual Sign Code / URL Lookup */
            <div className="space-y-4">
              <form onSubmit={handleManualSubmit} className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Roomee Sign Reference ID or Scan URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="e.g. RM-QR-SUNRIS-3F8A12 or property link"
                    className="flex-1 px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-teal-500 font-medium"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer"
                  >
                    Lookup
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Printed beneath every physical Roomee door & gate QR placard.
                </p>
              </form>

              {quickTestProperties.length > 0 && (
                <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                    Quick-Lookup Verified Unit Signs
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {quickTestProperties.map((prop) => {
                      const qrId = buildUniquePropertyQrId(prop);
                      const scanUrl = buildPropertyQrScanUrl(prop.id, qrId);
                      return (
                        <button
                          key={prop.id}
                          type="button"
                          onClick={() => handleDecodedPayload(scanUrl)}
                          className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-800 hover:border-teal-400/60 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer group"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {prop.title} · {prop.unitNumber}
                            </p>
                            <p className="text-[11px] font-mono text-teal-700 dark:text-teal-400 truncate">
                              {qrId}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 group-hover:text-teal-700 dark:group-hover:text-teal-300 shrink-0">
                            Look Up
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Feedback banner */}
          {decodeFeedback && !matchedResult && (
            <div
              className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 border ${
                decodeFeedback.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                  : 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/60 text-teal-800 dark:text-teal-300'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{decodeFeedback.message}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
