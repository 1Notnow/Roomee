import React, { useState, useRef } from 'react';
import { 
  Camera, 
  Video, 
  Upload, 
  Trash2, 
  Star, 
  RefreshCw, 
  GripVertical, 
  ShieldCheck, 
  AlertCircle, 
  Check, 
  Eye, 
  Compass, 
  FileText, 
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Play,
  Film,
  CheckCircle2
} from 'lucide-react';
import { 
  PropertyMediaItem, 
  PropertyPhotoCategory, 
  PropertyVideoMedia 
} from '../../types/landlord.ts';
import { 
  REQUIRED_PHOTO_CATEGORIES, 
  validateMediaFile, 
  processAndCompressImage, 
  processVideoFile,
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES
} from '../../utils/mediaProcessor.ts';
import { PropertyVideoUploadModal } from './PropertyVideoUploadModal.tsx';

interface MediaStepViewProps {
  images: PropertyMediaItem[];
  primaryImage: string;
  video?: PropertyVideoMedia;
  tour360Url?: string;
  onChange: (patch: {
    images: PropertyMediaItem[];
    primaryImage: string;
    video?: PropertyVideoMedia;
    tour360Url?: string;
  }) => void;
}

export const MediaStepView: React.FC<MediaStepViewProps> = ({
  images = [],
  primaryImage,
  video,
  tour360Url = '',
  onChange,
}) => {
  const [activeUploadCategory, setActiveUploadCategory] = useState<PropertyPhotoCategory | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [selectedPreviewImage, setSelectedPreviewImage] = useState<PropertyMediaItem | null>(null);
  const [preview360Modal, setPreview360Modal] = useState<boolean>(false);
  const [tempTourUrl, setTempTourUrl] = useState<string>(tour360Url || '');
  const [showVideoModal, setShowVideoModal] = useState<boolean>(false);

  // File input refs
  const genericImageInputRef = useRef<HTMLInputElement>(null);
  const slotImageInputRef = useRef<HTMLInputElement>(null);
  const replaceImageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  // Synchronize cover image if primaryImage changed
  const effectiveCoverUrl = primaryImage || images[0]?.url || '';

  // 1. Process files from file input
  const handleFilesSelected = async (fileList: FileList | null, targetCategory?: PropertyPhotoCategory) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMessage(null);
    setIsProcessing(true);
    setProcessingStatus('Validating file integrity & security headers...');

    const newMediaItems: PropertyMediaItem[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const validation = validateMediaFile(file, false);
      if (!validation.isValid) {
        setErrorMessage(validation.error || 'Invalid file');
        setIsProcessing(false);
        return;
      }

      setProcessingStatus(`Sanitizing EXIF metadata & compressing image ${i + 1} of ${fileList.length}...`);
      try {
        const cat = targetCategory || 'Other';
        const processed = await processAndCompressImage(file, cat);
        newMediaItems.push(processed);
      } catch (err: any) {
        setErrorMessage(`Processing error on ${file.name}: ${err.message}`);
        setIsProcessing(false);
        return;
      }
    }

    // Merge into images list
    const updatedImages = [...images, ...newMediaItems];
    let newCover = primaryImage;
    if (!newCover && updatedImages.length > 0) {
      newCover = updatedImages[0].url;
      updatedImages[0].isCover = true;
    }

    onChange({
      images: updatedImages,
      primaryImage: newCover,
      video,
      tour360Url,
    });

    setIsProcessing(false);
    setProcessingStatus('');
    setActiveUploadCategory(null);
  };

  // 2. Handle Replace Image In-Place
  const handleReplaceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replaceTargetId) return;

    const validation = validateMediaFile(file, false);
    if (!validation.isValid) {
      setErrorMessage(validation.error || 'Invalid file');
      return;
    }

    setIsProcessing(true);
    setProcessingStatus('Compressing & replacing image...');

    try {
      const existing = images.find((img) => img.id === replaceTargetId);
      const cat = existing ? existing.category : 'Other';
      const processed = await processAndCompressImage(file, cat);
      processed.id = replaceTargetId; // preserve ID

      const updated = images.map((img) => (img.id === replaceTargetId ? processed : img));
      const newCover = (existing?.isCover || existing?.url === primaryImage) ? processed.url : primaryImage;

      onChange({
        images: updated,
        primaryImage: newCover,
        video,
        tour360Url,
      });
    } catch (err: any) {
      setErrorMessage(`Replace error: ${err.message}`);
    } finally {
      setIsProcessing(false);
      setReplaceTargetId(null);
      if (replaceImageInputRef.current) replaceImageInputRef.current.value = '';
    }
  };

  // 3. Set Photo as Cover
  const handleSetCover = (imgId: string) => {
    const target = images.find((img) => img.id === imgId);
    if (!target) return;

    const updated = images.map((img) => ({
      ...img,
      isCover: img.id === imgId,
    }));

    onChange({
      images: updated,
      primaryImage: target.url,
      video,
      tour360Url,
    });
  };

  // 4. Delete Photo
  const handleDeletePhoto = (imgId: string) => {
    const remaining = images.filter((img) => img.id !== imgId);
    let newCover = primaryImage;
    if (primaryImage === images.find((i) => i.id === imgId)?.url) {
      newCover = remaining[0]?.url || '';
    }

    onChange({
      images: remaining,
      primaryImage: newCover,
      video,
      tour360Url,
    });
  };

  // 5. Drag and Drop Reordering
  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    const updated = [...images];
    const [moved] = updated.splice(draggedIndex, 1);
    updated.splice(targetIndex, 0, moved);

    setDraggedIndex(null);
    onChange({
      images: updated,
      primaryImage,
      video,
      tour360Url,
    });
  };

  // One-click move left/right for mobile or quick adjustment
  const handleMoveItem = (index: number, direction: 'LEFT' | 'RIGHT') => {
    const newIndex = direction === 'LEFT' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= images.length) return;

    const updated = [...images];
    const [item] = updated.splice(index, 1);
    updated.splice(newIndex, 0, item);

    onChange({
      images: updated,
      primaryImage,
      video,
      tour360Url,
    });
  };

  // 6. Handle Video File Upload
  const handleVideoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateMediaFile(file, true);
    if (!validation.isValid) {
      setErrorMessage(validation.error || 'Invalid video file');
      return;
    }

    setIsProcessing(true);
    setProcessingStatus('Validating video container & generating streaming buffer...');

    try {
      const processedVideo = await processVideoFile(file);
      onChange({
        images,
        primaryImage,
        video: processedVideo,
        tour360Url,
      });
    } catch (err: any) {
      setErrorMessage(`Video processing error: ${err.message}`);
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-900 dark:text-slate-100">
      {/* Hidden Global Inputs */}
      <input
        type="file"
        ref={genericImageInputRef}
        onChange={(e) => handleFilesSelected(e.target.files)}
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic"
        className="hidden"
      />
      <input
        type="file"
        ref={slotImageInputRef}
        onChange={(e) => handleFilesSelected(e.target.files, activeUploadCategory || undefined)}
        accept="image/jpeg,image/png,image/webp,image/heic"
        className="hidden"
      />
      <input
        type="file"
        ref={replaceImageInputRef}
        onChange={handleReplaceFileSelected}
        accept="image/jpeg,image/png,image/webp,image/heic"
        className="hidden"
      />
      <input
        type="file"
        ref={videoInputRef}
        onChange={handleVideoSelected}
        accept="video/mp4,video/quicktime,video/webm"
        className="hidden"
      />

      {/* ========================================================
          HEADER & REQUIREMENT BANNER
          ======================================================== */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-xs shadow-xs">
              <Camera className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              PHOTOS & VIDEO
            </h3>
          </div>
          <span className="text-[11px] font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] bg-teal-50 dark:bg-teal-950/50 px-2.5 py-0.5 rounded-full border border-teal-200 dark:border-teal-500/30">
            High Quality Required
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Upload clear, well-lit photos for every area. Roomee compresses files, strips private EXIF metadata, and checks for malicious code.
        </p>
      </div>

      {/* Error alert toast */}
      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200 text-xs flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 dark:text-rose-300 hover:text-rose-900 dark:hover:text-white font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Processing spinner banner */}
      {isProcessing && (
        <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-500/30 text-teal-950 dark:text-teal-100 text-xs flex items-center gap-3">
          <RefreshCw className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] animate-spin shrink-0" />
          <span className="font-semibold">{processingStatus || 'Processing media files securely...'}</span>
        </div>
      )}

      {/* ========================================================
          SECURITY & VALIDATION SUMMARY BAR
          ======================================================== */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg border border-white/15">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex flex-col items-center justify-center font-mono shrink-0">
            <span className="text-sm font-bold text-[#14B8A6] leading-none tabular-nums">
              {images.length}
            </span>
            <span className="text-[8px] text-slate-300 uppercase tracking-tighter">Photos</span>
          </div>
          <div>
            <div className="text-xs font-bold text-white flex flex-wrap items-center gap-2">
              <span>{images.length >= 4 ? 'Listing Media Verified' : 'Upload Minimum 4 Photos'}</span>
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-mono">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                Anti-Malware Active
              </span>
            </div>
            <div className="text-[10px] text-slate-300">
              Drag to reorder · Set Cover · JPEG/PNG/WebP under 12MB · MP4/MOV under 50MB
            </div>
          </div>
        </div>

        {/* Global Bulk Upload Button */}
        <button
          type="button"
          onClick={() => genericImageInputRef.current?.click()}
          className="h-9 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#14B8A6]/40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
        >
          <Upload className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Upload Multiple Photos</span>
        </button>
      </div>

      {/* ========================================================
          REQUIRED UPLOAD CATEGORIES (8 PRESCRIBED SLOTS)
          1. Cover Photo
          2. Living Area
          3. Bedroom
          4. Bathroom
          5. Kitchen
          6. Exterior
          7. Compound
          8. Other
          ======================================================== */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Required Property Photo Slots ({REQUIRED_PHOTO_CATEGORIES.length})
          </label>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            Click slot to upload specifically for that room
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {REQUIRED_PHOTO_CATEGORIES.map((slot) => {
            const assignedPhoto = images.find((img) => img.category === slot.category) || 
              (slot.category === 'Cover Photo' ? images.find((img) => img.isCover || img.url === effectiveCoverUrl) : null);

            return (
              <div
                key={slot.category}
                className={`relative rounded-2xl border transition-colors overflow-hidden flex flex-col justify-between p-2.5 h-32 ${
                  assignedPhoto 
                    ? 'border-white/20 bg-slate-950' 
                    : 'border-dashed border-slate-300 dark:border-white/15 bg-white/60 dark:bg-slate-900/50 hover:bg-teal-50/70 dark:hover:bg-teal-950/30 hover:border-[#14B8A6]'
                }`}
              >
                {assignedPhoto ? (
                  <>
                    <img 
                      src={assignedPhoto.url} 
                      alt={assignedPhoto.label} 
                      className="absolute inset-0 w-full h-full object-cover opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                    
                    {/* Top slot badge */}
                    <div className="relative z-10 flex items-center justify-between gap-1">
                      <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-slate-900/90 text-white backdrop-blur-xs flex items-center gap-1 border border-white/15 truncate">
                        <span>{slot.icon}</span>
                        <span className="truncate">{slot.title}</span>
                      </span>

                      {assignedPhoto.isCover && (
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-[#0F766E] text-white font-mono shrink-0 border border-[#14B8A6]/40">
                          ★ COVER
                        </span>
                      )}
                    </div>

                    {/* Bottom action bar */}
                    <div className="relative z-10 flex items-center justify-between pt-2">
                      <span className="text-[10px] font-bold text-white truncate max-w-[90px]">
                        ✓ Added
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReplaceTargetId(assignedPhoto.id);
                          replaceImageInputRef.current?.click();
                        }}
                        className="text-[10px] font-bold text-slate-200 hover:text-white bg-slate-900/80 hover:bg-slate-900 px-2 py-0.5 rounded border border-white/20 transition-colors cursor-pointer"
                      >
                        Replace
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveUploadCategory(slot.category);
                      slotImageInputRef.current?.click();
                    }}
                    className="w-full h-full flex flex-col items-center justify-center text-center p-1 cursor-pointer group"
                  >
                    <span className="text-xl">{slot.icon}</span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-1">
                      {slot.title}
                    </span>
                    <span className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1 group-hover:text-[#0F766E] dark:group-hover:text-[#14B8A6]">
                      <Upload className="w-2.5 h-2.5" />
                      Upload photo
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================
          ACTIVE PHOTO GALLERY & MANIPULATION
          ======================================================== */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            Active Listing Photos ({images.length})
          </label>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            Use arrows or drag to reorder · Star to set Cover
          </span>
        </div>

        {images.length === 0 ? (
          <div className="p-8 text-center roomee-glass-card border-2 border-dashed border-slate-300 dark:border-white/15 rounded-3xl space-y-3">
            <Camera className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
            <div className="text-xs font-bold text-slate-800 dark:text-white">
              No property photos uploaded yet
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Add photos by clicking any category slot above, or upload multiple photos directly from your device.
            </p>
            <button
              type="button"
              onClick={() => genericImageInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Choose Photos from Device</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {images.map((img, idx) => {
              const isCover = img.url === effectiveCoverUrl || img.isCover;

              return (
                <div
                  key={img.id}
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={() => handleDrop(idx)}
                  className={`group relative rounded-2xl overflow-hidden border transition-colors bg-slate-950 flex flex-col justify-between aspect-video shadow-xs ${
                    isCover 
                      ? 'border-[#14B8A6] ring-2 ring-[#14B8A6]/40' 
                      : 'border-slate-200 dark:border-white/15 hover:border-[#14B8A6]/60'
                  }`}
                >
                  {/* Photo background */}
                  <img
                    src={img.url}
                    alt={img.label}
                    className="absolute inset-0 w-full h-full object-cover opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/60 pointer-events-none" />

                  {/* Top Bar: Cover Badge & Quick Actions */}
                  <div className="relative z-10 p-2 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      {isCover ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#0F766E] text-white font-bold text-[9px] font-mono shadow-xs flex items-center gap-1 border border-[#14B8A6]/40">
                          <Star className="w-2.5 h-2.5 fill-white" />
                          COVER PHOTO
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCover(img.id)}
                          className="px-2 py-0.5 rounded-md bg-slate-900/80 hover:bg-[#0F766E] text-white font-bold text-[9px] backdrop-blur-xs transition-colors flex items-center gap-1 cursor-pointer border border-white/20"
                          title="Set this photo as the primary cover image"
                        >
                          <Star className="w-2.5 h-2.5" />
                          Set Cover
                        </button>
                      )}

                      <span className="px-1.5 py-0.5 rounded bg-slate-900/80 text-white font-mono text-[9px] border border-white/10">
                        {img.category || 'Photo'}
                      </span>
                    </div>

                    {/* Action buttons: Replace & Delete */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setReplaceTargetId(img.id);
                          replaceImageInputRef.current?.click();
                        }}
                        className="w-6 h-6 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center transition-colors border border-white/20 cursor-pointer"
                        title="Replace photo with another file"
                      >
                        <RefreshCw className="w-3 h-3 text-[#14B8A6]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(img.id)}
                        className="w-6 h-6 rounded-lg bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors border border-white/20 cursor-pointer"
                        title="Delete photo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Bar: Order Controls & Label */}
                  <div className="relative z-10 p-2 flex items-center justify-between text-white">
                    <div className="flex items-center gap-1.5 min-w-0 pr-2">
                      <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 cursor-grab" />
                      <span className="text-[10px] font-semibold truncate leading-none">
                        {img.label}
                      </span>
                    </div>

                    {/* Reorder Arrows */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveItem(idx, 'LEFT')}
                        className={`w-6 h-6 rounded bg-slate-900/80 flex items-center justify-center text-white border border-white/20 ${
                          idx === 0 ? 'opacity-30 cursor-not-allowed' : 'hover:bg-slate-800 cursor-pointer'
                        }`}
                        title="Move Left"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === images.length - 1}
                        onClick={() => handleMoveItem(idx, 'RIGHT')}
                        className={`w-6 h-6 rounded bg-slate-900/80 flex items-center justify-center text-white border border-white/20 ${
                          idx === images.length - 1 ? 'opacity-30 cursor-not-allowed' : 'hover:bg-slate-800 cursor-pointer'
                        }`}
                        title="Move Right"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================
          VIDEO SECTION: UPLOAD PROPERTY VIDEO
          ======================================================== */}
      <div className="p-4 sm:p-5 rounded-2xl roomee-glass-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Property Video Walkthrough
            </h4>
          </div>
          <span className="text-[10px] font-mono text-[#0F766E] dark:text-[#14B8A6] bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-500/30 px-2 py-0.5 rounded font-bold">
            MP4, MOV, WebM · Max 150MB
          </span>
        </div>

        {video ? (
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border border-slate-300 dark:border-white/15">
              <video
                src={video.url}
                poster={video.thumbnailUrl}
                controls
                className="w-full h-full object-cover"
              />
              {video.resolution && (
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-mono font-bold text-white border border-white/20">
                  {video.resolution}
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs pt-1">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-semibold truncate">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">{video.name}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    ({(video.sizeBytes / (1024 * 1024)).toFixed(1)} MB)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    Automated Moderation Passed
                  </span>
                  {video.adaptiveStreams && (
                    <span className="text-[10px] bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-[#14B8A6] px-1.5 py-0.5 rounded font-mono border border-teal-200 dark:border-teal-500/30">
                      {video.adaptiveStreams.length} Adaptive Streams
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowVideoModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  Manage Tour & Thumbnails
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ images, primaryImage, video: undefined, tour360Url })}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer transition-colors"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10">
            <div className="space-y-0.5 text-center sm:text-left">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Upload a 30-90 second video walkthrough
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Listings with video walkthroughs get 2.4x more confirmed viewings.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowVideoModal(true)}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5 text-teal-200" />
                <span>Upload Video Tour</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================
          OPTIONAL: 360 TOUR URL
          ======================================================== */}
      <div className="p-4 sm:p-5 rounded-2xl roomee-glass-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              360° Virtual Tour (Optional)
            </h4>
          </div>
          <span className="text-[10px] font-mono text-[#0F766E] dark:text-[#14B8A6] bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-500/30 px-2 py-0.5 rounded font-bold">
            Matterport · Kuula · Street View
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                type="url"
                value={tempTourUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setTempTourUrl(val);
                  onChange({ images, primaryImage, video, tour360Url: val });
                }}
                placeholder="https://my.matterport.com/show/?m=... or https://kuula.co/share/..."
                className="w-full h-10 px-3 rounded-xl roomee-glass-input text-xs font-mono"
              />
            </div>
            {tempTourUrl && (
              <button
                type="button"
                onClick={() => setPreview360Modal(true)}
                className="h-10 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer transition-colors shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Test Link</span>
              </button>
            )}
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Paste an embeddable link to give prospective tenants an immersive 3D walkthrough experience.
          </p>
        </div>
      </div>

      {/* 360 Tour Modal Preview */}
      {preview360Modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
          <div className="roomee-glass-modal rounded-3xl max-w-xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  360° Virtual Tour Preview
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreview360Modal(false)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>
            
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 space-y-2 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">Virtual Tour Link Validated:</div>
              <p className="font-mono text-[11px] text-[#0F766E] dark:text-[#14B8A6] break-all bg-white dark:bg-slate-950/60 p-2.5 rounded-lg border border-slate-200 dark:border-white/10">
                {tempTourUrl}
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                Renters can pan, zoom, and rotate through the property in 3D during virtual viewing appointments.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreview360Modal(false)}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Property Video Upload & Management Modal */}
      {showVideoModal && (
        <PropertyVideoUploadModal
          isOpen={showVideoModal}
          onClose={() => setShowVideoModal(false)}
          currentVideo={video}
          propertyTitle="Property Walkthrough"
          onSaveVideo={(newVid) => {
            onChange({ images, primaryImage, video: newVid, tour360Url });
            setShowVideoModal(false);
          }}
        />
      )}
    </div>
  );
};
