import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Camera,
  CheckCircle2,
  Droplets,
  HelpCircle,
  ImagePlus,
  Phone,
  RefreshCw,
  Shield,
  SquareDashedBottom,
  Trash2,
  UserCheck,
  VideoOff,
  Wifi,
  Wrench,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { compressConditionImageFile } from '../../types/conditionReport.ts';

export type MaintenanceCategory =
  | 'Plumbing'
  | 'Electricity'
  | 'Water'
  | 'Security'
  | 'Doors/Windows'
  | 'Internet'
  | 'Other';

export type MaintenancePriority = 'Low' | 'Medium' | 'High' | 'Emergency';

export interface AssignedCaretakerSummary {
  id: string;
  name: string;
  role: string;
  phone: string;
  responseTime?: string;
  on_call_active?: boolean;
  active_shift_window?: string;
}

export interface PhotoEvidenceItem {
  id: string;
  url: string;
  caption: string;
  source: 'CAMERA' | 'UPLOAD';
  captured_at: string;
}

interface ReportMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId?: string;
  propertyTitle?: string;
  unitId?: string;
  tenantId?: string;
  tenantName?: string;
  tenantPhone?: string;
  assignedCaretaker?: AssignedCaretakerSummary;
  onSuccess: (newTicket: any, caretakerNotified?: any) => void;
}

const ROOM_AREAS = [
  'Kitchen',
  'Bathroom',
  'Living Room',
  'Bedroom',
  'Entry / Doors',
  'Balcony / Utility',
] as const;

const CATEGORIES: {
  label: MaintenanceCategory;
  icon: React.ComponentType<{ className?: string }>;
  commonItems: string[];
}[] = [
  {
    label: 'Plumbing',
    icon: Droplets,
    commonItems: ['Kitchen Sink Tap', 'Toilet Flush Valve', 'Under-Sink Pipe', 'Shower Mixer'],
  },
  {
    label: 'Electricity',
    icon: Zap,
    commonItems: ['Instant Shower Breaker', 'Wall Socket', 'Ceiling Light Fixture', 'MCB Panel'],
  },
  {
    label: 'Water',
    icon: Droplets,
    commonItems: ['Main Stopcock Valve', 'Water Meter Leak', 'Low Tank Pressure', 'Hot Water Line'],
  },
  {
    label: 'Security',
    icon: Shield,
    commonItems: ['Smart Door Keypad', 'Deadbolt Lock', 'Intercom Handset', 'Balcony Grill'],
  },
  {
    label: 'Doors/Windows',
    icon: SquareDashedBottom,
    commonItems: ['Window Latch', 'Sliding Door Track', 'Door Hinge', 'Cabinet Door'],
  },
  {
    label: 'Internet',
    icon: Wifi,
    commonItems: ['Fibre Wall Port', 'Router Power Supply', 'Ethernet Jack'],
  },
  {
    label: 'Other',
    icon: HelpCircle,
    commonItems: ['Floor Tile', 'Wall Paint / Damp', 'Wardrobe Rail'],
  },
];

const PRIORITY_STYLES: Record<
  MaintenancePriority,
  { active: string; inactive: string }
> = {
  Low: {
    active: 'border-slate-700 bg-slate-900 text-white dark:border-slate-300 dark:bg-slate-100 dark:text-slate-900',
    inactive: 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300',
  },
  Medium: {
    active: 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600',
    inactive: 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300',
  },
  High: {
    active: 'border-amber-600 bg-amber-600 text-white',
    inactive: 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-400',
  },
  Emergency: {
    active: 'border-rose-600 bg-rose-600 text-white',
    inactive: 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-rose-400',
  },
};

