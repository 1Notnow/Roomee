import React, { useState, useEffect } from 'react';
import {
  Home,
  CreditCard,
  Wrench,
  MessageSquare,
  User,
  FileText,
  Download,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Plus,
  Building,
  Calendar,
  LogOut,
  ChevronRight,
  ExternalLink,
  Printer,
  X,
  Lock,
  Layers,
  Sparkles,
  ArrowRight,
  ClipboardCheck,
  Split,
  Compass,
  Car,
  Gift,
  FileCheck2
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { TenantRentPaymentModal } from './TenantRentPaymentModal.tsx';
import { OfficialReceiptData, OfficialReceiptModal } from './OfficialReceiptModal.tsx';
import { TenantLeaseAgreementModal } from './TenantLeaseAgreementModal.tsx';
import { LeasePrintPreviewModal } from '../lease/LeasePrintPreviewModal.tsx';
import { downloadLeaseAsPdf } from '../../utils/leasePdfGenerator.ts';
import { ReportMaintenanceModal } from './ReportMaintenanceModal.tsx';
import { TenantTicketDetailModal } from './TenantTicketDetailModal.tsx';
import { RentReminderEmailModal } from './RentReminderEmailModal.tsx';
import { MoveInConditionReportModal } from './MoveInConditionReportModal.tsx';
import { MoveInConciergeModal, MoveInConciergePayload } from './MoveInConciergeModal.tsx';
import { TenantEmergencySosWidget } from './TenantEmergencySosWidget.tsx';
import { TenantVisitorParkingModal } from './TenantVisitorParkingModal.tsx';
import { RoomeeReferralsModal } from './RoomeeReferralsModal.tsx';
import {
  TenantAutoPayCard,
  TenantAutoPayMandatePayload,
} from './TenantAutoPayCard.tsx';
import { PushNotificationBanner } from '../hunter/PushNotificationBanner.tsx';
import { notificationService } from '../../services/notificationService.ts';
import { EmailNotificationSettingsPanel } from '../notifications/EmailNotificationSettingsPanel.tsx';
import { SecureMessagingView } from '../messaging/SecureMessagingView.tsx';
import { buildWhatsAppUrl, launchWhatsAppUrl } from '../../utils/whatsappHelper.ts';
import { EmailVerificationStatusCard } from '../auth/EmailVerificationStatusCard.tsx';
import { PortalKycCard } from '../kyc/PortalKycCard.tsx';
import { realtimeService, RealtimeEvents } from '../../services/realtimeService.ts';
import { authClient } from '../../services/authClient.ts';
import { TenantPaymentTrendsWidget } from './TenantPaymentTrendsWidget.tsx';
import { RoommateRentSplitWidget } from './RoommateRentSplitWidget.tsx';
import {
  CONDITION_REPORT_SYNC_EVENT,
  MoveInConditionReportRecord,
  getConditionReportStats,
} from '../../types/conditionReport.ts';

interface TenantPortalViewProps {
  onLogout: () => void;
  onSwitchToHunter?: () => void;
}

type BottomNavTab = 'home' | 'payments' | 'maintenance' | 'messages' | 'profile';

export const TenantPortalView: React.FC<TenantPortalViewProps> = ({
  onLogout,
  onSwitchToHunter,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<BottomNavTab>('home');
  const [dashboardData, setDashboardData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Modals state
  const [isViewLeaseOpen, setIsViewLeaseOpen] = useState(false);
  const [isLeasePrintPreviewOpen, setIsLeasePrintPreviewOpen] = useState(false);
  const [isReportMaintOpen, setIsReportMaintOpen] = useState(false);
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [isPayRentOpen, setIsPayRentOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [selectedReminderForEmail, setSelectedReminderForEmail] = useState<any | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [maintFilterTab, setMaintFilterTab] = useState<'active' | 'history'>('active');
  const [isConditionReportOpen, setIsConditionReportOpen] = useState(false);
  const [activeConditionReport, setActiveConditionReport] = useState<MoveInConditionReportRecord | null>(null);
  const [isConciergeOpen, setIsConciergeOpen] = useState(false);
  const [conciergeState, setConciergeState] = useState<MoveInConciergePayload | null>(null);
  const [isVisitorParkingOpen, setIsVisitorParkingOpen] = useState(false);
  const [isReferralsOpen, setIsReferralsOpen] = useState(false);
  const [autoPayMandate, setAutoPayMandate] = useState<TenantAutoPayMandatePayload | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<OfficialReceiptData | null>(null);

  // Maintenance form state
  const [maintCategory, setMaintCategory] = useState<string>('PLUMBING');
  const [maintPriority, setMaintPriority] = useState<string>('MEDIUM');
  const [maintTitle, setMaintTitle] = useState('');
  const [maintDesc, setMaintDesc] = useState('');
  const [isSubmittingMaint, setIsSubmittingMaint] = useState(false);

  // Messaging state
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  // Toast message
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const storedUser = authClient.getStoredUser();
  const effectiveTenantId =
    !storedUser || storedUser.id === 'user_mohammed_tenant' ? 'user_mohammed' : storedUser.id;

  const loadTenantDashboard = () => {
    setIsLoading(true);
    authClient
      .authFetch(`/api/tenant/dashboard?tenantId=${encodeURIComponent(effectiveTenantId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setDashboardData(data);
          if (data.messages) {
            setMessages(data.messages);
          }
          if (data.autoPayMandate) {
            setAutoPayMandate(data.autoPayMandate);
          }
        }
      })
      .catch((err) => console.error('Tenant dashboard fetch error:', err))
      .finally(() => setIsLoading(false));

    authClient
      .authFetch(`/api/tenant/condition-reports?tenantId=${encodeURIComponent(effectiveTenantId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.reports) && data.reports.length > 0) {
          setActiveConditionReport(data.reports[0]);
        }
      })
      .catch(() => {});

    authClient
      .authFetch(`/api/tenant/move-in-concierge?tenantId=${encodeURIComponent(effectiveTenantId)}&autoCheck=true`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.concierge) {
          setConciergeState(data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadTenantDashboard();

    const handleConditionSynced = (ev: Event) => {
      const detail = (ev as CustomEvent<MoveInConditionReportRecord>)?.detail;
      if (detail) {
        setActiveConditionReport(detail);
      }
    };
    window.addEventListener(CONDITION_REPORT_SYNC_EVENT, handleConditionSynced);

    // Listen to Pay Now deep link events from push banners and url hash
    const handleOpenPayRent = (e: any) => {
      setIsPayRentOpen(true);
    };

    const handleHashChange = () => {
      if (window.location.hash.includes('pay-rent')) {
        setIsPayRentOpen(true);
      }
    };

    window.addEventListener('roomee:open-pay-rent', handleOpenPayRent);
    window.addEventListener('hashchange', handleHashChange);
    if (window.location.hash.includes('pay-rent')) {
      setIsPayRentOpen(true);
    }

    const referralChannel = `tenant:${effectiveTenantId}`;
    realtimeService.subscribe(referralChannel);
    const unsubReferralCredit = realtimeService.on(
      RealtimeEvents.TENANT_REFERRAL_CREDITED,
      () => {
        loadTenantDashboard();
      }
    );

    return () => {
      window.removeEventListener('roomee:open-pay-rent', handleOpenPayRent);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener(CONDITION_REPORT_SYNC_EVENT, handleConditionSynced);
      unsubReferralCredit();
    };
  }, []);

  const handleSimulate3DayReminder = async () => {
    const propName = dashboardData?.header?.property || 'Sunrise Apartments';
    const unitNo = dashboardData?.header?.unit || 'Unit A4';
    const rent = dashboardData?.summary?.monthlyRent || 18000;
    const due = dashboardData?.summary?.nextDueDate || '1 November 2026';

    // 1. Dispatch through notificationService (triggers push banner with Pay Now CTA and in-app alert)
    notificationService.triggerRentPaymentReminder({
      invoiceId: 'inv_nov_a4',
      amount: rent,
      dueDate: due,
      propertyName: propName,
      unitNumber: unitNo,
      tenantEmail: 'mohammed.k@example.com',
      tenantName: 'Mohammed Kamau',
      daysRemaining: 3,
    });

    // 2. Trigger automated sweep endpoint
    try {
      await fetch('/api/rent-reminders/trigger-3-day-sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: 'user_mohammed', forceSend: true }),
      });
      loadTenantDashboard();
    } catch {}

    showToast('TalkSasa SMS, push alert, and email reminder sent with "Pay Now" deep link!');
  };

  const openInvoiceReceipt = (inv: any) => {
    const totalAmt = Number(inv?.total_amount ?? inv?.amount ?? monthlyRent);
    const invNum = String(inv?.invoice_number || `INV-${inv?.id || 'RENT'}`);
    const matchedCreditTotal = Array.isArray(dashboardData?.referralSummary?.credits)
      ? dashboardData.referralSummary.credits
          .filter(
            (c: any) =>
              (inv?.id && c?.applied_invoice_id === inv.id) ||
              (invNum && c?.applied_invoice_number === invNum)
          )
          .reduce((sum: number, c: any) => sum + Number(c?.amount || 0), 0)
      : 0;
    const refDiscount = Number(inv?.referral_credit_applied ?? matchedCreditTotal ?? 0);
    const netAfterDiscount = Math.max(0, totalAmt - refDiscount);
    const paidAmt = Number(
      inv?.amount_paid ??
        (inv?.status === 'PAID'
          ? netAfterDiscount
          : Math.max(0, netAfterDiscount - Number(inv?.balance ?? 0)))
    );
    const remaining = Math.max(
      0,
      Number(inv?.balance ?? Math.max(0, netAfterDiscount - paidAmt))
    );
    const statusValue: OfficialReceiptData['status'] =
      remaining === 0 ? 'PAID' : paidAmt > 0 ? 'PARTIALLY_PAID' : 'PENDING';

    setSelectedReceipt({
      receiptNumber: inv?.receipt_number || `RCT-${invNum.replace(/[^A-Za-z0-9]/g, '').slice(-8)}`,
      internalReference: inv?.payment_reference || `RM-TX-${invNum}`,
      providerReference: inv?.mpesa_receipt || undefined,
      invoiceNumber: invNum,
      billingPeriod: inv?.billing_month || 'Current Cycle',
      leaseId: dashboardData?.activeLease?.id || 'RM-LSE-2026-A4',
      status: statusValue,
      amountPaid: paidAmt,
      baseRentAmount: totalAmt,
      referralCreditApplied: refDiscount > 0 ? refDiscount : undefined,
      platformFee: 0,
      remainingBalance: remaining,
      currency: 'KES',
      paymentMethod: inv?.payment_method || 'M-Pesa',
      timestamp: inv?.paid_at || inv?.due_date || new Date().toISOString(),
      tenantName: dashboardData?.tenantProfile?.name || 'Mohammed Kamau',
      tenantId: effectiveTenantId,
      tenantPhone: dashboardData?.tenantProfile?.phone || '+254712345678',
      tenantEmail: dashboardData?.tenantProfile?.email || 'mohammed.k@example.com',
      propertyName,
      propertyAddress: dashboardData?.header?.fullAddress || '14 Parklands Avenue / Kilimani, Nairobi',
      unitNumber,
      beneficiaryName: 'Peter Mwangi (Sunrise Properties Ltd)',
      authorizedSignatory: 'Peter Mwangi · Sunrise Properties Ltd',
    });
  };

  const openTransactionReceipt = (tx: any) => {
    const amt = Number(tx?.amount ?? monthlyRent);
    const ref = String(tx?.reference || tx?.internal_reference || `RM-TX-${Date.now()}`);
    const statusUpper = String(tx?.status || '').toUpperCase();
    const statusValue: OfficialReceiptData['status'] =
      statusUpper === 'SUCCESSFUL' || statusUpper === 'SUCCESS' || statusUpper === 'SETTLED'
        ? 'SETTLED'
        : 'PENDING';

    setSelectedReceipt({
      receiptNumber: tx?.receipt_number || `RCT-${ref.slice(-8).toUpperCase()}`,
      internalReference: ref,
      providerReference: tx?.provider_reference || tx?.checkout_request_id,
      billingPeriod: tx?.purpose || 'Rent Settlement',
      status: statusValue,
      amountPaid: amt,
      baseRentAmount: amt,
      platformFee: 0,
      remainingBalance: 0,
      currency: tx?.currency || 'KES',
      paymentMethod: String(tx?.provider || 'M-Pesa'),
      timestamp: tx?.created_at || tx?.updated_at || new Date().toISOString(),
      tenantName: dashboardData?.tenantProfile?.name || 'Mohammed Kamau',
      tenantId: effectiveTenantId,
      tenantPhone: dashboardData?.tenantProfile?.phone || '+254712345678',
      tenantEmail: dashboardData?.tenantProfile?.email || 'mohammed.k@example.com',
      propertyName,
      propertyAddress: dashboardData?.header?.fullAddress || '14 Parklands Avenue / Kilimani, Nairobi',
      unitNumber,
      beneficiaryName: 'Peter Mwangi (Sunrise Properties Ltd)',
      authorizedSignatory: 'Peter Mwangi · Sunrise Properties Ltd',
    });
  };

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!maintTitle.trim() || !maintDesc.trim()) return;

    setIsSubmittingMaint(true);
    try {
      const res = await fetch('/api/tenant/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: dashboardData?.activeLease?.property_id || 'prop_sunrise',
          propertyTitle: dashboardData?.activeLease?.property_title || 'Sunrise Apartments',
          unitId: dashboardData?.activeLease?.unit_id || 'Unit A4',
          tenantId: 'user_mohammed',
          tenantName: 'Mohammed Kamau',
          category: maintCategory,
          priority: maintPriority,
          title: maintTitle.trim(),
          description: maintDesc.trim(),
          photos: [],
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast('Maintenance request logged and assigned to Caretaker James!');
        setIsReportMaintOpen(false);
        setMaintTitle('');
        setMaintDesc('');
        loadTenantDashboard();
        setActiveTab('maintenance');
      } else {
        showToast(`Failed: ${data.error}`);
      }
    } catch (err: any) {
      showToast(`Error: ${err.message}`);
    } finally {
      setIsSubmittingMaint(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSend = customText || chatInput;
    if (!textToSend.trim()) return;

    setIsSendingMessage(true);
    try {
      const res = await fetch('/api/tenant/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'user_mohammed',
          senderRole: 'TENANT',
          senderName: 'Mohammed Kamau',
          text: textToSend.trim(),
          content: textToSend.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        setMessages((prev) => [...prev, data.message]);
        setChatInput('');
        showToast('Message sent to property management team.');
      }
    } catch (err: any) {
      showToast(`Message failed: ${err.message}`);
    } finally {
      setIsSendingMessage(false);
    }
  };

  const propertyName = dashboardData?.header?.property || 'Sunrise Apartments';
  const unitNumber = dashboardData?.header?.unit || 'Unit A4';
  const propertyAddress =
    dashboardData?.activeLease?.property_address ||
    dashboardData?.header?.fullAddress ||
    '14 Parklands Avenue, Parklands, Nairobi';
  const monthlyRent = dashboardData?.summary?.monthlyRent || 18000;
  const nextDueDate = dashboardData?.summary?.nextDueDate || '1 November 2026';
  const outstandingBalance = dashboardData?.summary?.outstandingBalance || 0;
  const pendingLease = dashboardData?.pendingLease;

  return (
    <div className="min-h-screen roomee-ambient-canvas text-slate-900 dark:text-slate-100 pb-24 transition-colors">
      {/* Real-time High-Fidelity Push Notification Banner */}
      <PushNotificationBanner />

      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-4 right-4 z-50 bg-[#0F766E]/95 backdrop-blur-md border border-[#14B8A6]/40 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-top-3 max-w-[calc(100vw-2rem)]">
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span className="truncate">{toastMsg}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-40 roomee-glass-nav border-b px-4 sm:px-6 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <RoomeeLogo size="sm" />
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Toggle Theme"
            >
              {isDark ? '☀️' : '🌙'}
            </button>
            {onSwitchToHunter && (
              <button
                onClick={onSwitchToHunter}
                className="px-3 py-1.5 rounded-xl bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
              >
                Switch Role
              </button>
            )}
            <button
              onClick={onLogout}
              className="p-2 rounded-xl bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* TAB 1: HOME */}
        {activeTab === 'home' && (
          <div className="space-y-4">
            {/* Header Card */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#0B1220] rounded-3xl p-5 sm:p-6 text-white shadow-xl border border-white/15">
              <div className="space-y-2 relative z-10">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Welcome Home
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-teal-50">
                  <span className="flex items-center gap-1.5 bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 rounded-full">
                    <Building className="w-3.5 h-3.5 text-teal-200" />
                    <strong>{propertyName}</strong>
                  </span>
                  <span className="flex items-center gap-1.5 bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 rounded-full">
                    <Home className="w-3.5 h-3.5 text-teal-200" />
                    <strong>{unitNumber}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
                  Monthly Rent
                </span>
                <div className="text-lg font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums">
                  KSh {monthlyRent.toLocaleString()}
                </div>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium block">
                  Due 1st monthly
                </span>
              </div>

              <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
                  Next Due Date
                </span>
                <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {nextDueDate}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block">
                  5-day grace period
                </span>
              </div>

              <div className="roomee-glass-card p-4 rounded-2xl space-y-1">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 font-bold uppercase block">
                  Balance
                </span>
                <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  KSh {outstandingBalance.toLocaleString()}
                </div>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {outstandingBalance === 0 ? 'Settled' : 'Due'}
                </span>
              </div>
            </div>

            {/* Upcoming Rent Reminder */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-[#101B2D]/95 via-[#0F2A33]/92 to-[#0F766E]/85 backdrop-blur-md text-white rounded-3xl border border-[#14B8A6]/35 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 text-teal-200 flex items-center justify-center shrink-0 text-base">
                  ⏰
                </div>
                <div className="min-w-0">
                  <span className="font-bold text-sm text-white block">
                    Rent Due in 3 Days · {nextDueDate}
                  </span>
                  <span className="text-teal-100/80 text-xs tabular-nums">
                    KSh {monthlyRent.toLocaleString()} due
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const r = dashboardData?.reminders?.find((rem: any) => rem.reminder_type === 'BEFORE_DUE_3_DAYS') || {
                      amount: monthlyRent,
                      due_date: nextDueDate,
                      property_title: propertyName,
                      unit_id: unitNumber,
                      email_recipient: 'mohammed.k@example.com',
                      email_subject: `Upcoming Rent Reminder: KSh ${monthlyRent.toLocaleString()} Due in 3 Days - ${propertyName} ${unitNumber}`,
                    };
                    setSelectedReminderForEmail(r);
                    setIsEmailModalOpen(true);
                  }}
                  className="px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-white/20 whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 text-teal-200" />
                  <span>View Email</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsPayRentOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#14B8A6] hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Pay Now</span>
                </button>

                <button
                  type="button"
                  onClick={handleSimulate3DayReminder}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-teal-200 text-xs transition-colors cursor-pointer"
                  title="Resend reminder alert"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Action Banner for Pending Lease Execution */}
            {pendingLease && (
              <div className="p-4 bg-teal-50/85 dark:bg-[#0F766E]/20 backdrop-blur-md border border-[#14B8A6]/45 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-teal-950 dark:text-teal-100 block">
                      Tenancy Agreement Ready to Sign
                    </span>
                    <p className="text-teal-800 dark:text-teal-300 text-[11px]">
                      {pendingLease.property_title} · {pendingLease.unit_id}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsViewLeaseOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 self-end sm:self-center whitespace-nowrap transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Review & Sign</span>
                </button>
              </div>
            )}

            {/* Move-in Concierge Workflow Strip */}
            <div className="roomee-glass-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Move-in Concierge
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                      {conciergeState?.readinessSummary
                        ? `${conciergeState.readinessSummary.utilitiesConnected}/${conciergeState.readinessSummary.utilitiesTotal} utilities connected`
                        : '5/5 utilities checked off'}
                    </span>{' '}
                    ·{' '}
                    <span>
                      {conciergeState?.readinessSummary?.firstMonthRentConfirmed &&
                      conciergeState?.readinessSummary?.depositConfirmed
                        ? 'Rent & deposit verified'
                        : 'Rent & deposit status'}
                    </span>{' '}
                    · <span>Neighborhood guide</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsConciergeOpen(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-end sm:self-center transition-colors"
              >
                <span>Open Concierge</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Actions */}
            <div className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 block">
                Quick Actions
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {/* 1. Pay Rent */}
                <button
                  onClick={() => setIsPayRentOpen(true)}
                  className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/40 border border-teal-200 dark:border-teal-800/60 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs mb-2">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-teal-950 dark:text-teal-200">
                    Pay Rent
                  </h4>
                  <p className="text-[10px] text-teal-700 dark:text-teal-400 mt-0.5">
                    M-Pesa · Card
                  </p>
                </button>

                {/* 2. View Lease */}
                <button
                  onClick={() => setIsViewLeaseOpen(true)}
                  className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-800/60 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs mb-2">
                    <FileText className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                    View Lease
                  </h4>
                  <p className="text-[10px] text-indigo-700 dark:text-indigo-400 mt-0.5">
                    Digital Agreement
                  </p>
                </button>

                {/* 3. Report an Issue */}
                <button
                  onClick={() => setIsReportMaintOpen(true)}
                  className="p-3 rounded-2xl bg-teal-50/80 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 border border-teal-200 dark:border-teal-900/60 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-xs mb-2">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-teal-950 dark:text-teal-200">
                    Report an Issue
                  </h4>
                  <p className="text-[10px] text-teal-700 dark:text-teal-400 mt-0.5">
                    Repairs & Maintenance
                  </p>
                </button>

                {/* 4. Message Landlord */}
                <button
                  onClick={() => setActiveTab('messages')}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs mb-2">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Message Landlord
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Mwangi Properties
                  </p>
                </button>

                {/* 5. Move-In Condition Report */}
                <button
                  onClick={() => setIsConditionReportOpen(true)}
                  className="p-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-900/40 border border-amber-200 dark:border-amber-800/60 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs mb-2">
                    <ClipboardCheck className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                    Move-In Condition
                  </h4>
                  <p className="text-[10px] text-amber-800 dark:text-amber-400 mt-0.5 tabular-nums">
                    {(() => {
                      const st = getConditionReportStats(activeConditionReport);
                      return `${st.inspectedRooms}/${st.totalRooms} rooms · ${st.totalDefects} defect${st.totalDefects === 1 ? '' : 's'}`;
                    })()}
                  </p>
                </button>

                {/* 6. Download Statement */}
                <button
                  onClick={() => setIsStatementOpen(true)}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs mb-2">
                    <Download className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Download Statement
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    PDF Statement
                  </p>
                </button>

                {/* 7. Guest Parking Pass */}
                <button
                  type="button"
                  onClick={() => setIsVisitorParkingOpen(true)}
                  className="p-3 rounded-2xl bg-teal-50/80 dark:bg-teal-950/30 hover:bg-teal-100/80 dark:hover:bg-teal-900/40 border border-teal-200 dark:border-teal-800/60 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-xs mb-2">
                    <Car className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-teal-950 dark:text-teal-200">
                    Guest Parking
                  </h4>
                  <p className="text-[10px] text-teal-700 dark:text-teal-400 mt-0.5">
                    Request SMS Bay Pass
                  </p>
                </button>

                {/* 8. Roomee Referrals */}
                <button
                  type="button"
                  onClick={() => setIsReferralsOpen(true)}
                  className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800/60 text-left transition-colors cursor-pointer group"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs mb-2">
                    <Gift className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                    Roomee Referrals
                  </h4>
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                    KSh {(dashboardData?.referralSummary?.totalEarnedCredits ?? 2500).toLocaleString()} credited
                  </p>
                </button>
              </div>
            </div>

            {/* Rental Payment Trends & Upcoming Schedule (Recharts) */}
            <TenantPaymentTrendsWidget
              invoices={dashboardData?.invoices}
              transactions={dashboardData?.recentTransactions}
              activeLease={dashboardData?.activeLease}
              pendingLease={dashboardData?.pendingLease}
              summary={dashboardData?.summary}
              propertyName={propertyName}
              unitNumber={unitNumber}
              isLoading={isLoading}
              compact={true}
              onPayRent={() => setIsPayRentOpen(true)}
              onViewAllPayments={() => setActiveTab('payments')}
            />

            {/* Recent Payments Section */}
            <div className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Recent Rent Invoices & Receipts
                </span>
                <button
                  onClick={() => setActiveTab('payments')}
                  className="text-xs text-[#0F766E] dark:text-[#14B8A6] font-bold hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>

              <div className="space-y-2">
                {dashboardData?.invoices?.map((inv: any) => (
                  <div
                    key={inv.id}
                    className="p-3 bg-white/55 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                          {inv.invoice_number} · Rent {inv.billing_month}
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          Due: {inv.due_date}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="sm:text-right">
                        <div className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {Number(inv.balance ?? 0) > 0 &&
                          Number(inv.balance) < Number(inv.total_amount ?? inv.amount ?? 0)
                            ? `KSh ${Number(inv.balance).toLocaleString()} due`
                            : `KSh ${Number(
                                inv.referral_credit_applied
                                  ? Math.max(
                                      0,
                                      Number(inv.total_amount ?? inv.amount ?? 0) -
                                        Number(inv.referral_credit_applied)
                                    )
                                  : inv.total_amount ?? inv.amount ?? 0
                              ).toLocaleString()}`}
                        </div>
                        {Number(inv.referral_credit_applied ?? 0) > 0 && (
                          <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                            - KSh {Number(inv.referral_credit_applied).toLocaleString()} credit deducted
                          </div>
                        )}
                        <span
                          className={`text-[10px] font-mono font-bold ${
                            inv.status === 'PAID'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : inv.status === 'OVERDUE'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {inv.status === 'PAID' ? 'PAID ✓' : inv.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openInvoiceReceipt(inv)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/75 dark:bg-white/10 hover:bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6] font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>Receipt</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                Payments
              </h2>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('roommate-split')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-3 py-2 bg-white/70 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 text-slate-900 dark:text-slate-100 font-bold text-xs rounded-xl border border-slate-200/80 dark:border-white/15 flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Split className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Roommate Split</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPayRentOpen(true)}
                  className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl shadow-xs whitespace-nowrap cursor-pointer transition-colors"
                >
                  Pay Rent
                </button>
              </div>
            </div>

            {/* Schedule Auto-Pay (M-Pesa / Card Recurring Debit) */}
            <div id="autopay-schedule">
              <TenantAutoPayCard
                tenantId={effectiveTenantId}
                tenantName={dashboardData?.tenantProfile?.name || 'Mohammed Kamau'}
                tenantPhone={dashboardData?.tenantProfile?.phone || '+254712345678'}
                monthlyRent={monthlyRent}
                outstandingBalance={outstandingBalance}
                initialMandate={autoPayMandate}
                availableCreditBalance={
                  dashboardData?.referralSummary?.availableCreditBalance ??
                  dashboardData?.summary?.referralCreditAvailable ??
                  0
                }
                onToast={showToast}
                onMandateUpdated={(updated) => setAutoPayMandate(updated)}
              />
            </div>

            {/* Roomee Referral Discount Credit Summary */}
            <div className="roomee-glass-card px-4 py-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Roomee Referral Rent Credits
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    KSh {(dashboardData?.summary?.referralCreditApplied ?? 0).toLocaleString()} applied to rent invoices
                    {(dashboardData?.summary?.referralCreditAvailable ?? 0) > 0
                      ? ` · KSh ${Number(dashboardData.summary.referralCreditAvailable).toLocaleString()} available credit`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReferralsOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-slate-900 dark:text-slate-100 text-xs font-semibold border border-slate-200/80 dark:border-white/15 whitespace-nowrap cursor-pointer self-end sm:self-center transition-colors"
              >
                Open Referrals
              </button>
            </div>

            {/* Full Payment Trends & Upcoming Schedule Analytics (Recharts) */}
            <TenantPaymentTrendsWidget
              invoices={dashboardData?.invoices}
              transactions={dashboardData?.recentTransactions}
              activeLease={dashboardData?.activeLease}
              pendingLease={dashboardData?.pendingLease}
              summary={dashboardData?.summary}
              propertyName={propertyName}
              unitNumber={unitNumber}
              isLoading={isLoading}
              compact={false}
              onPayRent={() => setIsPayRentOpen(true)}
            />

            {/* Roommate Rent Split & Automated Consolidated Payment Requests */}
            <div id="roommate-split">
              <RoommateRentSplitWidget
                tenantId={effectiveTenantId}
                onToast={showToast}
                onConsolidatedSettled={loadTenantDashboard}
              />
            </div>

            <div className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Invoices & Rent Receipts
              </span>
              <div className="space-y-2">
                {dashboardData?.invoices?.map((inv: any) => (
                  <div
                    key={inv.id}
                    className="p-3.5 bg-white/55 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">
                        {inv.invoice_number}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        Month: {inv.billing_month} · Due: {inv.due_date}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="sm:text-right">
                        <span className="font-bold text-slate-900 dark:text-slate-100 block tabular-nums">
                          {Number(inv.balance ?? 0) > 0 &&
                          Number(inv.balance) < Number(inv.total_amount ?? inv.amount ?? 0)
                            ? `KSh ${Number(inv.balance).toLocaleString()} due`
                            : `KSh ${Number(
                                inv.referral_credit_applied
                                  ? Math.max(
                                      0,
                                      Number(inv.total_amount ?? inv.amount ?? 0) -
                                        Number(inv.referral_credit_applied)
                                    )
                                  : inv.total_amount ?? inv.amount ?? 0
                              ).toLocaleString()}`}
                        </span>
                        {Number(inv.referral_credit_applied ?? 0) > 0 && (
                          <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 block tabular-nums">
                            - KSh {Number(inv.referral_credit_applied).toLocaleString()} credit deducted
                          </span>
                        )}
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                          STATUS: {inv.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openInvoiceReceipt(inv)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/75 dark:bg-white/10 hover:bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6] font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>Receipt</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {dashboardData?.recentTransactions?.length > 0 && (
              <div className="roomee-glass-card p-4 sm:p-5 rounded-3xl space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  M-Pesa & Gateway Settlement History
                </span>
                <div className="space-y-2">
                  {dashboardData.recentTransactions.map((tx: any) => {
                    const isSuccess = tx.status === 'SUCCESSFUL' || tx.status === 'SUCCESS' || tx.status === 'SETTLED';
                    return (
                      <div
                        key={tx.id || tx.reference}
                        className="p-3.5 bg-white/55 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">
                            {(tx.provider || 'MPESA').toUpperCase()} · {tx.purpose || 'RENT'}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block truncate">
                            Ref: {tx.reference || tx.internal_reference}
                          </span>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="sm:text-right">
                            <span className="font-bold text-slate-900 dark:text-slate-100 block tabular-nums">
                              KSh {Number(tx.amount || 0).toLocaleString()}
                            </span>
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                isSuccess ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openTransactionReceipt(tx)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/75 dark:bg-white/10 hover:bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6] font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MAINTENANCE */}
        {activeTab === 'maintenance' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Maintenance
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Assigned Caretaker: {dashboardData?.assignedCaretaker?.name || dashboardData?.landlord?.caretakerName || 'James K.'} · {dashboardData?.assignedCaretaker?.phone || dashboardData?.landlord?.caretakerPhone || '+254 722 000 111'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConditionReportOpen(true)}
                  className="px-3.5 py-2.5 bg-amber-50/85 dark:bg-amber-950/35 backdrop-blur-sm hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300/70 dark:border-amber-700/50 text-amber-950 dark:text-amber-200 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Move-In Condition</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsReportMaintOpen(true)}
                  className="px-4 py-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Report Maintenance Issue</span>
                </button>
              </div>
            </div>

            {/* Segmented Filter: Active Requests vs Maintenance History */}
            <div className="flex items-center gap-1 p-1 bg-white/60 dark:bg-white/5 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-xl w-fit max-w-full overflow-x-auto no-scrollbar">
              <button
                onClick={() => setMaintFilterTab('active')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  maintFilterTab === 'active'
                    ? 'bg-white dark:bg-[#101B2D] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Active Requests ({dashboardData?.maintenanceRequests?.filter((m: any) => m.status !== 'CLOSED').length || 0})
              </button>
              <button
                onClick={() => setMaintFilterTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  maintFilterTab === 'history'
                    ? 'bg-white dark:bg-[#101B2D] text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Maintenance History ({dashboardData?.maintenanceRequests?.filter((m: any) => m.status === 'CLOSED').length || 0})
              </button>
            </div>

            {/* Requests List */}
            {(() => {
              const allRequests: any[] = dashboardData?.maintenanceRequests || [];
              const list = allRequests.filter((m: any) =>
                maintFilterTab === 'active' ? m.status !== 'CLOSED' : m.status === 'CLOSED'
              );

              if (list.length === 0) {
                return (
                  <div className="roomee-glass-card p-8 text-center rounded-3xl text-slate-500 dark:text-slate-400 space-y-2">
                    <Wrench className="w-7 h-7 mx-auto opacity-45 text-[#0F766E] dark:text-[#14B8A6]" />
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {maintFilterTab === 'active' ? 'No active maintenance requests' : 'No past maintenance history'}
                    </p>
                    <p className="text-[11px]">
                      {maintFilterTab === 'active'
                        ? 'Everything in Unit A4 is running smoothly. Use "Report an Issue" if repairs are needed.'
                        : 'Resolved issues that have been confirmed and closed will appear here.'}
                    </p>
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {list.map((m: any) => {
                    const photosCount = Array.isArray(m.photos) ? m.photos.length : 0;
                    return (
                      <div
                        key={m.id}
                        className="roomee-glass-card-hover p-4 sm:p-5 rounded-3xl space-y-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{m.category}</span>
                              {m.room_or_area && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{m.room_or_area}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${
                                m.priority === 'Emergency' || m.priority === 'High'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}>
                                {m.priority}
                              </span>
                            </div>
                            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                              {m.broken_item || m.title}
                            </h3>
                          </div>

                          <span className={`text-[10px] font-mono font-bold shrink-0 ${
                            m.status === 'CLOSED'
                              ? 'text-slate-500 dark:text-slate-400'
                              : m.status === 'RESOLVED'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : m.status === 'IN_PROGRESS'
                              ? 'text-sky-700 dark:text-sky-400'
                              : m.status === 'ASSIGNED'
                              ? 'text-indigo-700 dark:text-indigo-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}>
                            {m.status}
                          </span>
                        </div>

                        <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                          {m.description}
                        </p>

                        {/* Thumbnail photos preview */}
                        {Array.isArray(m.photos) && m.photos.length > 0 && (
                          <div className="flex items-center gap-1.5 pt-1">
                            {m.photos.slice(0, 3).map((imgUrl: string, idx: number) => (
                              <div key={idx} className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                                <img src={imgUrl} alt={`Evidence ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                              </div>
                            ))}
                            {m.photos.length > 3 && (
                              <span className="text-[11px] font-semibold text-slate-500 pl-1 tabular-nums">
                                +{m.photos.length - 3} more
                              </span>
                            )}
                          </div>
                        )}

                        {/* Prompt to confirm completion if resolved */}
                        {m.status === 'RESOLVED' && (
                          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 dark:bg-amber-950/20 text-[11px] text-amber-900 dark:text-amber-300 flex items-center justify-between">
                            <span className="font-bold">Work completed by technician. Ready for your sign-off!</span>
                            <span className="underline font-bold cursor-pointer" onClick={() => setSelectedTicketId(m.id)}>
                              Sign off now →
                            </span>
                          </div>
                        )}

                        {/* Worker and Action Bar */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">
                            {m.assigned_to_name ? (
                              <>
                                {m.caretaker_notified ? 'Caretaker Notified: ' : 'Assigned: '}
                                <strong className="text-slate-800 dark:text-slate-200">{m.assigned_to_name.split(' (')[0]}</strong>
                              </>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">Awaiting Assignment</span>
                            )}
                          </span>

                          <button
                            onClick={() => setSelectedTicketId(m.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer shadow-xs whitespace-nowrap shrink-0"
                          >
                            <span>View Details &amp; Chat</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 4: MESSAGES (Live P2P + WhatsApp Direct) */}
        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Direct Peer-to-Peer &amp; WhatsApp Chat
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Landlord: Peter Mwangi · Caretaker: James Kariuki
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    launchWhatsAppUrl(
                      buildWhatsAppUrl({
                        phone: '+254722112233',
                        recipientName: 'Peter Mwangi',
                        propertyTitle: `${propertyName} — ${unitNumber}`,
                        propertyLocation: propertyAddress,
                      })
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>WhatsApp Landlord</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchWhatsAppUrl(
                      buildWhatsAppUrl({
                        phone: '+254712987654',
                        recipientName: 'James Kariuki',
                        propertyTitle: `${propertyName} — ${unitNumber}`,
                        propertyLocation: propertyAddress,
                      })
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#15803d] dark:text-[#4ade80] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>WhatsApp Caretaker</span>
                </button>
              </div>
            </div>

            <div className="h-[68vh] min-h-[460px] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg flex flex-col">
              <SecureMessagingView
                isEmbedded={true}
                targetUserId="landlord_peter"
                targetName="Peter Mwangi"
                targetRole="landlord"
                targetPhone="+254722112233"
              />
            </div>
          </div>
        )}

        {/* TAB 5: PROFILE */}
        {activeTab === 'profile' && (
          <div className="space-y-4">
            <div className="roomee-glass-card p-5 rounded-3xl space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                  MK
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                    Mohammed Kamau
                  </h3>
                  <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                    Verified Tenant · RM-TEN-0381
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 font-mono text-[11px]">
                <div className="p-3 bg-white/55 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                  <span className="text-slate-500 dark:text-slate-400 block text-[9px]">NATIONAL ID / PASSPORT</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">28491024</span>
                </div>
                <div className="p-3 bg-white/55 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                  <span className="text-slate-500 dark:text-slate-400 block text-[9px]">PHONE</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">+254 712 345 678</span>
                </div>
                <div className="p-3 bg-white/55 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                  <span className="text-slate-500 dark:text-slate-400 block text-[9px]">EMAIL</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 truncate block">mohammed.k@example.com</span>
                </div>
                <div className="p-3 bg-white/55 dark:bg-white/[0.04] rounded-xl border border-slate-200/70 dark:border-white/10">
                  <span className="text-slate-500 dark:text-slate-400 block text-[9px]">ESCROW DEPOSIT HELD</span>
                  <span className="font-bold text-[#0F766E] dark:text-[#14B8A6]">KSh 18,000 (Fiduciary)</span>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  onClick={() => setIsViewLeaseOpen(true)}
                  className="w-full py-2.5 rounded-xl bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-200/70 dark:border-white/15 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>View All Tenancy Agreements & Audit Seals</span>
                </button>
                {(dashboardData?.activeLease || dashboardData?.pendingLease) && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsLeasePrintPreviewOpen(true)}
                      className="py-2.5 px-3 rounded-xl bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-200/70 dark:border-white/15 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                      <span>Print Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetLease = dashboardData?.activeLease || dashboardData?.pendingLease;
                        const filename = downloadLeaseAsPdf(targetLease);
                        showToast(`Downloaded digital lease: ${filename}`);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Lease PDF</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <EmailVerificationStatusCard
              sessionUser={storedUser}
              email={storedUser?.email || dashboardData?.tenant?.email || 'mohammed.k@example.com'}
              portalRole="TENANT"
            />

            <PortalKycCard
              portal="TENANT"
              applicantName={storedUser?.fullName || dashboardData?.tenant?.name}
              phone={storedUser?.phoneE164}
            />

            <EmailNotificationSettingsPanel
              recipientEmailOverride={storedUser?.email || dashboardData?.tenant?.email}
            />
          </div>
        )}
      </main>

      {/* Strict Bottom Navigation (5 Tabs: Home, Payments, Maintenance, Messages, Profile) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 roomee-glass-nav border-t py-2 px-3">
        <div className="max-w-md mx-auto grid grid-cols-5 gap-1">
          <button
            onClick={() => setActiveTab('home')}
            className={`py-1.5 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
              activeTab === 'home'
                ? 'bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px]">Home</span>
          </button>

          <button
            onClick={() => setActiveTab('payments')}
            className={`py-1.5 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
              activeTab === 'payments'
                ? 'bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <CreditCard className="w-5 h-5" />
            <span className="text-[10px]">Payments</span>
          </button>

          <button
            onClick={() => setActiveTab('maintenance')}
            className={`py-1.5 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
              activeTab === 'maintenance'
                ? 'bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Wrench className="w-5 h-5" />
            <span className="text-[10px]">Maintenance</span>
          </button>

          <button
            onClick={() => setActiveTab('messages')}
            className={`py-1.5 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
              activeTab === 'messages'
                ? 'bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px]">Messages</span>
          </button>

          <button
            onClick={() => setActiveTab('profile')}
            className={`py-1.5 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[10px]">Profile</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      {/* 1. DIGITAL LEASE AGREEMENT MODAL */}
      {isViewLeaseOpen && (
        <TenantLeaseAgreementModal
          isOpen={isViewLeaseOpen}
          onClose={() => setIsViewLeaseOpen(false)}
          tenantId="user_mohammed"
          onLeaseSigned={(lease) => {
            showToast('Tenancy agreement digitally signed & sealed under KICA Sec 83B!');
            loadTenantDashboard();
          }}
        />
      )}

      <LeasePrintPreviewModal
        lease={dashboardData?.activeLease || dashboardData?.pendingLease || null}
        isOpen={isLeasePrintPreviewOpen}
        onClose={() => setIsLeasePrintPreviewOpen(false)}
        onToast={showToast}
      />

      {/* 2. PAY RENT MODAL */}
      {isPayRentOpen && (
        <TenantRentPaymentModal
          isOpen={isPayRentOpen}
          onClose={() => setIsPayRentOpen(false)}
          monthlyRent={monthlyRent}
          outstandingBalance={outstandingBalance}
          dueDate={nextDueDate}
          propertyName={propertyName}
          unitNumber={unitNumber}
          propertyId={dashboardData?.activeLease?.property_id || 'prop_sunrise'}
          tenantId={dashboardData?.tenantProfile?.id || 'user_mohammed'}
          tenantName={dashboardData?.tenantProfile?.name || 'Mohammed Kamau'}
          tenantPhone={dashboardData?.tenantProfile?.phone || '+254712345678'}
          tenantEmail={dashboardData?.tenantProfile?.email || 'mohammed.k@example.com'}
          landlordId={dashboardData?.landlord?.id || 'landlord_peter'}
          landlordName={dashboardData?.landlord?.name || 'Peter Mwangi (Sunrise Properties Ltd)'}
          referralCreditApplied={dashboardData?.summary?.referralCreditApplied || 0}
          autoPayMandate={autoPayMandate}
          onAutoPayUpdated={(updated) => setAutoPayMandate(updated)}
          onOpenAutoPaySection={() => {
            setActiveTab('payments');
            setTimeout(() => {
              document
                .getElementById('autopay-schedule')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
          }}
          onPaymentSuccess={(receipt) => {
            showToast(
              `KSh ${receipt.amountPaid.toLocaleString()} settled via ${receipt.paymentRail} (${receipt.reference})`
            );
            loadTenantDashboard();
          }}
        />
      )}

      {/* 3. REPORT AN ISSUE MODAL */}
      <ReportMaintenanceModal
        isOpen={isReportMaintOpen}
        onClose={() => setIsReportMaintOpen(false)}
        propertyId={dashboardData?.activeLease?.property_id || 'prop_sunrise'}
        propertyTitle={propertyName}
        unitId={unitNumber}
        tenantId={effectiveTenantId}
        tenantName={dashboardData?.tenantProfile?.name || 'Mohammed Kamau'}
        tenantPhone={dashboardData?.tenantProfile?.phone || '+254 712 345 678'}
        assignedCaretaker={
          dashboardData?.assignedCaretaker || {
            id: 'host_james',
            name: dashboardData?.landlord?.caretakerName || 'James K.',
            role: 'Resident Caretaker',
            phone: dashboardData?.landlord?.caretakerPhone || '+254 722 000 111',
            responseTime: '15 mins',
          }
        }
        onSuccess={(newTicket, caretakerNotified) => {
          showToast(
            `Issue "${newTicket.broken_item || newTicket.title}" logged. Caretaker ${caretakerNotified?.name || 'James K.'} notified.`
          );
          loadTenantDashboard();
          setActiveTab('maintenance');
        }}
      />

      {/* 4. TENANT TICKET DETAIL MODAL */}
      {selectedTicketId && (
        <TenantTicketDetailModal
          isOpen={Boolean(selectedTicketId)}
          onClose={() => setSelectedTicketId(null)}
          ticketId={selectedTicketId}
          onTicketUpdated={() => loadTenantDashboard()}
          onToast={showToast}
        />
      )}

      {/* 4. STATEMENT MODAL */}
      {isStatementOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg roomee-glass-modal rounded-3xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Official Tenant Financial Statement
              </h3>
              <button onClick={() => setIsStatementOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-white/60 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 space-y-2 font-mono text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Account Number:</span>
                <strong className="text-right">RM-TEN-0381-user_mohammed</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Tenant:</span>
                <strong>Mohammed Kamau</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Property / Unit:</span>
                <strong className="text-right">Sunrise Apartments / Unit A4</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Current Rent:</span>
                <strong>KSh 18,000 / month</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Escrow Deposit:</span>
                <strong className="text-[#0F766E] dark:text-[#14B8A6]">KSh 18,000 (Protected)</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Outstanding Balance:</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-bold">KSh 0 (All Settled ✓)</strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {dashboardData?.invoices?.[0] && (
                <button
                  type="button"
                  onClick={() => {
                    setIsStatementOpen(false);
                    openInvoiceReceipt(dashboardData.invoices[0]);
                  }}
                  className="py-2.5 px-4 rounded-xl border border-[#14B8A6]/40 bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Stamped Receipt</span>
                </button>
              )}
              <button
                onClick={() => {
                  window.print();
                  showToast('Generating official PDF statement...');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
              <button
                onClick={() => setIsStatementOpen(false)}
                className="py-2.5 px-4 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/5 cursor-pointer font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. RENT REMINDER EMAIL PREVIEW MODAL */}
      <RentReminderEmailModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        reminder={selectedReminderForEmail}
        onTriggerPayNow={(invId, amt) => {
          setIsPayRentOpen(true);
        }}
      />

      {/* 6. MOVE-IN CONDITION REPORT MODAL */}
      <MoveInConditionReportModal
        isOpen={isConditionReportOpen}
        onClose={() => setIsConditionReportOpen(false)}
        tenantId="user_mohammed"
        tenantName={dashboardData?.activeLease?.tenant_name || 'Mohammed Kamau'}
        propertyName={propertyName}
        unitNumber={unitNumber}
        leaseId={dashboardData?.activeLease?.id || 'lease_sunrise_a4'}
        onSynced={(updated) => setActiveConditionReport(updated)}
        onToast={showToast}
      />

      {/* 7. MOVE-IN CONCIERGE WORKFLOW MODAL */}
      <MoveInConciergeModal
        isOpen={isConciergeOpen}
        onClose={() => setIsConciergeOpen(false)}
        tenantId={effectiveTenantId}
        propertyName={propertyName}
        unitNumber={unitNumber}
        onOpenPayRent={() => setIsPayRentOpen(true)}
        onOpenConditionReport={() => setIsConditionReportOpen(true)}
        onStateSynced={(updated) => setConciergeState(updated)}
        onToast={showToast}
      />

      {/* 8. FLOATING EMERGENCY SOS BUTTON & DISPATCH WIDGET */}
      <TenantEmergencySosWidget
        tenantId={effectiveTenantId}
        tenantName={dashboardData?.tenantProfile?.name || 'Mohammed Kamau'}
        tenantPhone={dashboardData?.tenantProfile?.phone || '+254712345678'}
        propertyId={dashboardData?.activeLease?.property_id || 'prop_sunrise'}
        propertyName={propertyName}
        propertyAddress={dashboardData?.header?.address || 'Riverside Drive, Kileleshwa, Nairobi'}
        unitNumber={unitNumber}
        assignedCaretaker={dashboardData?.assignedCaretaker}
        onToast={showToast}
      />

      {/* 9. TENANT VISITOR PARKING REQUEST & PERMITS MODAL */}
      <TenantVisitorParkingModal
        isOpen={isVisitorParkingOpen}
        onClose={() => setIsVisitorParkingOpen(false)}
        tenantId={effectiveTenantId}
        tenantName={dashboardData?.tenantProfile?.name || 'Mohammed Kamau'}
        tenantPhone={dashboardData?.tenantProfile?.phone || '+254712345678'}
        propertyId={dashboardData?.activeLease?.property_id || 'prop_sunrise'}
        propertyName={propertyName}
        unitNumber={unitNumber}
        onToast={showToast}
      />

      {/* 10. ROOMEE REFERRALS MODULE */}
      <RoomeeReferralsModal
        isOpen={isReferralsOpen}
        onClose={() => setIsReferralsOpen(false)}
        tenantId={effectiveTenantId}
        propertyName={propertyName}
        onToast={showToast}
        onCreditApplied={loadTenantDashboard}
      />

      {/* 11. OFFICIAL STAMPED RECEIPT MODAL */}
      <OfficialReceiptModal
        isOpen={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        receipt={selectedReceipt}
        onToast={showToast}
      />
    </div>
  );
};
