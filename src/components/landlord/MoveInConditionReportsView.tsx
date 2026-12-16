import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
  Wrench,
  X,
  ZoomIn,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import {
  CONDITION_REPORT_SYNC_EVENT,
  MoveInConditionReportRecord,
  MoveInDefectRecord,
  MoveInDefectStatus,
  getConditionReportStats,
} from '../../types/conditionReport.ts';

interface MoveInConditionReportsViewProps {
  onToast?: (msg: string) => void;
  onTicketCreated?: (ticketId: string) => void;
}

export const MoveInConditionReportsView: React.FC<MoveInConditionReportsViewProps> = ({
  onToast,
  onTicketCreated,
}) => {
  const [reports, setReports] = useState<MoveInConditionReportRecord[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [defectNotesMap, setDefectNotesMap] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadReports = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch('/api/landlord/condition-reports');
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to load tenant move-in condition reports.');
      }
      const list: MoveInConditionReportRecord[] = Array.isArray(data.reports) ? data.reports : [];
      setReports(list);
      if (list.length > 0 && (!selectedReportId || !list.some((r) => r.id === selectedReportId))) {
        setSelectedReportId(list[0].id);
        setReviewNoteInput(list[0].landlord_review_notes || '');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error fetching move-in condition reports.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();

    const handleSync = () => {
      void loadReports();
    };
    window.addEventListener(CONDITION_REPORT_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener(CONDITION_REPORT_SYNC_EVENT, handleSync);
    };
  }, []);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          r.property_title.toLowerCase().includes(q) ||
          r.unit_id.toLowerCase().includes(q) ||
          r.tenant_name.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [reports, statusFilter, searchQuery]);

  const selectedReport = useMemo(() => {
    return (
      filteredReports.find((r) => r.id === selectedReportId) ||
      filteredReports[0] ||
      null
    );
  }, [filteredReports, selectedReportId]);

  useEffect(() => {
    if (selectedReport) {
      setReviewNoteInput(selectedReport.landlord_review_notes || '');
      const notes: Record<string, string> = {};
      for (const room of selectedReport.rooms) {
        for (const defect of room.defects) {
          notes[defect.id] = defect.landlord_note || '';
        }
      }
      setDefectNotesMap(notes);
    }
  }, [selectedReport?.id, selectedReport?.updated_at]);

  const portfolioStats = useMemo(() => {
    let awaitingReview = 0;
    let acknowledged = 0;
    let openDefects = 0;
    let totalPhotos = 0;

    for (const report of reports) {
      if (report.status === 'SUBMITTED' || report.status === 'IN_PROGRESS') awaitingReview += 1;
      if (report.status === 'ACKNOWLEDGED') acknowledged += 1;
      const st = getConditionReportStats(report);
      openDefects += st.openDefects;
      totalPhotos += st.totalPhotos;
    }

    return {
      total: reports.length,
      awaitingReview,
      acknowledged,
      openDefects,
      totalPhotos,
    };
  }, [reports]);

  const handleUpdateDefectStatus = async (
    reportId: string,
    defect: MoveInDefectRecord,
    nextStatus: MoveInDefectStatus
  ) => {
    setBusyActionId(defect.id);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch(`/api/landlord/condition-reports/${encodeURIComponent(reportId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acknowledge: false,
          defect_updates: [
            {
              defect_id: defect.id,
              status: nextStatus,
              landlord_note: defectNotesMap[defect.id] ?? defect.landlord_note ?? '',
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update defect status.');
      }
      setReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
      window.dispatchEvent(new CustomEvent(CONDITION_REPORT_SYNC_EVENT, { detail: data.report }));
      onToast?.(`Defect "${defect.title}" marked ${nextStatus.replace('_', ' ')}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to update defect.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleEscalateToTicket = async (reportId: string, defect: MoveInDefectRecord) => {
    setBusyActionId(`ticket_${defect.id}`);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch(
        `/api/landlord/condition-reports/${encodeURIComponent(reportId)}/defects/${encodeURIComponent(defect.id)}/create-ticket`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actorName: 'Landlord Portal' }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not convert defect into repair ticket.');
      }
      setReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
      window.dispatchEvent(new CustomEvent(CONDITION_REPORT_SYNC_EVENT, { detail: data.report }));
      onToast?.(data.message || `Created Repair Ticket ${data.ticket?.id}`);
      if (data.ticket?.id) {
        onTicketCreated?.(data.ticket.id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Ticket creation failed.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAcknowledgeReport = async (reportId: string) => {
    setBusyActionId(`ack_${reportId}`);
    setErrorMsg(null);
    try {
      const res = await authClient.authFetch(`/api/landlord/condition-reports/${encodeURIComponent(reportId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acknowledge: true,
          landlord_review_notes:
            reviewNoteInput.trim() ||
            'Move-in condition photos and defect log reviewed and countersigned by Landlord.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to acknowledge move-in report.');
      }
      setReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
      window.dispatchEvent(new CustomEvent(CONDITION_REPORT_SYNC_EVENT, { detail: data.report }));
      onToast?.('Move-in condition report acknowledged and synced back to tenant.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to acknowledge report.');
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100 uppercase flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-teal-600" />
            <span>Synced Move-In Condition Reports</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Inspect tenant-captured room intake photos, verify logged defects, and convert faults into repair tickets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadReports()}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Sync Latest</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="roomee-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block">
            Intake Reports
          </span>
          <strong className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {portfolioStats.total}
          </strong>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 tabular-nums">
            {portfolioStats.totalPhotos} photo(s) archived
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 backdrop-blur-md border border-sky-200/80 dark:border-sky-500/25 shadow-xs">
          <span className="text-[10px] text-sky-800 dark:text-sky-300 font-bold uppercase tracking-wider block">
            Pending Sign-Off
          </span>
          <strong className="text-lg font-bold text-sky-900 dark:text-sky-200 tabular-nums">
            {portfolioStats.awaitingReview}
          </strong>
          <span className="text-[10px] text-sky-700/80 dark:text-sky-400/80 block mt-0.5">
            Active tenant intake
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/25 shadow-xs">
          <span className="text-[10px] text-amber-800 dark:text-amber-300 font-bold uppercase tracking-wider block">
            Open Intake Defects
          </span>
          <strong className="text-lg font-bold text-amber-900 dark:text-amber-200 tabular-nums">
            {portfolioStats.openDefects}
          </strong>
          <span className="text-[10px] text-amber-700/80 dark:text-amber-400/80 block mt-0.5">
            Ready to dispatch
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 backdrop-blur-md border border-emerald-200/80 dark:border-emerald-500/25 shadow-xs">
          <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold uppercase tracking-wider block">
            Acknowledged
          </span>
          <strong className="text-lg font-bold text-emerald-900 dark:text-emerald-200 tabular-nums">
            {portfolioStats.acknowledged}
          </strong>
          <span className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 block mt-0.5">
            Countersigned baseline
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'ALL', label: 'All Reports' },
            { id: 'IN_PROGRESS', label: 'In Progress' },
            { id: 'SUBMITTED', label: 'Submitted' },
            { id: 'ACKNOWLEDGED', label: 'Acknowledged' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white dark:bg-teal-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter unit or tenant..."
            className="roomee-glass-input w-full h-9 pl-8 pr-3 rounded-xl text-xs"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 backdrop-blur-md border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading ? (
        <div className="roomee-glass-card p-10 rounded-3xl text-center text-xs text-slate-500 dark:text-slate-400">
          Syncing condition reports from tenant portal...
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="roomee-glass-card p-8 rounded-3xl text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
          <ClipboardCheck className="w-7 h-7 mx-auto text-teal-600 opacity-50" />
          <p className="font-bold text-slate-700 dark:text-slate-200">
            No matching move-in condition reports
          </p>
          <p>
            Reports appear here automatically as tenants capture room photos or submit intake inspections.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Selector pills when multiple reports exist */}
          {filteredReports.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {filteredReports.map((r) => {
                const active = selectedReport?.id === r.id;
                const rStats = getConditionReportStats(r);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedReportId(r.id)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'roomee-glass-card text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {r.property_title} · {r.unit_id} ({rStats.totalDefects} defect{rStats.totalDefects === 1 ? '' : 's'})
                  </button>
                );
              })}
            </div>
          )}

          {selectedReport && (
            <div className="roomee-glass-card rounded-3xl overflow-hidden">
              {/* Selected Report Banner */}
              <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {selectedReport.property_title} — {selectedReport.unit_id}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                        selectedReport.status === 'ACKNOWLEDGED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : selectedReport.status === 'SUBMITTED'
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {selectedReport.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Tenant: <strong>{selectedReport.tenant_name}</strong> ({selectedReport.tenant_phone || 'Verified Resident'}) · Inspection Date:{' '}
                    <span className="tabular-nums">{selectedReport.inspection_date}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  {selectedReport.meter_readings?.electricity && (
                    <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
                      Power: {selectedReport.meter_readings.electricity}
                    </span>
                  )}
                  {selectedReport.meter_readings?.water && (
                    <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">
                      Water: {selectedReport.meter_readings.water}
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono inline-flex items-center gap-1 tabular-nums">
                    <KeyRound className="w-3 h-3 text-teal-600" />
                    Keys: {selectedReport.meter_readings?.keys_handed_over ?? 0}
                  </span>
                </div>
              </div>

              {/* Rooms Grid */}
              <div className="p-4 sm:p-5 space-y-4">
                {selectedReport.general_notes && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-slate-100">Tenant Summary Notes: </strong>
                    {selectedReport.general_notes}
                  </div>
                )}

                <div className="space-y-3">
                  {selectedReport.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.04] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {room.room_name}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              room.condition_status === 'DEFECT_FOUND'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : room.condition_status === 'GOOD'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : room.condition_status === 'FAIR'
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {room.condition_status.replace('_', ' ')}
                          </span>
                        </div>

                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {room.photos.length} photo(s) · {room.defects.length} defect(s)
                        </span>
                      </div>

                      {room.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {room.notes}
                        </p>
                      )}

                      {/* Room Photos */}
                      {room.photos.length > 0 && (
                        <div className="flex flex-wrap gap-2.5">
                          {room.photos.map((photo) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => setLightboxUrl(photo.url)}
                              className="group relative w-28 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 cursor-pointer text-left"
                            >
                              <img
                                src={photo.url}
                                alt={photo.caption || room.room_name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute top-1 right-1 w-6 h-6 rounded-md bg-slate-950/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <ZoomIn className="w-3 h-3" />
                              </span>
                              {photo.caption && (
                                <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 bg-slate-950/70 text-white text-[9px] truncate">
                                  {photo.caption}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Logged Defects for this Room */}
                      {room.defects.length > 0 && (
                        <div className="space-y-2.5 pt-1">
                          {room.defects.map((defect) => (
                            <div
                              key={defect.id}
                              className="roomee-glass-card p-3.5 rounded-xl border-amber-300/70 dark:border-amber-500/30 space-y-2.5 text-xs"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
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
                                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                      {defect.category}
                                    </span>
                                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                                      {defect.status.replace('_', ' ')}
                                    </span>
                                    {defect.linked_ticket_id && (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 inline-flex items-center gap-1">
                                        <ExternalLink className="w-3 h-3" />
                                        {defect.linked_ticket_id}
                                      </span>
                                    )}
                                  </div>
                                  <h5 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                                    {defect.title}
                                  </h5>
                                  <p className="text-slate-600 dark:text-slate-400">
                                    {defect.description}
                                  </p>
                                </div>

                                {!defect.linked_ticket_id && (
                                  <button
                                    type="button"
                                    disabled={busyActionId === `ticket_${defect.id}`}
                                    onClick={() => void handleEscalateToTicket(selectedReport.id, defect)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    <Wrench className="w-3.5 h-3.5" />
                                    <span>
                                      {busyActionId === `ticket_${defect.id}`
                                        ? 'Creating...'
                                        : 'Convert to Repair Ticket'}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {defect.photos.length > 0 && (
                                <div className="flex flex-wrap gap-2">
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

                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                                <input
                                  type="text"
                                  value={defectNotesMap[defect.id] || ''}
                                  onChange={(e) =>
                                    setDefectNotesMap((prev) => ({
                                      ...prev,
                                      [defect.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Add landlord response or repair schedule note..."
                                  className="roomee-glass-input flex-1 h-9 px-3 rounded-xl text-xs"
                                />
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {(['ACKNOWLEDGED', 'RESOLVED'] as MoveInDefectStatus[]).map((targetStatus) => (
                                    <button
                                      key={targetStatus}
                                      type="button"
                                      disabled={busyActionId === defect.id}
                                      onClick={() =>
                                        void handleUpdateDefectStatus(selectedReport.id, defect, targetStatus)
                                      }
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                        defect.status === targetStatus
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'bg-slate-100/90 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10'
                                      }`}
                                    >
                                      Mark {targetStatus === 'ACKNOWLEDGED' ? 'Noted' : 'Resolved'}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Landlord Sign-Off Section */}
                <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-teal-600" />
                      <span>Landlord Intake Sign-Off</span>
                    </span>
                    {selectedReport.landlord_acknowledged_at && (
                      <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                        Signed off {new Date(selectedReport.landlord_acknowledged_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <textarea
                    rows={2}
                    value={reviewNoteInput}
                    onChange={(e) => setReviewNoteInput(e.target.value)}
                    placeholder="Record final landlord baseline agreement notes (synced back to tenant portal)..."
                    className="roomee-glass-input w-full p-3 rounded-xl resize-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-teal-600" />
                      <span>Tenant photos remain timestamped in unit dossier.</span>
                    </span>

                    <button
                      type="button"
                      disabled={busyActionId === `ack_${selectedReport.id}`}
                      onClick={() => void handleAcknowledgeReport(selectedReport.id)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {busyActionId === `ack_${selectedReport.id}`
                          ? 'Saving...'
                          : selectedReport.status === 'ACKNOWLEDGED'
                          ? 'Update Landlord Sign-Off'
                          : 'Acknowledge & Countersign Report'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-slate-950/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close photo preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Move-in condition evidence"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
