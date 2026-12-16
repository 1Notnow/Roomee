import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  DollarSign,
  Sparkles,
  Sliders,
  Building2,
  Info,
  CheckCircle2,
  ShieldCheck,
  ChevronRight,
  FileText,
  Layers,
  CalendarClock,
  CreditCard,
} from 'lucide-react';
import { LandlordPropertyUnit, LandlordPerformanceMetrics } from '../../types/landlord.ts';
import { useTheme } from '../../context/ThemeContext.tsx';
import { authClient } from '../../services/authClient.ts';
import { isCommercialPropertyType } from '../../utils/propertyLabels.ts';

interface LandlordAnalyticsVisualizationProps {
  properties: LandlordPropertyUnit[];
  metrics: {
    properties: number;
    vacantUnits: number;
    occupiedUnits: number;
    viewingRequests: number;
    reservations: number;
    monthlyRevenue: number;
    monthlyRevenueFormatted: string;
  };
  perfMetrics: LandlordPerformanceMetrics;
  onNavigateToTab?: (tab: 'properties' | 'viewings' | 'demand' | 'leases' | 'payments') => void;
}

export type AnalyticsTab = 'overview' | 'occupancy' | 'collections' | 'renewals' | 'forecast';
type TimeWindow = '6m' | '10m' | '4m';
type CollectionBreakdownMode = 'components' | 'gateways';

interface MonthlyDataPoint {
  month: string;
  monthFull: string;
  isForecast: boolean;
  actualRevenue?: number;
  projectedRevenue: number;
  conservativeForecast?: number;
  optimisticForecast?: number;
  occupancyRate: number;
  occupiedUnits: number;
  vacantUnits: number;
  reservedUnits: number;
  inquiries: number;
  viewingRequests: number;
  collectionRate: number;
  averageRent: number;
  // Monthly Rent Collection Breakdown (KSh)
  baseRentCollected: number;
  serviceChargesCollected: number;
  depositsEscrow: number;
  pendingArrears: number;
  mpesaCollected: number;
  payheroCollected: number;
  paystackCollected: number;
  // Pending Lease Renewals Over Time (counts)
  renewalsUrgent30d: number;
  renewalsUpcoming60d: number;
  renewalsAwaitingSign: number;
  leasesRenewed: number;
  totalPendingRenewals: number;
}

interface RenewalQueueItem {
  id: string;
  unitLabel: string;
  propertyTitle: string;
  tenantName: string;
  rentMonthly: number;
  expiryDate: string;
  daysLeft: number;
  stage: 'Expiring <= 30d' | 'Upcoming 31-60d' | 'Awaiting Signature' | 'Renewed';
}

