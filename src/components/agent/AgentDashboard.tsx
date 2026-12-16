import React, { useState, useEffect } from 'react';
import {
  Building2,
  CheckCircle2,
  Calendar,
  Users,
  TrendingUp,
  DollarSign,
  Key,
  Clock,
  MapPin,
  Phone,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  Filter,
  Search,
  Plus,
  Eye,
  Check,
  Layers,
  Award,
  ExternalLink,
  Sliders,
  Bell,
  RefreshCw,
  Sparkles,
  Briefcase,
  Lock,
  FileText,
  X
} from 'lucide-react';
import { 
  AgentProfile, 
  AgentMetrics, 
  AgentScheduleItem, 
  AgentLead, 
  AgentPropertyItem, 
  AgentReservation,
  AgentBottomNavTab,
  LeadPipelineStage
} from '../../types/agent.ts';
import { AgentDb } from '../../data/agentDb.ts';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { SecureMessagingView } from '../messaging/SecureMessagingView.tsx';
import { NotificationsDrawer } from '../hunter/NotificationsDrawer.tsx';
import { notificationService } from '../../services/notificationService.ts';
import { AgentLeadCrmView } from './AgentLeadCrmView.tsx';
import { LeadDetailDrawer } from './LeadDetailDrawer.tsx';
import { ScheduleViewingModal } from './ScheduleViewingModal.tsx';
import { RecommendPropertyModal } from './RecommendPropertyModal.tsx';
import { AgentPortfolioManagement } from './AgentPortfolioManagement.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { EmailVerificationStatusCard } from '../auth/EmailVerificationStatusCard.tsx';
import { KENYA_COUNTIES } from '../../data/kenyaCounties.ts';
import type { PortalKycDocumentRequirement, PortalKycPolicy } from '../../types/kycPolicy.ts';
import { PromotionsDashboardView } from '../promotions/PromotionsDashboardView.tsx';
import {
  PromotionCheckoutModal,
  type LocalPromotableListingSeed,
} from '../promotions/PromotionCheckoutModal.tsx';
import { openPaymentVerifyModal } from '../../utils/receiptPdfGenerator.ts';

interface AgentDashboardProps {
  sessionUser?: AuthSessionUser | null;
  onLogout: () => void;
  onSwitchToHunter?: () => void;
  onSwitchToLandlord?: () => void;
}

