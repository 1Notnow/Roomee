import React, { useState, useEffect } from 'react';
import {
  Wrench,
  CheckCircle2,
  Clock,
  AlertCircle,
  User,
  Phone,
  Filter,
  Check,
  X,
  ExternalLink,
  MessageSquare,
  Search,
  DollarSign,
  Camera,
  UserCheck,
  ShieldAlert,
  ChevronRight,
  Plus,
  RefreshCw,
  Star,
  FileCheck,
  Zap,
  Droplets,
  Shield,
  SquareDashedBottom,
  Wifi,
  HelpCircle,
  ClipboardCheck
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { LandlordTicketDetailModal } from './LandlordTicketDetailModal.tsx';
import { MoveInConditionReportsView } from './MoveInConditionReportsView.tsx';
import { authClient } from '../../services/authClient.ts';
import { CONDITION_REPORT_SYNC_EVENT } from '../../types/conditionReport.ts';

interface MaintenanceManagementViewProps {
  onToast?: (msg: string) => void;
  initialSubTab?: 'tickets' | 'condition';
}

const CATEGORY_ICONS: Record<string, any> = {
  Plumbing: Droplets,
  Electricity: Zap,
  Water: Droplets,
  Security: Shield,
  'Doors/Windows': SquareDashedBottom,
  Internet: Wifi,
  Other: HelpCircle,
};

export const MaintenanceManagementView: React.FC<MaintenanceManagementViewProps> = ({
  onToast,
  initialSubTab = 'tickets',
}) => {
  const { isDark } = useTheme();
  const [subTab, setSubTab] = useState<'tickets' | 'condition'>(initialSubTab);
  const [conditionAlertCount, setConditionAlertCount] = useState<number>(0);
  const [tickets, setTickets] = useState<any[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadConditionBadge = () => {
    authClient
      .authFetch('/api/landlord/condition-reports')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.reports)) {
          const openDefects = data.reports.reduce(
            (sum: number, rep: any) =>
              sum +
              (rep.rooms || []).reduce(
                (rs: number, rm: any) =>
                  rs + (rm.defects || []).filter((d: any) => d.status !== 'RESOLVED').length,
                0
              ),
            0
          );
          setConditionAlertCount(openDefects || data.reports.length);
        }
      })
      .catch(() => {});
  };

  const loadTickets = () => {
    setIsLoading(true);
    fetch('/api/maintenance')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.requests)) {
          setTickets(data.requests);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadTickets();
    loadConditionBadge();
    const handleSync = () => loadConditionBadge();
    window.addEventListener(CONDITION_REPORT_SYNC_EVENT, handleSync);
    return () => window.removeEventListener(CONDITION_REPORT_SYNC_EVENT, handleSync);
  }, []);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Filter calculations
  const filteredTickets = tickets.filter((t) => {
    if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;
    if (filterCategory !== 'ALL' && t.category.toLowerCase() !== filterCategory.toLowerCase()) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = t.title.toLowerCase().includes(q);
      const matchUnit = t.unit_id.toLowerCase().includes(q);
      const matchTenant = t.tenant_name.toLowerCase().includes(q);
      const matchDesc = t.description?.toLowerCase().includes(q);
      if (!matchTitle && !matchUnit && !matchTenant && !matchDesc) return false;
    }
    return true;
  });

  // Summary Metrics
  const totalCount = tickets.length;
  const openCount = tickets.filter((t) => t.status === 'OPEN' || t.status === 'ASSIGNED').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
  const totalCostIncurred = tickets.reduce((sum, t) => sum + (t.cost_tracking?.total_cost || 0), 0);

  return (
    <div className="space-y-5">
      {/* Segmented Switcher: Repair Tickets vs Move-In Condition Reports */}
      <div className="roomee-glass-card flex flex-wrap items-center justify-between gap-3 p-2 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('tickets')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'tickets'
                ? 'bg-slate-900 text-white dark:bg-teal-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Repair Tickets</span>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-white/15 dark:bg-slate-950/30 tabular-nums">
              {totalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('condition')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
              subTab === 'condition'
                ? 'bg-slate-900 text-white dark:bg-teal-700'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Move-In Condition Reports</span>
            {conditionAlertCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums ${
                  subTab === 'condition'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}
              >
                {conditionAlertCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {subTab === 'condition' ? (
        <MoveInConditionReportsView
          onToast={onToast}
          onTicketCreated={() => {
            loadTickets();
            loadConditionBadge();
          }}
        />
      ) : (
        <>
          {/* Top Banner & Metrics */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold tracking-wide text-slate-900 dark:text-slate-100 uppercase">
                Maintenance & Repairs Management
              </h2>
              <p className="text-xs text-slate-500">
                Dispatch Caretakers, Electricians & Technicians with cost tracking and tenant sign-off.
              </p>
            </div>

            <button
              onClick={loadTickets}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="roomee-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider block">
            Total Requests
          </span>
          <strong className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totalCount}
          </strong>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">Across all units</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/25 shadow-xs">
          <span className="text-[10px] text-amber-800 dark:text-amber-300 font-bold uppercase tracking-wider block">
            Open / Assigned
          </span>
          <strong className="text-lg font-bold text-amber-900 dark:text-amber-200 tabular-nums">
            {openCount}
          </strong>
          <span className="text-[10px] text-amber-700/80 dark:text-amber-400/80 block mt-0.5">Pending completion</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 backdrop-blur-md border border-sky-200/80 dark:border-sky-500/25 shadow-xs">
          <span className="text-[10px] text-sky-800 dark:text-sky-300 font-bold uppercase tracking-wider block">
            In Progress
          </span>
          <strong className="text-lg font-bold text-sky-900 dark:text-sky-200 tabular-nums">
            {inProgressCount}
          </strong>
          <span className="text-[10px] text-sky-700/80 dark:text-sky-400/80 block mt-0.5">Active inspection</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 backdrop-blur-md border border-emerald-200/80 dark:border-emerald-500/25 shadow-xs">
          <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold uppercase tracking-wider block">
            Resolved / Closed
          </span>
          <strong className="text-lg font-bold text-emerald-900 dark:text-emerald-200 tabular-nums">
            {resolvedCount}
          </strong>
          <span className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 block mt-0.5">Tenant signed-off</span>
        </div>

        <div className="p-3.5 rounded-2xl bg-teal-50/75 dark:bg-teal-950/35 backdrop-blur-md border border-teal-200/80 dark:border-teal-500/30 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[10px] text-teal-800 dark:text-teal-300 font-bold uppercase tracking-wider block">
            Total Spend
          </span>
          <strong className="text-lg font-bold text-teal-900 dark:text-teal-200 tabular-nums">
            KSh {totalCostIncurred.toLocaleString()}
          </strong>
          <span className="text-[10px] text-teal-700/80 dark:text-teal-400/80 block mt-0.5">Labor + Parts</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="roomee-glass-card p-4 rounded-3xl space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-slate-100/85 dark:bg-white/[0.04] rounded-xl border border-slate-200/60 dark:border-white/10">
            {['ALL', 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  filterStatus === st
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-0 sm:min-w-[220px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, unit, or tenant..."
              className="roomee-glass-input w-full pl-8 pr-3 py-1.5 rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[10px] text-slate-400 font-bold uppercase shrink-0 mr-1">Category:</span>
          {['ALL', 'Plumbing', 'Electricity', 'Water', 'Security', 'Doors/Windows', 'Internet', 'Other'].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                filterCategory.toLowerCase() === cat.toLowerCase()
                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Ticket List */}
      {isLoading ? (
        <div className="p-12 text-center text-xs text-slate-400 font-mono">
          Loading maintenance requests…
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="roomee-glass-card p-12 text-center rounded-3xl text-slate-500 dark:text-slate-400">
          <Wrench className="w-8 h-8 mx-auto mb-2 opacity-40 text-teal-600" />
          <p className="font-bold text-slate-700 dark:text-slate-300">No maintenance tickets found</p>
          <span className="text-[11px]">Adjust your filter or search query.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTickets.map((t) => {
            const Icon = CATEGORY_ICONS[t.category] || Wrench;
            const photosCount = Array.isArray(t.photos) ? t.photos.length : 0;
            return (
              <div
                key={t.id}
                className="roomee-glass-card roomee-glass-card-hover p-5 rounded-3xl space-y-3.5 text-xs flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="flex items-center gap-1 text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md">
                        <Icon className="w-3 h-3 text-teal-600" />
                        <span>{t.category}</span>
                      </span>

                      <span
                        className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          t.priority === 'Emergency' || t.priority === 'High'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-400'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400'
                        }`}
                      >
                        {t.priority}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        t.status === 'CLOSED'
                          ? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                          : t.status === 'RESOLVED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400'
                          : t.status === 'IN_PROGRESS'
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-400'
                          : t.status === 'ASSIGNED'
                          ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-400'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>

                  {/* Title & Unit */}
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug">
                      {t.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t.property_title} · <strong>{t.unit_id}</strong> ({t.tenant_name})
                    </p>
                  </div>

                  {/* Description Snippet */}
                  <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed line-clamp-2">
                    {t.description}
                  </p>

                  {/* Attached Photos Thumbnails */}
                  {Array.isArray(t.photos) && t.photos.length > 0 && (
                    <div className="flex items-center gap-1.5 pt-1">
                      {t.photos.slice(0, 3).map((imgUrl: string, idx: number) => (
                        <div key={idx} className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                          <img src={imgUrl} alt="Thumbnail" className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {t.photos.length > 3 && (
                        <span className="text-[10px] font-bold text-slate-400 pl-1">
                          +{t.photos.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  {/* Assigned Info Pill */}
                  <div className="p-2.5 bg-slate-50/85 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5 text-teal-600" />
                      <span className="text-slate-600 dark:text-slate-400">
                        {t.assigned_to_name ? (
                          <>
                            <strong>{t.assigned_role || 'Assigned'}:</strong> {t.assigned_to_name.split(' (')[0]}
                          </>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">Unassigned</span>
                        )}
                      </span>
                    </div>

                    {t.cost_tracking?.total_cost ? (
                      <span className="font-mono font-bold text-teal-700 dark:text-teal-400">
                        KSh {t.cost_tracking.total_cost.toLocaleString()}
                      </span>
                    ) : null}
                  </div>

                  {/* Tenant Rating (if closed) */}
                  {t.completion_confirmed_by_tenant && (
                    <div className="flex items-center gap-1.5 text-[10px] text-emerald-800 dark:text-emerald-300 font-bold">
                      <FileCheck className="w-3 h-3 text-emerald-600" />
                      <span>Tenant Signed Off</span>
                      {t.tenant_rating && <span className="text-amber-500">★ {t.tenant_rating}/5</span>}
                    </div>
                  )}
                </div>

                {/* Card Action Footer */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 font-mono">
                    {new Date(t.created_at).toLocaleDateString()}
                  </span>

                  <button
                    onClick={() => setSelectedTicketId(t.id)}
                    className="px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>Manage Ticket</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

          {/* Ticket Detail Drawer / Modal */}
          {selectedTicketId && (
            <LandlordTicketDetailModal
              isOpen={Boolean(selectedTicketId)}
              onClose={() => setSelectedTicketId(null)}
              ticketId={selectedTicketId}
              onTicketUpdated={() => {
                loadTickets();
              }}
              onToast={onToast}
            />
          )}
        </>
      )}
    </div>
  );
};
