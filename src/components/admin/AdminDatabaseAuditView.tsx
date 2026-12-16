import React, { useState, useMemo } from 'react';
import {
  Database,
  Layers,
  Key,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Trash2,
  Zap,
  Search,
  Code,
  Copy,
  Check,
  Activity,
  FileText,
  AlertTriangle,
  Table,
  Filter,
  ArrowRight,
  Lock,
  RefreshCw,
  MapPin,
  Compass,
  DollarSign,
  ArrowUpRight,
  ExternalLink,
  ChevronRight,
  Terminal
} from 'lucide-react';
import {
  ROOmee_DATABASE_TABLES,
  DatabaseTransactionSimulator,
  TableSpecification,
  TransactionExecutionReport
} from '../../db/schema.ts';

interface AdminDatabaseAuditViewProps {
  onToast: (msg: string) => void;
}

export const AdminDatabaseAuditView: React.FC<AdminDatabaseAuditViewProps> = ({ onToast }) => {
  // Tabs: 'tables' | 'transactions' | 'spatial' | 'ddl'
  const [activeTab, setActiveTab] = useState<'tables' | 'transactions' | 'spatial' | 'ddl'>('tables');

  // Search and Domain Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [selectedTable, setSelectedTable] = useState<TableSpecification>(ROOmee_DATABASE_TABLES[0]);
  const [copiedCode, setCopiedCode] = useState(false);

  // Transaction Simulator States
  const [simHunterId, setSimHunterId] = useState('usr_hunter_2026_091');
  const [simUnitId, setSimUnitId] = useState('unit_4b_kilimani_res');
  const [simRentAmount, setSimRentAmount] = useState(65000);
  const [simDepositAmount, setSimDepositAmount] = useState(65000);
  const [simReservationId, setSimReservationId] = useState('res_20261025_0041');
  const [simMpesaReceipt, setSimMpesaReceipt] = useState('QK89XYZ2026');
  
  const [recentTransactions, setRecentTransactions] = useState<TransactionExecutionReport[]>([
    DatabaseTransactionSimulator.simulateReservationHold('usr_demo_hunter_01', 'unit_demo_westlands_02', 75000, 75000)
  ]);
  const [isSimulating, setIsSimulating] = useState(false);

  // Spatial Radar simulation
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(3);
  const [hunterCoords, setHunterCoords] = useState<{ lat: number; lng: number }>({ lat: -1.2921, lng: 36.7856 }); // Kilimani

  // Extract all unique domains
  const domains = useMemo(() => {
    const set = new Set<string>();
    ROOmee_DATABASE_TABLES.forEach((t) => set.add(t.domain));
    return Array.from(set).sort();
  }, []);

  // Filtered tables
  const filteredTables = useMemo(() => {
    return ROOmee_DATABASE_TABLES.filter((t) => {
      const matchDomain = selectedDomain === 'ALL' || t.domain === selectedDomain;
      const matchSearch =
        t.tableName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.columns.some((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchDomain && matchSearch;
    });
  }, [searchQuery, selectedDomain]);

  // Aggregate stats across the schema
  const stats = useMemo(() => {
    let totalCols = 0;
    let totalIdx = 0;
    let totalFks = 0;
    let totalSoftDel = 0;
    let totalTriggers = 0;
    let spatialTables = 0;

    ROOmee_DATABASE_TABLES.forEach((t) => {
      totalCols += t.columns.length;
      totalIdx += t.indexes.length;
      totalFks += t.columns.filter((c) => !!c.foreignKey).length;
      if (t.hasSoftDelete) totalSoftDel++;
      if (t.hasAuditTrigger) totalTriggers++;
      if (t.indexes.some((i) => i.type === 'GIST_SPATIAL')) spatialTables++;
    });

    return {
      tableCount: ROOmee_DATABASE_TABLES.length,
      domainCount: domains.length,
      totalCols,
      totalIdx,
      totalFks,
      totalSoftDel,
      totalTriggers,
      spatialTables
    };
  }, [domains]);

  // Handle running Reservation Hold Transaction
  const handleRunHoldSimulation = () => {
    setIsSimulating(true);
    setTimeout(() => {
      const report = DatabaseTransactionSimulator.simulateReservationHold(
        simHunterId,
        simUnitId,
        Number(simRentAmount),
        Number(simDepositAmount)
      );
      setRecentTransactions((prev) => [report, ...prev.slice(0, 7)]);
      setIsSimulating(false);
      onToast(`Atomic hold created: ${report.transactionId} (Row lock acquired)`);
    }, 280);
  };

  // Handle running Escrow Settlement Transaction
  const handleRunPaymentSimulation = () => {
    setIsSimulating(true);
    setTimeout(() => {
      const report = DatabaseTransactionSimulator.simulatePaymentEscrowSettlement(
        simReservationId,
        simHunterId,
        Number(simRentAmount) + Number(simDepositAmount),
        simMpesaReceipt
      );
      setRecentTransactions((prev) => [report, ...prev.slice(0, 7)]);
      setIsSimulating(false);
      onToast(`Escrow settled: ${report.transactionId} (M-Pesa confirmed)`);
    }, 320);
  };

  const handleCopySQL = () => {
    navigator.clipboard.writeText(`-- ROOmee PostgreSQL Relational Schema Export
-- 41 Tables across 15 Domains with PostGIS GiST Indexing & Transaction Procedures
-- Refer to /src/db/schema.sql for the complete 981-line DDL script.`);
    setCopiedCode(true);
    onToast('SQL schema export notice copied to clipboard');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Top Banner & Header */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] border border-white/15 rounded-3xl p-5 sm:p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-64 h-64 bg-[#14B8A6]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="p-2.5 rounded-2xl bg-white/10 backdrop-blur-md text-[#14B8A6] border border-white/15">
                <Database className="w-5 h-5" />
              </span>
              <div>
                <span className="text-[11px] text-[#14B8A6] font-bold tracking-wider uppercase">
                  Production Relational Architecture
                </span>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Roomee PostgreSQL Schema Audit
                </h1>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
              Authoritative DDL and relational schema across all 15 core domains, enforcing PostGIS geospatial GiST indexing,
              cryptographic constraints, referential integrity cascades, soft deletion lifecycle, and serialized database transactions.
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/15 tabular-nums">
            <div className="px-2">
              <div className="text-[10px] text-slate-300 font-semibold uppercase">TABLES</div>
              <div className="text-xl font-bold text-[#14B8A6]">{stats.tableCount}</div>
            </div>
            <div className="px-2 border-l border-white/15">
              <div className="text-[10px] text-slate-300 font-semibold uppercase">DOMAINS</div>
              <div className="text-xl font-bold text-amber-300">{stats.domainCount}</div>
            </div>
            <div className="px-2 border-l border-white/15">
              <div className="text-[10px] text-slate-300 font-semibold uppercase">COLUMNS</div>
              <div className="text-xl font-bold text-cyan-300">{stats.totalCols}</div>
            </div>
            <div className="px-2 border-l border-white/15">
              <div className="text-[10px] text-slate-300 font-semibold uppercase">INDEXES</div>
              <div className="text-xl font-bold text-emerald-300">{stats.totalIdx}</div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 pt-5 border-t border-white/15 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('tables')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'tables'
                ? 'bg-[#14B8A6] text-slate-950 shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            <span>Schema Explorer (41 Tables)</span>
          </button>

          <button
            onClick={() => setActiveTab('transactions')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'transactions'
                ? 'bg-[#14B8A6] text-slate-950 shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Concurrency &amp; Financial Transactions</span>
          </button>

          <button
            onClick={() => setActiveTab('spatial')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'spatial'
                ? 'bg-[#14B8A6] text-slate-950 shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>PostGIS GiST Radar Index</span>
          </button>

          <button
            onClick={() => setActiveTab('ddl')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'ddl'
                ? 'bg-[#14B8A6] text-slate-950 shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>DDL Script (`schema.sql`)</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: SCHEMA EXPLORER & TABLE DIRECTORY                                  */}
      {/* ========================================================================= */}
      {activeTab === 'tables' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Table List & Filters (4 Cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="roomee-glass-panel rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-[#F8FAFC] uppercase tracking-wider">
                  Table Directory
                </span>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-900/5 dark:bg-white/10 px-2.5 py-0.5 rounded-full tabular-nums">
                  {filteredTables.length} / 41
                </span>
              </div>

              {/* Search input */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter tables or columns..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs roomee-glass-input"
                />
              </div>

              {/* Domain filter dropdown */}
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-[#94A3B8] block mb-1">DOMAIN CLUSTER</label>
                <select
                  value={selectedDomain}
                  onChange={(e) => setSelectedDomain(e.target.value)}
                  className="w-full text-xs py-2 px-2.5 roomee-glass-input font-medium cursor-pointer"
                >
                  <option value="ALL">All 15 Core Domains</option>
                  {domains.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Table List */}
              <div className="max-h-[520px] overflow-y-auto space-y-1.5 pr-1 no-scrollbar pt-1">
                {filteredTables.map((tbl) => {
                  const isSelected = selectedTable.tableName === tbl.tableName;
                  const fksCount = tbl.columns.filter((c) => !!c.foreignKey).length;
                  return (
                    <button
                      key={tbl.tableName}
                      onClick={() => setSelectedTable(tbl)}
                      className={`w-full text-left p-3 rounded-2xl transition-colors border cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F766E] border-[#14B8A6]/40 text-white shadow-md'
                          : 'roomee-glass-card-hover text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-mono font-bold ${isSelected ? 'text-white' : 'text-slate-900 dark:text-[#F8FAFC]'}`}>
                          {tbl.tableName}
                        </span>
                        <span className={`text-[10px] tabular-nums ${isSelected ? 'text-teal-100' : 'text-slate-500 dark:text-[#94A3B8]'}`}>
                          {tbl.columns.length} cols
                        </span>
                      </div>
                      <p className={`text-[11px] line-clamp-1 mb-2 ${isSelected ? 'text-teal-50' : 'text-slate-500 dark:text-[#94A3B8]'}`}>
                        {tbl.description}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-md ${
                          isSelected ? 'bg-white/15 text-white' : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}>
                          {tbl.domain.split('.')[1] || tbl.domain}
                        </span>
                        {fksCount > 0 && (
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-md ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6]'
                          }`}>
                            {fksCount} FKs
                          </span>
                        )}
                        {tbl.hasSoftDelete && (
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-md ${
                            isSelected ? 'bg-amber-400/25 text-amber-100' : 'bg-[#F59E0B]/15 text-amber-700 dark:text-amber-300'
                          }`}>
                            soft-delete
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Table Inspector (8 Cols) */}
          <div className="lg:col-span-8 space-y-5">
            {/* Table Header Card */}
            <div className="roomee-glass-panel rounded-3xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 font-semibold">
                      {selectedTable.domain}
                    </span>
                    {selectedTable.hasSoftDelete && (
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1">
                        <Trash2 className="w-3 h-3" /> Soft-Delete Enabled
                      </span>
                    )}
                    {selectedTable.hasAuditTrigger && (
                      <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] font-semibold flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Auto-Updated Trigger
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold font-mono text-slate-900 dark:text-[#F8FAFC] mt-2">
                    {selectedTable.tableName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">{selectedTable.description}</p>
                </div>

                <div className="flex items-center gap-2 tabular-nums">
                  <span className="text-xs roomee-glass-card text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-xl font-bold">
                    {selectedTable.columns.length} Columns
                  </span>
                  <span className="text-xs roomee-glass-card text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-xl font-bold">
                    {selectedTable.indexes.length} Indexes
                  </span>
                </div>
              </div>

              {/* Columns Table */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5">
                  Column Specifications &amp; Integrity Constraints
                </h3>
                <div className="overflow-x-auto border border-slate-200/70 dark:border-white/10 rounded-2xl">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="bg-slate-900/5 dark:bg-white/5 text-slate-600 dark:text-[#94A3B8] text-[10px] font-bold uppercase tracking-wider border-b border-slate-200/70 dark:border-white/10">
                      <tr>
                        <th className="p-2.5">Column Name</th>
                        <th className="p-2.5">Data Type</th>
                        <th className="p-2.5">Key / Rules</th>
                        <th className="p-2.5">Foreign Key / Constraints</th>
                        <th className="p-2.5">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                      {selectedTable.columns.map((col) => (
                        <tr key={col.name} className="hover:bg-[#0F766E]/5 dark:hover:bg-white/5 transition-colors">
                          <td className="p-2.5 font-mono font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
                            {col.isPrimary && <Key className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                            <span>{col.name}</span>
                          </td>
                          <td className="p-2.5 font-mono text-[#0F766E] dark:text-[#14B8A6] font-medium">
                            {col.type}
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1 flex-wrap">
                              {col.isPrimary && (
                                <span className="bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300 text-[10px] font-mono px-1.5 py-0.5 rounded font-bold">
                                  PK
                                </span>
                              )}
                              {!col.isNullable && !col.isPrimary && (
                                <span className="bg-[#DC2626]/10 text-[#DC2626] dark:text-rose-300 text-[10px] font-mono px-1.5 py-0.5 rounded">
                                  NOT NULL
                                </span>
                              )}
                              {col.isNullable && (
                                <span className="bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-mono px-1.5 py-0.5 rounded">
                                  NULL
                                </span>
                              )}
                              {col.isUnique && (
                                <span className="bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[10px] font-mono px-1.5 py-0.5 rounded font-bold">
                                  UQ
                                </span>
                              )}
                              {col.defaultValue && (
                                <span className="bg-slate-900/5 dark:bg-white/10 text-slate-500 dark:text-[#94A3B8] text-[10px] font-mono px-1.5 py-0.5 rounded truncate max-w-[120px]" title={col.defaultValue}>
                                  def: {col.defaultValue}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5">
                            {col.foreignKey && (
                              <div className="flex items-center gap-1 text-[11px] font-mono text-violet-700 dark:text-violet-300 bg-violet-500/10 px-2 py-0.5 rounded-lg border border-violet-500/20">
                                <ArrowRight className="w-3 h-3 text-violet-500 shrink-0" />
                                <span>
                                  {col.foreignKey.targetTable}({col.foreignKey.targetColumn})
                                </span>
                                <span className="text-[9px] font-bold">
                                  [{col.foreignKey.onDelete}]
                                </span>
                              </div>
                            )}
                            {col.checkConstraint && (
                              <div className="text-[10px] font-mono text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/10 px-2 py-0.5 rounded-lg border border-[#16A34A]/20 mt-1">
                                CHECK: {col.checkConstraint}
                              </div>
                            )}
                            {!col.foreignKey && !col.checkConstraint && (
                              <span className="text-slate-400 dark:text-slate-500 font-mono text-[11px]">-</span>
                            )}
                          </td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-300 text-[11px] leading-tight max-w-xs">
                            {col.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Indexes & Performance */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5">
                  Performance &amp; Spatial Indexes
                </h3>
                {selectedTable.indexes.length === 0 ? (
                  <div className="p-3 roomee-glass-card rounded-2xl text-xs text-slate-500 dark:text-[#94A3B8] font-mono">
                    No secondary indexes defined beyond primary key.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {selectedTable.indexes.map((idx) => (
                      <div
                        key={idx.name}
                        className="p-3 rounded-2xl roomee-glass-card font-mono text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-[#F8FAFC] truncate">{idx.name}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              idx.type === 'GIST_SPATIAL'
                                ? 'bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300 border border-[#F59E0B]/30'
                                : idx.type === 'PARTIAL_UNIQUE'
                                ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                                : 'bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {idx.type}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                          Columns: <span className="text-slate-900 dark:text-[#F8FAFC] font-semibold">{idx.columns.join(', ')}</span>
                        </div>
                        {idx.predicate && (
                          <div className="text-[10px] text-violet-700 dark:text-violet-300 bg-violet-500/10 p-1.5 rounded-lg">
                            Predicate: {idx.predicate}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CONCURRENCY & FINANCIAL TRANSACTION SIMULATOR                      */}
      {/* ========================================================================= */}
      {activeTab === 'transactions' && (
        <div className="space-y-6">
          <div className="roomee-glass-panel rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <span className="text-xs font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] uppercase tracking-wider">
                  ACID Concurrency & Row-Level Lock Engine
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  Live Database Transaction Testing
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 px-3 py-1 rounded-xl">
                Isolation: SERIALIZABLE / SELECT FOR UPDATE
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 max-w-3xl leading-relaxed">
              In multi-user property marketplaces, concurrent viewings and lease reservation holds must never permit
              double-booking or escrow leakage. Below are two critical PostgreSQL PL/pgSQL transaction procedures running
              with exclusive row locking and partial unique constraint validation.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Transaction 1: Reservation Hold */}
              <div className="roomee-glass-card rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 bg-amber-500/15 text-amber-700 dark:text-amber-300 rounded-lg">
                      <Lock className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                      create_reservation_hold_with_lock()
                    </span>
                  </div>
                  <span className="text-[10px] font-mono bg-amber-500/15 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-lg border border-amber-500/25 font-bold">
                    Concurrency Guard
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">HUNTER USER ID</label>
                    <input
                      type="text"
                      value={simHunterId}
                      onChange={(e) => setSimHunterId(e.target.value)}
                      className="roomee-glass-input w-full font-mono py-1.5 px-3 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">UNIT ID (ROW TARGET)</label>
                    <input
                      type="text"
                      value={simUnitId}
                      onChange={(e) => setSimUnitId(e.target.value)}
                      className="roomee-glass-input w-full font-mono py-1.5 px-3 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">MONTHLY RENT (KSh)</label>
                      <input
                        type="number"
                        value={simRentAmount}
                        onChange={(e) => setSimRentAmount(Number(e.target.value))}
                        className="roomee-glass-input w-full font-mono tabular-nums py-1.5 px-3 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">SECURITY DEPOSIT (KSh)</label>
                      <input
                        type="number"
                        value={simDepositAmount}
                        onChange={(e) => setSimDepositAmount(Number(e.target.value))}
                        className="roomee-glass-input w-full font-mono tabular-nums py-1.5 px-3 rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-[#0B1220] text-slate-300 border border-white/10 rounded-xl p-3 text-[11px] font-mono overflow-x-auto">
                  <div className="text-amber-400 font-bold">SQL Execution Plan:</div>
                  <div className="text-slate-400">1. BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;</div>
                  <div className="text-emerald-400">2. SELECT * FROM property_units WHERE id = :unitId FOR UPDATE;</div>
                  <div className="text-slate-400">3. INSERT INTO reservation_holds ... (enforces uq_active_unit_hold);</div>
                  <div className="text-slate-400">4. UPDATE property_units SET status = 'RESERVED';</div>
                  <div className="text-amber-400">5. COMMIT;</div>
                </div>

                <button
                  onClick={handleRunHoldSimulation}
                  disabled={isSimulating}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Execute Atomic Reservation Hold</span>
                </button>
              </div>

              {/* Transaction 2: Escrow Settlement */}
              <div className="roomee-glass-card rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 rounded-lg">
                      <DollarSign className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-900 dark:text-slate-100">
                      process_payment_and_confirm_lease()
                    </span>
                  </div>
                  <span className="text-[10px] font-mono bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-lg border border-emerald-500/25 font-bold">
                    Escrow Settlement
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">RESERVATION ID</label>
                    <input
                      type="text"
                      value={simReservationId}
                      onChange={(e) => setSimReservationId(e.target.value)}
                      className="roomee-glass-input w-full font-mono py-1.5 px-3 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">M-PESA RECEIPT NUMBER</label>
                    <input
                      type="text"
                      value={simMpesaReceipt}
                      onChange={(e) => setSimMpesaReceipt(e.target.value)}
                      className="roomee-glass-input w-full font-mono py-1.5 px-3 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-0.5">SETTLEMENT ESCROW SUM</label>
                    <div className="py-2 px-3 bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10 rounded-lg font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                      KSh {(simRentAmount + simDepositAmount).toLocaleString()} (Rent + Deposit)
                    </div>
                  </div>
                </div>

                <div className="bg-[#0B1220] text-slate-300 border border-white/10 rounded-xl p-3 text-[11px] font-mono overflow-x-auto">
                  <div className="text-emerald-400 font-bold">SQL Execution Plan:</div>
                  <div className="text-slate-400">1. BEGIN TRANSACTION;</div>
                  <div className="text-emerald-400">2. SELECT * FROM reservations WHERE id = :resId FOR UPDATE;</div>
                  <div className="text-slate-400">3. INSERT INTO payments (status = 'HELD_IN_ESCROW');</div>
                  <div className="text-slate-400">4. UPDATE reservations SET status = 'PAYMENT_CONFIRMED';</div>
                  <div className="text-slate-400">5. UPDATE reservation_holds SET is_active = FALSE;</div>
                  <div className="text-amber-400">6. COMMIT;</div>
                </div>

                <button
                  onClick={handleRunPaymentSimulation}
                  disabled={isSimulating}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Execute Escrow Reconciliation & Lease Lock</span>
                </button>
              </div>
            </div>
          </div>

          {/* Transaction Execution Logs */}
          <div className="roomee-glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Transaction Execution Log & Row Locks
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {recentTransactions.length} Executed Transactions
              </span>
            </div>

            <div className="space-y-4">
              {recentTransactions.map((tx) => (
                <div key={tx.transactionId} className="roomee-glass-card rounded-xl p-4 font-mono text-xs space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="font-bold text-slate-900 dark:text-slate-100">{tx.transactionId}</span>
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                        {tx.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Isolation: {tx.isolationLevel}</span>
                      <span>Latency: {tx.durationMs}ms</span>
                    </div>
                  </div>

                  {/* Steps */}
                  <div className="space-y-1.5 font-sans">
                    {tx.steps.map((st, i) => (
                      <div key={i} className="flex items-start gap-2 text-[11px] p-2 rounded-lg bg-slate-50/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-mono font-bold text-slate-800 dark:text-slate-100">
                            <span>{st.step}</span>
                            <span className="text-[9px] bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300 px-1 rounded">
                              {st.operation} on [{st.table}]
                            </span>
                          </div>
                          <div className="text-slate-600 dark:text-slate-300 text-[10px] mt-0.5">{st.details}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: POSTGIS GIST RADAR INDEX                                           */}
      {/* ========================================================================= */}
      {activeTab === 'spatial' && (
        <div className="roomee-glass-panel rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] uppercase tracking-wider">
                Geospatial Extension & ST_DWithin
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                PostGIS GiST Radar Indexing
              </h2>
            </div>
            <span className="text-xs font-mono text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 border border-[#0F766E]/25 dark:border-[#14B8A6]/30 px-3 py-1 rounded-xl">
              SRID 4326 (WGS 84)
            </span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
            Roomee's instant "View Now" matching engine locates certified caretakers and available units within 3km to 5km
            using PostGIS GiST spatial indexes. Instead of sluggish bounding box arithmetic, the database queries
            pre-calculated geometry points with sub-millisecond index scans.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="roomee-glass-card rounded-xl p-4 space-y-2">
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">Target Coordinate (Hunter Location)</span>
              <div className="text-xs font-mono tabular-nums font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Kilimani, Nairobi ({hunterCoords.lat}, {hunterCoords.lng})</span>
              </div>
            </div>

            <div className="roomee-glass-card rounded-xl p-4 space-y-2">
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">Radar Search Radius</span>
              <div className="flex flex-wrap items-center gap-2">
                {[3, 5, 10].map((km) => (
                  <button
                    key={km}
                    onClick={() => setSearchRadiusKm(km)}
                    className={`px-3 py-1 text-xs font-mono font-bold rounded-lg cursor-pointer transition-colors ${
                      searchRadiusKm === km
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white/70 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            <div className="roomee-glass-card rounded-xl p-4 space-y-2">
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">Index Scan Method</span>
              <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>GiST Index Scan (Cost: 0.15..8.22)</span>
              </div>
            </div>
          </div>

          <div className="bg-[#0B1220] text-slate-200 rounded-xl p-4 font-mono text-xs space-y-3 border border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 pb-2 border-b border-white/10 text-[11px]">
              <span>Optimized PostgreSQL PostGIS Query</span>
              <span className="text-emerald-400 font-bold tabular-nums">Execution Time: 0.84ms</span>
            </div>
            <pre className="overflow-x-auto text-emerald-300 text-[11px] leading-relaxed">
{`-- PostGIS Geospatial Radius Query with GiST Index Scan
SELECT 
    p.id AS property_id,
    p.title,
    l.neighborhood,
    l.latitude,
    l.longitude,
    ST_Distance(
        l.geom, 
        ST_SetSRID(ST_MakePoint(${hunterCoords.lng}, ${hunterCoords.lat}), 4326)::geography
    ) / 1000.0 AS distance_km
FROM property_locations l
JOIN properties p ON p.id = l.property_id
WHERE p.is_active = TRUE
  AND p.status = 'PUBLISHED'
  AND ST_DWithin(
        l.geom, 
        ST_SetSRID(ST_MakePoint(${hunterCoords.lng}, ${hunterCoords.lat}), 4326)::geography, 
        ${searchRadiusKm * 1000}
      )
ORDER BY distance_km ASC
LIMIT 20;`}
            </pre>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: DDL SCRIPT (schema.sql)                                            */}
      {/* ========================================================================= */}
      {activeTab === 'ddl' && (
        <div className="roomee-glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Raw DDL Source Code
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                PostgreSQL DDL (`src/db/schema.sql`)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopySQL}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 text-xs font-mono font-semibold transition-colors cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Copied' : 'Copy SQL'}</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            The complete 981-line PostgreSQL initialization script containing CREATE EXTENSION, trigger functions,
            41 domain tables, check constraints, foreign keys, GiST and partial indexes, and atomic transaction stored procedures.
          </p>

          <div className="bg-[#0B1220] text-slate-300 rounded-xl p-4 font-mono text-xs overflow-x-auto max-h-[500px] border border-white/10 leading-relaxed">
            <pre className="text-slate-300 text-[11px]">
{`-- ============================================================================
-- ROOmee PostgreSQL Relational Database Schema
-- Version: 2.4.0 (Final Enterprise Marketplace Standard)
-- 
-- 15 Core Domains, 41 Tables, Full PostGIS GiST Indexing & ACID Transactions
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Automatic Timestamp Trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. USER IDENTITY & RBAC
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_phone UNIQUE (phone),
    CONSTRAINT chk_users_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
    CONSTRAINT chk_users_phone CHECK (phone ~* '^\\+254[0-9]{9}$')
);

-- 2. PROPERTIES & UNITS
CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    landlord_id UUID NOT NULL REFERENCES landlords(id) ON DELETE RESTRICT,
    title VARCHAR(200) NOT NULL,
    property_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL
);

-- Complete DDL with all 41 tables, check constraints, triggers, and procedures 
-- is persisted at /src/db/schema.sql and simulated via /src/db/schema.ts.`}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
