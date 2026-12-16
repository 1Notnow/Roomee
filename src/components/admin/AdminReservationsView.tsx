import React, { useState } from 'react';
import {
  KeyRound,
  Clock,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  AlertTriangle,
  RotateCcw,
  Check,
  Search
} from 'lucide-react';

interface ReservationItem {
  id: string;
  hunterName: string;
  hunterPhone: string;
  propertyTitle: string;
  unit: string;
  landlord: string;
  depositAmount: number;
  monthlyRent: number;
  paymentMethod: string;
  mpesaRef: string;
  timeRemainingHours: number;
  status: 'RESERVED' | 'CONFIRMED' | 'RELEASED_TO_LANDLORD' | 'REFUNDED_TO_HUNTER';
  createdAt: string;
}

interface AdminReservationsViewProps {
  onToast: (msg: string) => void;
}

export const AdminReservationsView: React.FC<AdminReservationsViewProps> = ({ onToast }) => {
  const [reservations, setReservations] = useState<ReservationItem[]>([
    {
      id: 'RM-RES-20491',
      hunterName: 'Maya Wanjiku',
      hunterPhone: '+254 712 ••• 441',
      propertyTitle: '1 Bedroom Apartment (Parklands)',
      unit: 'Unit 3B',
      landlord: 'Ahmed Properties Ltd',
      depositAmount: 1000,
      monthlyRent: 18000,
      paymentMethod: 'M-Pesa (Escrow Hold)',
      mpesaRef: 'QGH789KLM2',
      timeRemainingHours: 19,
      status: 'RESERVED',
      createdAt: 'Today, 09:30 AM',
    },
    {
      id: 'RM-RES-20488',
      hunterName: 'Jordan Kariuki',
      hunterPhone: '+254 722 ••• 882',
      propertyTitle: 'The Obsidian Loft 4B',
      unit: 'Unit 4B',
      landlord: 'Samuel Gathii',
      depositAmount: 145000,
      monthlyRent: 45000,
      paymentMethod: 'M-Pesa Full Deposit Vault',
      mpesaRef: 'QHL987YTR1',
      timeRemainingHours: 23,
      status: 'RESERVED',
      createdAt: 'Today, 12:45 PM',
    },
    {
      id: 'RM-RES-20475',
      hunterName: 'Liam Kiprono',
      hunterPhone: '+254 733 ••• 190',
      propertyTitle: 'Brickyard Warehouse 2A',
      unit: 'Unit 2A',
      landlord: 'Zenith Properties',
      depositAmount: 191000,
      monthlyRent: 65000,
      paymentMethod: 'M-Pesa Vault',
      mpesaRef: 'QHL970CC99',
      timeRemainingHours: 0,
      status: 'RELEASED_TO_LANDLORD',
      createdAt: 'Yesterday, 10:14 AM',
    },
  ]);

  const [searchQuery, setSearchQuery] = useState('');

  const handleRelease = (id: string) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'RELEASED_TO_LANDLORD', timeRemainingHours: 0 } : r))
    );
    onToast(`Deposit for ${id} released to Landlord payout account.`);
  };

  const handleRefund = (id: string) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'REFUNDED_TO_HUNTER', timeRemainingHours: 0 } : r))
    );
    onToast(`Deposit for ${id} refunded via M-Pesa reversal to Hunter.`);
  };

  const handleExtend = (id: string) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, timeRemainingHours: r.timeRemainingHours + 24 } : r))
    );
    onToast(`Extended 24-hr inspection grace period for ${id}.`);
  };

  const filtered = reservations.filter(
    (r) =>
      r.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.hunterName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.propertyTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.mpesaRef.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-[#F8FAFC] rounded-2xl p-4 sm:p-5 border border-white/15 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center font-bold border border-white/15 shrink-0">
            <KeyRound className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#14B8A6]">
              Holding Deposit Escrow Vault &amp; 24-Hour Grace Management
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Protects hunters during the initial 24 hours after physical move-in. Landlord payouts are released automatically upon tenant confirmation.
            </p>
          </div>
        </div>
        <span className="text-xs text-[#14B8A6] font-bold bg-white/10 px-3 py-1 rounded-xl border border-white/15 self-start sm:self-center shrink-0">
          Escrow Audited 100%
        </span>
      </div>

      {/* Search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reservation ID, hunter, M-Pesa..."
            className="roomee-glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl outline-hidden"
          />
        </div>
        <span className="text-xs text-[#64748B] dark:text-[#94A3B8] font-semibold tabular-nums">
          {reservations.filter((r) => r.status === 'RESERVED').length} Active Holds
        </span>
      </div>

      {/* Ledger Table */}
      <div className="roomee-glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3 px-4">Reservation Ref</th>
                <th className="py-3 px-4">Hunter &amp; Landlord</th>
                <th className="py-3 px-4">Property &amp; Unit</th>
                <th className="py-3 px-4">Escrow Amount</th>
                <th className="py-3 px-4">24h Grace Timer</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-[#0F172A] dark:text-[#F8FAFC]">
              {filtered.map((res) => (
                <tr key={res.id} className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors">
                  <td className="py-3.5 px-4 font-bold tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                    <div>{res.id}</div>
                    <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] font-normal">{res.mpesaRef}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{res.hunterName}</div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">To: {res.landlord}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">{res.propertyTitle}</div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{res.unit}</div>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                    KSh {res.depositAmount.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums">
                    {res.status === 'RESERVED' ? (
                      <span className="text-[#16A34A] dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {res.timeRemainingHours}h remaining
                      </span>
                    ) : (
                      <span className="text-[#64748B] dark:text-[#94A3B8] text-[11px]">Grace Expired</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                        res.status === 'RESERVED'
                          ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30'
                          : res.status === 'RELEASED_TO_LANDLORD'
                          ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/30'
                          : 'bg-red-500/15 text-[#DC2626] dark:text-red-300 border border-red-500/30'
                      }`}
                    >
                      {res.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {res.status === 'RESERVED' && (
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleRelease(res.id)}
                          className="px-2.5 py-1 bg-[#16A34A] hover:bg-emerald-700 text-white rounded-xl text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Release
                        </button>
                        <button
                          onClick={() => handleRefund(res.id)}
                          className="px-2.5 py-1 bg-red-500/15 hover:bg-[#DC2626] text-[#DC2626] hover:text-white dark:text-red-300 border border-red-500/30 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Refund
                        </button>
                        <button
                          onClick={() => handleExtend(res.id)}
                          className="px-2.5 py-1 roomee-glass-card text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#0F766E]/40 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer tabular-nums"
                          title="Extend 24 hours"
                        >
                          +24h
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
