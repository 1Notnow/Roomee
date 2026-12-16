import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bath,
  BedDouble,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Gauge,
  Home,
  ImagePlus,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sofa,
  Trash2,
  UtensilsCrossed,
  X,
  ZoomIn,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import {
  CONDITION_REPORT_SYNC_EVENT,
  DEFECT_CATEGORIES,
  MoveInConditionReportRecord,
  MoveInDefectRecord,
  MoveInDefectSeverity,
  MoveInRoomConditionStatus,
  MoveInRoomInspection,
  SAMPLE_ROOM_INTAKE_PHOTOS,
  compressConditionImageFile,
  getConditionReportStats,
} from '../../types/conditionReport.ts';

interface MoveInConditionReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId?: string;
  tenantName?: string;
  propertyName?: string;
  unitNumber?: string;
  leaseId?: string;
  onSynced?: (report: MoveInConditionReportRecord) => void;
  onToast?: (msg: string) => void;
}

const ROOM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  sofa: Sofa,
  utensils: UtensilsCrossed,
  bed: BedDouble,
  bath: Bath,
  lock: Lock,
  gauge: Gauge,
  home: Home,
};

export const MoveInConditionReportModal: React.FC<MoveInConditionReportModalProps> = ({
  isOpen,
  onClose,
  tenantId = 'user_mohammed',
  tenantName = 'Mohammed Kamau',
  propertyName = 'Sunrise Apartments',
  unitNumber = 'Unit A4',
  leaseId = 'lease_sunrise_a4',
  onSynced,
  onToast,
}) => {
  const [report, setReport] = useState<MoveInConditionReportRecord | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string>('room_living');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Defect logger form state
  const [isAddingDefect, setIsAddingDefect] = useState(false);
  const [defectTitle, setDefectTitle] = useState('');
  const [defectCategory, setDefectCategory] = useState<string>('Plumbing');
  const [defectSeverity, setDefectSeverity] = useState<MoveInDefectSeverity>('Minor');
  const [defectDescription, setDefectDescription] = useState('');
  const [defectPhotos, setDefectPhotos] = useState<string[]>([]);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const defectPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const buildFallbackReport = (defaultRooms?: MoveInRoomInspection[]): MoveInConditionReportRecord => {
    const nowIso = new Date().toISOString();
    return {
      id: `cond_${Date.now()}`,
      lease_id: leaseId,
      property_id: 'prop_sunrise',
      property_title: propertyName,
      unit_id: unitNumber,
      tenant_id: tenantId,
      tenant_name: tenantName,
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Sunrise Properties Ltd)',
      inspection_date: nowIso.slice(0, 10),
      meter_readings: {
        electricity: '',
        water: '',
        keys_handed_over: 3,
      },
      general_notes: '',
      status: 'IN_PROGRESS',
      tenant_signed_at: null,
      landlord_acknowledged_at: null,
      landlord_review_notes: null,
      rooms: defaultRooms || [],
      created_at: nowIso,
      updated_at: nowIso,
    };
  };

  const loadReport = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch(`/api/tenant/condition-reports?tenantId=${encodeURIComponent(tenantId)}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to load move-in condition report.');
      }

      const active =
        (Array.isArray(data.reports) && data.reports[0]) ||
        buildFallbackReport(data.defaultRooms);
      setReport(active);
      if (active.rooms?.length > 0 && !active.rooms.some((r: MoveInRoomInspection) => r.id === activeRoomId)) {
        setActiveRoomId(active.rooms[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error while fetching move-in inspection report.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadReport();
      setStatusBanner(null);
      setIsAddingDefect(false);
    }
  }, [isOpen, tenantId]);

  const activeRoom = useMemo(() => {
    if (!report?.rooms?.length) return null;
    return report.rooms.find((r) => r.id === activeRoomId) || report.rooms[0];
  }, [report, activeRoomId]);

  const stats = useMemo(() => getConditionReportStats(report), [report]);

  const isLockedAfterAcknowledgement = report?.status === 'ACKNOWLEDGED';

  const persistDraftToServer = async (
    nextReport: MoveInConditionReportRecord,
    quiet = false
  ): Promise<MoveInConditionReportRecord | null> => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch('/api/tenant/condition-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextReport),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to sync condition report.');
      }
      setReport(data.report);
      window.dispatchEvent(new CustomEvent(CONDITION_REPORT_SYNC_EVENT, { detail: data.report }));
      onSynced?.(data.report);
      if (!quiet) {
        setStatusBanner('Saved and synced with Landlord Portal.');
        onToast?.('Move-in inspection progress synced to Landlord portal.');
      }
      return data.report;
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save condition report.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const mutateRoom = (
    roomId: string,
    updater: (room: MoveInRoomInspection) => MoveInRoomInspection,
    autoSync = false
  ) => {
    if (!report) return;
    const nextRooms = report.rooms.map((room) => (room.id === roomId ? updater(room) : room));
    const nextReport: MoveInConditionReportRecord = {
      ...report,
      rooms: nextRooms,
      updated_at: new Date().toISOString(),
    };
    setReport(nextReport);
    if (autoSync) {
      void persistDraftToServer(nextReport, true);
    }
  };

  const handleRoomStatusChange = (roomId: string, status: MoveInRoomConditionStatus) => {
    if (isLockedAfterAcknowledgement) return;
    mutateRoom(
      roomId,
      (room) => ({
        ...room,
        condition_status: status,
        last_updated_at: new Date().toISOString(),
      }),
      true
    );
  };

  const handleChecklistToggle = (roomId: string, checklistItemId: string) => {
    if (isLockedAfterAcknowledgement) return;
    mutateRoom(roomId, (room) => ({
      ...room,
      checklist_items: room.checklist_items.map((item) =>
        item.id === checklistItemId ? { ...item, ok: !item.ok } : item
      ),
    }));
  };

  const handleFilesSelected = async (files: FileList | null, target: 'room' | 'defect') => {
    if (!files || files.length === 0 || !activeRoom || isLockedAfterAcknowledgement) return;
    setIsCompressingPhoto(true);
    setErrorMsg(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, 4)) {
        const compressed = await compressConditionImageFile(file, 1024);
        urls.push(compressed);
      }
      if (target === 'defect') {
        setDefectPhotos((prev) => [...prev, ...urls].slice(0, 4));
      } else {
        const nowIso = new Date().toISOString();
        mutateRoom(
          activeRoom.id,
          (room) => ({
            ...room,
            condition_status: room.condition_status === 'PENDING' ? 'GOOD' : room.condition_status,
            photos: [
              ...room.photos,
              ...urls.map((url, idx) => ({
                id: `cphoto_${Date.now()}_${idx}`,
                url,
                caption: `${room.room_name} intake photo`,
                captured_at: nowIso,
              })),
            ].slice(0, 8),
          }),
          true
        );
        setStatusBanner(`Captured & synced ${urls.length} photo(s) for ${activeRoom.room_name}.`);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to process selected image.');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleAddSamplePhoto = () => {
    if (!activeRoom || isLockedAfterAcknowledgement) return;
    const samples = SAMPLE_ROOM_INTAKE_PHOTOS[activeRoom.id] || SAMPLE_ROOM_INTAKE_PHOTOS.room_living;
    const sample = samples[0];
    if (!sample) return;
    const nowIso = new Date().toISOString();
    mutateRoom(
      activeRoom.id,
      (room) => ({
        ...room,
        condition_status: room.condition_status === 'PENDING' ? 'GOOD' : room.condition_status,
        photos: [
          ...room.photos,
          {
            id: `cphoto_${Date.now()}`,
            url: sample.url,
            caption: sample.caption,
            captured_at: nowIso,
          },
        ].slice(0, 8),
      }),
      true
    );
    setStatusBanner(`Attached sample inspection photo for ${activeRoom.room_name}.`);
  };

  const handleUpdatePhotoCaption = (roomId: string, photoId: string, caption: string) => {
    if (isLockedAfterAcknowledgement) return;
    mutateRoom(roomId, (room) => ({
      ...room,
      photos: room.photos.map((p) => (p.id === photoId ? { ...p, caption } : p)),
    }));
  };

  const handleRemovePhoto = (roomId: string, photoId: string) => {
    if (isLockedAfterAcknowledgement) return;
    mutateRoom(
      roomId,
      (room) => ({
        ...room,
        photos: room.photos.filter((p) => p.id !== photoId),
      }),
      true
    );
  };

  const handleAddDefect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !report || isLockedAfterAcknowledgement) return;
    if (!defectTitle.trim()) {
      setErrorMsg('Please enter a short defect title before saving.');
      return;
    }

    const nowIso = new Date().toISOString();
    const newDefect: MoveInDefectRecord = {
      id: `def_${Date.now()}`,
      room_id: activeRoom.id,
      room_name: activeRoom.room_name,
      title: defectTitle.trim(),
      category: defectCategory,
      severity: defectSeverity,
      description: defectDescription.trim() || `${defectTitle.trim()} noted in ${activeRoom.room_name} during move-in intake.`,
      photos: defectPhotos,
      status: 'OPEN',
      reported_at: nowIso,
      updated_at: nowIso,
    };

    const nextRooms = report.rooms.map((room) =>
      room.id === activeRoom.id
        ? {
            ...room,
            condition_status: 'DEFECT_FOUND' as MoveInRoomConditionStatus,
            defects: [newDefect, ...room.defects],
            last_updated_at: nowIso,
          }
        : room
    );

    const nextReport: MoveInConditionReportRecord = {
      ...report,
      rooms: nextRooms,
      updated_at: nowIso,
    };

    setReport(nextReport);
    setDefectTitle('');
    setDefectDescription('');
    setDefectPhotos([]);
    setDefectSeverity('Minor');
    setIsAddingDefect(false);

    await persistDraftToServer(nextReport, false);
    setStatusBanner(`Defect "${newDefect.title}" logged and synced to Landlord portal.`);
  };

  const handleRemoveDefect = async (roomId: string, defectId: string) => {
    if (!report || isLockedAfterAcknowledgement) return;
    const nextRooms = report.rooms.map((room) => {
      if (room.id !== roomId) return room;
      const remaining = room.defects.filter((d) => d.id !== defectId);
      return {
        ...room,
        defects: remaining,
        condition_status: remaining.length === 0 && room.condition_status === 'DEFECT_FOUND' ? 'GOOD' : room.condition_status,
      };
    });
    const nextReport = { ...report, rooms: nextRooms, updated_at: new Date().toISOString() };
    setReport(nextReport);
    await persistDraftToServer(nextReport, true);
  };

  const handleSubmitFinalReport = async () => {
    if (!report || isLockedAfterAcknowledgement) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const saved = await persistDraftToServer(report, true);
      const targetId = saved?.id || report.id;
      const res = await authClient.authFetch(`/api/tenant/condition-reports/${encodeURIComponent(targetId)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          general_notes: report.general_notes,
          meter_readings: report.meter_readings,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit intake report.');
      }
      setReport(data.report);
      window.dispatchEvent(new CustomEvent(CONDITION_REPORT_SYNC_EVENT, { detail: data.report }));
      onSynced?.(data.report);
      setStatusBanner('Move-in condition report signed and delivered to Landlord Portal.');
      onToast?.('Move-in condition report submitted and synced with Landlord!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4">
      <div className="roomee-glass-modal w-full max-w-4xl h-[94dvh] sm:h-[90vh] sm:rounded-3xl rounded-t-3xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>Move-In Condition Intake</span>
              </span>
              {report && (
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                    report.status === 'ACKNOWLEDGED'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : report.status === 'SUBMITTED'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {report.status.replace('_', ' ')}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
              {report?.property_title || propertyName} · {report?.unit_id || unitNumber}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close move-in inspection"
            className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Progress Strip */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200/75 dark:border-white/10 bg-white/40 dark:bg-[#0B1220]/40 shrink-0 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/65 dark:bg-[#101B2D]/65 border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                Rooms Checked
              </span>
              <strong className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {stats.inspectedRooms} / {stats.totalRooms}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-white/65 dark:bg-[#101B2D]/65 border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                Intake Photos
              </span>
              <strong className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {stats.totalPhotos}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-white/65 dark:bg-[#101B2D]/65 border border-slate-200/80 dark:border-white/10">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                Logged Defects
              </span>
              <strong
                className={`text-sm font-bold tabular-nums ${
                  stats.totalDefects > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {stats.totalDefects}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/60">
              <span className="text-[10px] uppercase font-bold tracking-wider text-teal-800 dark:text-teal-300 block">
                Completion
              </span>
              <strong className="text-sm font-bold text-teal-900 dark:text-teal-200 tabular-nums">
                {stats.completionPct}%
              </strong>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusBanner && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusBanner}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-[11px] font-bold underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {report?.landlord_review_notes && (
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 text-xs text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <span className="font-bold block">Landlord Review Note:</span>
                <span>{report.landlord_review_notes}</span>
              </div>
            </div>
          )}
        </div>

        {/* Main Workspace */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-slate-500 text-xs gap-2">
            <RefreshCw className="w-6 h-6 animate-spin text-teal-600" />
            <span>Loading synced move-in inspection checklist...</span>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Room Stepper Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {report?.rooms?.map((room) => {
                const RoomIcon = ROOM_ICONS[room.icon_key] || Home;
                const isActive = activeRoom?.id === room.id;
                const hasDefects = room.defects.length > 0 || room.condition_status === 'DEFECT_FOUND';
                const isDone = room.condition_status === 'GOOD' || room.condition_status === 'FAIR';

                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setActiveRoomId(room.id);
                      setIsAddingDefect(false);
                    }}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                        : 'bg-white/65 dark:bg-[#0B1220]/55 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-teal-500/40'
                    }`}
                  >
                    <RoomIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{room.room_name}</span>
                    {hasDefects ? (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                          isActive
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {room.defects.length} defect{room.defects.length === 1 ? '' : 's'}
                      </span>
                    ) : isDone ? (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'}`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {activeRoom && (
              <div className="space-y-5">
                {/* Room Condition Selector & Checklist */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {activeRoom.room_name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Set overall room condition, capture timestamped photos, and log any move-in defects.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'GOOD', label: 'Good Condition' },
                          { id: 'FAIR', label: 'Fair / Minor Wear' },
                          { id: 'DEFECT_FOUND', label: 'Defect Found' },
                        ] as const
                      ).map((opt) => {
                        const selected = activeRoom.condition_status === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isLockedAfterAcknowledgement}
                            onClick={() => handleRoomStatusChange(activeRoom.id, opt.id)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                              selected
                                ? opt.id === 'DEFECT_FOUND'
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : opt.id === 'FAIR'
                                  ? 'bg-sky-600 text-white border-sky-600'
                                  : 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Room Checklist */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeRoom.checklist_items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isLockedAfterAcknowledgement}
                        onClick={() => handleChecklistToggle(activeRoom.id, item.id)}
                        className={`min-h-[42px] p-2.5 rounded-xl border text-left text-xs flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                          item.ok
                            ? 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                            item.ok
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
                              : 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200'
                          }`}
                        >
                          {item.ok ? <Check className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3 h-3" />}
                        </span>
                        <span className="font-medium leading-snug">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Photo Capture & Gallery Section */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                        Room Photos ({activeRoom.photos.length}/8)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Capture live camera photos or upload from your device to establish move-in baseline evidence.
                      </p>
                    </div>

                    {!isLockedAfterAcknowledgement && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={cameraInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => {
                            void handleFilesSelected(e.target.files, 'room');
                            e.currentTarget.value = '';
                          }}
                        />
                        <input
                          ref={galleryInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            void handleFilesSelected(e.target.files, 'room');
                            e.currentTarget.value = '';
                          }}
                        />

                        <button
                          type="button"
                          disabled={isCompressingPhoto || activeRoom.photos.length >= 8}
                          onClick={() => cameraInputRef.current?.click()}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <Camera className="w-4 h-4" />
                          <span>{isCompressingPhoto ? 'Processing...' : 'Take Photo'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isCompressingPhoto || activeRoom.photos.length >= 8}
                          onClick={() => galleryInputRef.current?.click()}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <ImagePlus className="w-4 h-4" />
                          <span>Upload Photo</span>
                        </button>

                        <button
                          type="button"
                          disabled={activeRoom.photos.length >= 8}
                          onClick={handleAddSamplePhoto}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          + Sample Shot
                        </button>
                      </div>
                    )}
                  </div>

                  {activeRoom.photos.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                      No photos captured for {activeRoom.room_name} yet. Tap &ldquo;Take Photo&rdquo; or &ldquo;Upload Photo&rdquo; above.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {activeRoom.photos.map((photo) => (
                        <div
                          key={photo.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900 flex flex-col"
                        >
                          <div className="relative h-36 bg-slate-200 dark:bg-slate-800 group">
                            <img
                              src={photo.url}
                              alt={photo.caption || activeRoom.room_name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-2 right-2 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setLightboxUrl(photo.url)}
                                aria-label="Zoom photo"
                                className="w-8 h-8 rounded-lg bg-slate-950/75 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer"
                              >
                                <ZoomIn className="w-3.5 h-3.5" />
                              </button>
                              {!isLockedAfterAcknowledgement && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePhoto(activeRoom.id, photo.id)}
                                  aria-label="Remove photo"
                                  className="w-8 h-8 rounded-lg bg-rose-600/90 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="p-2.5">
                            <input
                              type="text"
                              value={photo.caption || ''}
                              disabled={isLockedAfterAcknowledgement}
                              onChange={(e) => handleUpdatePhotoCaption(activeRoom.id, photo.id, e.target.value)}
                              placeholder="Add photo caption..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-teal-600"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Room Defect Logging Section */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                        Logged Defects ({activeRoom.defects.length})
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Pre-existing faults recorded here protect your security deposit and alert the landlord immediately.
                      </p>
                    </div>

                    {!isLockedAfterAcknowledgement && (
                      <button
                        type="button"
                        onClick={() => setIsAddingDefect((prev) => !prev)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isAddingDefect ? 'Cancel Defect Form' : 'Log Room Defect'}</span>
                      </button>
                    )}
                  </div>

                  {isAddingDefect && (
                    <form
                      onSubmit={handleAddDefect}
                      className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-3 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Defect Title *
                          </label>
                          <input
                            type="text"
                            required
                            value={defectTitle}
                            onChange={(e) => setDefectTitle(e.target.value)}
                            placeholder="e.g. Loose kitchen cabinet hinge or chipped tile"
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-teal-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            Category
                          </label>
                          <select
                            value={defectCategory}
                            onChange={(e) => setDefectCategory(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-teal-600"
                          >
                            {DEFECT_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mr-1">
                          Severity:
                        </span>
                        {(['Minor', 'Moderate', 'Urgent'] as MoveInDefectSeverity[]).map((sev) => (
                          <button
                            key={sev}
                            type="button"
                            onClick={() => setDefectSeverity(sev)}
                            className={`px-3 py-1.5 rounded-lg font-bold text-xs border cursor-pointer transition-colors ${
                              defectSeverity === sev
                                ? sev === 'Urgent'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : sev === 'Moderate'
                                  ? 'bg-amber-600 text-white border-amber-600'
                                  : 'bg-slate-800 text-white border-slate-800'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {sev}
                          </button>
                        ))}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Defect Details
                        </label>
                        <textarea
                          rows={2}
                          value={defectDescription}
                          onChange={(e) => setDefectDescription(e.target.value)}
                          placeholder="Describe exact spot and condition so landlord maintenance team can inspect..."
                          className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-teal-600 resize-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            ref={defectPhotoInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => {
                              void handleFilesSelected(e.target.files, 'defect');
                              e.currentTarget.value = '';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => defectPhotoInputRef.current?.click()}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Attach Defect Photo ({defectPhotos.length})</span>
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isSaving}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-4 h-4" />
                          <span>{isSaving ? 'Saving...' : 'Save & Sync Defect'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {activeRoom.defects.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      No defects logged in {activeRoom.room_name}.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeRoom.defects.map((defect) => (
                        <div
                          key={defect.id}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    defect.severity === 'Urgent'
                                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                      : defect.severity === 'Moderate'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                      : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {defect.severity}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {defect.category}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                                  {defect.status.replace('_', ' ')}
                                </span>
                              </div>
                              <h5 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                {defect.title}
                              </h5>
                            </div>

                            {!isLockedAfterAcknowledgement && (
                              <button
                                type="button"
                                onClick={() => handleRemoveDefect(activeRoom.id, defect.id)}
                                aria-label="Delete defect"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                            {defect.description}
                          </p>

                          {defect.photos.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {defect.photos.map((url, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setLightboxUrl(url)}
                                  className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer"
                                >
                                  <img
                                    src={url}
                                    alt={defect.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          )}

                          {defect.landlord_note && (
                            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-[11px] text-indigo-900 dark:text-indigo-200">
                              <strong>Landlord update:</strong> {defect.landlord_note}
                              {defect.linked_ticket_id ? ` (Ticket ${defect.linked_ticket_id})` : ''}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Room Intake Notes */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-2 text-xs">
                  <label className="block font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    {activeRoom.room_name} Inspector Notes
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedAfterAcknowledgement}
                    value={activeRoom.notes}
                    onChange={(e) =>
                      mutateRoom(activeRoom.id, (room) => ({ ...room, notes: e.target.value }))
                    }
                    placeholder="Record fixture notes, paint touch-ups, or observations for this room..."
                    className="w-full p-3 rounded-xl roomee-glass-input resize-none"
                  />
                </div>
              </div>
            )}

            {/* Utility Meters & Keys Handover Strip */}
            {report && (
              <div className="p-4 sm:p-5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 space-y-3 text-xs">
                <h4 className="font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-teal-600" />
                  <span>Handover Meter Readings & Keys</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Electricity Meter / Reading
                    </label>
                    <input
                      type="text"
                      disabled={isLockedAfterAcknowledgement}
                      value={report.meter_readings?.electricity || ''}
                      onChange={(e) =>
                        setReport({
                          ...report,
                          meter_readings: { ...report.meter_readings, electricity: e.target.value },
                        })
                      }
                      placeholder="e.g. KPLC-1420988 (42.5 kWh)"
                      className="w-full h-10 px-3 rounded-xl roomee-glass-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Water Meter Reference
                    </label>
                    <input
                      type="text"
                      disabled={isLockedAfterAcknowledgement}
                      value={report.meter_readings?.water || ''}
                      onChange={(e) =>
                        setReport({
                          ...report,
                          meter_readings: { ...report.meter_readings, water: e.target.value },
                        })
                      }
                      placeholder="e.g. NWSC-A4-0194"
                      className="w-full h-10 px-3 rounded-xl roomee-glass-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Keys & Fobs Received
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      disabled={isLockedAfterAcknowledgement}
                      value={report.meter_readings?.keys_handed_over ?? 3}
                      onChange={(e) =>
                        setReport({
                          ...report,
                          meter_readings: {
                            ...report.meter_readings,
                            keys_handed_over: Number(e.target.value || 0),
                          },
                        })
                      }
                      className="w-full h-10 px-3 rounded-xl roomee-glass-input tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    General Move-In Summary Notes
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedAfterAcknowledgement}
                    value={report.general_notes}
                    onChange={(e) => setReport({ ...report, general_notes: e.target.value })}
                    placeholder="Overall move-in handover observations..."
                    className="w-full p-3 rounded-xl roomee-glass-input resize-none"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer Sync Actions */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Synced directly to <strong className="text-slate-800 dark:text-slate-200">{report?.landlord_name || 'Landlord Portal'}</strong> for escrow condition sign-off.
          </p>

          <div className="flex items-center justify-end gap-2.5">
            {!isLockedAfterAcknowledgement && report && (
              <>
                <button
                  type="button"
                  disabled={isSaving || isSubmitting}
                  onClick={() => void persistDraftToServer(report, false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save & Sync Draft'}
                </button>

                <button
                  type="button"
                  disabled={isSaving || isSubmitting}
                  onClick={() => void handleSubmitFinalReport()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs disabled:opacity-50"
                >
                  {report.status === 'SUBMITTED' ? (
                    <FileCheck2 className="w-4 h-4" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {isSubmitting
                      ? 'Submitting...'
                      : report.status === 'SUBMITTED'
                      ? 'Update & Resubmit to Landlord'
                      : 'Sign & Submit to Landlord'}
                  </span>
                </button>
              </>
            )}
            {isLockedAfterAcknowledgement && (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Acknowledged by Landlord</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Photo Zoom Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-slate-950/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close zoomed photo"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Inspection evidence preview"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
