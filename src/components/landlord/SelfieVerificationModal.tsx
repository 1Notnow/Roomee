import React, { useState, useEffect } from 'react';
import { Camera, RefreshCw, CheckCircle2, ShieldCheck, X, Sparkles, AlertCircle } from 'lucide-react';

interface SelfieVerificationModalProps {
  onClose: () => void;
  onVerified: (selfieUrl: string, confidence: number) => void;
  existingSelfieUrl?: string;
}

export const SelfieVerificationModal: React.FC<SelfieVerificationModalProps> = ({
  onClose,
  onVerified,
  existingSelfieUrl,
}) => {
  const [scanStep, setScanStep] = useState<'position' | 'scanning' | 'captured'>('position');
  const [countdown, setCountdown] = useState<number>(3);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(existingSelfieUrl || null);
  const [livenessScore, setLivenessScore] = useState<number>(98.7);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const sampleSelfies = [
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
  ];

  const handleStartScan = () => {
    setScanStep('scanning');
    setCountdown(3);
  };

  useEffect(() => {
    let timer: any;
    if (scanStep === 'scanning') {
      if (countdown > 0) {
        timer = setTimeout(() => {
          setCountdown((prev) => prev - 1);
        }, 1000);
      } else {
        // Capture simulation
        setIsProcessing(true);
        setTimeout(() => {
          const randomSelfie = sampleSelfies[Math.floor(Math.random() * sampleSelfies.length)];
          setCapturedPhoto(randomSelfie);
          setLivenessScore(parseFloat((97 + Math.random() * 2.8).toFixed(1)));
          setIsProcessing(false);
          setScanStep('captured');
        }, 1200);
      }
    }
    return () => clearTimeout(timer);
  }, [scanStep, countdown]);

  const handleConfirm = () => {
    if (capturedPhoto) {
      onVerified(capturedPhoto, livenessScore);
      onClose();
    }
  };

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setCapturedPhoto(reader.result as string);
        setLivenessScore(99.1);
        setScanStep('captured');
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in select-none">
      <div 
        className="roomee-glass-modal rounded-3xl max-w-sm w-full overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#0F766E] border border-[#14B8A6]/40 text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Biometric Selfie Verification
              </h3>
              <p className="text-[10px] text-slate-300">
                Matching facial features to National ID / Passport
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Viewport Box */}
        <div className="p-6 flex flex-col items-center">
          <div className="relative w-64 h-72 rounded-3xl overflow-hidden bg-slate-900 border-2 border-slate-700/80 shadow-inner flex flex-col items-center justify-center">
            {scanStep === 'captured' && capturedPhoto ? (
              <img
                src={capturedPhoto}
                alt="Captured selfie"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                {/* Simulated live camera background */}
                <div className="absolute inset-0 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 flex items-center justify-center opacity-90">
                  <div className="w-full h-full opacity-10 bg-[radial-gradient(#14B8A6_1px,transparent_1px)] [background-size:16px_16px]" />
                </div>

                {/* Face Silhouette Guide Oval */}
                <div className={`relative w-44 h-56 rounded-[50%] border-2 border-dashed transition-colors duration-300 flex items-center justify-center ${
                  scanStep === 'scanning'
                    ? 'border-[#14B8A6] bg-[#14B8A6]/10 shadow-[0_0_25px_rgba(20,184,166,0.35)]'
                    : 'border-white/60 bg-white/5'
                }`}>
                  {scanStep === 'scanning' ? (
                    <div className="text-center">
                      {isProcessing ? (
                        <div className="flex flex-col items-center gap-2">
                          <RefreshCw className="w-7 h-7 text-[#14B8A6] animate-spin" />
                          <span className="text-[11px] font-bold text-teal-200">
                            Analyzing facial vectors...
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <span className="text-3xl font-bold text-white font-mono tabular-nums">
                            {countdown}
                          </span>
                          <span className="text-[10px] text-teal-200 font-medium mt-1">
                            Hold still & blink
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center px-4">
                      <Camera className="w-8 h-8 text-white/70 mx-auto mb-2" />
                      <span className="text-[11px] text-white/90 font-medium">
                        Center your face inside the oval
                      </span>
                    </div>
                  )}
                </div>

                {/* Scanline laser during scanning */}
                {scanStep === 'scanning' && !isProcessing && (
                  <div className="absolute top-1/4 left-6 right-6 h-0.5 bg-[#14B8A6] shadow-[0_0_12px_#14B8A6]" />
                )}
              </>
            )}

            {/* Success badge over preview */}
            {scanStep === 'captured' && (
              <div className="absolute bottom-3 left-3 right-3 bg-slate-900/85 backdrop-blur-md rounded-xl p-2.5 border border-emerald-500/40 text-white flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="text-[11px] font-bold text-white">Liveness Confirmed</div>
                    <div className="text-[9px] text-slate-300 tabular-nums">Biometric Score: {livenessScore}%</div>
                  </div>
                </div>
                <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono font-bold border border-emerald-400/30">
                  PASSED
                </span>
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="w-full mt-5 space-y-2.5">
            {scanStep === 'position' && (
              <>
                <button
                  onClick={handleStartScan}
                  className="w-full h-11 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Start Biometric Scan (3s)</span>
                </button>

                <div className="flex items-center gap-2">
                  <label className="flex-1 h-9 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                    <span>Upload Selfie Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCustomUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    onClick={() => {
                      setCapturedPhoto(sampleSelfies[0]);
                      setLivenessScore(99.2);
                      setScanStep('captured');
                    }}
                    className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                    <span>Demo Photo</span>
                  </button>
                </div>
              </>
            )}

            {scanStep === 'scanning' && (
              <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                Please look directly at your screen with neutral expression.
              </p>
            )}

            {scanStep === 'captured' && (
              <div className="space-y-2">
                <button
                  onClick={handleConfirm}
                  className="w-full h-11 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Save & Confirm Identity</span>
                </button>

                <button
                  onClick={() => {
                    setScanStep('position');
                    setCapturedPhoto(null);
                  }}
                  className="w-full h-9 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retake Photo</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
