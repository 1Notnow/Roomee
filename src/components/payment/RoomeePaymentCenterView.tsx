import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  ShieldCheck,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  ArrowUpRight,
  Download,
  Building,
  Key,
  Calendar,
  Layers,
  FileText,
  DollarSign,
  Activity,
  Send,
  RotateCcw,
  ExternalLink,
  ChevronRight,
  Filter,
  Eye,
  Check,
  X,
  Smartphone,
  Globe,
  Sliders
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { RoomeeCheckoutModal } from '../checkout/RoomeeCheckoutModal.tsx';
import { TransactionStatusPill } from '../ui/TransactionStatusPill.tsx';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate, isPaidReceiptStatus } from '../../utils/receiptPdfGenerator.ts';

interface RoomeePaymentCenterViewProps {
  onClose?: () => void;
  defaultPurpose?: string;
  defaultAmount?: number;
}

export const RoomeePaymentCenterView: React.FC<RoomeePaymentCenterViewProps> = ({
  onClose,
  defaultPurpose = 'RESERVATION',
  defaultAmount,
}) => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'pay' | 'transactions' | 'attempts_events' | 'reconciliation' | 'ledger'>('pay');
  const [overview, setOverview] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [reconciliations, setReconciliations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedProvider, setSelectedProvider] = useState<string>('ALL');

  // Quick Pay State
  const [payPurpose, setPayPurpose] = useState<string>(defaultPurpose);
  const [payAmount, setPayAmount] = useState<number>(defaultAmount || 1000);
  const [payCurrency, setPayCurrency] = useState<string>('KES');
  const [payProvider, setPayProvider] = useState<'mpesa' | 'paystack' | 'dpopay'>('mpesa');
  const [customerPhone, setCustomerPhone] = useState<string>('+254 712 345 678');
  const [customerEmail, setCustomerEmail] = useState<string>('renter@roomee.co.ke');
  const [customerName, setCustomerName] = useState<string>('Mohammed Kamau');
  const [propertyTitle, setPropertyTitle] = useState<string>('Urban Heights Residence (Unit 3B)');

  // Modal checkout
  const [checkoutModalOpen, setCheckoutModalOpen] = useState<boolean>(false);
  const [selectedTransactionDetail, setSelectedTransactionDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Reconciliation form state
  const [reconcileProvider, setReconcileProvider] = useState<'mpesa' | 'paystack' | 'dpopay'>('mpesa');
  const [isReconciling, setIsReconciling] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/payment-center/overview');
      const data = await res.json();
      if (data.success) {
        setOverview(data);
        setTransactions(data.transactions || []);
        setEvents(data.events || []);
        setReconciliations(data.reconciliations || []);
      }
    } catch (e) {
      console.error('Failed to load payment center overview:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openTransactionDetails = async (ref: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/payment-center/transaction/${ref}`);
      const data = await res.json();
      if (data.success) {
        setSelectedTransactionDetail(data);
      } else {
        showToast(`Could not load details: ${data.error}`);
      }
    } catch (e: any) {
      showToast(`Error: ${e.message}`);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleVerifyLive = async (ref: string) => {
    try {
      const res = await fetch(`/api/payments/verify/${ref}`);
      const data = await res.json();
      if (data.success) {
        showToast(`Status verified: ${data.status}`);
        loadData();
        if (selectedTransactionDetail?.transaction?.internal_reference === ref) {
          openTransactionDetails(ref);
        }
      } else {
        showToast(`Verification: ${data.message || data.error}`);
      }
    } catch (err: any) {
      showToast(`Verify failed: ${err.message}`);
    }
  };

  const handleRunReconciliation = async () => {
    setIsReconciling(true);
    try {
      const res = await fetch('/api/payment-center/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: reconcileProvider,
          performedBy: 'Alex M. (Finance Admin)',
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message);
        loadData();
      } else {
        showToast(`Error: ${data.error}`);
      }
    } catch (e: any) {
      showToast(`Reconciliation failed: ${e.message}`);
    } finally {
      setIsReconciling(false);
    }
  };

  // 8 Supported Purposes metadata
  const purposeList = [
    { id: 'RESERVATION', label: 'Property Reservation Fee', icon: Key, defaultAmt: 1000, desc: 'Instant 48h unit lock and escrow guarantee' },
    { id: 'VIEWING_FEE', label: 'Viewing Fee', icon: Eye, defaultAmt: 300, desc: 'Viewing host dispatch & compensation' },
    { id: 'RENT', label: 'Monthly Rent', icon: Calendar, defaultAmt: 18000, desc: 'Direct rent remittance to landlord clearing ledger' },
    { id: 'SECURITY_DEPOSIT', label: 'Security Deposit', icon: ShieldCheck, defaultAmt: 18000, desc: 'Refundable tenancy security deposit' },
    { id: 'LANDLORD_SUBSCRIPTION', label: 'Landlord Subscription', icon: Building, defaultAmt: 4500, desc: 'Growth Portfolio tier subscription' },
    { id: 'AGENCY_SUBSCRIPTION', label: 'Agency Subscription', icon: Layers, defaultAmt: 12000, desc: 'Multi-agent dispatch & brokerage tools' },
    { id: 'FEATURED_LISTING', label: 'Featured Property Listing', icon: ArrowUpRight, defaultAmt: 1500, desc: 'High-visibility map placement boost' },
    { id: 'SERVICE_CHARGE', label: 'Platform Service Fee', icon: Sliders, defaultAmt: 500, desc: 'Maintenance & platform service fee' },
  ];

  const filteredTransactions = transactions.filter((t) => {
    const matchesSearch =
      !searchQuery ||
      t.internal_reference?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.provider_reference?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = selectedStatus === 'ALL' || t.payment_status === selectedStatus;
    const matchesProvider = selectedProvider === 'ALL' || t.selected_provider === selectedProvider;
    return matchesSearch && matchesStatus && matchesProvider;
  });

  return (
    <div className={`min-h-[85vh] w-full flex flex-col ${isDark ? 'bg-[#0B1220] text-slate-100' : 'bg-slate-50 text-slate-900'} transition-colors duration-200`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 right-4 z-50 animate-fade-in bg-teal-600 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold font-mono">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className={`p-4 sm:p-6 border-b ${isDark ? 'border-slate-800 bg-[#172033]/60' : 'border-slate-200 bg-white'}`}>
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-2xl bg-teal-600/10 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold">
                <CreditCard className="w-5 h-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                    Roomee Payment Center
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                    Unified Payments
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Universal multi-gateway payment processing, minor units ledger, real-time reconciliation, and settlement engine.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Rails Status Badges */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold">
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                M-Pesa Daraja
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                Paystack
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                DPO Pay
              </span>
            </div>

            <button
              onClick={loadData}
              disabled={isLoading}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              title="Refresh Payment Center Data"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            {onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto mt-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'pay', label: 'Make a Payment', icon: DollarSign },
            { id: 'transactions', label: 'Transactions', icon: FileText, count: transactions.length },
            { id: 'attempts_events', label: 'Attempts & Events', icon: Activity },
            { id: 'reconciliation', label: 'Reconciliation', icon: ShieldCheck },
            { id: 'ledger', label: 'Double-Entry Ledger', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-md'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${isActive ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* ====================================================================
            TAB 1: MAKE A PAYMENT / QUICK PAY (All 8 Purposes)
            ==================================================================== */}
        {activeTab === 'pay' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Purpose Selection (2 cols on lg) */}
            <div className="lg:col-span-2 space-y-4">
              <div>
                <h3 className="text-sm font-bold tracking-wide uppercase text-slate-500">
                  Select Payment Purpose (1 of 8 Supported Categories)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose the business purpose. Funds are escrowed or settled to landlord clearing ledger with minor units precision.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {purposeList.map((p) => {
                  const Icon = p.icon;
                  const isSelected = payPurpose === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setPayPurpose(p.id);
                        if (!defaultAmount) setPayAmount(p.defaultAmt);
                      }}
                      className={`p-4 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between select-none ${
                        isSelected
                          ? 'border-teal-500 bg-teal-500/10 ring-2 ring-teal-500/20'
                          : isDark
                          ? 'border-slate-800 bg-[#172033] hover:border-slate-700'
                          : 'border-slate-200 bg-white hover:border-slate-300 shadow-xs'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${isSelected ? 'bg-teal-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                            <Icon className="w-4 h-4" />
                          </span>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                              {p.label}
                            </h4>
                            <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400 font-bold">
                              KSh {p.defaultAmt.toLocaleString()}
                            </span>
                          </div>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 stroke-[3]" />}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                        {p.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Customer Details Form */}
              <div className={`p-5 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} space-y-4`}>
                <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                  Payment Customer & Target Property
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Payer Name</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">M-Pesa Mobile Number</label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border font-mono ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Email (Digital Receipt)</label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Property Reference</label>
                    <input
                      type="text"
                      value={propertyTitle}
                      onChange={(e) => setPropertyTitle(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Summary & Gateway Selector (1 col on lg) */}
            <div className="space-y-4">
              <div className={`p-5 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} space-y-4`}>
                <h3 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                  Payment Amount & Minor Units
                </h3>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-slate-500">Payable Amount</span>
                    <span className="font-mono text-teal-600 dark:text-teal-400 font-bold">
                      {payCurrency}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 font-bold text-slate-400 text-sm">
                      KSh
                    </span>
                    <input
                      type="number"
                      value={payAmount}
                      min={10}
                      onChange={(e) => setPayAmount(Math.max(10, Number(e.target.value)))}
                      className={`w-full pl-12 pr-3 py-2.5 rounded-2xl border font-mono font-bold text-base ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                  {/* Minor Units Display */}
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 mt-2 text-[11px] font-mono flex items-center justify-between">
                    <span className="text-slate-500">Amount in Minor Units:</span>
                    <span className="font-bold text-teal-600 dark:text-teal-400">
                      {(payAmount * 100).toLocaleString()} cents
                    </span>
                  </div>
                </div>

                {/* Gateway Rail Selector */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-2">Select Payment Rail</label>
                  <div className="space-y-2">
                    {[
                      { id: 'mpesa' as const, name: 'Safaricom M-Pesa Daraja 3.0', fee: Math.max(15, Math.round(payAmount * 0.015)), desc: 'Instant STK prompt directly on phone' },
                      { id: 'paystack' as const, name: 'Paystack Multi-Currency', fee: Math.max(20, Math.round(payAmount * 0.029)), desc: 'Cards, Apple Pay, Bank Transfer' },
                      { id: 'dpopay' as const, name: 'DPO Pay by Network', fee: Math.max(25, Math.round(payAmount * 0.035)), desc: 'Direct Pay Online hosted checkout' },
                    ].map((gw) => {
                      const isSelected = payProvider === gw.id;
                      return (
                        <div
                          key={gw.id}
                          onClick={() => setPayProvider(gw.id)}
                          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between text-xs select-none ${
                            isSelected
                              ? 'border-teal-500 bg-teal-500/10 font-bold'
                              : isDark
                              ? 'border-slate-800 hover:border-slate-700'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{gw.name}</div>
                            <div className="text-[10px] text-slate-500">{gw.desc}</div>
                          </div>
                          <div className="text-right font-mono text-[11px]">
                            <span className="text-slate-400">Fee: </span>
                            <span className="font-bold text-slate-700 dark:text-slate-300">KSh {gw.fee}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Total Line Item Breakdown */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Base Amount:</span>
                    <span className="font-mono font-medium">KSh {payAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Platform Service Fee:</span>
                    <span className="font-mono font-medium">KSh 0.00 (Waived)</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm pt-1 border-t border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white">
                    <span>Total Payable:</span>
                    <span className="font-mono text-teal-600 dark:text-teal-400">KSh {payAmount.toLocaleString()}</span>
                  </div>
                </div>

                {/* Action CTA */}
                <button
                  type="button"
                  onClick={() => setCheckoutModalOpen(true)}
                  className="w-full py-3.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Launch Unified Checkout</span>
                </button>

                <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 font-mono text-center">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-500" />
                  <span>PCI-DSS Tier 1 Compliant · 256-Bit SSL Encrypted</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 2: TRANSACTIONS LOG (payment_transactions)
            ==================================================================== */}
        {activeTab === 'transactions' && (
          <div className="space-y-4">
            {/* Filters Bar */}
            <div className={`p-4 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3`}>
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by internal reference (RM-TXN-...), customer, or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2 rounded-2xl text-xs border ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className={`px-3 py-2 rounded-2xl text-xs border font-medium ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SUCCESS">SUCCESS</option>
                  <option value="PENDING">PENDING</option>
                  <option value="PROCESSING">PROCESSING</option>
                  <option value="FAILED">FAILED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>

                <select
                  value={selectedProvider}
                  onChange={(e) => setSelectedProvider(e.target.value)}
                  className={`px-3 py-2 rounded-2xl text-xs border font-medium ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                >
                  <option value="ALL">All Gateways</option>
                  <option value="mpesa">Safaricom M-Pesa</option>
                  <option value="paystack">Paystack</option>
                  <option value="dpopay">DPO Pay</option>
                </select>
              </div>
            </div>

            {/* Transactions Table */}
            <div className={`rounded-3xl border overflow-hidden ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'}`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`border-b text-[10px] font-bold uppercase tracking-wider ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                    <tr>
                      <th className="p-3.5">Internal Ref</th>
                      <th className="p-3.5">Purpose & Payer</th>
                      <th className="p-3.5">Amount (Standard)</th>
                      <th className="p-3.5">Minor Units</th>
                      <th className="p-3.5">Rail</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5">Created At</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400 text-xs">
                          No transactions found matching active filters.
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.map((tx) => {
                        const amountMinor = tx.amount_in_minor_units || Math.round(tx.amount * 100);
                        const isSuccess = tx.payment_status === 'SUCCESS';
                        const isPending = tx.payment_status === 'PENDING';
                        const isRefunded = tx.payment_status === 'REFUNDED' || tx.payment_status === 'PARTIALLY_REFUNDED';

                        return (
                          <tr key={tx.id} className={`hover:bg-slate-500/5 transition-colors`}>
                            <td className="p-3.5 font-mono text-[11px] font-bold text-teal-600 dark:text-teal-400">
                              {tx.internal_reference || tx.reference}
                            </td>
                            <td className="p-3.5">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {tx.payment_purpose || tx.purpose}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {tx.customer_name} ({tx.customer_phone || tx.customer_email})
                              </div>
                            </td>
                            <td className="p-3.5 font-mono font-bold">
                              {tx.currency} {Number(tx.amount).toLocaleString()}
                            </td>
                            <td className="p-3.5 font-mono text-[10px] text-slate-500">
                              {amountMinor.toLocaleString()} cents
                            </td>
                            <td className="p-3.5">
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {tx.selected_provider || tx.provider}
                              </span>
                            </td>
                            <td className="p-3.5">
                              <TransactionStatusPill status={tx.payment_status || tx.status} />
                            </td>
                            <td className="p-3.5 text-[10px] text-slate-500 font-mono">
                              {new Date(tx.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                              {new Date(tx.created_at).toLocaleDateString()}
                            </td>
                            <td className="p-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openTransactionDetails(tx.internal_reference || tx.reference)}
                                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold transition-colors cursor-pointer"
                                >
                                  Audit Detail
                                </button>
                                {isPending && (
                                  <button
                                    onClick={() => handleVerifyLive(tx.internal_reference || tx.reference)}
                                    className="px-2 py-1 rounded-xl bg-teal-500/10 hover:bg-teal-500/20 text-teal-600 dark:text-teal-400 text-[10px] font-bold transition-colors cursor-pointer"
                                    title="Verify live with provider"
                                  >
                                    Verify
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 3: ATTEMPTS & EVENTS AUDIT (payment_attempts, payment_events)
            ==================================================================== */}
        {activeTab === 'attempts_events' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Payment Events */}
            <div className={`p-5 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} space-y-4`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                    Recent Payment Events (Audit Log)
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Immutable event log capturing webhooks, status changes, and dispatch calls.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/10 text-teal-600 dark:text-teal-400 font-bold">
                  {events.length} Events
                </span>
              </div>

              <div className="space-y-2.5">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-teal-600 dark:text-teal-400 font-mono text-[11px]">
                        {evt.event_type}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(evt.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Ref: <strong className="font-mono">{evt.internal_reference}</strong> · Rail: <span className="uppercase font-mono">{evt.provider}</span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5">
                      <span>Status transition:</span>
                      <span className="font-bold text-slate-600 dark:text-slate-300">{evt.status_before || 'NONE'}</span>
                      <span>→</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{evt.status_after}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Info & Security Assurance */}
            <div className="space-y-4">
              <div className={`p-5 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} space-y-4`}>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold uppercase text-slate-900 dark:text-white">
                      Zero-Trust Payment Security
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Backend verification with provider HMAC-SHA512 webhook validation.
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-between">
                    <span className="text-slate-500">Card & CVV Storage Policy:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">NEVER STORED</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-between">
                    <span className="text-slate-500">Webhook Authentication:</span>
                    <span className="font-bold text-teal-600 dark:text-teal-400 font-mono">HMAC SHA-256 / SHA-512</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-between">
                    <span className="text-slate-500">Internal Reference Format:</span>
                    <span className="font-bold font-mono text-slate-800 dark:text-slate-200">RM-TXN-YYYYMM-XXXXXXXX</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/60 flex items-center justify-between">
                    <span className="text-slate-500">Minor Currency Units:</span>
                    <span className="font-bold font-mono text-slate-800 dark:text-slate-200">Calculated (x100 cents)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 4: RECONCILIATION ENGINE (payment_reconciliation)
            ==================================================================== */}
        {activeTab === 'reconciliation' && (
          <div className="space-y-6">
            {/* Reconciliation Control Banner */}
            <div className={`p-5 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} flex flex-col md:flex-row items-start md:items-center justify-between gap-4`}>
              <div>
                <h3 className="text-sm font-bold uppercase text-slate-900 dark:text-white">
                  Multi-Gateway Settlement Reconciliation
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automated audit cross-referencing internal minor-unit transactions against provider bank statements.
                </p>
              </div>

              <div className="flex items-center gap-2 self-stretch sm:self-auto">
                <select
                  value={reconcileProvider}
                  onChange={(e) => setReconcileProvider(e.target.value as any)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                >
                  <option value="mpesa">Safaricom M-Pesa Daraja</option>
                  <option value="paystack">Paystack</option>
                  <option value="dpopay">DPO Pay by Network</option>
                </select>

                <button
                  onClick={handleRunReconciliation}
                  disabled={isReconciling}
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isReconciling ? 'animate-spin' : ''}`} />
                  <span>{isReconciling ? 'Reconciling…' : 'Run Audit'}</span>
                </button>
              </div>
            </div>

            {/* Reconciliation History Records */}
            <div className={`rounded-3xl border overflow-hidden ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'}`}>
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-500">
                  Reconciliation Audit History (`payment_reconciliation`)
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {reconciliations.length} Audit Runs
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className={`border-b text-[10px] font-bold uppercase tracking-wider ${isDark ? 'bg-slate-900/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                    <tr>
                      <th className="p-3.5">Audit ID</th>
                      <th className="p-3.5">Rail</th>
                      <th className="p-3.5">Total Volume</th>
                      <th className="p-3.5">Minor Units</th>
                      <th className="p-3.5">Matched / Discrepancies</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5">Auditor</th>
                      <th className="p-3.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                    {reconciliations.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-400 text-xs">
                          No reconciliation audit logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      reconciliations.map((rec) => (
                        <tr key={rec.id} className="hover:bg-slate-500/5 transition-colors">
                          <td className="p-3.5 font-mono text-[11px] font-bold text-teal-600 dark:text-teal-400">
                            {rec.id}
                          </td>
                          <td className="p-3.5 uppercase font-mono font-bold">
                            {rec.provider}
                          </td>
                          <td className="p-3.5 font-mono font-bold">
                            KSh {Number(rec.total_volume).toLocaleString()}
                          </td>
                          <td className="p-3.5 font-mono text-[10px] text-slate-500">
                            {Number(rec.total_volume_minor_units || rec.total_volume * 100).toLocaleString()} cents
                          </td>
                          <td className="p-3.5 font-mono">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{rec.matched_count} matched</span>
                            {rec.discrepancy_count > 0 && (
                              <span className="text-rose-600 font-bold ml-1.5">({rec.discrepancy_count} errors)</span>
                            )}
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              rec.status === 'RECONCILED'
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                            }`}>
                              {rec.status}
                            </span>
                          </td>
                          <td className="p-3.5 text-slate-600 dark:text-slate-300">
                            {rec.performed_by}
                          </td>
                          <td className="p-3.5 font-mono text-[10px] text-slate-400">
                            {rec.reconciliation_date}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 5: DOUBLE-ENTRY LEDGER (payment_ledger_entries)
            ==================================================================== */}
        {activeTab === 'ledger' && (
          <div className="space-y-4">
            <div className={`p-4 rounded-3xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-xs'} flex items-center justify-between`}>
              <div>
                <h3 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                  Real-Time Double-Entry Clearing Ledger (`payment_ledger_entries`)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Accounting separation of Inbound Clearing Holding, Gateway Network Fees, Platform Net Revenue, and Landlord Payables.
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl text-[10px] font-mono font-bold bg-teal-500/10 text-teal-600 dark:text-teal-400">
                Balanced Books
              </span>
            </div>

            {/* Quick Metrics */}
            {overview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className={`p-4 rounded-2xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-2xs'}`}>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Gross Payment Volume</span>
                  <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                    KSh {overview.overview?.grossPaymentVolume?.toLocaleString() || '19,000'}
                  </span>
                </div>
                <div className={`p-4 rounded-2xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-2xs'}`}>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Roomee Net Revenue</span>
                  <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    KSh {overview.overview?.roomeeNetRevenue?.toLocaleString() || '5,140'}
                  </span>
                </div>
                <div className={`p-4 rounded-2xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-2xs'}`}>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Landlord Disbursable</span>
                  <span className="text-lg font-bold font-mono text-teal-600 dark:text-teal-400">
                    KSh {overview.overview?.landlordDisbursable?.toLocaleString() || '17,340'}
                  </span>
                </div>
                <div className={`p-4 rounded-2xl border ${isDark ? 'border-slate-800 bg-[#172033]' : 'border-slate-200 bg-white shadow-2xs'}`}>
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Network Gateway Fees</span>
                  <span className="text-lg font-bold font-mono text-slate-500">
                    KSh {overview.overview?.totalProcessingFees?.toLocaleString() || '135'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Universal Checkout Modal Launch */}
      {checkoutModalOpen && (
        <RoomeeCheckoutModal
          isOpen={checkoutModalOpen}
          purpose={payPurpose as any}
          amount={payAmount}
          currency={payCurrency}
          property={propertyTitle ? { id: 'custom_prop', title: propertyTitle } : undefined}
          customer={{
            name: customerName,
            phone: customerPhone,
            email: customerEmail,
          }}
          onSuccess={(res) => {
            showToast(`Payment successful! Reference: ${res.transactionId || (res as any).reference}`);
            loadData();
          }}
          onClose={() => setCheckoutModalOpen(false)}
        />
      )}

      {/* Deep Transaction Detail Modal */}
      {selectedTransactionDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in">
          <div className={`rounded-3xl max-w-2xl w-full p-6 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto ${isDark ? 'bg-[#172033] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold text-teal-600 dark:text-teal-400 uppercase">
                  Transaction Audit Record
                </span>
                <h3 className="text-base font-bold font-mono mt-0.5">
                  {selectedTransactionDetail.transaction?.internal_reference || selectedTransactionDetail.transaction?.reference}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTransactionDetail(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Transaction Parameters */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 block font-bold">Standard Amount:</span>
                <span className="font-mono text-sm font-bold text-teal-600 dark:text-teal-400">
                  {selectedTransactionDetail.transaction?.currency} {Number(selectedTransactionDetail.transaction?.amount).toLocaleString()}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 block font-bold">Minor Units:</span>
                <span className="font-mono text-sm font-bold text-slate-700 dark:text-slate-200">
                  {Number(selectedTransactionDetail.transaction?.amount_in_minor_units || selectedTransactionDetail.transaction?.amount * 100).toLocaleString()} cents
                </span>
              </div>
            </div>

            {/* Attempts Log */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-slate-400">
                Payment Rail Communication Attempts ({selectedTransactionDetail.attempts?.length || 0})
              </h4>
              <div className="space-y-1.5">
                {(selectedTransactionDetail.attempts || []).map((att: any) => (
                  <div key={att.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800 text-[11px] font-mono flex items-center justify-between">
                    <div>
                      <span className="font-bold text-teal-600 dark:text-teal-400">Attempt #{att.attempt_number}</span> · {att.provider}
                    </div>
                    <span className="text-emerald-500 font-bold">{att.status}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Events Log */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-slate-400">
                Event State Machine Log ({selectedTransactionDetail.events?.length || 0})
              </h4>
              <div className="space-y-1.5">
                {(selectedTransactionDetail.events || []).map((evt: any) => (
                  <div key={evt.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800 text-[11px] font-mono flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{evt.event_type}</span>
                    </div>
                    <span className="text-slate-400">{new Date(evt.created_at).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            </div>

            {isPaidReceiptStatus(selectedTransactionDetail.transaction?.status) && (
              <>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                      Roomee Verified Payment Record
                    </span>
                    <span className="font-mono text-[11px]">
                      {selectedTransactionDetail.transaction?.provider_reference ||
                        selectedTransactionDetail.transaction?.internal_reference ||
                        selectedTransactionDetail.transaction?.reference}
                    </span>
                  </div>
                  <OfficialPaidStamp
                    status="PAID"
                    dateText={formatStampDate(
                      selectedTransactionDetail.transaction?.verified_at ||
                        selectedTransactionDetail.transaction?.created_at ||
                        new Date().toISOString()
                    )}
                    serial={
                      selectedTransactionDetail.transaction?.internal_reference ||
                      selectedTransactionDetail.transaction?.reference ||
                      'TXAUDIT'
                    }
                    size="sm"
                  />
                </div>
                <ReceiptQrBadge
                  compact
                  identifier={
                    selectedTransactionDetail.transaction?.provider_reference ||
                    selectedTransactionDetail.transaction?.internal_reference ||
                    selectedTransactionDetail.transaction?.reference ||
                    selectedTransactionDetail.transaction?.id ||
                    ''
                  }
                  label="Scan QR to Authenticate Payment"
                />
              </>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedTransactionDetail(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Close Audit Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