export const ReportMaintenanceModal: React.FC<ReportMaintenanceModalProps> = ({
  isOpen,
  onClose,
  propertyId = 'prop_sunrise',
  propertyTitle = 'Sunrise Apartments',
  unitId = 'Unit A4',
  tenantId = 'user_mohammed',
  tenantName = 'Mohammed Kamau',
  tenantPhone = '+254 712 345 678',
  assignedCaretaker = {
    id: 'host_james',
    name: 'James K.',
    role: 'Resident Caretaker',
    phone: '+254 722 000 111',
    responseTime: '15 mins',
  },
  onSuccess,
}) => {
  const [roomOrArea, setRoomOrArea] = useState<string>('Kitchen');
  const [category, setCategory] = useState<MaintenanceCategory>('Plumbing');
  const [brokenItem, setBrokenItem] = useState('');
  const [priority, setPriority] = useState<MaintenancePriority>('Medium');
  const [description, setDescription] = useState('');
  const [photoEvidence, setPhotoEvidence] = useState<PhotoEvidenceItem[]>([]);

  // Live camera stream state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoEvidenceItem | null>(null);

  // Submission & confirmation state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    ticket: any;
    caretakerNotified: any;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const fileUploadInputRef = useRef<HTMLInputElement | null>(null);

  const currentCategoryConfig = useMemo(
    () => CATEGORIES.find((c) => c.label === category) || CATEGORIES[0],
    [category]
  );

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setLightboxPhoto(null);
      setErrorMsg(null);
      setCameraError(null);
    }
    return () => {
      stopCameraStream();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const startCameraStream = async (preferredFacing: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera preview is not supported in this browser. Use "Device Camera / Upload" below.');
      return;
    }

    stopCameraStream();
    setIsStartingCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: preferredFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setIsCameraActive(true);

      // Attach stream after video element renders
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch (err: any) {
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or use "Device Camera / Upload".'
          : err?.name === 'NotFoundError'
          ? 'No camera hardware detected. Use "Device Camera / Upload" to attach evidence photos.'
          : 'Unable to open live camera. Use "Device Camera / Upload" to attach photos.';
      setCameraError(msg);
      setIsCameraActive(false);
    } finally {
      setIsStartingCamera(false);
    }
  };

  const handleToggleCameraFacing = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    if (isCameraActive) {
      void startCameraStream(nextFacing);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

    const nextItem: PhotoEvidenceItem = {
      id: `cam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      url: dataUrl,
      caption: brokenItem.trim() ? `${brokenItem.trim()} (${roomOrArea})` : `${roomOrArea} issue photo`,
      source: 'CAMERA',
      captured_at: new Date().toISOString(),
    };

    setPhotoEvidence((prev) => [...prev, nextItem].slice(0, 6));
    setErrorMsg(null);
  };

  const handleFilesSelected = async (
    files: FileList | null,
    source: 'CAMERA' | 'UPLOAD'
  ) => {
    if (!files || files.length === 0) return;
    setIsProcessingPhoto(true);
    setErrorMsg(null);
    setCameraError(null);

    try {
      const remainingSlots = Math.max(0, 6 - photoEvidence.length);
      const selected = Array.from(files).slice(0, remainingSlots || 1);
      const created: PhotoEvidenceItem[] = [];

      for (const file of selected) {
        if (!file.type.startsWith('image/')) continue;
        const compressedUrl = await compressConditionImageFile(file, 1280);
        created.push({
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          url: compressedUrl,
          caption: brokenItem.trim() ? `${brokenItem.trim()} (${roomOrArea})` : `${roomOrArea} issue photo`,
          source,
          captured_at: new Date().toISOString(),
        });
      }

      if (created.length > 0) {
        setPhotoEvidence((prev) => [...prev, ...created].slice(0, 6));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process the selected photo.');
    } finally {
      setIsProcessingPhoto(false);
      if (cameraCaptureInputRef.current) cameraCaptureInputRef.current.value = '';
      if (fileUploadInputRef.current) fileUploadInputRef.current.value = '';
    }
  };

  const handleUpdateCaption = (id: string, caption: string) => {
    setPhotoEvidence((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item))
    );
  };

  const handleRemovePhoto = (id: string) => {
    setPhotoEvidence((prev) => prev.filter((item) => item.id !== id));
  };

  const resetFormState = () => {
    setRoomOrArea('Kitchen');
    setCategory('Plumbing');
    setBrokenItem('');
    setPriority('Medium');
    setDescription('');
    setPhotoEvidence([]);
    setErrorMsg(null);
    setCameraError(null);
    setSubmittedReceipt(null);
    stopCameraStream();
  };

  const handleCloseModal = () => {
    resetFormState();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!brokenItem.trim()) {
      setErrorMsg('Specify the broken item or fixture in your unit.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Provide a clear description of the damage or malfunction.');
      return;
    }
    if (photoEvidence.length === 0) {
      setErrorMsg('Capture or attach at least one photo as evidence for the caretaker.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    stopCameraStream();

    try {
      const formattedTitle = `${brokenItem.trim()} (${roomOrArea})`;
      const res = await authClient.authFetch('/api/tenant/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId,
          propertyTitle,
          unitId,
          tenantId,
          tenantName,
          tenantPhone,
          category,
          priority,
          roomOrArea,
          brokenItem: brokenItem.trim(),
          title: formattedTitle,
          description: description.trim(),
          photos: photoEvidence.map((p) => p.url),
          photoEvidence,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.ticket) {
        window.dispatchEvent(
          new CustomEvent('roomee:maintenance-reported', {
            detail: { ticket: data.ticket, caretakerNotified: data.caretakerNotified },
          })
        );
        setSubmittedReceipt({
          ticket: data.ticket,
          caretakerNotified: data.caretakerNotified || assignedCaretaker,
        });
        onSuccess(data.ticket, data.caretakerNotified);
      } else {
        setErrorMsg(data.error || 'Failed to submit maintenance report.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while sending report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl roomee-glass-modal rounded-3xl overflow-hidden my-6 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Report Maintenance Issue
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate">{propertyTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700 dark:text-slate-300 shrink-0">{unitId}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">Notify {assignedCaretaker.name}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close maintenance modal"
            className="w-10 h-10 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/10 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {submittedReceipt ? (
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/30">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  Issue Logged &amp; Caretaker Notified
                </h3>
                <p className="text-emerald-800 dark:text-emerald-300">
                  Your report for <strong>{submittedReceipt.ticket.broken_item || submittedReceipt.ticket.title}</strong> in{' '}
                  <strong>{submittedReceipt.ticket.room_or_area || roomOrArea}</strong> has been dispatched.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Ticket Summary
                </span>
                <div className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {submittedReceipt.ticket.id}
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  {submittedReceipt.ticket.category} · Priority: {submittedReceipt.ticket.priority}
                </div>
                <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                  {submittedReceipt.ticket.photos?.length || 0} camera evidence photo(s) attached
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 space-y-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                  Assigned Caretaker Notified
                </span>
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                  <BellRing className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>{submittedReceipt.caretakerNotified?.name || assignedCaretaker.name}</span>
                </div>
                <div className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                  {submittedReceipt.caretakerNotified?.phone || assignedCaretaker.phone}
                </div>
                <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                  In-App Alert · SMS Dispatch Sent
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={resetFormState}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Report Another Issue
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. Room / Area */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Room or Area in {unitId}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ROOM_AREAS.map((area) => {
                  const active = roomOrArea === area;
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setRoomOrArea(area)}
                      className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-teal-500 dark:bg-teal-700'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Category */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Issue Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.label;
                  return (
                    <button
                      key={cat.label}
                      type="button"
                      onClick={() => setCategory(cat.label)}
                      className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Broken Item */}
            <div className="space-y-2">
              <label
                htmlFor="broken-item-input"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Broken Item or Fixture <span className="text-rose-500">*</span>
              </label>
              <input
                id="broken-item-input"
                type="text"
                value={brokenItem}
                onChange={(e) => setBrokenItem(e.target.value)}
                placeholder="e.g. Leaking kitchen sink trap or broken window latch"
                className="w-full min-h-[42px] px-3.5 py-2 roomee-glass-input rounded-xl text-xs"
                required
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {currentCategoryConfig.commonItems.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setBrokenItem(item)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Urgency / Priority */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Urgency Level
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['Low', 'Medium', 'High', 'Emergency'] as MaintenancePriority[]).map((p) => {
                  const active = priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active ? PRIORITY_STYLES[p].active : PRIORITY_STYLES[p].inactive
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Description */}
            <div className="space-y-1.5">
              <label
                htmlFor="maintenance-desc-input"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                Description of Broken Item <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="maintenance-desc-input"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what is broken, when it started, and preferred caretaker access hours..."
                className="w-full px-3.5 py-2.5 roomee-glass-input rounded-xl text-xs"
                required
              />
            </div>

            {/* 6. Camera Photo Evidence */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Camera Photo Evidence <span className="text-rose-500">*</span>
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {photoEvidence.length}/6 attached
                </span>
              </div>

              {/* Hidden file inputs for native camera and gallery fallback */}
              <input
                ref={cameraCaptureInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files, 'CAMERA')}
                className="hidden"
              />
              <input
                ref={fileUploadInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files, 'UPLOAD')}
                className="hidden"
              />

              {/* Live Camera Viewfinder */}
              {isCameraActive && (
                <div className="rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-950 relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-56 sm:h-64 object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleToggleCameraFacing}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Flip</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCaptureFrame}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Capture Photo</span>
                    </button>

                    <button
                      type="button"
                      onClick={stopCameraStream}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white/15 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <VideoOff className="w-3.5 h-3.5" />
                      <span>Close</span>
                    </button>
                  </div>
                </div>
              )}

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{cameraError}</span>
                </div>
              )}

              {/* Camera Action Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isStartingCamera || photoEvidence.length >= 6}
                  onClick={() => (isCameraActive ? stopCameraStream() : void startCameraStream())}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {isStartingCamera
                      ? 'Opening Camera...'
                      : isCameraActive
                      ? 'Stop Camera'
                      : 'Open Live Camera'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isProcessingPhoto || photoEvidence.length >= 6}
                  onClick={() => cameraCaptureInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Device Camera</span>
                </button>

                <button
                  type="button"
                  disabled={isProcessingPhoto || photoEvidence.length >= 6}
                  onClick={() => fileUploadInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-4 h-4 text-slate-500" />
                  <span>{isProcessingPhoto ? 'Processing...' : 'Upload Photo'}</span>
                </button>
              </div>

              {/* Captured Evidence Grid */}
              {photoEvidence.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {photoEvidence.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex gap-3 p-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(item)}
                        className="relative w-20 h-20 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 group cursor-pointer"
                        title="Preview photo"
                      >
                        <img
                          src={item.url}
                          alt={item.caption || `Evidence ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                          <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </span>
                      </button>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">
                            {item.source === 'CAMERA' ? 'Camera' : 'Uploaded'} ·{' '}
                            <span className="tabular-nums">
                              {new Date(item.captured_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(item.id)}
                            aria-label={`Remove evidence photo ${idx + 1}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={item.caption}
                          onChange={(e) => handleUpdateCaption(item.id, e.target.value)}
                          placeholder="Label broken item in photo..."
                          className="w-full px-2.5 py-1.5 rounded-lg roomee-glass-input text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 7. Assigned Caretaker Notification Target */}
            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/65 dark:bg-[#0B1220]/55 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-teal-700/10 dark:bg-teal-400/10 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    Assigned Caretaker: {assignedCaretaker.name}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 truncate">
                    {assignedCaretaker.role} · <span className="font-mono tabular-nums">{assignedCaretaker.phone}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300 shrink-0">
                <Phone className="w-3.5 h-3.5" />
                <span>
                  {assignedCaretaker.on_call_active
                    ? `On-Call (${assignedCaretaker.active_shift_window || 'Active'}) · Instant Alert`
                    : 'In-App + SMS Alert'}
                </span>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Notifying Caretaker...</span>
                  </>
                ) : (
                  <>
                    <BellRing className="w-4 h-4" />
                    <span>Submit &amp; Notify Caretaker</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Photo Lightbox */}
        {lightboxPhoto && (
          <div
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-xl w-full bg-slate-900 rounded-2xl overflow-hidden border border-slate-700"
            >
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.caption || 'Evidence photo'}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain bg-black"
              />
              <div className="p-3 flex items-center justify-between gap-3 text-xs text-slate-200 border-t border-slate-800">
                <span className="truncate">{lightboxPhoto.caption || 'Unit maintenance photo evidence'}</span>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer shrink-0"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
