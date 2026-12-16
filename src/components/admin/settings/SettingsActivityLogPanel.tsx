import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { authClient } from '../../../services/authClient.ts';

export type SettingsActivitySection =
  | 'BRAND'
  | 'OPERATIONS'
  | 'COMMISSIONS'
  | 'SMTP'
  | 'SMS_GATEWAY'
  | 'SMS_RULES'
  | 'PAYMENT_GATEWAYS'
  | 'EMAIL_TEMPLATES'
  | 'RESET';

export type SettingsActivitySeverity = 'CRITICAL' | 'HIGH' | 'STANDARD';

export interface SettingsActivityDiffField {
  field: string;
  label: string;
  before?: string;
  after?: string;
  isSecret?: boolean;
}

export interface SettingsActivityLogEntry {
  id: string;
  section: SettingsActivitySection;
  action: string;
  severity: SettingsActivitySeverity;
  changedKeys: string[];
  changedFields: SettingsActivityDiffField[];
  summary: string;
  reason: string;
  updatedBy: string;
  actorEmail?: string;
  actorRole?: string;
  ipAddress?: string;
  updatedAt: string;
}

interface ActivityStats {
  total: number;
  criticalCount: number;
  highCount: number;
  standardCount: number;
  lastUpdatedAt: string | null;
  lastUpdatedBy: string | null;
}

interface SettingsActivityLogPanelProps {
  refreshTrigger?: number;
  onToast?: (msg: string) => void;
  title?: string;
  subtitle?: string;
}

const SECTION_LABELS: Record<SettingsActivitySection, string> = {
  BRAND: 'Brand & White-Label',
  COMMISSIONS: 'Commissions',
  SMTP: 'SMTP Mail',
  SMS_GATEWAY: 'TalkSasa SMS Gateway',
  SMS_RULES: 'SMS Alert Rules',
  OPERATIONS: 'Fees, Escrow & Rules',
  PAYMENT_GATEWAYS: 'Payment Gateways',
  EMAIL_TEMPLATES: 'Email Templates',
  RESET: 'Factory Resets',
};

const SECTION_OPTIONS: Array<{ value: 'ALL' | SettingsActivitySection; label: string }> = [
  { value: 'ALL', label: 'All Sections' },
  { value: 'OPERATIONS', label: 'Fees, Escrow & Rules' },
  { value: 'COMMISSIONS', label: 'Commissions' },
  { value: 'SMTP', label: 'SMTP Mail' },
  { value: 'SMS_GATEWAY', label: 'SMS Gateway' },
  { value: 'SMS_RULES', label: 'SMS Alert Rules' },
  { value: 'PAYMENT_GATEWAYS', label: 'Payment Gateways' },
  { value: 'EMAIL_TEMPLATES', label: 'Email Templates' },
  { value: 'BRAND', label: 'Brand & White-Label' },
  { value: 'RESET', label: 'Factory Resets' },
];

const SEVERITY_OPTIONS: Array<{ value: 'ALL' | SettingsActivitySeverity; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'STANDARD', label: 'Standard' },
];

function escapeCsvCell(raw: unknown): string {
  const str = String(raw ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function formatTimestampParts(iso: string): { date: string; time: string; full: string } {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: '—', time: '—', full: iso };
  }
  return {
    date: parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
    time: parsed.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    full: parsed.toLocaleString(),
  };
}