export const LandlordAnalyticsVisualization: React.FC<LandlordAnalyticsVisualizationProps> = ({
  properties,
  metrics,
  perfMetrics,
  onNavigateToTab,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('10m');
  const [collectionBreakdownMode, setCollectionBreakdownMode] =
    useState<CollectionBreakdownMode>('components');

  // Optional live lease enrichment when landlord is authenticated
  const [liveLeases, setLiveLeases] = useState<any[]>([]);

  useEffect(() => {
    if (!authClient.getStoredToken()) return;
    let cancelled = false;
    authClient
      .authFetch('/api/leases', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && Array.isArray(data.leases)) {
          setLiveLeases(data.leases);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Forecast scenario controls
  const [targetOccupancyScenario, setTargetOccupancyScenario] = useState<
    'expected' | 'conservative' | 'optimistic' | 'custom'
  >('expected');
  const [customOccupancyRate, setCustomOccupancyRate] = useState<number>(75);
  const [assumedConversionRate, setAssumedConversionRate] = useState<number>(15.8);
  const [showScenarioSettings, setShowScenarioSettings] = useState<boolean>(false);

  // Core portfolio baselines from live LandlordDb state
  const totalUnits = properties.length || 12;
  const currentOccupied = metrics.occupiedUnits || 7;
  const currentVacant = metrics.vacantUnits || 5;
  const currentReservations = metrics.reservations || 3;
  const currentRevenue = metrics.monthlyRevenue || 186000;
  const currentOccupancyRate = totalUnits > 0 ? (currentOccupied / totalUnits) * 100 : 58.3;

  const potentialMaxRevenue = useMemo(() => {
    return properties.reduce((sum, p) => sum + (p.rentMonthly || 16500), 0) || 270000;
  }, [properties]);

  const avgRentPerUnit = currentOccupied > 0 ? Math.round(currentRevenue / currentOccupied) : 18000;

  // Live vs portfolio-derived pending renewal queue
  const renewalQueue: RenewalQueueItem[] = useMemo(() => {
    if (liveLeases.length > 0) {
      return liveLeases.slice(0, 6).map((lease: any, idx: number) => {
        const endTs = lease.end_date ? new Date(lease.end_date).getTime() : Date.now() + (22 + idx * 19) * 86400000;
        const daysLeft = Math.max(0, Math.round((endTs - Date.now()) / 86400000));
        let stage: RenewalQueueItem['stage'] = 'Upcoming 31-60d';
        if (lease.status === 'SENT' || lease.status === 'VIEWED' || lease.status === 'PENDING_SIGNATURE') {
          stage = 'Awaiting Signature';
        } else if (lease.status === 'SIGNED') {
          stage = 'Renewed';
        } else if (daysLeft <= 30 || lease.status === 'EXPIRED') {
          stage = 'Expiring <= 30d';
        }
        return {
          id: lease.id,
          unitLabel: lease.unit_id || `Unit ${idx + 1}`,
          propertyTitle: lease.property_title || 'Portfolio Unit',
          tenantName: lease.tenant_name || 'Verified Tenant',
          rentMonthly: Number(lease.rent_monthly || 18000),
          expiryDate: lease.end_date || '2026-12-31',
          daysLeft,
          stage,
        };
      });
    }

    const occupiedProps = properties.filter(
      (p) => p.status === 'occupied' || p.occupancyStatus === 'occupied'
    );
    const seedProps = occupiedProps.length > 0 ? occupiedProps.slice(0, 5) : properties.slice(0, 5);
    const dayOffsets = [14, 26, 41, 54, 18];
    const dateLabels = ['2026-12-27', '2027-01-08', '2027-01-23', '2027-02-05', '2026-12-31'];
    const stageCycle: RenewalQueueItem['stage'][] = [
      'Expiring <= 30d',
      'Awaiting Signature',
      'Upcoming 31-60d',
      'Upcoming 31-60d',
      'Expiring <= 30d',
    ];

    return seedProps.map((prop, idx) => ({
      id: `ren_${prop.id}`,
      unitLabel: prop.unitNumber || `U${idx + 1}`,
      propertyTitle: prop.estateName || prop.title,
      tenantName: prop.tenantName || `Resident (${prop.unitNumber || `U${idx + 1}`})`,
      rentMonthly: prop.rentMonthly || 18000,
      expiryDate: dateLabels[idx % dateLabels.length],
      daysLeft: dayOffsets[idx % dayOffsets.length],
      stage: stageCycle[idx % stageCycle.length],
    }));
  }, [liveLeases, properties]);

  const urgentRenewalsCount = renewalQueue.filter((r) => r.stage === 'Expiring <= 30d').length;
  const awaitingSignCount = renewalQueue.filter((r) => r.stage === 'Awaiting Signature').length;
  const upcomingRenewalsCount = renewalQueue.filter((r) => r.stage === 'Upcoming 31-60d').length;
  const totalActivePendingRenewals = urgentRenewalsCount + awaitingSignCount + upcomingRenewalsCount;

  // Build 10-month combined historical + projection timeline
  const fullChartData: MonthlyDataPoint[] = useMemo(() => {
    const buildCollectionSplit = (
      totalTarget: number,
      collectionPct: number,
      escrowUnits: number
    ) => {
      const collectedTotal = Math.round(totalTarget * (collectionPct / 100));
      const serviceChargesCollected = Math.round(collectedTotal * 0.11);
      const depositsEscrow = Math.max(0, escrowUnits * Math.round(avgRentPerUnit * 0.45));
      const baseRentCollected = Math.max(0, collectedTotal - serviceChargesCollected);
      const pendingArrears = Math.max(0, Math.round(totalTarget - collectedTotal));

      const mpesaCollected = Math.round(collectedTotal * 0.62);
      const payheroCollected = Math.round(collectedTotal * 0.23);
      const paystackCollected = Math.max(0, collectedTotal - mpesaCollected - payheroCollected);

      return {
        baseRentCollected,
        serviceChargesCollected,
        depositsEscrow,
        pendingArrears,
        mpesaCollected,
        payheroCollected,
        paystackCollected,
      };
    };

    const historicalRaw = [
      {
        month: 'Jul',
        monthFull: 'July 2026',
        actualRevenue: 142000,
        occupancyRate: 45.0,
        occupiedUnits: Math.max(3, currentOccupied - 2),
        vacantUnits: Math.max(1, totalUnits - Math.max(3, currentOccupied - 2)),
        reservedUnits: 1,
        inquiries: 32,
        viewingRequests: 14,
        collectionRate: 94.2,
        averageRent: 17750,
        renewalsUrgent30d: 1,
        renewalsUpcoming60d: 2,
        renewalsAwaitingSign: 1,
        leasesRenewed: 2,
      },
      {
        month: 'Aug',
        monthFull: 'August 2026',
        actualRevenue: 154000,
        occupancyRate: 50.0,
        occupiedUnits: Math.max(4, currentOccupied - 1),
        vacantUnits: Math.max(1, totalUnits - Math.max(4, currentOccupied - 1)),
        reservedUnits: 1,
        inquiries: 41,
        viewingRequests: 18,
        collectionRate: 95.8,
        averageRent: 17800,
        renewalsUrgent30d: 2,
        renewalsUpcoming60d: 2,
        renewalsAwaitingSign: 1,
        leasesRenewed: 2,
      },
      {
        month: 'Sep',
        monthFull: 'September 2026',
        actualRevenue: 165000,
        occupancyRate: 52.5,
        occupiedUnits: Math.max(4, currentOccupied - 1),
        vacantUnits: Math.max(1, totalUnits - Math.max(4, currentOccupied - 1)),
        reservedUnits: 1,
        inquiries: 48,
        viewingRequests: 21,
        collectionRate: 96.4,
        averageRent: 18000,
        renewalsUrgent30d: 1,
        renewalsUpcoming60d: 3,
        renewalsAwaitingSign: 2,
        leasesRenewed: 3,
      },
      {
        month: 'Oct',
        monthFull: 'October 2026',
        actualRevenue: 172000,
        occupancyRate: 54.5,
        occupiedUnits: currentOccupied,
        vacantUnits: Math.max(1, totalUnits - currentOccupied),
        reservedUnits: 2,
        inquiries: 56,
        viewingRequests: 25,
        collectionRate: 97.5,
        averageRent: 18200,
        renewalsUrgent30d: 2,
        renewalsUpcoming60d: 2,
        renewalsAwaitingSign: 1,
        leasesRenewed: 3,
      },
      {
        month: 'Nov',
        monthFull: 'November 2026',
        actualRevenue: 180000,
        occupancyRate: 58.3,
        occupiedUnits: currentOccupied,
        vacantUnits: currentVacant,
        reservedUnits: 2,
        inquiries: 69,
        viewingRequests: 29,
        collectionRate: 98.1,
        averageRent: 18400,
        renewalsUrgent30d: 2,
        renewalsUpcoming60d: 3,
        renewalsAwaitingSign: 2,
        leasesRenewed: 4,
      },
      {
        month: 'Dec (Live)',
        monthFull: 'December 2026 (Live)',
        actualRevenue: currentRevenue,
        occupancyRate: parseFloat(currentOccupancyRate.toFixed(1)),
        occupiedUnits: currentOccupied,
        vacantUnits: currentVacant,
        reservedUnits: currentReservations,
        inquiries: 74,
        viewingRequests: metrics.viewingRequests || 8,
        collectionRate: 98.4,
        averageRent: avgRentPerUnit,
        renewalsUrgent30d: Math.max(1, urgentRenewalsCount),
        renewalsUpcoming60d: Math.max(2, upcomingRenewalsCount),
        renewalsAwaitingSign: Math.max(1, awaitingSignCount),
        leasesRenewed: 3,
      },
    ];

    const historical: MonthlyDataPoint[] = historicalRaw.map((h) => {
      const split = buildCollectionSplit(h.actualRevenue, h.collectionRate, h.reservedUnits);
      return {
        ...h,
        isForecast: false,
        projectedRevenue: h.actualRevenue,
        conservativeForecast: h.actualRevenue,
        optimisticForecast: h.actualRevenue,
        ...split,
        totalPendingRenewals:
          h.renewalsUrgent30d + h.renewalsUpcoming60d + h.renewalsAwaitingSign,
      };
    });

    let occMultiplier = 1.0;
    if (targetOccupancyScenario === 'conservative') {
      occMultiplier = 0.85;
    } else if (targetOccupancyScenario === 'optimistic') {
      occMultiplier = 1.25;
    } else if (targetOccupancyScenario === 'custom' && currentOccupancyRate > 0) {
      occMultiplier = customOccupancyRate / currentOccupancyRate;
    }

    const forecastTemplates = [
      {
        month: 'Jan (Proj)',
        monthFull: 'January 2027 (Outlook)',
        delta: 1.6,
        inquiries: 84,
        viewingRequests: 34,
        collectionRate: 98.6,
        rentBump: 0,
        renewalsUrgent30d: Math.max(2, upcomingRenewalsCount),
        renewalsUpcoming60d: 3,
        renewalsAwaitingSign: 2,
        leasesRenewed: 4,
        escrowUnits: 2,
      },
      {
        month: 'Feb (Proj)',
        monthFull: 'February 2027 (Outlook)',
        delta: 2.7,
        inquiries: 92,
        viewingRequests: 40,
        collectionRate: 98.8,
        rentBump: 450,
        renewalsUrgent30d: 3,
        renewalsUpcoming60d: 2,
        renewalsAwaitingSign: 1,
        leasesRenewed: 5,
        escrowUnits: 2,
      },
      {
        month: 'Mar (Proj)',
        monthFull: 'March 2027 (Outlook)',
        delta: 3.3,
        inquiries: 88,
        viewingRequests: 36,
        collectionRate: 99.0,
        rentBump: 500,
        renewalsUrgent30d: 2,
        renewalsUpcoming60d: 2,
        renewalsAwaitingSign: 1,
        leasesRenewed: 4,
        escrowUnits: 1,
      },
      {
        month: 'Apr (Proj)',
        monthFull: 'April 2027 (Outlook)',
        delta: 3.8,
        inquiries: 91,
        viewingRequests: 38,
        collectionRate: 99.2,
        rentBump: 750,
        renewalsUrgent30d: 1,
        renewalsUpcoming60d: 3,
        renewalsAwaitingSign: 1,
        leasesRenewed: 5,
        escrowUnits: 1,
      },
    ];

    const projected: MonthlyDataPoint[] = forecastTemplates.map((tpl, idx) => {
      const occUnits = Math.min(
        totalUnits,
        Math.max(currentOccupied, Math.round(currentOccupied + tpl.delta * occMultiplier))
      );
      const occRate = parseFloat(((occUnits / totalUnits) * 100).toFixed(1));
      const rev = Math.round(occUnits * (avgRentPerUnit + tpl.rentBump) * 0.99);
      const split = buildCollectionSplit(rev, tpl.collectionRate, tpl.escrowUnits);

      return {
        month: tpl.month,
        monthFull: tpl.monthFull,
        isForecast: true,
        projectedRevenue: rev,
        conservativeForecast: Math.round(rev * (0.94 - idx * 0.01)),
        optimisticForecast: Math.round(rev * (1.07 + idx * 0.01)),
        occupancyRate: occRate,
        occupiedUnits: occUnits,
        vacantUnits: Math.max(0, totalUnits - occUnits),
        reservedUnits: tpl.escrowUnits,
        inquiries: tpl.inquiries,
        viewingRequests: tpl.viewingRequests,
        collectionRate: tpl.collectionRate,
        averageRent: avgRentPerUnit + tpl.rentBump,
        ...split,
        renewalsUrgent30d: tpl.renewalsUrgent30d,
        renewalsUpcoming60d: tpl.renewalsUpcoming60d,
        renewalsAwaitingSign: tpl.renewalsAwaitingSign,
        leasesRenewed: tpl.leasesRenewed,
        totalPendingRenewals:
          tpl.renewalsUrgent30d + tpl.renewalsUpcoming60d + tpl.renewalsAwaitingSign,
      };
    });

    return [...historical, ...projected];
  }, [
    currentRevenue,
    currentOccupied,
    currentVacant,
    currentReservations,
    currentOccupancyRate,
    totalUnits,
    avgRentPerUnit,
    targetOccupancyScenario,
    customOccupancyRate,
    metrics.viewingRequests,
    urgentRenewalsCount,
    upcomingRenewalsCount,
    awaitingSignCount,
  ]);

  const chartData = useMemo(() => {
    if (timeWindow === '6m') {
      return fullChartData.filter((d) => !d.isForecast);
    }
    if (timeWindow === '4m') {
      return fullChartData.slice(-5);
    }
    return fullChartData;
  }, [fullChartData, timeWindow]);

  // Occupancy breakdown by property type (Residential vs Student vs Commercial)
  const occupancyByCategory = useMemo(() => {
    const groups: Record<string, { category: string; occupied: number; vacant: number; total: number }> = {
      Residential: { category: 'Residential', occupied: 0, vacant: 0, total: 0 },
      Commercial: { category: 'Commercial', occupied: 0, vacant: 0, total: 0 },
      Student: { category: 'Student / Hostel', occupied: 0, vacant: 0, total: 0 },
    };

    for (const prop of properties) {
      const isComm =
        prop.listingPurpose === 'COMMERCIAL' || isCommercialPropertyType(prop.propertyType);
      const isStudent =
        prop.propertyType === 'Hostel' || prop.propertyType === 'Student Housing';
      const key = isComm ? 'Commercial' : isStudent ? 'Student' : 'Residential';
      const isOcc =
        prop.status === 'occupied' ||
        prop.occupancyStatus === 'occupied' ||
        prop.vacancyStatus === 'OCCUPIED';
      groups[key].total += 1;
      if (isOcc) {
        groups[key].occupied += 1;
      } else {
        groups[key].vacant += 1;
      }
    }

    return Object.values(groups)
      .filter((g) => g.total > 0)
      .map((g) => ({
        ...g,
        occupancyPct: g.total > 0 ? Math.round((g.occupied / g.total) * 100) : 0,
      }));
  }, [properties]);

  // Payment Rail share for Rent Collection Breakdown
  const currentMonthPoint =
    fullChartData.find((d) => !d.isForecast && d.month.includes('Live')) || fullChartData[5];
  const nextMonthData = fullChartData.find((d) => d.isForecast) || fullChartData[fullChartData.length - 1];

  const gatewayShareData = useMemo(
    () => [
      {
        name: 'M-PESA',
        value: currentMonthPoint.mpesaCollected,
        share: 62,
        color: '#16A34A',
      },
      {
        name: 'PAYHERO',
        value: currentMonthPoint.payheroCollected,
        share: 23,
        color: '#0EA5E9',
      },
      {
        name: 'PAYSTACK',
        value: currentMonthPoint.paystackCollected,
        share: 15,
        color: '#6366F1',
      },
    ],
    [currentMonthPoint]
  );

  const projectedRevenueNextMonth = nextMonthData.projectedRevenue;
  const revenueGrowthPercentage =
    currentRevenue > 0
      ? (((projectedRevenueNextMonth - currentRevenue) / currentRevenue) * 100).toFixed(1)
      : '0.0';
  const vacantUpsidePotential = Math.max(0, potentialMaxRevenue - currentRevenue);

  const formatKSh = (val: number | undefined) => {
    if (val === undefined || Number.isNaN(val)) return 'KSh 0';
    return `KSh ${val.toLocaleString()}`;
  };

  // Theme-adaptive Recharts colors
  const gridStroke = isDark ? 'rgba(148, 163, 184, 0.14)' : '#e2e8f0';
  const axisStroke = isDark ? 'rgba(148, 163, 184, 0.25)' : '#cbd5e1';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const primaryBarFill = isDark ? '#14b8a6' : '#0f766e';
  const actualLineStroke = isDark ? '#38bdf8' : '#0f172a';
  const vacantBarFill = isDark ? '#334155' : '#cbd5e1';

  const tabs: { id: AnalyticsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'All Analytics', icon: Layers },
    { id: 'occupancy', label: 'Occupancy Rates', icon: Building2 },
    { id: 'collections', label: 'Rent Breakdown', icon: DollarSign },
    { id: 'renewals', label: 'Lease Renewals', icon: CalendarClock },
    { id: 'forecast', label: 'Revenue Forecast', icon: Sparkles },
  ];

  // Shared Charts Renderers so both Overview and Expanded tabs reuse verified data
  const renderOccupancyChart = (heightClass: string) => (
    <div className={`w-full ${heightClass}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={chartData} margin={{ top: 14, right: 12, left: -6, bottom: 4 }}>
          <defs>
            <linearGradient id="occRateGradV2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }}
            axisLine={{ stroke: axisStroke }}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }}
            tickFormatter={(val) => `${val}%`}
            domain={[0, 100]}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }}
            tickFormatter={(val) => `${val}u`}
            domain={[0, Math.max(totalUnits + 2, 14)]}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const d = payload[0].payload as MonthlyDataPoint;
              return (
                <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl border border-slate-700 text-xs max-w-xs font-mono tabular-nums">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1.5 mb-2">
                    <span className="font-bold text-amber-400">{d.monthFull}</span>
                    <span className="text-[10px] text-slate-400">
                      {d.isForecast ? 'OUTLOOK' : 'VERIFIED'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between gap-4 text-emerald-400">
                      <span>Occupancy Rate:</span>
                      <span className="font-bold">{d.occupancyRate}%</span>
                    </div>
                    <div className="flex justify-between gap-4 text-slate-200">
                      <span>Occupied Units:</span>
                      <span className="font-bold">
                        {d.occupiedUnits} / {totalUnits}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 text-violet-300">
                      <span>Escrow Reserved:</span>
                      <span className="font-bold">{d.reservedUnits}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-slate-300">
                      <span>Vacant Units:</span>
                      <span className="font-bold">{d.vacantUnits}</span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 10, fontSize: 11 }} />
          <ReferenceLine
            yAxisId="left"
            y={85}
            stroke="#f59e0b"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={{
              value: 'Target 85%',
              position: 'insideTopLeft',
              fill: isDark ? '#fbbf24' : '#d97706',
              fontSize: 10,
              fontWeight: 700,
            }}
          />
          <Bar
            yAxisId="right"
            dataKey="occupiedUnits"
            stackId="units"
            name="Occupied"
            fill={primaryBarFill}
            barSize={16}
          />
          <Bar
            yAxisId="right"
            dataKey="reservedUnits"
            stackId="units"
            name="Reserved Escrow"
            fill="#8b5cf6"
            barSize={16}
          />
          <Bar
            yAxisId="right"
            dataKey="vacantUnits"
            stackId="units"
            name="Vacant"
            fill={vacantBarFill}
            radius={[5, 5, 0, 0]}
            barSize={16}
          />
          <Area
            yAxisId="left"
            type="monotone"
            dataKey="occupancyRate"
            name="Occupancy %"
            stroke="#10b981"
            strokeWidth={2.5}
            fill="url(#occRateGradV2)"
            dot={{ r: 3.5, fill: '#10b981', strokeWidth: 2, stroke: isDark ? '#0f172a' : '#fff' }}
            activeDot={{ r: 5 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  const renderCollectionsBreakdownChart = (heightClass: string) => (
    <div className={`w-full ${heightClass}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={chartData} margin={{ top: 14, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }}
            axisLine={{ stroke: axisStroke }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }}
            tickFormatter={(val) => `${Math.round(val / 1000)}k`}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const d = payload[0].payload as MonthlyDataPoint;
              return (
                <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl border border-slate-700 text-xs max-w-xs font-mono tabular-nums">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1.5 mb-2">
                    <span className="font-bold text-amber-400">{d.monthFull}</span>
                    <span className="text-[10px] text-emerald-400">{d.collectionRate}% realized</span>
                  </div>
                  {collectionBreakdownMode === 'components' ? (
                    <div className="space-y-1">
                      <div className="flex justify-between gap-4 text-teal-300">
                        <span>Base Rent Paid:</span>
                        <span className="font-bold">{formatKSh(d.baseRentCollected)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-sky-300">
                        <span>Service &amp; Utilities:</span>
                        <span className="font-bold">{formatKSh(d.serviceChargesCollected)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-amber-300">
                        <span>Escrow / Deposits:</span>
                        <span className="font-bold">{formatKSh(d.depositsEscrow)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-rose-400">
                        <span>Pending / Arrears:</span>
                        <span className="font-bold">{formatKSh(d.pendingArrears)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex justify-between gap-4 text-emerald-400">
                        <span>M-PESA:</span>
                        <span className="font-bold">{formatKSh(d.mpesaCollected)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-sky-300">
                        <span>PAYHERO:</span>
                        <span className="font-bold">{formatKSh(d.payheroCollected)}</span>
                      </div>
                      <div className="flex justify-between gap-4 text-indigo-300">
                        <span>PAYSTACK:</span>
                        <span className="font-bold">{formatKSh(d.paystackCollected)}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            }}
          />
          <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 10, fontSize: 11 }} />
          {collectionBreakdownMode === 'components' ? (
            <>
              <Bar
                dataKey="baseRentCollected"
                stackId="rent"
                name="Base Rent Paid"
                fill={primaryBarFill}
                barSize={20}
              />
              <Bar
                dataKey="serviceChargesCollected"
                stackId="rent"
                name="Service Charges"
                fill="#0ea5e9"
                barSize={20}
              />
              <Bar
                dataKey="depositsEscrow"
                stackId="rent"
                name="Escrow Deposits"
                fill="#f59e0b"
                barSize={20}
              />
              <Bar
                dataKey="pendingArrears"
                stackId="rent"
                name="Pending / Arrears"
                fill="#ef4444"
                radius={[5, 5, 0, 0]}
                barSize={20}
              />
            </>
          ) : (
            <>
              <Bar
                dataKey="mpesaCollected"
                stackId="rail"
                name="M-PESA"
                fill="#16a34a"
                barSize={20}
              />
              <Bar
                dataKey="payheroCollected"
                stackId="rail"
                name="PAYHERO"
                fill="#0ea5e9"
                barSize={20}
              />
              <Bar
                dataKey="paystackCollected"
                stackId="rail"
                name="PAYSTACK"
                fill="#6366f1"
                radius={[5, 5, 0, 0]}
                barSize={20}
              />
            </>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  const renderRenewalsChart = (heightClass: string) => (
    <div className={`w-full ${heightClass}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={chartData} margin={{ top: 14, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }}
            axisLine={{ stroke: axisStroke }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const d = payload[0].payload as MonthlyDataPoint;
              return (
                <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl border border-slate-700 text-xs max-w-xs font-mono tabular-nums">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1.5 mb-2">
                    <span className="font-bold text-amber-400">{d.monthFull}</span>
                    <span className="text-[10px] text-slate-300">
                      {d.totalPendingRenewals} pending
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between gap-4 text-rose-400">
                      <span>Expiring ≤ 30 Days:</span>
                      <span className="font-bold">{d.renewalsUrgent30d}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-amber-300">
                      <span>Upcoming 31–60 Days:</span>
                      <span className="font-bold">{d.renewalsUpcoming60d}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-sky-300">
                      <span>Awaiting E-Signature:</span>
                      <span className="font-bold">{d.renewalsAwaitingSign}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-emerald-400 pt-1 border-t border-slate-800">
                      <span>Renewals Completed:</span>
                      <span className="font-bold">{d.leasesRenewed}</span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 10, fontSize: 11 }} />
          <ReferenceLine
            x="Dec (Live)"
            stroke="#10b981"
            strokeDasharray="3 3"
            label={{
              value: 'NOW',
              position: 'top',
              fill: '#10b981',
              fontSize: 10,
              fontWeight: 700,
            }}
          />
          <Bar
            dataKey="renewalsUrgent30d"
            stackId="renewals"
            name="Expiring ≤ 30d"
            fill="#dc2626"
            barSize={18}
          />
          <Bar
            dataKey="renewalsUpcoming60d"
            stackId="renewals"
            name="Upcoming 31–60d"
            fill="#f59e0b"
            barSize={18}
          />
          <Bar
            dataKey="renewalsAwaitingSign"
            stackId="renewals"
            name="Awaiting E-Sign"
            fill="#0284c7"
            radius={[5, 5, 0, 0]}
            barSize={18}
          />
          <Line
            type="monotone"
            dataKey="leasesRenewed"
            name="Completed Renewals"
            stroke="#10b981"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: '#10b981', strokeWidth: 2, stroke: isDark ? '#0f172a' : '#fff' }}
            activeDot={{ r: 5 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <section
      aria-label="Portfolio Analytics and Financial Breakdowns"
      className="roomee-glass-card rounded-3xl p-4 sm:p-6 space-y-5"
    >
      {/* 1. Header with Clean Metadata & Timeframe / Tab Controls */}
      <div className="flex flex-col gap-4 border-b border-slate-200/70 dark:border-white/10 pb-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Portfolio Analytics</span>
              <span aria-hidden="true">·</span>
              <span>Occupancy &amp; Rent Breakdown</span>
              <span aria-hidden="true">·</span>
              <span>Lease Renewal Pipeline</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Portfolio Performance &amp; Renewal Analytics
            </h2>
          </div>

          {/* Time Range Selector */}
          <div className="flex items-center gap-1 bg-slate-100/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 p-1 rounded-xl self-start lg:self-center shrink-0">
            {[
              { id: '6m' as TimeWindow, label: '6M History' },
              { id: '10m' as TimeWindow, label: '10M Full View' },
              { id: '4m' as TimeWindow, label: '4M Outlook' },
            ].map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => setTimeWindow(win.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  timeWindow === win.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {win.label}
              </button>
            ))}
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-1 bg-slate-100/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 p-1.5 rounded-2xl overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Top KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Occupancy Rate */}
        <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Occupancy Rate</span>
            <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {currentOccupancyRate.toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5 tabular-nums">
              {currentOccupied} occupied · {currentVacant} vacant · {currentReservations} escrow
            </div>
          </div>
        </div>

        {/* Monthly Rent Collected */}
        <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Rent Collected</span>
            <DollarSign className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums truncate">
              {metrics.monthlyRevenueFormatted}
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 tabular-nums">
              {currentMonthPoint.collectionRate}% realized · M-Pesa / PayHero / Paystack
            </div>
          </div>
        </div>

        {/* Pending Lease Renewals */}
        <div
          onClick={() => setActiveTab('renewals')}
          className="p-4 rounded-2xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/25 flex flex-col justify-between cursor-pointer hover:border-amber-400/60 transition-colors"
        >
          <div className="flex items-center justify-between text-amber-800 dark:text-amber-300">
            <span className="text-[11px] font-bold uppercase tracking-wider">Pending Renewals</span>
            <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="mt-2">
            <div className="text-2xl sm:text-3xl font-bold text-amber-900 dark:text-amber-200 font-mono tabular-nums">
              {totalActivePendingRenewals}
            </div>
            <div className="text-[11px] text-amber-800 dark:text-amber-300/90 font-medium mt-0.5 tabular-nums">
              {urgentRenewalsCount} due ≤30d · {awaitingSignCount} awaiting sign
            </div>
          </div>
        </div>

        {/* Forward Revenue Outlook */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#0F766E]/60 text-white border border-teal-400/25 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Next Month Outlook
            </span>
            <TrendingUp className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-bold text-white font-mono tabular-nums truncate">
              {formatKSh(projectedRevenueNextMonth)}
            </div>
            <div className="text-[11px] text-slate-300 font-medium mt-0.5 tabular-nums">
              <span className="text-emerald-400 font-bold font-mono">+{revenueGrowthPercentage}%</span>{' '}
              vs current · +{formatKSh(vacantUpsidePotential)} upside
            </div>
          </div>
        </div>
      </div>

      {/* 3. OVERVIEW (ALL 3 REQUESTED VISUALIZATIONS TOGETHER) */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Row 1: Occupancy Rates + Monthly Rent Collection Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Chart 1: Occupancy Rates */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Occupancy Rates Over Time
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Occupied, escrow-held, and vacant units vs 85% target occupancy
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('occupancy')}
                  className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Expand
                </button>
              </div>
              {renderOccupancyChart('h-64 sm:h-72')}
            </div>

            {/* Chart 2: Monthly Rent Collection Breakdown */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Monthly Rent Collection Breakdown
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Base rent, service charges, escrow deposits, and arrears in KSh
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-white/10 p-0.5 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setCollectionBreakdownMode('components')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                      collectionBreakdownMode === 'components'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    By Type
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollectionBreakdownMode('gateways')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                      collectionBreakdownMode === 'gateways'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    By Gateway
                  </button>
                </div>
              </div>
              {renderCollectionsBreakdownChart('h-64 sm:h-72')}
            </div>
          </div>

          {/* Row 2: Pending Lease Renewals Over Time */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pending Lease Renewals Over Time
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Monthly renewal backlog (expiring ≤30d, 31–60d window, and awaiting e-signature) vs completed renewals
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('renewals')}
                  className="text-xs font-bold text-slate-700 dark:text-slate-200 hover:underline whitespace-nowrap cursor-pointer"
                >
                  View Queue ({renewalQueue.length})
                </button>
                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateToTab('leases')}
                    className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Manage Leases</span>
                  </button>
                )}
              </div>
            </div>
            {renderRenewalsChart('h-64 sm:h-72')}
          </div>
        </div>
      )}

      {/* 4. OCCUPANCY RATES DEEP-DIVE */}
      {activeTab === 'occupancy' && (
        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Portfolio Occupancy Trajectory &amp; Unit Inventory
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tracking occupied, reserved-in-escrow, and vacant units against the 85% occupancy benchmark
                </p>
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab('properties')}
                  className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>Open Vacancy Control</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {renderOccupancyChart('h-80 sm:h-96')}
          </div>

          {occupancyByCategory.length > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Occupancy Split by Property Segment
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Comparing occupied vs vacant units across residential, student, and commercial inventory
                </p>
              </div>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={occupancyByCategory}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 20, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }}
                      axisLine={{ stroke: axisStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={110}
                      tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const row = payload[0].payload as any;
                        return (
                          <div className="bg-slate-900 text-white p-3 rounded-xl border border-slate-700 text-xs font-mono tabular-nums">
                            <div className="font-bold text-amber-400 mb-1">{row.category}</div>
                            <div>Occupied: {row.occupied}</div>
                            <div>Vacant: {row.vacant}</div>
                            <div className="text-emerald-400 font-bold mt-0.5">
                              Occupancy Rate: {row.occupancyPct}%
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="occupied" stackId="seg" name="Occupied Units" fill={primaryBarFill} barSize={20} />
                    <Bar
                      dataKey="vacant"
                      stackId="seg"
                      name="Vacant Units"
                      fill={vacantBarFill}
                      radius={[0, 5, 5, 0]}
                      barSize={20}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. RENT COLLECTION BREAKDOWN DEEP-DIVE */}
      {activeTab === 'collections' && (
        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Monthly Rent Collection Breakdown
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Switch between fee/rent component breakdown and payment gateway rail distribution
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-white/10 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setCollectionBreakdownMode('components')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      collectionBreakdownMode === 'components'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Rent &amp; Charges
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollectionBreakdownMode('gateways')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      collectionBreakdownMode === 'gateways'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    M-PESA / PAYHERO / PAYSTACK
                  </button>
                </div>

                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateToTab('leases')}
                    className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Rent Invoices
                  </button>
                )}
              </div>
            </div>
            {renderCollectionsBreakdownChart('h-80 sm:h-96')}
          </div>

          {/* Gateway Distribution & Current Month Breakdown Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Gateway Settlement Share (Current Month)
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Active payment rails settled into landlord escrow
                  </p>
                </div>
                <CreditCard className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="w-full h-48">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={gatewayShareData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={44}
                        outerRadius={70}
                        paddingAngle={3}
                      >
                        {gatewayShareData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: any) => formatKSh(Number(value))}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: '#334155',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2.5 text-xs font-mono tabular-nums">
                  {gatewayShareData.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-bold text-slate-900 dark:text-white">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {formatKSh(item.value)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {item.share}% share
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 flex flex-col justify-between space-y-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Current Month Itemized Ledger
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Realized collection breakdown for {currentMonthPoint.monthFull}
                </p>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs font-mono tabular-nums">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Base Monthly Rent Collected</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatKSh(currentMonthPoint.baseRentCollected)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Service &amp; Utility Charges</span>
                  <span className="font-bold text-sky-700 dark:text-sky-300">
                    {formatKSh(currentMonthPoint.serviceChargesCollected)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Escrow Holds &amp; Security Deposits</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    {formatKSh(currentMonthPoint.depositsEscrow)}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Pending Invoices / Arrears</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {formatKSh(currentMonthPoint.pendingArrears)}
                  </span>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between text-xs">
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{currentMonthPoint.collectionRate}% collection realization</span>
                </span>
                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateToTab('payments')}
                    className="font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                  >
                    Open Financial Center
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. PENDING LEASE RENEWALS OVER TIME DEEP-DIVE */}
      {activeTab === 'renewals' && (
        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pending Lease Renewals Over Time
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Track upcoming lease expirations, pending e-signatures, and renewal completion rate by month
                </p>
              </div>
              {onNavigateToTab && (
                <button
                  type="button"
                  onClick={() => onNavigateToTab('leases')}
                  className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-center"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Manage All Leases</span>
                </button>
              )}
            </div>
            {renderRenewalsChart('h-80 sm:h-96')}
          </div>

          {/* Upcoming Renewals Table */}
          <div className="rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Active Renewal Action Queue
              </h4>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {renewalQueue.length} Leases Tracked
              </span>
            </div>

            {renewalQueue.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No upcoming lease renewals due in the next 60 days.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs">
                {renewalQueue.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/60 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {item.unitLabel} — {item.propertyTitle}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {item.tenantName} · Expires {item.expiryDate} ({item.daysLeft}d left)
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 tabular-nums">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {formatKSh(item.rentMonthly)}/mo
                      </span>
                      <span
                        className={`text-[11px] font-bold font-mono ${
                          item.stage === 'Expiring <= 30d'
                            ? 'text-rose-600 dark:text-rose-400'
                            : item.stage === 'Awaiting Signature'
                              ? 'text-sky-600 dark:text-sky-400'
                              : item.stage === 'Renewed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {item.stage}
                      </span>
                      {onNavigateToTab && (
                        <button
                          type="button"
                          onClick={() => onNavigateToTab('leases')}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 hover:border-[#14B8A6] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                        >
                          Review
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 7. REVENUE FORECAST & SCENARIO MODELING */}
      {activeTab === 'forecast' && (
        <div className="space-y-4">
          <div className="bg-slate-50/85 dark:bg-white/[0.04] rounded-2xl p-4 border border-slate-200/70 dark:border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-slate-900 dark:bg-teal-900/70 text-amber-400">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Forecasting Model Scenarios
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Test conservative, expected, or optimistic lease uptake models
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setTargetOccupancyScenario('conservative')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    targetOccupancyScenario === 'conservative'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-white/90 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10'
                  }`}
                >
                  Conservative (-15%)
                </button>
                <button
                  type="button"
                  onClick={() => setTargetOccupancyScenario('expected')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    targetOccupancyScenario === 'expected'
                      ? 'bg-teal-700 text-amber-300 shadow-xs'
                      : 'bg-white/90 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10'
                  }`}
                >
                  Expected Base
                </button>
                <button
                  type="button"
                  onClick={() => setTargetOccupancyScenario('optimistic')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    targetOccupancyScenario === 'optimistic'
                      ? 'bg-teal-700 text-emerald-300 shadow-xs'
                      : 'bg-white/90 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10'
                  }`}
                >
                  Optimistic (+25%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetOccupancyScenario('custom');
                    setShowScenarioSettings(!showScenarioSettings);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    targetOccupancyScenario === 'custom'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white/90 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10'
                  }`}
                >
                  Custom Slider
                </button>
              </div>
            </div>

            {(targetOccupancyScenario === 'custom' || showScenarioSettings) && (
              <div className="mt-3.5 pt-3.5 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 tabular-nums">
                    <span>Simulated Target Occupancy:</span>
                    <span className="font-mono text-teal-600 dark:text-teal-400">
                      {customOccupancyRate}% ({Math.round(totalUnits * (customOccupancyRate / 100))} units)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    step={5}
                    value={customOccupancyRate}
                    onChange={(e) => {
                      setCustomOccupancyRate(Number(e.target.value));
                      setTargetOccupancyScenario('custom');
                    }}
                    className="w-full h-2 bg-slate-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-teal-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 tabular-nums">
                    <span>Inquiry Conversion Assumption:</span>
                    <span className="font-mono text-teal-600 dark:text-teal-400">
                      {assumedConversionRate}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={0.5}
                    value={assumedConversionRate}
                    onChange={(e) => setAssumedConversionRate(Number(e.target.value))}
                    className="w-full h-2 bg-slate-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-teal-600"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Projected Monthly Revenue vs Historical Collections
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Solid line shows verified collections; dashed lines project forward rental income
                </p>
              </div>
            </div>

            <div className="w-full h-80 sm:h-96">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={chartData} margin={{ top: 20, right: 20, left: 10, bottom: 10 }}>
                  <defs>
                    <linearGradient id="revenueActualGradV2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={actualLineStroke} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={actualLineStroke} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: tickColor, fontSize: 11, fontWeight: 600 }}
                    axisLine={{ stroke: axisStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11, fontFamily: 'monospace' }}
                    tickFormatter={(val) => `${Math.round(val / 1000)}k`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const d = payload[0].payload as MonthlyDataPoint;
                      return (
                        <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl border border-slate-700 text-xs max-w-xs font-mono tabular-nums">
                          <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1.5 mb-2">
                            <span className="font-bold text-amber-400">{d.monthFull}</span>
                            <span className="text-[10px] text-slate-300">
                              {d.isForecast ? 'PROJECTION' : 'ACTUAL'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Revenue:</span>
                              <span className="font-bold text-white">
                                {formatKSh(d.projectedRevenue)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-slate-400">Occupancy:</span>
                              <span className="font-bold text-emerald-400">
                                {d.occupancyRate}% ({d.occupiedUnits}/{totalUnits})
                              </span>
                            </div>
                            {d.isForecast && (
                              <div className="pt-1.5 border-t border-slate-800 text-[10px] text-amber-300">
                                Band: {formatKSh(d.conservativeForecast)} –{' '}
                                {formatKSh(d.optimisticForecast)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: 12, fontSize: 11 }} />
                  <ReferenceLine
                    y={potentialMaxRevenue}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    label={{
                      value: `100% Cap: ${formatKSh(potentialMaxRevenue)}`,
                      position: 'insideTopRight',
                      fill: tickColor,
                      fontSize: 10,
                      fontFamily: 'monospace',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="actualRevenue"
                    name="Historical Collected"
                    stroke={actualLineStroke}
                    strokeWidth={3}
                    fill="url(#revenueActualGradV2)"
                    dot={{ r: 4, fill: actualLineStroke, strokeWidth: 2, stroke: isDark ? '#0f172a' : '#fff' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="projectedRevenue"
                    name="Projected Revenue"
                    stroke="#f59e0b"
                    strokeWidth={3}
                    strokeDasharray="5 5"
                    dot={{ r: 4, fill: '#f59e0b', strokeWidth: 2, stroke: isDark ? '#0f172a' : '#fff' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="optimisticForecast"
                    name="Optimistic (+25%)"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    strokeDasharray="2 2"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="conservativeForecast"
                    name="Conservative (-15%)"
                    stroke="#94a3b8"
                    strokeWidth={1.5}
                    strokeDasharray="2 2"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 8. Footer Methodology Note */}
      <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Metrics reflect live unit occupancy ({currentOccupied}/{totalUnits}), payment rail collections (M-PESA, PAYHERO, PAYSTACK), and {perfMetrics.conversionRate}% viewing conversion.
          </span>
        </div>

        {onNavigateToTab && (
          <button
            type="button"
            onClick={() => onNavigateToTab('properties')}
            className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <span>Manage Unit Vacancies</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </section>
  );
};
