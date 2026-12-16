import React, { useState, useEffect } from 'react';
import {
  AdminSidebarSection,
  UserSubcategory,
  PropertySubcategory,
  ViewingSubcategory,
  PaymentSubcategory,
  SafetySubcategory,
  AdminControlCenterStore,
  AdminKPIs
} from '../../data/adminControlCenterDb.ts';
import { AdminSidebar } from './AdminSidebar.tsx';
import { AdminHeader } from './AdminHeader.tsx';
import { AdminOverviewView } from './AdminOverviewView.tsx';
import { AdminDashboardAnalyticsSection } from './AdminDashboardAnalyticsSection.tsx';
import { AdminUsersView } from './AdminUsersView.tsx';
import { AdminPropertiesView } from './AdminPropertiesView.tsx';
import { AdminViewingsView } from './AdminViewingsView.tsx';
import { AdminReservationsView } from './AdminReservationsView.tsx';
import { AdminPaymentsView } from './AdminPaymentsView.tsx';
import { AdminSafetyView } from './AdminSafetyView.tsx';
import { AdminReviewsModerationView } from './AdminReviewsModerationView.tsx';
import { AdminLiveMarketplaceView } from './AdminLiveMarketplaceView.tsx';
import { AdminMarketplaceAnalyticsView } from './AdminMarketplaceAnalyticsView.tsx';
import { AdminSaaSSubscriptionsView } from './AdminSaaSSubscriptionsView.tsx';
import { AdminRBACAuditView } from './AdminRBACAuditView.tsx';
import { AdminDatabaseAuditView } from './AdminDatabaseAuditView.tsx';
import {
  AdminMarketplaceView,
  AdminNotificationsView,
  AdminSupportView,
  AdminAuditLogsView
} from './AdminMiscViews.tsx';
import { AdminCmsView } from './AdminCmsView.tsx';
import { AdminFinanceView } from './finance/AdminFinanceView.tsx';
import { PaymentGatewaysConfig } from './settings/PaymentGatewaysConfig.tsx';
import { SuperAdminSettingsView } from './settings/SuperAdminSettingsView.tsx';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import { SafetyIncidentsDb } from '../../data/safetyIncidentsDb.ts';
import { RiskSignalsEngine } from '../../data/riskSignalsDb.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { VerificationCenterStore } from '../../data/verificationCenterDb.ts';
import { FraudRiskStore } from '../../data/fraudRiskCenterDb.ts';
import { DuplicateListingStore } from '../../data/duplicateListingEngine.ts';
import { SafetyCaseStore } from '../../data/safetyCaseManagementDb.ts';
import { SaaSSubscriptionStore } from '../../data/saasSubscriptionDb.ts';
import { AdminPromotionsManagementView } from './AdminPromotionsManagementView.tsx';
import { AdminEmailTemplatesView } from './AdminEmailTemplatesView.tsx';
import { AdminKycVerificationPortalView } from './AdminKycVerificationPortalView.tsx';
import { AdminKycPolicyView } from './AdminKycPolicyView.tsx';
import { AuthSessionUser } from '../../services/authClient.ts';