export const AgentDashboard: React.FC<AgentDashboardProps> = ({
  sessionUser,
  onLogout,
  onSwitchToHunter,
  onSwitchToLandlord,
}) => {
  const { isDark } = useTheme();
  const [profile, setProfile] = useState<AgentProfile>(() => AgentDb.getProfile());
  const [metrics, setMetrics] = useState<AgentMetrics>(() => AgentDb.getMetrics());
  const [schedule, setSchedule] = useState<AgentScheduleItem[]>(() => AgentDb.getSchedule());
  const [leads, setLeads] = useState<AgentLead[]>(() => AgentDb.getLeads());
  const [properties, setProperties] = useState<AgentPropertyItem[]>(() => AgentDb.getProperties());
  const [reservations, setReservations] = useState<AgentReservation[]>(() => AgentDb.getReservations());

  const [activeTab, setActiveTab] = useState<AgentBottomNavTab>('dashboard');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'ALL' | LeadPipelineStage>('ALL');
  const [propertyFilter, setPropertyFilter] = useState<'ALL' | 'VACANT' | 'RESERVED' | 'OCCUPIED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Overlays
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState<number>(notificationService.getUnreadCount());
  const [showMessagingModal, setShowMessagingModal] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [selectedChatClientName, setSelectedChatClientName] = useState<string | undefined>(undefined);
  const [selectedLeadIdForDrawer, setSelectedLeadIdForDrawer] = useState<string | null>(null);
  const [schedulingLeadForModal, setSchedulingLeadForModal] = useState<AgentLead | null>(null);
  const [recommendingLeadForModal, setRecommendingLeadForModal] = useState<AgentLead | null>(null);
  const [noteLeadForModal, setNoteLeadForModal] = useState<AgentLead | null>(null);
  const [quickNoteText, setQuickNoteText] = useState('');
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [preselectedPromoteListingId, setPreselectedPromoteListingId] = useState<string | undefined>(undefined);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Account verification state (governed dynamically by Super Admin AGENT KYC Policy)
  const [agentKycPolicy, setAgentKycPolicy] = useState<PortalKycPolicy | null>(null);
  const [customDocValues, setCustomDocValues] = useState<
    Record<string, { referenceNumber: string; fileName: string }>
  >({});

  const isAgentKycEnabled = agentKycPolicy ? agentKycPolicy.kycEnabled : true;
  const isSelfRegisteredAgent = Boolean(sessionUser?.id?.startsWith('usr_'));
  const isAgentVerified = !isAgentKycEnabled
    ? true
    : !isSelfRegisteredAgent
    ? profile.isVerified
    : sessionUser?.verificationStatus === 'verified';
  const isPendingVerification =
    isAgentKycEnabled && isSelfRegisteredAgent && sessionUser?.verificationStatus === 'pending';
  const isUnverifiedAccount =
    isAgentKycEnabled && isSelfRegisteredAgent && sessionUser?.verificationStatus === 'unverified';

  const [showVerificationModal, setShowVerificationModal] = useState<boolean>(false);
  const [kycAgencyName, setKycAgencyName] = useState<string>(profile.agencyName === 'Independent Agency' ? '' : profile.agencyName);
  const [kycEarbLicense, setKycEarbLicense] = useState<string>('');
  const [kycCounty, setKycCounty] = useState<string>('Nairobi');
  const [kycIdType, setKycIdType] = useState<'NATIONAL_ID' | 'PASSPORT'>('NATIONAL_ID');
  const [kycIdNumber, setKycIdNumber] = useState<string>('');
  const [kycKraPin, setKycKraPin] = useState<string>('');
  const [kycPayoutChannel, setKycPayoutChannel] = useState<'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'NONE'>('MPESA_TILL');
  const [kycPayoutAccount, setKycPayoutAccount] = useState<string>('');
  const [kycIdDocName, setKycIdDocName] = useState<string>('');
  const [kycEarbDocName, setKycEarbDocName] = useState<string>('');
  const [kycError, setKycError] = useState<string | null>(null);
  const [kycSubmitting, setKycSubmitting] = useState<boolean>(false);
  const [checkingKycStatus, setCheckingKycStatus] = useState<boolean>(false);

  useEffect(() => {
    AgentDb.syncWithSessionUser(sessionUser ?? null);
    let active = true;

    const loadAgentPolicy = async () => {
      try {
        if (isSelfRegisteredAgent) {
          const meRes = await authClient.getMyKycStatus();
          if (!active) return;
          const policy: PortalKycPolicy | null = meRes?.portalKycPolicy || null;
          if (policy) setAgentKycPolicy(policy);
          const currentVerif = meRes?.user?.verificationStatus || sessionUser?.verificationStatus;
          if (currentVerif === 'unverified' && policy?.kycEnabled !== false) {
            setShowVerificationModal(true);
          } else if (policy && !policy.kycEnabled) {
            setShowVerificationModal(false);
          }
        } else {
          const pubRes = await authClient.getPortalKycPolicy('AGENT');
          if (active && pubRes?.policy) setAgentKycPolicy(pubRes.policy);
        }
      } catch {
        // Ignore policy fetch network failure
      }
    };

    void loadAgentPolicy();
    return () => {
      active = false;
    };
  }, [sessionUser?.id, sessionUser?.verificationStatus, isSelfRegisteredAgent]);

  useEffect(() => {
    const unsub = AgentDb.subscribe(() => {
      setProfile(AgentDb.getProfile());
      setMetrics(AgentDb.getMetrics());
      setSchedule(AgentDb.getSchedule());
      setLeads(AgentDb.getLeads());
      setProperties(AgentDb.getProperties());
      setReservations(AgentDb.getReservations());
    });
    const unsubNotifs = notificationService.subscribe(() => {
      setUnreadNotifs(notificationService.getUnreadCount());
    });
    return () => {
      unsub();
      unsubNotifs();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const agentPromotableListings: LocalPromotableListingSeed[] = React.useMemo(() => {
    const fromBuildings = AgentDb.getPortfolioBuildings()
      .filter((b) => b.isAuthorized)
      .map((b): LocalPromotableListingSeed => {
        const vacantUnit = b.units.find((u) => u.status === 'VACANT') || b.units[0];
        return {
          listingId: b.id,
          title: b.name,
          unitNumber: vacantUnit?.unitNumber || 'Unit 1',
          propertyType: vacantUnit?.unitType || 'Apartment',
          purpose: 'RENT',
          county: 'Nairobi',
          neighborhood: b.neighborhood,
          address: b.location,
          priceKsh: vacantUnit?.rentMonthly || 28000,
          imageUrl: b.image,
          isPublished: b.isPublished,
          isVerified: b.isVerified,
          isSuspended: false,
          availabilityStatus: b.units.some((u) => u.status === 'VACANT') ? 'VACANT_NOW' : 'OCCUPIED',
        };
      });

    const knownIds = new Set(fromBuildings.map((x) => x.listingId));
    const fromProps = properties
      .filter((p) => !knownIds.has(p.id))
      .map((p): LocalPromotableListingSeed => ({
        listingId: p.id,
        title: p.title,
        unitNumber: p.unitNumber,
        propertyType: 'Apartment',
        purpose: 'RENT',
        county: 'Nairobi',
        neighborhood: p.neighborhood,
        address: p.address,
        priceKsh: p.rentMonthly,
        imageUrl: p.image,
        isPublished: true,
        isVerified: true,
        isSuspended: false,
        availabilityStatus: p.status === 'VACANT' ? 'VACANT_NOW' : p.status === 'RESERVED' ? 'RESERVED' : 'OCCUPIED',
      }));

    return [...fromBuildings, ...fromProps];
  }, [properties]);

  const agentEnabledDocs: PortalKycDocumentRequirement[] = (agentKycPolicy?.documents || []).filter(
    (d) => d.enabled
  );
  const getAgentDocRule = (docKey: string): PortalKycDocumentRequirement | undefined =>
    agentKycPolicy
      ? agentEnabledDocs.find((d) => d.docKey === docKey)
      : undefined;

  const govIdRule = agentKycPolicy ? getAgentDocRule('government_id') : ({
    id: 'agent_gov_id',
    docKey: 'government_id',
    label: 'Kenya National ID or Passport',
    description: '',
    acceptedFormats: 'IMAGE_OR_PDF',
    requiresReferenceNumber: true,
    requiresFileUpload: true,
    enabled: true,
    required: true,
    isBuiltIn: true,
    updatedAt: '',
  } as PortalKycDocumentRequirement);

  const earbRule = agentKycPolicy ? getAgentDocRule('earb_license') : ({
    id: 'agent_earb_license',
    docKey: 'earb_license',
    label: 'EARB Practicing Certificate & Agency Mandate',
    description: '',
    acceptedFormats: 'IMAGE_OR_PDF',
    requiresReferenceNumber: true,
    requiresFileUpload: true,
    enabled: true,
    required: true,
    isBuiltIn: true,
    updatedAt: '',
  } as PortalKycDocumentRequirement);

  const kraRule = agentKycPolicy ? getAgentDocRule('kra_pin') : ({
    id: 'agent_kra_pin',
    docKey: 'kra_pin',
    label: 'Agent KRA PIN Certificate',
    description: '',
    acceptedFormats: 'IMAGE_OR_PDF',
    requiresReferenceNumber: true,
    requiresFileUpload: false,
    enabled: true,
    required: false,
    isBuiltIn: true,
    updatedAt: '',
  } as PortalKycDocumentRequirement);

  const payoutRule = agentKycPolicy ? getAgentDocRule('payout_ownership') : ({
    id: 'agent_payout',
    docKey: 'payout_ownership',
    label: 'Commission Payout Till / Bank Details',
    description: '',
    acceptedFormats: 'REFERENCE_ONLY',
    requiresReferenceNumber: true,
    requiresFileUpload: false,
    enabled: true,
    required: false,
    isBuiltIn: true,
    updatedAt: '',
  } as PortalKycDocumentRequirement);

  const extraAgentDocs = agentEnabledDocs.filter(
    (d) => !['government_id', 'earb_license', 'kra_pin', 'payout_ownership'].includes(d.docKey)
  );

  const handleRefreshKycStatus = async () => {
    setCheckingKycStatus(true);
    const res = await authClient.getMyKycStatus();
    if (res?.portalKycPolicy) {
      setAgentKycPolicy(res.portalKycPolicy);
    }
    setCheckingKycStatus(false);
    if (res?.portalKycPolicy && !res.portalKycPolicy.kycEnabled) {
      setShowVerificationModal(false);
      showToast('KYC verification is currently disabled for the Agent portal by Super Admin.');
    } else if (res?.user?.verificationStatus === 'verified') {
      showToast('Agent account verified! Portfolio and listing controls are unlocked.');
    } else if (res?.user?.verificationStatus === 'pending') {
      showToast('Your agent verification is still under Super Admin review.');
    } else {
      setShowVerificationModal(true);
    }
  };

  const handleKycDocSelected = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (name: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setter(file.name);
  };

  const handleSubmitAgentKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setKycError(null);

    if (agentKycPolicy && !agentKycPolicy.kycEnabled) {
      setShowVerificationModal(false);
      showToast('Agent KYC is disabled by Super Admin policy.');
      return;
    }

    if (govIdRule && govIdRule.required) {
      if (govIdRule.requiresReferenceNumber && !kycIdNumber.trim()) {
        setKycError('Enter your National ID or Passport number.');
        return;
      }
      if (govIdRule.requiresFileUpload && !kycIdDocName) {
        setKycError('Upload your Government ID document as required by Super Admin.');
        return;
      }
    }

    if (earbRule && earbRule.required) {
      if (earbRule.requiresReferenceNumber && !kycEarbLicense.trim()) {
        setKycError('Enter your EARB License / Estate Agency Registration number.');
        return;
      }
      if (earbRule.requiresFileUpload && !kycEarbDocName) {
        setKycError('Upload your EARB Certificate / Agency Authorization as required.');
        return;
      }
    }

    if (kraRule && kraRule.required && !kycKraPin.trim()) {
      setKycError('KRA PIN is required by Super Admin KYC policy.');
      return;
    }

    if (payoutRule && payoutRule.required && !kycPayoutAccount.trim()) {
      setKycError('Commission Payout Account / Till number is required by Super Admin KYC policy.');
      return;
    }

    for (const extra of extraAgentDocs) {
      if (!extra.required) continue;
      const val = customDocValues[extra.id] || { referenceNumber: '', fileName: '' };
      if (extra.requiresReferenceNumber && !val.referenceNumber.trim()) {
        setKycError(`Please enter the required reference number for "${extra.label}".`);
        return;
      }
      if (extra.requiresFileUpload && extra.acceptedFormats !== 'REFERENCE_ONLY' && !val.fileName) {
        setKycError(`Please attach the required file for "${extra.label}".`);
        return;
      }
    }

    const submittedDocuments: Array<{
      docId?: string;
      docKey: string;
      label?: string;
      referenceNumber?: string;
      fileName?: string;
    }> = [];

    if (govIdRule && (kycIdNumber.trim() || kycIdDocName)) {
      submittedDocuments.push({
        docId: govIdRule.id,
        docKey: govIdRule.docKey,
        label: govIdRule.label,
        referenceNumber: kycIdNumber.trim() || undefined,
        fileName: kycIdDocName || undefined,
      });
    }
    if (earbRule && (kycEarbLicense.trim() || kycEarbDocName)) {
      submittedDocuments.push({
        docId: earbRule.id,
        docKey: earbRule.docKey,
        label: earbRule.label,
        referenceNumber: kycEarbLicense.trim() || undefined,
        fileName: kycEarbDocName || undefined,
      });
    }
    if (kraRule && kycKraPin.trim()) {
      submittedDocuments.push({
        docId: kraRule.id,
        docKey: kraRule.docKey,
        label: kraRule.label,
        referenceNumber: kycKraPin.trim(),
      });
    }
    if (payoutRule && kycPayoutAccount.trim()) {
      submittedDocuments.push({
        docId: payoutRule.id,
        docKey: payoutRule.docKey,
        label: payoutRule.label,
        referenceNumber: kycPayoutAccount.trim(),
      });
    }
    for (const extra of extraAgentDocs) {
      const val = customDocValues[extra.id];
      if (val && (val.referenceNumber.trim() || val.fileName.trim())) {
        submittedDocuments.push({
          docId: extra.id,
          docKey: extra.docKey,
          label: extra.label,
          referenceNumber: val.referenceNumber.trim() || undefined,
          fileName: val.fileName.trim() || undefined,
        });
      }
    }

    setKycSubmitting(true);
    const res = await authClient.submitMyKycVerification({
      applicantName: sessionUser?.fullName || profile.name,
      organizationName: kycAgencyName.trim() || `${sessionUser?.fullName || profile.firstName} Agency`,
      entityType: 'INDIVIDUAL',
      phone: sessionUser?.phoneE164 || profile.phoneMasked,
      idDocumentType: kycIdType,
      idNumber: kycIdNumber.trim() || undefined,
      kraPin: kycKraPin.trim() || undefined,
      countyCity: kycCounty,
      payoutChannel: kycPayoutChannel,
      payoutAccount: kycPayoutAccount.trim() || undefined,
      authorityRole: 'Licensed Agent',
      authorityDocumentType: 'EARB Practicing Certificate & Agency Mandate',
      lrNumber: kycEarbLicense.trim() || undefined,
      submittedDocuments,
    });
    setKycSubmitting(false);

    if (!res.ok || !res.success) {
      setKycError(res.error || 'Could not submit verification. Please try again.');
      return;
    }

    setShowVerificationModal(false);
    showToast('Verification submitted! Listings stay locked until Super Admin approval.');
  };

  const handleCompleteAppointment = (id: string, clientName: string) => {
    AgentDb.completeScheduleItem(id);
    showToast(`Tour with ${clientName} marked as completed!`);
  };

  const handleUpdateLeadStage = (leadId: string, stage: LeadPipelineStage) => {
    AgentDb.updateLeadStage(leadId, stage);
    showToast(`Lead moved to ${stage}`);
  };

  const handleOpenChatWithClient = (clientName: string) => {
    setSelectedChatClientName(clientName);
    setActiveConversationId(undefined);
    setShowMessagingModal(true);
  };

  const handleSaveInlineNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteLeadForModal || !quickNoteText.trim()) return;
    AgentDb.addPrivateNote(noteLeadForModal.id, quickNoteText.trim(), 'Sarah (Agent)');
    setQuickNoteText('');
    setNoteLeadForModal(null);
    showToast('🔒 Private internal note saved');
  };

  // Filtered Leads
  const filteredLeads = leads.filter((lead) => {
    if (leadStatusFilter !== 'ALL' && lead.stage !== leadStatusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        lead.clientName.toLowerCase().includes(q) ||
        lead.lookingFor.toLowerCase().includes(q) ||
        lead.preferredArea.toLowerCase().includes(q) ||
        lead.lastActivity.toLowerCase().includes(q) ||
        lead.budgetFormatted.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Filtered Properties
  const filteredProperties = properties.filter((prop) => {
    if (propertyFilter !== 'ALL' && prop.status !== propertyFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        prop.title.toLowerCase().includes(q) ||
        prop.neighborhood.toLowerCase().includes(q) ||
        prop.unitNumber.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="relative min-h-screen w-full roomee-ambient-canvas text-slate-900 dark:text-[#F8FAFC] flex flex-col justify-between font-sans overflow-y-auto no-scrollbar pb-24 transition-colors duration-200">
      
      {/* TOP APP BAR */}
      <header className="sticky top-0 z-40 roomee-glass-nav border-b px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <RoomeeLogo size="sm" showSubtitle={false} />
          <div className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-white/15" />
          <span className="text-[10px] font-bold bg-[#0F766E]/12 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 px-2.5 py-0.5 rounded-lg tracking-wider uppercase flex items-center gap-1 shrink-0">
            <Briefcase className="w-3 h-3" />
            <span className="hidden xs:inline sm:inline">Agent Portal</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openPaymentVerifyModal('')}
            className="px-2.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            title="Verify Payment by Transaction ID or Receipt Number"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Verify Payment</span>
          </button>
          <button
            onClick={() => {
              setSelectedChatClientName(undefined);
              setActiveConversationId(undefined);
              setShowMessagingModal(true);
            }}
            className="w-8 h-8 rounded-xl roomee-glass-card roomee-glass-card-hover flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Secure Client Messages"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowNotifications(true)}
            className="relative w-8 h-8 rounded-xl roomee-glass-card roomee-glass-card-hover flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifs}
              </span>
            )}
          </button>

          {onSwitchToHunter && (
            <button
              onClick={onSwitchToHunter}
              className="px-2.5 py-1.5 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Hunter
            </button>
          )}

          {onSwitchToLandlord && (
            <button
              onClick={onSwitchToLandlord}
              className="px-2.5 py-1.5 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer hidden sm:inline"
            >
              Landlord
            </button>
          )}

          <img
            src={profile.avatar}
            alt={profile.name}
            className="w-8 h-8 rounded-full object-cover border-2 border-[#14B8A6] shrink-0"
          />
        </div>
      </header>

      {/* Floating Toast Notice */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#0B1220]/95 backdrop-blur-md text-[#F8FAFC] px-4 py-2 rounded-2xl text-xs font-bold shadow-xl border border-[#14B8A6]/40 animate-slide-down flex items-center gap-2 max-w-[92vw]">
          <Sparkles className="w-4 h-4 text-[#14B8A6] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* 1. DASHBOARD TAB VIEW */}
      {activeTab === 'dashboard' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-5">
          
          {!isAgentVerified && (
            <div className={`rounded-3xl p-4 sm:p-5 border backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isPendingVerification
                ? 'bg-[#F59E0B]/12 border-[#F59E0B]/35 text-amber-950 dark:text-amber-100'
                : 'bg-[#DC2626]/12 border-[#DC2626]/35 text-rose-950 dark:text-rose-100'
            }`}>
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  isPendingVerification ? 'bg-[#F59E0B]/25 text-amber-800 dark:text-amber-300' : 'bg-[#DC2626]/20 text-[#DC2626] dark:text-rose-300'
                }`}>
                  {isPendingVerification ? <Clock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-sm font-bold">
                    {isPendingVerification
                      ? 'Agent Verification Pending Admin Review'
                      : 'Account Verification Required Before Listing'}
                  </h2>
                  <p className="text-xs opacity-85 mt-0.5 leading-relaxed">
                    {isPendingVerification
                      ? 'Your ID and EARB credentials are under Super Admin compliance review. Adding units or editing listings remains locked until verified.'
                      : 'Verify your identity and EARB credentials right after account creation. Unverified accounts cannot list or manage properties.'}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {isPendingVerification ? (
                  <button
                    type="button"
                    onClick={() => void handleRefreshKycStatus()}
                    disabled={checkingKycStatus}
                    className="h-11 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingKycStatus ? 'animate-spin' : ''}`} />
                    <span>{checkingKycStatus ? 'Checking...' : 'Check Status'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowVerificationModal(true)}
                    className="h-11 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
                    <span>Complete Verification</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* HERO GREETING CARD */}
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                {isAgentVerified ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16A34A]/12 border border-[#16A34A]/30 text-[#16A34A] dark:text-emerald-300 text-xs font-bold tracking-wide">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Verified Agent</span>
                  </span>
                ) : isPendingVerification ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F59E0B]/12 border border-[#F59E0B]/30 text-amber-800 dark:text-amber-300 text-xs font-bold tracking-wide">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Verification Pending</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DC2626]/12 border border-[#DC2626]/30 text-[#DC2626] dark:text-rose-300 text-xs font-bold tracking-wide">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Unverified Account</span>
                  </span>
                )}
                <span className="text-[11px] text-slate-400 dark:text-[#94A3B8] tabular-nums">
                  #{profile.licenseNumber}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
                Good morning, {profile.firstName}
              </h1>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-[#94A3B8] mt-1 font-medium">
                <span className="text-slate-400 dark:text-[#94A3B8]">Agency:</span>
                <strong className="text-slate-900 dark:text-[#F8FAFC] font-bold">{profile.agencyName}</strong>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>Nairobi Metro Hub</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setActiveTab('leads')}
                className="h-11 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Users className="w-3.5 h-3.5 text-[#14B8A6]" />
                <span>View {leads.length} Leads</span>
              </button>
              <button
                onClick={() => setActiveTab('calendar')}
                className="h-11 px-4 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-900 dark:text-[#F8FAFC] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              >
                <Calendar className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>Today ({schedule.length})</span>
              </button>
            </div>
          </div>

          {/* ========================================================
              EXACT REQUIRED METRICS GRID:
              - Active Listings: 84
              - Vacant Units: 27
              - New Leads: 19
              - Today's Viewings: 8
              - Reservations: 6
              - Conversion Rate: 18%
              - Commission: KSh 84,500
              ======================================================== */}
          {/* METRICS GRID */}
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="text-xs font-bold text-slate-500 dark:text-[#94A3B8] uppercase tracking-widest">
                Performance Metrics
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 tabular-nums">
              
              {/* 1. Active Listings */}
              <div
                onClick={() => {
                  setPropertyFilter('ALL');
                  setActiveTab('properties');
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8]">
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    Active Listings
                  </span>
                  <Building2 className="w-3.5 h-3.5 text-[#14B8A6]" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-1.5">
                  {metrics.activeListings}
                </div>
                <div className="text-[10px] text-slate-400 dark:text-[#94A3B8] font-medium mt-0.5">
                  Across Westlands & Kil.
                </div>
              </div>

              {/* 2. Vacant Units */}
              <div
                onClick={() => {
                  setPropertyFilter('VACANT');
                  setActiveTab('properties');
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#16A34A] dark:text-emerald-400">
                    Vacant Units
                  </span>
                  <Key className="w-3.5 h-3.5 text-[#16A34A]" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-[#16A34A] dark:text-emerald-400 mt-1.5">
                  {metrics.vacantUnits}
                </div>
                <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-medium mt-0.5">
                  Ready for instant tour
                </div>
              </div>

              {/* 3. New Leads */}
              <div
                onClick={() => {
                  setLeadStatusFilter('NEW');
                  setActiveTab('leads');
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                    New Leads
                  </span>
                  <Users className="w-3.5 h-3.5 text-[#14B8A6]" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-[#0F766E] dark:text-[#14B8A6] mt-1.5">
                  {metrics.newLeads}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-[#94A3B8] font-medium mt-0.5">
                  12 uncontacted today
                </div>
              </div>

              {/* 4. Today's Viewings */}
              <div
                onClick={() => setActiveTab('calendar')}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Today's Viewings
                  </span>
                  <Calendar className="w-3.5 h-3.5 text-[#F59E0B]" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-[#F59E0B] mt-1.5">
                  {metrics.todaysViewings}
                </div>
                <div className="text-[10px] text-amber-700 dark:text-amber-300 font-medium mt-0.5">
                  2 completed • 1 now
                </div>
              </div>

              {/* 5. Reservations */}
              <div
                onClick={() => {
                  const el = document.getElementById('section-reservations');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                    Reservations
                  </span>
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-purple-600 dark:text-purple-300 mt-1.5">
                  {metrics.reservations}
                </div>
                <div className="text-[10px] text-purple-600 dark:text-purple-300 font-medium mt-0.5">
                  Escrow locked deposits
                </div>
              </div>

              {/* 6. Conversion Rate */}
              <div className="roomee-glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8]">
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    Conversion Rate
                  </span>
                  <TrendingUp className="w-3.5 h-3.5 text-[#16A34A]" />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-1.5">
                  {metrics.conversionRate}%
                </div>
                <div className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-medium mt-0.5">
                  +4.2% vs industry avg
                </div>
              </div>

              {/* 7. Commission */}
              <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white rounded-2xl p-4 border border-[#14B8A6]/35 shadow-sm col-span-2 sm:col-span-1">
                <div className="flex items-center justify-between text-[#14B8A6]">
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    Commission
                  </span>
                  <DollarSign className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div className="text-lg sm:text-xl font-bold text-amber-300 mt-1.5 truncate">
                  {metrics.commissionFormatted}
                </div>
                <div className="text-[10px] text-[#94A3B8] font-medium mt-0.5">
                  Accrued this cycle
                </div>
              </div>

            </div>
          </div>

          {/* SECTION 1: TODAY'S SCHEDULE */}
          <div className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  Today's Schedule ({schedule.length} Appointments)
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Real-time viewing schedule & client walkthroughs
                </p>
              </div>
              <button
                onClick={() => setActiveTab('calendar')}
                className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>Full Calendar</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {schedule.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    item.status === 'in_progress'
                      ? 'bg-[#F59E0B]/10 border-[#F59E0B]/40'
                      : item.status === 'completed'
                      ? 'roomee-glass-card opacity-75'
                      : 'roomee-glass-card roomee-glass-card-hover'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0B1220] to-[#115E59] text-white border border-[#14B8A6]/30 flex flex-col items-center justify-center shrink-0 tabular-nums">
                      <Clock className="w-4 h-4 text-[#14B8A6]" />
                      <span className="text-[9px] mt-0.5 font-bold">
                        {item.time.split(' ')[0]}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider bg-slate-100/90 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                          {item.type.replace('_', ' ')}
                        </span>
                        {item.status === 'in_progress' && (
                          <span className="text-[10px] font-bold bg-[#F59E0B] text-slate-950 px-2 py-0.5 rounded-full">
                            ● In Progress
                          </span>
                        )}
                        {item.status === 'completed' && (
                          <span className="text-[10px] font-bold bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>Done</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] mt-1 truncate">
                        {item.title} — {item.propertyTitle}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-[#94A3B8] flex items-center gap-1.5 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#14B8A6] shrink-0" />
                        <span className="truncate">{item.address}</span>
                      </p>
                    </div>
                  </div>

                  {/* Client Info & Actions */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-white/10">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={item.clientAvatar}
                        alt={item.clientName}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200/80 dark:border-white/15 shrink-0"
                      />
                      <div className="text-left text-xs min-w-0">
                        <div className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">{item.clientName}</div>
                        <div className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums">{item.clientPhoneMasked}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleOpenChatWithClient(item.clientName)}
                        className="p-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 cursor-pointer"
                        title="Open Secure Roomee Chat"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>

                      {item.status !== 'completed' && (
                        <button
                          onClick={() => handleCompleteAppointment(item.id, item.clientName)}
                          className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          Mark Done
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 2: NEW LEADS */}
          <div className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    New Leads ({leads.length} Inquiries)
                  </h2>
                  <span className="text-[10px] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] px-2.5 py-0.5 rounded-full border border-[#14B8A6]/30">
                    CRM Active
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Prospective tenant inquiries with internal notes & audit history
                </p>
              </div>
              <button
                onClick={() => setActiveTab('leads')}
                className="text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] flex items-center gap-1 cursor-pointer px-3 py-1.5 rounded-xl transition-colors self-start sm:self-auto"
              >
                <span>Open CRM Pipeline</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {leads.slice(0, 4).map((lead) => {
                const isMohammed = lead.clientName.toLowerCase().includes('mohammed');
                return (
                  <div
                    key={lead.id}
                    onClick={() => setSelectedLeadIdForDrawer(lead.id)}
                    className={`p-4 rounded-2xl border transition-colors cursor-pointer space-y-3 relative roomee-glass-card roomee-glass-card-hover ${
                      isMohammed
                        ? 'border-[#14B8A6]/60 ring-2 ring-[#14B8A6]/20'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={lead.avatar}
                          alt={lead.clientName}
                          className="w-11 h-11 rounded-2xl object-cover border border-slate-200/80 dark:border-white/15 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] truncate">{lead.clientName}</h4>
                            {lead.unread && (
                              <span className="w-2 h-2 rounded-full bg-[#14B8A6] shrink-0" />
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums block truncate">
                            {lead.clientPhoneMasked} • {lead.timeAgo}
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider bg-[#0F766E]/15 text-[#0F766E] dark:text-[#14B8A6] border border-[#14B8A6]/30 shrink-0">
                        {lead.stage}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-slate-100/70 dark:bg-[#0B1220]/60 p-3 rounded-xl border border-slate-200/70 dark:border-white/10 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                          Looking for:
                        </span>
                        <strong className="text-slate-900 dark:text-[#F8FAFC] text-xs truncate block">{lead.lookingFor}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                          Budget:
                        </span>
                        <span className="font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums text-xs block">{lead.budgetFormatted}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                          Area:
                        </span>
                        <span className="text-slate-700 dark:text-slate-200 text-xs truncate block">{lead.preferredArea}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#94A3B8] block">
                          Last Activity:
                        </span>
                        <span className="text-[#0F766E] dark:text-[#14B8A6] font-semibold text-xs truncate block">{lead.lastActivity}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-[#94A3B8] px-0.5 tabular-nums flex-wrap gap-1">
                      <span className="flex items-center gap-1 text-purple-700 dark:text-purple-300 font-medium">
                        <Lock className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                        <span>{lead.privateNotes.length} Private Notes (Confidential)</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{lead.activityHistory.length} Activity Logs</span>
                      </span>
                    </div>

                    <div
                      className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-slate-200/70 dark:border-white/10"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleOpenChatWithClient(lead.clientName)}
                        className="py-2 px-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <MessageSquare className="w-3 h-3 text-[#14B8A6]" />
                        <span>Message</span>
                      </button>
                      <button
                        onClick={() => setSchedulingLeadForModal(lead)}
                        className="py-2 px-2 rounded-xl bg-[#F59E0B] hover:bg-amber-600 text-slate-950 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Calendar className="w-3 h-3" />
                        <span>Schedule</span>
                      </button>
                      <button
                        onClick={() => setRecommendingLeadForModal(lead)}
                        className="py-2 px-2 rounded-xl bg-[#115E59] hover:bg-[#0F766E] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Sparkles className="w-3 h-3 text-amber-300" />
                        <span>Recommend</span>
                      </button>
                      <button
                        onClick={() => setNoteLeadForModal(lead)}
                        className="py-2 px-2 rounded-xl roomee-glass-card hover:border-purple-400/50 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <FileText className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                        <span>Add Note</span>
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: PROPERTY PERFORMANCE */}
          <div className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  Property Performance (84 Managed Units)
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Engagement metrics, physical tour requests, and vacancy status
                </p>
              </div>
              <button
                onClick={() => setActiveTab('properties')}
                className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>View Portfolio</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {properties.slice(0, 3).map((prop) => (
                <div
                  key={prop.id}
                  className="roomee-glass-card roomee-glass-card-hover rounded-2xl overflow-hidden flex flex-col"
                >
                  <div className="relative h-32 w-full">
                    <img
                      src={prop.image}
                      alt={prop.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 flex items-center gap-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shadow-xs ${
                        prop.status === 'VACANT'
                          ? 'bg-[#16A34A] text-white'
                          : prop.status === 'RESERVED'
                          ? 'bg-[#F59E0B] text-slate-950'
                          : 'bg-[#0B1220]/85 text-white'
                      }`}>
                        {prop.status}
                      </span>
                    </div>

                    {prop.performanceTag && (
                      <span className="absolute top-2 right-2 text-[10px] font-bold bg-[#0B1220]/85 text-white px-2 py-0.5 rounded-md backdrop-blur-sm border border-white/15">
                        {prop.performanceTag}
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] truncate">
                          {prop.unitNumber} • {prop.neighborhood}
                        </span>
                        <span className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] tabular-nums shrink-0">
                          {prop.rentFormatted}
                        </span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900 dark:text-[#F8FAFC] mt-0.5 truncate">
                        {prop.title}
                      </h4>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200/70 dark:border-white/10 text-center tabular-nums">
                      <div className="bg-slate-100/70 dark:bg-white/5 p-1.5 rounded-lg">
                        <span className="text-[9px] text-slate-400 dark:text-[#94A3B8] block uppercase">Views</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{prop.viewsCount}</span>
                      </div>
                      <div className="bg-slate-100/70 dark:bg-white/5 p-1.5 rounded-lg">
                        <span className="text-[9px] text-slate-400 dark:text-[#94A3B8] block uppercase">Tours</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{prop.viewingRequestsCount}</span>
                      </div>
                      <div className="bg-slate-100/70 dark:bg-white/5 p-1.5 rounded-lg">
                        <span className="text-[9px] text-slate-400 dark:text-[#94A3B8] block uppercase">Inquiries</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{prop.inquiriesCount}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!isAgentVerified) {
                          setShowVerificationModal(true);
                          return;
                        }
                        setPreselectedPromoteListingId(prop.id);
                        setShowPromoteModal(true);
                      }}
                      className="w-full py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>Promote Listing</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 4: RECENT RESERVATIONS */}
          <div id="section-reservations" className="roomee-glass-panel rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  Recent Reservations ({reservations.length} Units)
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Escrow-guaranteed unit exclusivity & commission ledger
                </p>
              </div>
              <div className="text-right tabular-nums">
                <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] uppercase block">Total Commission</span>
                <span className="text-sm font-bold text-[#F59E0B]">{metrics.commissionFormatted}</span>
              </div>
            </div>

            <div className="divide-y divide-slate-200/70 dark:divide-white/10 rounded-2xl overflow-hidden roomee-glass-card">
              {reservations.map((res) => (
                <div key={res.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/60 dark:hover:bg-white/5 transition-colors">
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={res.tenantAvatar}
                      alt={res.tenantName}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200/80 dark:border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] truncate">{res.tenantName}</h4>
                        <span className="text-[10px] tabular-nums bg-purple-500/12 text-purple-700 dark:text-purple-300 border border-purple-500/25 px-1.5 py-0.5 rounded font-bold">
                          {res.reservationCode}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {res.unitTitle} ({res.unitNumber})
                      </p>
                      <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums">
                        {res.date} • {res.propertyAddress}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 text-left sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-white/10 tabular-nums">
                    <div>
                      <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] uppercase block">Holding Deposit</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">{res.depositFormatted}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 uppercase block">Agency Comm.</span>
                      <span className="text-xs font-bold text-[#16A34A] dark:text-emerald-400">+{res.commissionFormatted}</span>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase bg-[#16A34A]/12 text-[#16A34A] dark:text-emerald-300 border border-[#16A34A]/25">
                      {res.status.replace(/_/g, ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => openPaymentVerifyModal(res.reservationCode || res.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>Verify</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* ========================================================
          2. PROPERTIES TAB (Agent Portfolio Management)
          Filters: All, Vacant, Occupied, Reserved, Pending Verification, Needs Attention
          Group by: Landlord, Building, Location
          Strict authorization boundary enforced.
          ======================================================== */}
      {activeTab === 'properties' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto">
          <AgentPortfolioManagement
            isAgentVerified={isAgentVerified}
            onRequireVerification={() => {
              if (isPendingVerification) {
                showToast('Verification pending Super Admin approval. Listings remain locked.');
              } else {
                setShowVerificationModal(true);
              }
            }}
            onOpenChat={handleOpenChatWithClient}
            onPromoteBuilding={(building) => {
              setPreselectedPromoteListingId(building.id);
              setShowPromoteModal(true);
            }}
            onToast={showToast}
          />
        </div>
      )}

      {/* ========================================================
          PAID LISTING PROMOTIONS TAB
          ======================================================== */}
      {activeTab === 'promotions' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto">
          <PromotionsDashboardView
            portalRoleLabel="Authorized Agent"
            localListings={agentPromotableListings}
            onToast={showToast}
          />
        </div>
      )}

      {/* ========================================================
          3. LEADS TAB (8-Stage CRM Pipeline & Kanban Board)
          ======================================================== */}
      {activeTab === 'leads' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto">
          <AgentLeadCrmView
            onOpenChat={handleOpenChatWithClient}
            onToast={showToast}
          />
        </div>
      )}

      {/* ========================================================
          4. CALENDAR TAB VIEW (8 Today's Viewings & Schedule)
          ======================================================== */}
      {activeTab === 'calendar' && (
        <div className="p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-4">
          <div className="roomee-glass-panel rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                Viewing Schedule & Field Calendar
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                {schedule.length} Viewings & Handover appointments scheduled today
              </p>
            </div>

            <span className="text-xs font-bold bg-[#F59E0B]/12 text-amber-800 dark:text-amber-300 px-3 py-1 rounded-full border border-[#F59E0B]/30">
              Today • Nairobi Time
            </span>
          </div>

          <div className="space-y-3">
            {schedule.map((item) => (
              <div
                key={item.id}
                className="roomee-glass-card roomee-glass-card-hover rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0B1220] to-[#115E59] text-white border border-[#14B8A6]/30 flex flex-col items-center justify-center shrink-0 tabular-nums">
                    <span className="text-xs font-bold text-[#14B8A6]">{item.time.split(' ')[0]}</span>
                    <span className="text-[9px] text-[#94A3B8]">{item.time.split(' ')[1]}</span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">{item.title}</h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase bg-slate-100/90 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                        {item.type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{item.propertyTitle} ({item.unitNumber})</p>
                    <p className="text-[11px] text-slate-400 dark:text-[#94A3B8] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-[#14B8A6] shrink-0" />
                      <span className="truncate">{item.address}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/70 dark:border-white/10">
                  <div className="text-left text-xs">
                    <div className="font-bold text-slate-900 dark:text-[#F8FAFC]">{item.clientName}</div>
                    <div className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums">{item.clientPhoneMasked}</div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenChatWithClient(item.clientName)}
                      className="p-2 rounded-xl roomee-glass-card roomee-glass-card-hover text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    {item.status !== 'completed' ? (
                      <button
                        onClick={() => handleCompleteAppointment(item.id, item.clientName)}
                        className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer"
                      >
                        Complete
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-[#16A34A] dark:text-emerald-400 flex items-center gap-1">
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>Completed</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. MORE TAB */}
      {activeTab === 'more' && (
        <div className="p-4 sm:p-6 max-w-4xl w-full mx-auto space-y-4">
          <div className="roomee-glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-4">
              <img
                src={profile.avatar}
                alt={profile.name}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#14B8A6] shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] truncate">{profile.name}</h2>
                  {isAgentVerified ? (
                    <span className="text-[10px] font-bold bg-[#16A34A]/12 text-[#16A34A] dark:text-emerald-300 px-2 py-0.5 rounded-full border border-[#16A34A]/30 flex items-center gap-1">
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold bg-[#F59E0B]/12 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full border border-[#F59E0B]/30 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>{isPendingVerification ? 'Pending Review' : 'Unverified'}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{profile.title} • {profile.agencyName}</p>
                <p className="text-[11px] text-slate-400 dark:text-[#94A3B8] tabular-nums mt-0.5">License: {profile.licenseNumber} • Member since {profile.memberSince}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-200/70 dark:border-white/10 text-xs text-center tabular-nums">
              <div className="roomee-glass-card p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block uppercase">Client Rating</span>
                <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{profile.rating} ★ ({profile.reviewCount})</span>
              </div>
              <div className="roomee-glass-card p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block uppercase">Conversion</span>
                <span className="text-sm font-bold text-[#16A34A] dark:text-emerald-400">{metrics.conversionRate}%</span>
              </div>
              <div className="roomee-glass-card p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block uppercase">Cycle Comm.</span>
                <span className="text-sm font-bold text-[#F59E0B]">{metrics.commissionFormatted}</span>
              </div>
              <div className="roomee-glass-card p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block uppercase">Listings</span>
                <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{metrics.activeListings} Active</span>
              </div>
            </div>
          </div>

          <EmailVerificationStatusCard
            sessionUser={sessionUser}
            email={sessionUser?.email || profile.email}
            portalRole="AGENT"
          />

          <div className="roomee-glass-panel rounded-3xl p-5 space-y-2.5 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-[#F8FAFC] mb-2">Agency Tools & Settings</h3>
            
            <button
              onClick={() => {
                AgentDb.resetToDefaults();
                showToast('Reset to default agent demo data');
              }}
              className="w-full p-3 rounded-xl roomee-glass-card roomee-glass-card-hover flex items-center justify-between text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[#14B8A6]" />
                <span>Reset Agent Metrics & Leads</span>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] tabular-nums">Default 84/27/19</span>
            </button>

            <button
              onClick={onLogout}
              className="w-full p-3 rounded-xl bg-[#DC2626]/10 hover:bg-[#DC2626]/15 border border-[#DC2626]/25 flex items-center justify-between text-[#DC2626] dark:text-rose-300 font-bold cursor-pointer transition-colors"
            >
              <span>Log Out of Agent Portal</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM NAVIGATION */}
      <nav className="fixed bottom-0 left-0 right-0 roomee-glass-nav border-t px-1.5 sm:px-4 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-40 shadow-lg grid grid-cols-6 gap-0.5 max-w-5xl mx-auto">
        
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer ${
            activeTab === 'dashboard'
              ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
          }`}
        >
          <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[10px] truncate max-w-full">Dashboard</span>
        </button>

        <button
          onClick={() => setActiveTab('properties')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer relative ${
            activeTab === 'properties'
              ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
          }`}
        >
          <Building2 className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[10px] truncate max-w-full">Properties</span>
          <span className="absolute top-0.5 right-1 sm:right-3 text-[8px] bg-[#0F766E] text-white px-1 rounded-full font-bold tabular-nums">
            {metrics.activeListings}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('promotions')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer relative ${
            activeTab === 'promotions'
              ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
          }`}
        >
          <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[10px] truncate max-w-full">Promote</span>
        </button>

        <button
          onClick={() => setActiveTab('leads')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer relative ${
            activeTab === 'leads'
              ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
          }`}
        >
          <Users className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[10px] truncate max-w-full">Leads</span>
          {leads.length > 0 && (
            <span className="absolute top-1.5 right-2 sm:right-4 w-2 h-2 rounded-full bg-[#14B8A6]" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('calendar')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer relative ${
            activeTab === 'calendar'
              ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
          }`}
        >
          <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[10px] truncate max-w-full">Calendar</span>
          <span className="absolute top-0.5 right-1 sm:right-3 text-[8px] bg-[#F59E0B] text-slate-950 px-1 rounded-full font-bold tabular-nums">
            {schedule.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('more')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl transition-colors cursor-pointer ${
            activeTab === 'more'
              ? 'text-[#0F766E] dark:text-[#14B8A6] font-bold bg-[#0F766E]/10 dark:bg-[#14B8A6]/15'
              : 'text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
          }`}
        >
          <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-[10px] truncate max-w-full">More</span>
        </button>

      </nav>

      {/* Secure Messaging Modal for Agent Client Communication */}
      {showMessagingModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-fade-in">
          <div className="w-full max-w-4xl h-[90vh] roomee-glass-modal rounded-3xl overflow-hidden flex flex-col">
            <SecureMessagingView
              initialConversationId={activeConversationId}
              targetName={selectedChatClientName}
              isEmbedded={true}
              onClose={() => setShowMessagingModal(false)}
            />
          </div>
        </div>
      )}

      {/* Notifications Drawer */}
      {showNotifications && (
        <NotificationsDrawer
          onClose={() => setShowNotifications(false)}
          onOpenProperty={() => {
            setShowNotifications(false);
            setActiveTab('properties');
          }}
          onOpenViewing={() => {
            setShowNotifications(false);
            setActiveTab('calendar');
          }}
          onOpenReservation={() => {
            setShowNotifications(false);
            setActiveTab('dashboard');
          }}
          onOpenChat={() => {
            setShowNotifications(false);
            setShowMessagingModal(true);
          }}
        />
      )}

      {/* Full Lead CRM Drawer */}
      {selectedLeadIdForDrawer && (
        <LeadDetailDrawer
          leadId={selectedLeadIdForDrawer}
          onClose={() => setSelectedLeadIdForDrawer(null)}
          onOpenChat={handleOpenChatWithClient}
          onToast={showToast}
        />
      )}

      {/* Schedule Viewing Modal */}
      {schedulingLeadForModal && (
        <ScheduleViewingModal
          lead={schedulingLeadForModal}
          onClose={() => setSchedulingLeadForModal(null)}
          onSuccess={(propTitle, date, time) => {
            showToast(`Viewing booked for ${schedulingLeadForModal.clientName} on ${date} at ${time}`);
          }}
        />
      )}

      {/* Recommend Property Modal */}
      {recommendingLeadForModal && (
        <RecommendPropertyModal
          lead={recommendingLeadForModal}
          onClose={() => setRecommendingLeadForModal(null)}
          onSuccess={(propTitle) => {
            showToast(`Recommended ${propTitle} to ${recommendingLeadForModal.clientName}`);
          }}
        />
      )}

      {/* Private Internal Note Quick Modal */}
      {noteLeadForModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in font-sans">
          <div className="w-full max-w-md roomee-glass-modal rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/25 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">Add Internal Note</h3>
                  <p className="text-[11px] text-slate-400 dark:text-[#94A3B8]">For {noteLeadForModal.clientName}</p>
                </div>
              </div>
              <button
                onClick={() => setNoteLeadForModal(null)}
                className="w-7 h-7 rounded-full roomee-glass-card flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/25 text-xs text-purple-900 dark:text-purple-200 flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
              <p className="text-[11px] leading-tight">
                <strong>Confidential internal agency note:</strong> This note is private to Sarah and agency staff. It is never exposed to {noteLeadForModal.clientName} or shown on tenant viewports.
              </p>
            </div>

            <form onSubmit={handleSaveInlineNote} className="space-y-3">
              <textarea
                value={quickNoteText}
                onChange={(e) => setQuickNoteText(e.target.value)}
                placeholder="Enter private observations, budget flexibility, employer verification notes..."
                rows={4}
                className="roomee-glass-input w-full p-3 text-xs rounded-2xl resize-none"
                autoFocus
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNoteLeadForModal(null)}
                  className="px-3.5 py-2 rounded-xl roomee-glass-card text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!quickNoteText.trim()}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Lock className="w-3 h-3" />
                  <span>Save Private Note</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Agent Account & EARB Verification Modal */}
      {showVerificationModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1220]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in font-sans"
          onClick={() => setShowVerificationModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[92vh] overflow-y-auto no-scrollbar roomee-glass-modal rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] p-5 text-white flex items-center justify-between sticky top-0 z-10 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#14B8A6]/20 border border-[#14B8A6]/40 text-[#14B8A6] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#14B8A6]">
                    Account Verification Required
                  </span>
                  <h3 className="text-base font-bold text-[#F8FAFC]">
                    Verify Your Agent & EARB Account
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVerificationModal(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitAgentKyc(e)} className="p-5 sm:p-6 space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 text-[11px] leading-relaxed">
                Unverified agent accounts cannot add units or manage listings. Submit your identity and EARB credentials now for compliance approval.
              </div>

              {kycError && (
                <div className="p-3 rounded-2xl bg-[#DC2626]/12 border border-[#DC2626]/30 text-[#DC2626] dark:text-rose-300 text-[11px] font-semibold">
                  {kycError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                    Agency / Practice Name
                  </label>
                  <input
                    type="text"
                    value={kycAgencyName}
                    onChange={(e) => setKycAgencyName(e.target.value)}
                    placeholder="e.g. Nairobi Metro Realty"
                    className="roomee-glass-input w-full h-11 px-3 rounded-xl font-semibold"
                  />
                </div>
                {earbRule ? (
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      EARB License No. {earbRule.required ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="text"
                      value={kycEarbLicense}
                      onChange={(e) => setKycEarbLicense(e.target.value)}
                      placeholder="e.g. EARB/2026/0942"
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold tabular-nums"
                      required={earbRule.required && earbRule.requiresReferenceNumber}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      Operating County
                    </label>
                    <select
                      value={kycCounty}
                      onChange={(e) => setKycCounty(e.target.value)}
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold"
                    >
                      {KENYA_COUNTIES.map((county) => (
                        <option key={county.code} value={county.name}>
                          {county.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {govIdRule && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      ID Document Type
                    </label>
                    <select
                      value={kycIdType}
                      onChange={(e) => setKycIdType(e.target.value as 'NATIONAL_ID' | 'PASSPORT')}
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold"
                    >
                      <option value="NATIONAL_ID">National ID</option>
                      <option value="PASSPORT">Passport</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      ID / Passport Number {govIdRule.required ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="text"
                      value={kycIdNumber}
                      onChange={(e) => setKycIdNumber(e.target.value)}
                      placeholder="e.g. 29481022"
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold tabular-nums"
                      required={govIdRule.required && govIdRule.requiresReferenceNumber}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                    Operating County (All 47 Counties)
                  </label>
                  <select
                    value={kycCounty}
                    onChange={(e) => setKycCounty(e.target.value)}
                    className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold"
                  >
                    {KENYA_COUNTIES.map((county) => (
                      <option key={county.code} value={county.name}>
                        {county.name}
                      </option>
                    ))}
                  </select>
                </div>
                {kraRule && (
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      KRA PIN {kraRule.required ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="text"
                      value={kycKraPin}
                      onChange={(e) => setKycKraPin(e.target.value.toUpperCase())}
                      placeholder="e.g. A012345678Z"
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold tabular-nums"
                      required={kraRule.required}
                    />
                  </div>
                )}
              </div>

              {payoutRule && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      Commission Payout Channel {payoutRule.required ? '*' : '(Optional)'}
                    </label>
                    <select
                      value={kycPayoutChannel}
                      onChange={(e) =>
                        setKycPayoutChannel(e.target.value as 'MPESA_PAYBILL' | 'MPESA_TILL' | 'BANK_TRANSFER' | 'NONE')
                      }
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold"
                    >
                      <option value="MPESA_TILL">M-Pesa Till</option>
                      <option value="MPESA_PAYBILL">M-Pesa Paybill</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      {!payoutRule.required && <option value="NONE">Set up later</option>}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block mb-1">
                      Payout Account / Till {payoutRule.required ? '*' : '(Optional)'}
                    </label>
                    <input
                      type="text"
                      value={kycPayoutAccount}
                      onChange={(e) => setKycPayoutAccount(e.target.value)}
                      placeholder="Till / Account Number"
                      className="roomee-glass-input w-full h-11 px-3 rounded-xl font-bold tabular-nums"
                      required={payoutRule.required}
                    />
                  </div>
                </div>
              )}

              {(govIdRule?.requiresFileUpload || earbRule?.requiresFileUpload) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {govIdRule && govIdRule.requiresFileUpload && (
                    <label className="p-3 rounded-2xl border border-dashed border-slate-300 dark:border-white/20 hover:border-[#14B8A6] roomee-glass-card cursor-pointer block space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                        Upload Government ID {govIdRule.required ? '*' : '(Optional)'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] block truncate">
                        {kycIdDocName || 'Select image or PDF...'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => handleKycDocSelected(e, setKycIdDocName)}
                      />
                    </label>
                  )}

                  {earbRule && earbRule.requiresFileUpload && (
                    <label className="p-3 rounded-2xl border border-dashed border-slate-300 dark:border-white/20 hover:border-[#14B8A6] roomee-glass-card cursor-pointer block space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                        Upload EARB Certificate {earbRule.required ? '*' : '(Optional)'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] block truncate">
                        {kycEarbDocName || 'Select certificate PDF/image...'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => handleKycDocSelected(e, setKycEarbDocName)}
                      />
                    </label>
                  )}
                </div>
              )}

              {extraAgentDocs.length > 0 && (
                <div className="space-y-3 pt-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                    Additional Super Admin Document Rules
                  </div>
                  {extraAgentDocs.map((doc) => {
                    const entry = customDocValues[doc.id] || { referenceNumber: '', fileName: '' };
                    return (
                      <div
                        key={doc.id}
                        className="p-3 rounded-2xl roomee-glass-card space-y-2"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                          {doc.label}{' '}
                          <span className={doc.required ? 'text-[#DC2626] dark:text-rose-400' : 'text-slate-400 font-normal'}>
                            ({doc.required ? 'Required' : 'Optional'})
                          </span>
                        </div>
                        {doc.description && (
                          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{doc.description}</p>
                        )}
                        {doc.requiresReferenceNumber && (
                          <input
                            type="text"
                            value={entry.referenceNumber}
                            onChange={(e) =>
                              setCustomDocValues((prev) => ({
                                ...prev,
                                [doc.id]: {
                                  referenceNumber: e.target.value,
                                  fileName: prev[doc.id]?.fileName || '',
                                },
                              }))
                            }
                            placeholder={`Reference / Serial No. for ${doc.label}`}
                            className="roomee-glass-input w-full h-10 px-3 rounded-xl font-bold text-xs tabular-nums"
                            required={doc.required}
                          />
                        )}
                        {doc.requiresFileUpload && doc.acceptedFormats !== 'REFERENCE_ONLY' && (
                          <label className="p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 roomee-glass-card cursor-pointer flex items-center justify-between text-xs text-slate-700 dark:text-slate-200">
                            <span className="truncate">{entry.fileName || 'Attach document...'}</span>
                            <span className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                              {entry.fileName ? 'Change' : 'Upload'}
                            </span>
                            <input
                              type="file"
                              accept={doc.acceptedFormats === 'IMAGE_ONLY' ? 'image/*' : doc.acceptedFormats === 'PDF_ONLY' ? '.pdf' : 'image/*,.pdf'}
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setCustomDocValues((prev) => ({
                                    ...prev,
                                    [doc.id]: {
                                      referenceNumber: prev[doc.id]?.referenceNumber || '',
                                      fileName: file.name,
                                    },
                                  }));
                                }
                              }}
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/70 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowVerificationModal(false)}
                  className="h-11 px-4 rounded-xl roomee-glass-card text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Remind Me Later
                </button>
                <button
                  type="submit"
                  disabled={kycSubmitting}
                  className="h-11 px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
                  <span>{kycSubmitting ? 'Submitting...' : 'Submit Verification'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promote Listing Checkout Modal */}
      <PromotionCheckoutModal
        isOpen={showPromoteModal}
        onClose={() => {
          setShowPromoteModal(false);
          setPreselectedPromoteListingId(undefined);
        }}
        preselectedListingId={preselectedPromoteListingId}
        localListings={agentPromotableListings}
        onToast={showToast}
      />

      {/* Floating Action Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#0B1220]/95 backdrop-blur-md text-[#F8FAFC] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-xl border border-[#14B8A6]/40 flex items-center gap-2 max-w-[92vw]">
          <Sparkles className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

    </div>
  );
};
