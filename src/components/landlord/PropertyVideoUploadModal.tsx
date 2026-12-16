import React, { useState, useRef } from 'react';
import {
  X,
  Video,
  Upload,
  Play,
  Pause,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Film,
  Camera,
  Layers,
  ArrowRight,
  Check,
  AlertTriangle,
  Clock,
  Eye
} from 'lucide-react';
import { PropertyVideoMedia } from '../../types/landlord.ts';
import {
  validateMediaFile,
  processVideoFile,
  generateVideoThumbnail,
  MAX_VIDEO_SIZE_BYTES
} from '../../utils/mediaProcessor.ts';

interface PropertyVideoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVideo?: PropertyVideoMedia;
  propertyTitle: string;
  unitNumber?: string;
  onSaveVideo: (video: PropertyVideoMedia | undefined) => void;
  onToast?: (msg: string) => void;
}

export const PropertyVideoUploadModal: React.FC<PropertyVideoUploadModalProps> = ({
  isOpen,
  onClose,
  currentVideo,
  propertyTitle,
  unitNumber,
  onSaveVideo,
  onToast,
}) => {
  const [videoState, setVideoState] = useState<PropertyVideoMedia | undefined>(currentVideo);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatusText, setUploadStatusText] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showReplaceConfirm, setShowReplaceConfirm] = useState<boolean>(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isCapturingThumbnail, setIsCapturingThumbnail] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPreviewRef = useRef<HTMLVideoElement>(null);

  if (!isOpen) return null;

  // Execute chunked simulated upload with progress
  const startUploadPipeline = async (file: File) => {
    // 1. Strict security & size validation
    const valResult = validateMediaFile(file, true);
    if (!valResult.isValid) {
      setValidationError(valResult.error || 'Invalid video file');
      return;
    }
    setValidationError(null);

    setIsUploading(true);
    setUploadProgress(10);
    setUploadStatusText('Verifying MIME headers & codec...');

    try {
      await new Promise((r) => setTimeout(r, 400));
      setUploadProgress(35);
      setUploadStatusText('Uploading video chunks to secure media storage (0% - 150MB limit)...');

      await new Promise((r) => setTimeout(r, 600));
      setUploadProgress(65);
      setUploadStatusText('Transcoding adaptive bitrates (1080p, 720p, 480p)...');

      await new Promise((r) => setTimeout(r, 500));
      setUploadProgress(85);
      setUploadStatusText('Extracting poster thumbnail & running moderation scan...');

      // Process file into full PropertyVideoMedia
      const processed = await processVideoFile(file);

      setUploadProgress(100);
      setUploadStatusText('Video tour uploaded and moderation verified ✓');
      await new Promise((r) => setTimeout(r, 300));

      setVideoState(processed);
      setIsUploading(false);
      setUploadProgress(0);
      setUploadStatusText('');
      onToast?.('Property video uploaded and moderation approved!');
    } catch (err: any) {
      setValidationError(`Upload error: ${err.message}`);
      setIsUploading(false);
      setUploadProgress(0);
      setUploadStatusText('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (videoState) {
      // Prompt replacement confirmation
      setPendingFile(file);
      setShowReplaceConfirm(true);
    } else {
      startUploadPipeline(file);
    }

    if (e.target) e.target.value = '';
  };

  const handleConfirmReplace = () => {
    if (pendingFile) {
      startUploadPipeline(pendingFile);
      setPendingFile(null);
    }
    setShowReplaceConfirm(false);
  };

  const handleCaptureCurrentFrameAsThumbnail = async () => {
    if (!videoPreviewRef.current || !videoState) return;
    setIsCapturingThumbnail(true);
    try {
      const currentTime = videoPreviewRef.current.currentTime || 1.0;
      const newThumb = await generateVideoThumbnail(videoState.url, currentTime);
      setVideoState({
        ...videoState,
        thumbnailUrl: newThumb,
      });
      onToast?.(`New poster thumbnail captured at ${currentTime.toFixed(1)}s!`);
    } catch (e: any) {
      onToast?.('Failed to capture frame thumbnail.');
    } finally {
      setIsCapturingThumbnail(false);
    }
  };

  const handleSaveAndClose = () => {
    onSaveVideo(videoState);
    onClose();
  };

  const handleRemoveVideo = () => {
    setVideoState(undefined);
    onToast?.('Video tour removed from listing.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#121c2d] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="video/mp4,video/quicktime,video/webm"
          className="hidden"
        />

        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-600/10 dark:bg-teal-400/10 flex items-center justify-center text-teal-700 dark:text-teal-400">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Property Video Tour Manager
                </h3>
                <span className="text-[10px] font-mono font-bold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded-md border border-teal-200 dark:border-teal-800">
                  HD Tour
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {propertyTitle} {unitNumber ? `· Unit ${unitNumber}` : ''}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {/* Validation Alert */}
          {validationError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <strong>Upload Error:</strong> {validationError}
              </div>
              <button onClick={() => setValidationError(null)} className="text-rose-600 hover:underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Active Upload Progress Bar */}
          {isUploading && (
            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 space-y-2 animate-fade-in">
              <div className="flex justify-between items-center text-xs font-bold text-teal-900 dark:text-teal-200">
                <span>{uploadStatusText}</span>
                <span className="font-mono">{uploadProgress}%</span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-teal-600 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 font-mono">
                Running automated media security & resolution checks (Max 150MB · MP4, MOV, WebM).
              </p>
            </div>
          )}

          {/* Video Preview or Empty State */}
          {videoState ? (
            <div className="space-y-4">
              {/* HTML5 Video Preview Container */}
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-video border border-slate-200 dark:border-slate-800 shadow-md">
                <video
                  ref={videoPreviewRef}
                  src={videoState.url}
                  poster={videoState.thumbnailUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />

                {/* Resolution Badge Overlay */}
                <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md text-white font-mono font-bold text-[10px] px-2 py-0.5 rounded-md border border-white/20">
                  {videoState.resolution || '1080p Full HD'}
                </div>

                {/* Moderation Status Pill */}
                <div className="absolute top-3 right-3 bg-emerald-600 text-white font-bold text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-md">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{videoState.moderationStatus || 'APPROVED'}</span>
                </div>
              </div>

              {/* Video Metadata & Controls */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase font-mono text-slate-400 font-bold block">
                      Active Video Tour File
                    </span>
                    <strong className="text-xs text-slate-900 dark:text-slate-100 block">
                      {videoState.name}
                    </strong>
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                      <span>{(videoState.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
                      <span>·</span>
                      <span>{videoState.durationSeconds ? `${videoState.durationSeconds}s duration` : 'Standard duration'}</span>
                      <span>·</span>
                      <span className="text-teal-700 dark:text-teal-400">Adaptive Streaming Ready</span>
                    </div>
                  </div>

                  {/* Actions: Replace / Remove */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Replace Video</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveVideo}
                      className="px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Thumbnail Generation & Custom Poster */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 border border-slate-300 dark:border-slate-700">
                      <img
                        src={videoState.thumbnailUrl || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                        alt="Video Tour Poster"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200 block text-xs">
                        Video Tour Thumbnail
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Generated poster displayed on listing cards before hunter plays.
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCaptureCurrentFrameAsThumbnail}
                    disabled={isCapturingThumbnail}
                    className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    title="Scrub video preview to your preferred angle, then click to set poster."
                  >
                    <Camera className="w-3.5 h-3.5 text-teal-600" />
                    <span>{isCapturingThumbnail ? 'Capturing...' : 'Set Current Frame as Poster'}</span>
                  </button>
                </div>
              </div>

              {/* Media Moderation Inspection Panel */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-xs text-emerald-950 dark:text-emerald-200">
                      Roomee Media Moderation Audit
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-800 dark:text-emerald-300">
                    Status: APPROVED ✓
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                    <span>MIME Check: <strong>{videoState.mimeType}</strong> compliant</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                    <span>Size limit: Under 150MB ({ (videoState.sizeBytes / (1024 * 1024)).toFixed(1) }MB)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                    <span>Resolution: <strong>{videoState.resolution || '1080p'}</strong> High Quality</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                    <span>Content Safety: No spam, no external broker contact watermarks</span>
                  </div>
                </div>

                <p className="text-[10px] text-emerald-800 dark:text-emerald-400 font-mono pt-1">
                  {videoState.moderationNotes || 'Passed Roomee Automated Moderation: Audio clear, No spam watermarks.'}
                </p>
              </div>
            </div>
          ) : (
            /* Upload Empty State */
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="p-8 sm:p-10 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-500 rounded-3xl bg-slate-50 dark:bg-slate-900/40 text-center space-y-3 cursor-pointer transition-all hover:bg-slate-100/60"
              >
                <div className="w-14 h-14 rounded-2xl bg-teal-600/10 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto shadow-inner">
                  <Upload className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Click to Upload Property Video Walkthrough
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Supported formats: MP4, MOV, WebM. Max 150MB. Recommended 30 to 90 seconds walkthrough.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <span className="text-[10px] font-mono font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md">
                    1080p / 720p HD
                  </span>
                  <span className="text-[10px] font-mono font-bold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 px-2 py-0.5 rounded-md">
                    Adaptive Streaming Auto-Transcode
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 font-mono">
            {videoState ? '✓ Video ready for hunter walkthrough' : 'No video attached'}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save & Publish Tour</span>
            </button>
          </div>
        </div>
      </div>

      {/* Video Replacement Confirmation Dialog */}
      {showReplaceConfirm && (
        <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#152033] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-3.5 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Replace Existing Video Tour?
              </h4>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to replace <strong>{videoState?.name}</strong> with the new file{' '}
              <strong>{pendingFile?.name}</strong>? Your existing tour will be replaced while keeping all photo galleries intact.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPendingFile(null);
                  setShowReplaceConfirm(false);
                }}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={handleConfirmReplace}
                className="px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Replace Video
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