interface AdminDashboardProps {
  onLogout: () => void;
  initialSection?: AdminSidebarSection;
  adminUser?: AuthSessionUser | null;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onLogout,
  initialSection = 'overview',
  adminUser,
}) => {
  // Navigation state
  const [currentSection, setCurrentSection] = useState<AdminSidebarSection>(initialSection);
  const [userSubcat, setUserSubcat] = useState<UserSubcategory>('hunters');
  const [propertySubcat, setPropertySubcat] = useState<PropertySubcategory>('units');
  const [viewingSubcat, setViewingSubcat] = useState<ViewingSubcategory>('instant_requests');
  const [paymentSubcat, setPaymentSubcat] = useState<PaymentSubcategory>('transactions');
  const [safetySubcat, setSafetySubcat] = useState<SafetySubcategory>('user_reports');

  useEffect(() => {
    setCurrentSection(initialSection);
  }, [initialSection]);

  // Search & Mobile Drawer
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [emergencyOverride, setEmergencyOverride] = useState(false);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  // Dynamic reactive data
  const [kpis, setKpis] = useState<AdminKPIs>(() => AdminControlCenterStore.getKPIs());
  const [users, setUsers] = useState(() => AdminControlCenterStore.getUsers());
  const [units, setUnits] = useState(() => AdminControlCenterStore.getUnits());
  const [instantRequests, setInstantRequests] = useState(() => AdminControlCenterStore.getInstantRequests());
  const [disputes, setDisputes] = useState(() => AdminControlCenterStore.getDisputes());
  const [transactions, setTransactions] = useState(() => AdminControlCenterStore.getTransactions());
  const [refunds, setRefunds] = useState(() => AdminControlCenterStore.getRefunds());
  const [payoutBatches, setPayoutBatches] = useState(() => AdminControlCenterStore.getPayoutBatches());

  const [reportedReviewsCount, setReportedReviewsCount] = useState<number>(() =>
    ReviewsDb.getAllReviews(true).filter((r) => r.status === 'REPORTED').length
  );

  const showAdminToast = (msg: string) => {
    setAdminToast(msg);
    setTimeout(() => setAdminToast(null), 3000);
  };

  // Sync with reactive databases
  useEffect(() => {
    const unsubStore = AdminControlCenterStore.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
      setUsers(AdminControlCenterStore.getUsers());
      setUnits(AdminControlCenterStore.getUnits());
      setInstantRequests(AdminControlCenterStore.getInstantRequests());
      setDisputes(AdminControlCenterStore.getDisputes());
      setTransactions(AdminControlCenterStore.getTransactions());
      setRefunds(AdminControlCenterStore.getRefunds());
      setPayoutBatches(AdminControlCenterStore.getPayoutBatches());
    });

    const unsubReviews = ReviewsDb.subscribe(() => {
      setReportedReviewsCount(
        ReviewsDb.getAllReviews(true).filter((r) => r.status === 'REPORTED').length
      );
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubSafety = SafetyIncidentsDb.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubRisk = RiskSignalsEngine.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubLandlord = LandlordDb.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubVerif = VerificationCenterStore.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubFraud = FraudRiskStore.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubDup = DuplicateListingStore.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubSafetyCase = SafetyCaseStore.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    const unsubSaaS = SaaSSubscriptionStore.subscribe(() => {
      setKpis(AdminControlCenterStore.getKPIs());
    });

    return () => {
      unsubStore();
      unsubReviews();
      unsubSafety();
      unsubRisk();
      unsubLandlord();
      unsubVerif();
      unsubFraud();
      unsubDup();
      unsubSafetyCase();
      unsubSaaS();
    };
  }, []);

  const handleNavigate = (section: AdminSidebarSection, subcat?: string) => {
    setCurrentSection(section);
    if (subcat) {
      if (section === 'users') setUserSubcat(subcat as UserSubcategory);
      if (section === 'properties') setPropertySubcat(subcat as PropertySubcategory);
      if (section === 'viewings') setViewingSubcat(subcat as ViewingSubcategory);
      if (section === 'payments') setPaymentSubcat(subcat as PaymentSubcategory);
      if (section === 'safety') setSafetySubcat(subcat as SafetySubcategory);
    }
  };

  // Construct breadcrumbs
  const breadcrumbs = [
    currentSection.charAt(0).toUpperCase() + currentSection.slice(1).replace(/_/g, ' '),
  ];
  if (currentSection === 'users') breadcrumbs.push(userSubcat.toUpperCase());
  if (currentSection === 'properties') breadcrumbs.push(propertySubcat.toUpperCase());
  if (currentSection === 'viewings') breadcrumbs.push(viewingSubcat.replace(/_/g, ' ').toUpperCase());
  if (currentSection === 'payments') breadcrumbs.push(paymentSubcat.toUpperCase());
  if (currentSection === 'safety') breadcrumbs.push(safetySubcat.replace(/_/g, ' ').toUpperCase());

  return (
    <div className="roomee-ambient-canvas flex h-screen w-full text-[#0F172A] dark:text-[#F8FAFC] overflow-hidden font-sans transition-colors duration-200">
      {/* 1. Desktop-First Sidebar */}
      <AdminSidebar
        currentSection={currentSection}
        onSelectSection={(sec) => setCurrentSection(sec)}
        userSubcat={userSubcat}
        onSelectUserSubcat={setUserSubcat}
        propertySubcat={propertySubcat}
        onSelectPropertySubcat={setPropertySubcat}
        viewingSubcat={viewingSubcat}
        onSelectViewingSubcat={setViewingSubcat}
        paymentSubcat={paymentSubcat}
        onSelectPaymentSubcat={setPaymentSubcat}
        safetySubcat={safetySubcat}
        onSelectSafetySubcat={setSafetySubcat}
        openSafetyCount={kpis.openSafetyCases}
        pendingVerificationCount={VerificationCenterStore.getAllPendingCount()}
        reportedReviewsCount={reportedReviewsCount}
        openDisputesCount={disputes.filter((d) => d.status === 'OPEN').length}
        isOpenOnMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onLogout={onLogout}
        adminUser={adminUser}
      />

      {/* 2. Main Workstation Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header */}
        <AdminHeader
          breadcrumbs={breadcrumbs}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          emergencyOverride={emergencyOverride}
          onToggleEmergencyOverride={() => {
            const next = !emergencyOverride;
            setEmergencyOverride(next);
            showAdminToast(next ? 'Master Smart Lock Bypass ACTIVATED' : 'Master Lock Standby');
          }}
          onRefresh={() => {
            setKpis(AdminControlCenterStore.getKPIs());
            showAdminToast('Dashboard state refreshed from all nodes');
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          adminUser={adminUser}
        />

        {/* Viewport Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar">
          {/* Section 1: Overview (Main Dashboard with 11 KPIs & Recharts Analytics) */}
          {currentSection === 'overview' && (
            <AdminOverviewView
              kpis={kpis}
              onNavigate={handleNavigate}
              onResolveAlert={() => {}}
              activeDispatches={instantRequests}
              analyticsSection={
                <AdminDashboardAnalyticsSection
                  kpis={kpis}
                  units={units}
                  onNavigate={handleNavigate}
                />
              }
            />
          )}

          {/* Section 2: LIVE MARKETPLACE */}
          {currentSection === 'marketplace' && (
            <AdminLiveMarketplaceView onToast={showAdminToast} />
          )}

          {/* Section 2B: SUPER ADMIN KYC VERIFICATION PORTAL */}
          {currentSection === 'kyc_verification' && (
            <AdminKycVerificationPortalView adminUser={adminUser} onToast={showAdminToast} />
          )}

          {/* Section 2C: SUPER ADMIN PORTAL KYC & REQUIRED DOCUMENTS POLICY */}
          {currentSection === 'kyc_policy' && (
            <AdminKycPolicyView adminUser={adminUser} onToast={showAdminToast} />
          )}

          {/* Section 3: Users (Hunters, Landlords, Hosts, Agents, Agencies) */}
          {currentSection === 'users' && (
            <AdminUsersView
              currentSubcat={userSubcat}
              onSelectSubcat={setUserSubcat}
              users={users}
              onToast={showAdminToast}
            />
          )}

          {/* Section 4: Properties (Units, Vacancies, Verification) */}
          {currentSection === 'properties' && (
            <AdminPropertiesView
              currentSubcat={propertySubcat}
              onSelectSubcat={setPropertySubcat}
              units={units}
              onToast={showAdminToast}
            />
          )}

          {/* Section 5: Viewings (Instant Requests, Scheduled Viewings, Disputes) */}
          {currentSection === 'viewings' && (
            <AdminViewingsView
              currentSubcat={viewingSubcat}
              onSelectSubcat={setViewingSubcat}
              instantRequests={instantRequests}
              disputes={disputes}
              emergencyOverride={emergencyOverride}
              onToggleEmergencyOverride={() => setEmergencyOverride(!emergencyOverride)}
              onToast={showAdminToast}
            />
          )}

          {/* Section 6: Reservations */}
          {currentSection === 'reservations' && (
            <AdminReservationsView onToast={showAdminToast} />
          )}

          {/* Section 7: Payments (Transactions, Refunds, Payouts) */}
          {currentSection === 'payments' && (
            <AdminPaymentsView
              currentSubcat={paymentSubcat}
              onSelectSubcat={setPaymentSubcat}
              transactions={transactions}
              refunds={refunds}
              payoutBatches={payoutBatches}
              onToast={showAdminToast}
            />
          )}

          {/* Section 7B: Enterprise Finance Administration & Recharts Analytics */}
          {currentSection === 'finance' && (
            <AdminFinanceView
              kpis={kpis}
              units={units}
              onNavigate={handleNavigate}
              onToast={showAdminToast}
            />
          )}

          {/* Section 8: Safety (Fraud Reports, User Reports, Risk Signals) */}
          {currentSection === 'safety' && (
            <AdminSafetyView
              currentSubcat={safetySubcat}
              onSelectSubcat={setSafetySubcat}
              onToast={showAdminToast}
            />
          )}

          {/* Section 9: Reviews */}
          {currentSection === 'reviews' && (
            <AdminReviewsModerationView onToast={showAdminToast} />
          )}

          {/* Section 9B: Featured Listings & Promotions Administration */}
          {currentSection === 'promotions' && (
            <AdminPromotionsManagementView />
          )}

          {/* Section 10: SaaS Subscriptions System */}
          {currentSection === 'subscriptions' && (
            <AdminSaaSSubscriptionsView onToast={showAdminToast} />
          )}

          {/* Section 11: Notifications */}
          {currentSection === 'notifications' && (
            <AdminNotificationsView onToast={showAdminToast} />
          )}

          {/* Section 12: Marketplace Analytics */}
          {currentSection === 'analytics' && (
            <AdminMarketplaceAnalyticsView onToast={showAdminToast} />
          )}

          {/* Section 13: CMS */}
          {currentSection === 'cms' && (
            <AdminCmsView onToast={showAdminToast} />
          )}

          {/* Section 14: Support */}
          {currentSection === 'support' && (
            <AdminSupportView onToast={showAdminToast} />
          )}

          {/* Section 15: Audit Logs */}
          {currentSection === 'audit_logs' && (
            <AdminAuditLogsView onToast={showAdminToast} adminUser={adminUser} />
          )}

          {/* Section 16: Super Admin Platform & Brand Settings Hub */}
          {currentSection === 'system_settings' && (
            <SuperAdminSettingsView
              adminUser={adminUser}
              onToast={showAdminToast}
              onOpenEmailTemplates={() => setCurrentSection('email_templates')}
              onOpenPaymentGateways={() => setCurrentSection('payment_gateways')}
              onOpenKycPolicy={() => setCurrentSection('kyc_policy')}
            />
          )}

          {/* Section 16B: Centralized Email Template Manager (Super Admin) */}
          {currentSection === 'email_templates' && (
            <AdminEmailTemplatesView adminUser={adminUser} onToast={showAdminToast} />
          )}

          {/* Section 16C: Payment Gateways Settings */}
          {currentSection === 'payment_gateways' && (
            <PaymentGatewaysConfig onToast={showAdminToast} />
          )}

          {/* Section 17: Role-Based Access Control (RBAC) Authoritative Audit */}
          {currentSection === 'rbac_audit' && (
            <AdminRBACAuditView onToast={showAdminToast} />
          )}

          {/* Section 18: PostgreSQL Database Schema & Concurrency Audit */}
          {currentSection === 'database_audit' && (
            <AdminDatabaseAuditView onToast={showAdminToast} />
          )}
        </main>
      </div>

      {/* Admin Floating Toast */}
      {adminToast && (
        <div className="fixed bottom-5 right-5 z-50 roomee-glass-modal bg-[#0B1220]/90 dark:bg-[#101B2D]/95 text-[#F8FAFC] text-xs font-semibold px-4 py-2.5 rounded-2xl shadow-2xl border border-white/15 animate-slide-up flex items-center gap-2.5 max-w-[90vw]">
          <span className="w-2 h-2 rounded-full bg-[#14B8A6] shrink-0" />
          <span>{adminToast}</span>
        </div>
      )}
    </div>
  );
};