export const SettingsActivityLogPanel: React.FC<SettingsActivityLogPanelProps> = ({
  refreshTrigger = 0,
  onToast,
  title = 'System Configuration Activity Log',
  subtitle = 'Tracks critical changes across branding, commissions, SMTP mail, SMS gateways, payment rails, email templates, and escrow rules.',
}) => {
  const [logs, setLogs] = useState<SettingsActivityLogEntry[]>([]);
  const [stats, setStats] = useState<ActivityStats>({
    total: 0,
    criticalCount: 0,
    highCount: 0,
    standardCount: 0,
    lastUpdatedAt: null,
    lastUpdatedBy: null,
  });

  const [sectionFilter, setSectionFilter] = useState<'ALL' | SettingsActivitySection>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | SettingsActivitySeverity>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAuthError, setIsAuthError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchActivityLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setIsAuthError(false);

    try {
      const params = new URLSearchParams();
      if (sectionFilter !== 'ALL') params.set('section', sectionFilter);
      if (severityFilter !== 'ALL') params.set('severity', severityFilter);
      if (debouncedSearch) params.set('search', debouncedSearch);
      params.set('limit', '120');

      const res = await authClient.authFetch(
        `/api/admin/platform-settings/activity-logs?${params.toString()}`
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        setIsAuthError(res.status === 401 || res.status === 403);
        setErrorMsg(
          data?.error || 'Super Admin authorization is required to inspect system configuration logs.'
        );
        setLogs([]);
        return;
      }

      const incomingLogs = Array.isArray(data.logs) ? data.logs : [];
      setLogs(incomingLogs);
      if (data.stats) {
        setStats(data.stats);
      }
      if (incomingLogs.length > 0) {
        setExpandedIds((prev) =>
          Object.keys(prev).length === 0 ? { [incomingLogs[0].id]: true } : prev
        );
      }
    } catch {
      setErrorMsg('Unable to reach the configuration activity log service.');
    } finally {
      setLoading(false);
    }
  }, [sectionFilter, severityFilter, debouncedSearch]);

  useEffect(() => {
    void fetchActivityLogs();
  }, [fetchActivityLogs, refreshTrigger]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetFilters = () => {
    setSectionFilter('ALL');
    setSeverityFilter('ALL');
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleExportCsv = () => {
    if (logs.length === 0) return;

    const headers = [
      'Event ID',
      'Timestamp (ISO)',
      'Section',
      'Action',
      'Severity',
      'Summary',
      'Changed Fields',
      'Reason',
      'Actor',
      'Actor Email',
      'Actor Role',
      'IP Address',
    ];

    const rows = logs.map((entry) => {
      const fieldSummary = entry.changedFields
        .map((f) => `${f.label}: ${f.before ?? '—'} -> ${f.after ?? '—'}`)
        .join(' | ');
      return [
        escapeCsvCell(entry.id),
        escapeCsvCell(entry.updatedAt),
        escapeCsvCell(entry.section),
        escapeCsvCell(entry.action),
        escapeCsvCell(entry.severity),
        escapeCsvCell(entry.summary),
        escapeCsvCell(fieldSummary || entry.changedKeys.join(', ')),
        escapeCsvCell(entry.reason),
        escapeCsvCell(entry.updatedBy),
        escapeCsvCell(entry.actorEmail || ''),
        escapeCsvCell(entry.actorRole || ''),
        escapeCsvCell(entry.ipAddress || ''),
      ].join(',');
    });

    const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `roomee-config-activity-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast?.(`Exported ${logs.length} configuration activity log entries.`);
  };

  const hasActiveFilters =
    sectionFilter !== 'ALL' || severityFilter !== 'ALL' || debouncedSearch.length > 0;

  const latestFormatted = stats.lastUpdatedAt
    ? formatTimestampParts(stats.lastUpdatedAt)
    : null;

  return (
    <section
      aria-label="Super Admin System Configuration Activity Log"
      className="roomee-glass-panel rounded-2xl overflow-hidden text-xs"
    >
      {/* Header & Export Actions */}
      <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {title}
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchActivityLogs()}
            disabled={loading}
            className="min-h-9 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || logs.length === 0}
            className="min-h-9 px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-40 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Summary Strip (unboxed hairline metrics) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-white/10 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03]">
        <div className="px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total Config Revisions
          </div>
          <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.total}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Critical Events
          </div>
          <div
            className={`mt-0.5 text-base font-bold font-mono tabular-nums ${
              stats.criticalCount > 0
                ? 'text-[#DC2626] dark:text-rose-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {stats.criticalCount}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            High-Impact Changes
          </div>
          <div className="mt-0.5 text-base font-bold font-mono tabular-nums text-[#F59E0B] dark:text-amber-400">
            {stats.highCount}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Latest Activity
          </div>
          <div className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {stats.lastUpdatedBy || '—'}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
            {latestFormatted ? `${latestFormatted.date} · ${latestFormatted.time}` : 'No activity yet'}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="p-3.5 sm:px-5 border-b border-slate-200/80 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search configuration activity logs"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search actor, changed field, summary, reason..."
              className="roomee-glass-input w-full min-h-9 pl-8.5 pr-8 py-1.5 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Section Filter */}
          <select
            aria-label="Filter activity by configuration section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value as 'ALL' | SettingsActivitySection)}
            className="roomee-glass-input min-h-9 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
          >
            {SECTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Severity Segmented Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap">
            Severity:
          </span>
          <div
            role="group"
            aria-label="Filter by change severity"
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10"
          >
            {SEVERITY_OPTIONS.map((sev) => {
              const active = severityFilter === sev.value;
              return (
                <button
                  key={sev.value}
                  type="button"
                  onClick={() => setSeverityFilter(sev.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  {sev.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Body States */}
      {loading ? (
        <div className="p-5 space-y-3" aria-busy="true" aria-label="Loading activity log">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-slate-200/60 dark:border-white/10"
            >
              <div className="space-y-1.5 flex-1">
                <div className="roomee-skeleton h-3.5 w-48 rounded" />
                <div className="roomee-skeleton h-3 w-72 max-w-full rounded" />
              </div>
              <div className="roomee-skeleton h-3.5 w-28 rounded" />
            </div>
          ))}
        </div>
      ) : errorMsg ? (
        <div className="p-6 text-center space-y-3">
          <div className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center bg-rose-500/10 border border-rose-500/30 text-[#DC2626] dark:text-rose-400">
            {isAuthError ? <Lock className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {isAuthError ? 'Super Admin Authorization Required' : 'Could Not Load Activity Log'}
            </h3>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {errorMsg}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchActivityLogs()}
            className="min-h-9 px-4 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : logs.length === 0 ? (
        <div className="p-8 text-center space-y-2.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {hasActiveFilters
              ? 'No configuration activity matches your current filters.'
              : 'No system configuration changes recorded yet.'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Changes saved in Brand, Commission Percentages, SMTP Mail, TalkSasa SMS, Payment Gateways, Email Templates, or Operational Rules appear here automatically with field-level diffs.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-9 px-3.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop High-Density Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[720px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 pl-4 pr-2 w-8" aria-label="Expand diff details" />
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Severity</th>
                  <th className="py-2.5 px-3">Change Summary</th>
                  <th className="py-2.5 px-3">Fields</th>
                  <th className="py-2.5 px-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {logs.map((entry) => {
                  const isExpanded = Boolean(expandedIds[entry.id]);
                  const ts = formatTimestampParts(entry.updatedAt);
                  return (
                    <React.Fragment key={entry.id}>
                      <tr
                        onClick={() => toggleExpand(entry.id)}
                        className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        <td className="py-3 pl-4 pr-2 text-slate-400">
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </td>
                        <td
                          className="py-3 px-3 font-mono tabular-nums whitespace-nowrap"
                          title={ts.full}
                        >
                          <div className="text-slate-800 dark:text-slate-200 font-medium">
                            {ts.time}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {ts.date}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {SECTION_LABELS[entry.section] || entry.section}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {entry.action}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-mono font-bold text-[10px] ${
                              entry.severity === 'CRITICAL'
                                ? 'text-[#DC2626] dark:text-rose-400'
                                : entry.severity === 'HIGH'
                                ? 'text-[#F59E0B] dark:text-amber-400'
                                : 'text-[#0F766E] dark:text-[#14B8A6]'
                            }`}
                          >
                            {entry.severity === 'CRITICAL' ? (
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            ) : entry.severity === 'HIGH' ? (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{entry.severity}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 max-w-sm">
                          <div className="text-slate-900 dark:text-slate-100 font-medium line-clamp-2">
                            {entry.summary}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {entry.reason}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {entry.changedFields.length > 0
                            ? `${entry.changedFields.length} field${entry.changedFields.length === 1 ? '' : 's'}`
                            : `${entry.changedKeys.length} key${entry.changedKeys.length === 1 ? '' : 's'}`}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {entry.updatedBy}
                          </div>
                          {entry.ipAddress && (
                            <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {entry.ipAddress}
                            </div>
                          )}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/70 dark:bg-white/[0.02]">
                          <td colSpan={7} className="px-5 py-3.5 border-t border-slate-200/80 dark:border-white/10">
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                                <span>
                                  Event ID:{' '}
                                  <span className="font-mono text-slate-900 dark:text-slate-200">
                                    {entry.id}
                                  </span>
                                </span>
                                {entry.actorEmail && (
                                  <span>
                                    Actor Email:{' '}
                                    <span className="font-mono text-slate-900 dark:text-slate-200">
                                      {entry.actorEmail}
                                    </span>
                                  </span>
                                )}
                                {entry.actorRole && (
                                  <span>
                                    Role:{' '}
                                    <span className="font-mono text-slate-900 dark:text-slate-200">
                                      {entry.actorRole}
                                    </span>
                                  </span>
                                )}
                                <span>
                                  Reason:{' '}
                                  <span className="text-slate-900 dark:text-slate-200">
                                    {entry.reason}
                                  </span>
                                </span>
                              </div>

                              {entry.changedFields.length > 0 ? (
                                <div className="roomee-glass-card rounded-xl overflow-hidden">
                                  <table className="w-full text-left border-collapse text-[11px]">
                                    <thead>
                                      <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                                        <th className="py-1.5 px-3">Setting Field</th>
                                        <th className="py-1.5 px-3">Previous Value</th>
                                        <th className="py-1.5 px-3">New Value</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                                      {entry.changedFields.map((diff, idx) => (
                                        <tr key={`${entry.id}-${diff.field}-${idx}`}>
                                          <td className="py-1.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                                            <span>{diff.label}</span>
                                            <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                                              ({diff.field})
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-3 font-mono text-slate-500 dark:text-slate-400 break-all">
                                            {diff.before ?? '—'}
                                          </td>
                                          <td className="py-1.5 px-3 font-mono text-[#0F766E] dark:text-[#14B8A6] font-semibold break-all">
                                            {diff.after ?? '—'}
                                            {diff.isSecret && (
                                              <span className="ml-2 inline-flex items-center gap-0.5 text-[10px] font-sans font-medium text-slate-500 dark:text-slate-400">
                                                <Lock className="w-2.5 h-2.5" />
                                                redacted
                                              </span>
                                            )}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  Modified keys: {entry.changedKeys.join(', ')}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Stacked List */}
          <div className="md:hidden divide-y divide-slate-200/80 dark:divide-white/10">
            {logs.map((entry) => {
              const isExpanded = Boolean(expandedIds[entry.id]);
              const ts = formatTimestampParts(entry.updatedAt);
              return (
                <div key={entry.id} className="p-3.5 space-y-2">
                  <button
                    type="button"
                    onClick={() => toggleExpand(entry.id)}
                    className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span
                          className={`font-mono font-bold ${
                            entry.severity === 'CRITICAL'
                              ? 'text-[#DC2626] dark:text-rose-400'
                              : entry.severity === 'HIGH'
                              ? 'text-[#F59E0B] dark:text-amber-400'
                              : 'text-[#0F766E] dark:text-[#14B8A6]'
                          }`}
                        >
                          {entry.severity}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {SECTION_LABELS[entry.section] || entry.section}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                        {entry.summary}
                      </p>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {entry.updatedBy} · {ts.date} {ts.time}
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0 mt-0.5" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2 text-[11px]">
                      <div className="text-slate-600 dark:text-slate-400">
                        Reason: <span className="text-slate-900 dark:text-slate-200">{entry.reason}</span>
                      </div>
                      {entry.changedFields.length > 0 && (
                        <div className="roomee-glass-card divide-y divide-slate-200/60 dark:divide-white/10 rounded-xl overflow-hidden">
                          {entry.changedFields.map((diff, idx) => (
                            <div key={`${entry.id}-m-${idx}`} className="p-2.5 space-y-1">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {diff.label}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all">
                                Before: {diff.before ?? '—'}
                              </div>
                              <div className="font-mono text-[10px] text-[#0F766E] dark:text-[#14B8A6] font-semibold break-all">
                                After: {diff.after ?? '—'}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
