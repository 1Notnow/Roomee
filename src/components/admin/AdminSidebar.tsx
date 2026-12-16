import React from 'react';
import {
  LayoutDashboard,
  Store,
  Users,
  Building,
  Eye,
  KeyRound,
  CreditCard,
  ShieldAlert,
  Star,
  Award,
  Bell,
  BarChart3,
  FileCode,
  LifeBuoy,
  History,
  Settings,
  ChevronDown,
  ChevronRight,
  LogOut,
  Radio,
  Lock,
  Unlock,
  Database,
  DollarSign,
  Sparkles,
  Mail,
  UserCheck,
  FileCheck2,
  X
} from 'lucide-react';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { CURRENT_ADMIN } from '../../data/mockData.ts';
import {
  AdminSidebarSection,
  UserSubcategory,
  PropertySubcategory,
  ViewingSubcategory,
  PaymentSubcategory,
  SafetySubcategory
} from '../../data/adminControlCenterDb.ts';

interface AdminSidebarProps {
  currentSection: AdminSidebarSection;
  onSelectSection: (section: AdminSidebarSection) => void;
  // Subcategories
  userSubcat: UserSubcategory;
  onSelectUserSubcat: (subcat: UserSubcategory) => void;
  propertySubcat: PropertySubcategory;
  onSelectPropertySubcat: (subcat: PropertySubcategory) => void;
  viewingSubcat: ViewingSubcategory;
  onSelectViewingSubcat: (subcat: ViewingSubcategory) => void;
  paymentSubcat: PaymentSubcategory;
  onSelectPaymentSubcat: (subcat: PaymentSubcategory) => void;
  safetySubcat: SafetySubcategory;
  onSelectSafetySubcat: (subcat: SafetySubcategory) => void;
  // Badges
  openSafetyCount: number;
  pendingVerificationCount: number;
  reportedReviewsCount: number;
  openDisputesCount: number;
  // Mobile drawer controls
  isOpenOnMobile: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
  adminUser?: { role?: string } | null;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentSection,
  onSelectSection,
  userSubcat,
  onSelectUserSubcat,
  propertySubcat,
  onSelectPropertySubcat,
  viewingSubcat,
  onSelectViewingSubcat,
  paymentSubcat,
  onSelectPaymentSubcat,
  safetySubcat,
  onSelectSafetySubcat,
  openSafetyCount,
  pendingVerificationCount,
  reportedReviewsCount,
  openDisputesCount,
  isOpenOnMobile,
  onCloseMobile,
  onLogout,
  adminUser,
}) => {
  const isSuperAdmin = !adminUser?.role || adminUser.role === 'SUPER_ADMIN';
  const [expandedSections, setExpandedSections] = React.useState<Record<string, boolean>>({
    users: true,
    properties: true,
    viewings: true,
    payments: false,
    safety: true,
  });

  const toggleExpand = (sec: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-gradient-to-r from-[#0F766E]/40 via-[#115E59]/25 to-transparent text-[#14B8A6] font-semibold shadow-sm border-l-2 border-[#14B8A6]'
        : 'text-slate-300 hover:text-white hover:bg-white/8'
    }`;

  const subItemClass = (active: boolean) =>
    `w-full flex items-center justify-between pl-8 pr-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
      active
        ? 'text-[#14B8A6] font-bold bg-white/10 border border-white/10'
        : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
    }`;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenOnMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-[#0B1220]/75 z-40 lg:hidden backdrop-blur-sm"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#0B1220]/95 dark:bg-[#0B1220]/85 backdrop-blur-2xl border-r border-white/10 shadow-2xl flex flex-col justify-between transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpenOnMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Header */}
        <div className="p-4 border-b border-white/10 bg-gradient-to-r from-[#101B2D]/70 to-[#115E59]/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <RoomeeLogo size="sm" variant="dark" showSubtitle={false} />
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#F8FAFC] tracking-wider block truncate">
                CONTROL CENTER
              </span>
              <span className="text-[10px] text-[#14B8A6] font-medium block truncate">
                Super Admin Console
              </span>
            </div>
          </div>

          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tree */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1 no-scrollbar text-xs">
          {/* 1. OVERVIEW */}
          <button
            onClick={() => {
              onSelectSection('overview');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'overview')}
          >
            <div className="flex items-center gap-2.5">
              <LayoutDashboard className="w-4 h-4 text-amber-400" />
              <span>Overview</span>
            </div>
          </button>

          {/* 2. LIVE MARKETPLACE */}
          <button
            onClick={() => {
              onSelectSection('marketplace');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'marketplace')}
          >
            <div className="flex items-center gap-2.5">
              <Store className="w-4 h-4 text-sky-400" />
              <span>Live Marketplace</span>
            </div>
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" title="Live GPS & Telemetry" />
          </button>

          {/* 2B. SUPER ADMIN KYC VERIFICATION PORTAL */}
          {isSuperAdmin && (
            <>
              <button
                onClick={() => {
                  onSelectSection('kyc_verification');
                  onCloseMobile();
                }}
                className={navItemClass(currentSection === 'kyc_verification')}
              >
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 text-teal-400" />
                  <span>KYC Verification</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-950 px-1.5 py-0.5 rounded border border-amber-800">
                  {pendingVerificationCount > 0 ? `${pendingVerificationCount} Queue` : 'Portal'}
                </span>
              </button>

              <button
                onClick={() => {
                  onSelectSection('kyc_policy');
                  onCloseMobile();
                }}
                className={navItemClass(currentSection === 'kyc_policy')}
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-amber-400" />
                  <span>KYC Document Rules</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-indigo-300 bg-indigo-950 px-1.5 py-0.5 rounded border border-indigo-800">
                  5 Portals
                </span>
              </button>
            </>
          )}

          {/* 3. USERS (Hunters, Landlords, Hosts, Agents, Agencies) */}
          <div>
            <div
              onClick={() => {
                onSelectSection('users');
                onCloseMobile();
              }}
              className={navItemClass(currentSection === 'users')}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Users</span>
              </div>
              <button
                type="button"
                onClick={(e) => toggleExpand('users', e)}
                className="text-slate-400 hover:text-white p-0.5"
              >
                {expandedSections.users ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {expandedSections.users && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  onClick={() => {
                    onSelectSection('users');
                    onSelectUserSubcat('hunters');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'users' && userSubcat === 'hunters')}
                >
                  <span>Hunters</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('users');
                    onSelectUserSubcat('landlords');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'users' && userSubcat === 'landlords')}
                >
                  <span>Landlords</span>
                  {pendingVerificationCount > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  )}
                </button>
                <button
                  onClick={() => {
                    onSelectSection('users');
                    onSelectUserSubcat('hosts');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'users' && userSubcat === 'hosts')}
                >
                  <span>Hosts</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('users');
                    onSelectUserSubcat('agents');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'users' && userSubcat === 'agents')}
                >
                  <span>Agents</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('users');
                    onSelectUserSubcat('agencies');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'users' && userSubcat === 'agencies')}
                >
                  <span>Agencies</span>
                </button>
              </div>
            )}
          </div>

          {/* 4. PROPERTIES (Units, Vacancies, Verification) */}
          <div>
            <div
              onClick={() => {
                onSelectSection('properties');
                onCloseMobile();
              }}
              className={navItemClass(currentSection === 'properties')}
            >
              <div className="flex items-center gap-2.5">
                <Building className="w-4 h-4 text-indigo-400" />
                <span>Properties</span>
              </div>
              <button
                type="button"
                onClick={(e) => toggleExpand('properties', e)}
                className="text-slate-400 hover:text-white p-0.5"
              >
                {expandedSections.properties ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {expandedSections.properties && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  onClick={() => {
                    onSelectSection('properties');
                    onSelectPropertySubcat('units');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'properties' && propertySubcat === 'units')}
                >
                  <span>Units</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('properties');
                    onSelectPropertySubcat('vacancies');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'properties' && propertySubcat === 'vacancies')}
                >
                  <span>Vacancies</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('properties');
                    onSelectPropertySubcat('verification');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'properties' && propertySubcat === 'verification')}
                >
                  <span>Verification Center</span>
                  {pendingVerificationCount > 0 && (
                    <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-950 px-1.5 py-0.2 rounded border border-amber-800">
                      {pendingVerificationCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => {
                    onSelectSection('properties');
                    onSelectPropertySubcat('duplicates');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'properties' && propertySubcat === 'duplicates')}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Duplicates</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  </div>
                  <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-950 px-1.5 py-0.2 rounded border border-amber-800">
                    Compare
                  </span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('properties');
                    onSelectPropertySubcat('ranking');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'properties' && propertySubcat === 'ranking')}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Search Ranking</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-indigo-300 bg-indigo-950 px-1.5 py-0.2 rounded border border-indigo-800">
                    11 Signals
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* 5. VIEWINGS (Instant Requests, Scheduled Viewings, Disputes) */}
          <div>
            <div
              onClick={() => {
                onSelectSection('viewings');
                onCloseMobile();
              }}
              className={navItemClass(currentSection === 'viewings')}
            >
              <div className="flex items-center gap-2.5">
                <Eye className="w-4 h-4 text-violet-400" />
                <span>Viewings</span>
              </div>
              <button
                type="button"
                onClick={(e) => toggleExpand('viewings', e)}
                className="text-slate-400 hover:text-white p-0.5"
              >
                {expandedSections.viewings ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {expandedSections.viewings && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  onClick={() => {
                    onSelectSection('viewings');
                    onSelectViewingSubcat('instant_requests');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'viewings' && viewingSubcat === 'instant_requests')}
                >
                  <span>Instant Requests</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('viewings');
                    onSelectViewingSubcat('scheduled_viewings');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'viewings' && viewingSubcat === 'scheduled_viewings')}
                >
                  <span>Scheduled Viewings</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('viewings');
                    onSelectViewingSubcat('disputes');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'viewings' && viewingSubcat === 'disputes')}
                >
                  <span>Disputes</span>
                  {openDisputesCount > 0 && (
                    <span className="text-[10px] font-mono font-bold text-rose-400">
                      {openDisputesCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => {
                    onSelectSection('viewings');
                    onSelectViewingSubcat('host_coverage');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'viewings' && viewingSubcat === 'host_coverage')}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Host Coverage</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-rose-300 bg-rose-950 px-1.5 py-0.2 rounded border border-rose-800">
                    Deficits
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* 6. RESERVATIONS */}
          <button
            onClick={() => {
              onSelectSection('reservations');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'reservations')}
          >
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-4 h-4 text-teal-400" />
              <span>Reservations</span>
            </div>
          </button>

          {/* 7. PAYMENTS (Transactions, Refunds, Payouts) */}
          <div>
            <div
              onClick={() => {
                onSelectSection('payments');
                onCloseMobile();
              }}
              className={navItemClass(currentSection === 'payments')}
            >
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                <span>Payments</span>
              </div>
              <button
                type="button"
                onClick={(e) => toggleExpand('payments', e)}
                className="text-slate-400 hover:text-white p-0.5"
              >
                {expandedSections.payments ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {expandedSections.payments && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  onClick={() => {
                    onSelectSection('payments');
                    onSelectPaymentSubcat('transactions');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'payments' && paymentSubcat === 'transactions')}
                >
                  <span>Transactions</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('payments');
                    onSelectPaymentSubcat('refunds');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'payments' && paymentSubcat === 'refunds')}
                >
                  <span>Refunds</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('payments');
                    onSelectPaymentSubcat('payouts');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'payments' && paymentSubcat === 'payouts')}
                >
                  <span>Payouts</span>
                </button>
              </div>
            )}
          </div>

          {/* 7B. ENTERPRISE FINANCE ADMINISTRATION */}
          <button
            onClick={() => {
              onSelectSection('finance');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'finance')}
          >
            <div className="flex items-center gap-2.5">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <span>Finance Admin</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">
              3 Gateways
            </span>
          </button>

          {/* 8. SAFETY (Fraud Reports, User Reports, Risk Signals) */}
          <div>
            <div
              onClick={() => {
                onSelectSection('safety');
                onCloseMobile();
              }}
              className={navItemClass(currentSection === 'safety')}
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                <span>Safety</span>
              </div>
              <div className="flex items-center gap-1.5">
                {openSafetyCount > 0 && (
                  <span className="text-[10px] font-mono font-bold text-rose-400 bg-rose-950 px-1.5 py-0.5 rounded border border-rose-800">
                    {openSafetyCount}
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => toggleExpand('safety', e)}
                  className="text-slate-400 hover:text-white p-0.5"
                >
                  {expandedSections.safety ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {expandedSections.safety && (
              <div className="mt-0.5 space-y-0.5">
                <button
                  onClick={() => {
                    onSelectSection('safety');
                    onSelectSafetySubcat('fraud_reports');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'safety' && safetySubcat === 'fraud_reports')}
                >
                  <span>Fraud Reports</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('safety');
                    onSelectSafetySubcat('user_reports');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'safety' && safetySubcat === 'user_reports')}
                >
                  <span>User Reports</span>
                </button>
                <button
                  onClick={() => {
                    onSelectSection('safety');
                    onSelectSafetySubcat('risk_signals');
                    onCloseMobile();
                  }}
                  className={subItemClass(currentSection === 'safety' && safetySubcat === 'risk_signals')}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Risk Signals</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                  </div>
                  <span className="text-[10px] tabular-nums text-rose-300 font-bold bg-rose-950/80 px-1.5 py-0.5 rounded border border-rose-700/60">
                    9 Types
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* 9. REVIEWS */}
          <button
            onClick={() => {
              onSelectSection('reviews');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'reviews')}
          >
            <div className="flex items-center gap-2.5">
              <Star className="w-4 h-4 text-amber-400" />
              <span>Reviews</span>
            </div>
            {reportedReviewsCount > 0 && (
              <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-950 px-1.5 py-0.5 rounded border border-amber-800">
                {reportedReviewsCount}
              </span>
            )}
          </button>

          {/* 9B. FEATURED PROMOTIONS */}
          <button
            onClick={() => {
              onSelectSection('promotions');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'promotions')}
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Featured Promotions</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-950 px-1.5 py-0.5 rounded border border-amber-800">
              Sponsored
            </span>
          </button>

          {/* 10. SAAS SUBSCRIPTIONS */}
          <button
            onClick={() => {
              onSelectSection('subscriptions');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'subscriptions')}
          >
            <div className="flex items-center gap-2.5">
              <Award className="w-4 h-4 text-fuchsia-400" />
              <span>SaaS Subscriptions</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-fuchsia-300 bg-fuchsia-950 px-1.5 py-0.5 rounded border border-fuchsia-800">
              5 Plans
            </span>
          </button>

          {/* 11. NOTIFICATIONS */}
          <button
            onClick={() => {
              onSelectSection('notifications');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'notifications')}
          >
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-cyan-400" />
              <span>Notifications</span>
            </div>
          </button>

          {/* 11B. EMAIL TEMPLATES (SUPER ADMIN) */}
          <button
            onClick={() => {
              onSelectSection('email_templates');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'email_templates')}
          >
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-teal-400" />
              <span>Email Templates</span>
            </div>
          </button>

          {/* 12. ANALYTICS */}
          <button
            onClick={() => {
              onSelectSection('analytics');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'analytics')}
          >
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 text-blue-400" />
              <span>Marketplace Analytics</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-blue-300 bg-blue-950 px-1.5 py-0.5 rounded border border-blue-800">
              Funnel
            </span>
          </button>

          {/* 13. CMS */}
          <button
            onClick={() => {
              onSelectSection('cms');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'cms')}
          >
            <div className="flex items-center gap-2.5">
              <FileCode className="w-4 h-4 text-rose-400" />
              <span>CMS</span>
            </div>
          </button>

          {/* 14. SUPPORT */}
          <button
            onClick={() => {
              onSelectSection('support');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'support')}
          >
            <div className="flex items-center gap-2.5">
              <LifeBuoy className="w-4 h-4 text-orange-400" />
              <span>Support</span>
            </div>
          </button>

          {/* 15. AUDIT LOGS */}
          <button
            onClick={() => {
              onSelectSection('audit_logs');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'audit_logs')}
          >
            <div className="flex items-center gap-2.5">
              <History className="w-4 h-4 text-slate-400" />
              <span>Audit Logs</span>
            </div>
          </button>

          {/* 16. PLATFORM & BRAND SETTINGS (SUPER ADMIN) */}
          <button
            onClick={() => {
              onSelectSection('system_settings');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'system_settings')}
          >
            <div className="flex items-center gap-2.5">
              <Settings className="w-4 h-4 text-teal-400" />
              <span>{isSuperAdmin ? 'Platform Settings' : 'System Settings'}</span>
            </div>
            {isSuperAdmin && (
              <span className="text-[10px] font-mono font-bold text-teal-300 bg-teal-950 px-1.5 py-0.5 rounded border border-teal-800">
                Hub
              </span>
            )}
          </button>

          {/* 16B. PAYMENT GATEWAYS CONFIGURATION */}
          <button
            onClick={() => {
              onSelectSection('payment_gateways');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'payment_gateways')}
          >
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-teal-400" />
              <span>Payment Gateways</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-teal-300 bg-teal-950 px-1.5 py-0.5 rounded border border-teal-800">
              Settings
            </span>
          </button>

          {/* 17. RBAC AUDIT */}
          <button
            onClick={() => {
              onSelectSection('rbac_audit');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'rbac_audit')}
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-rose-400" />
              <span>RBAC Audit</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-rose-300 bg-rose-950 px-1.5 py-0.5 rounded border border-rose-800">
              11 Roles
            </span>
          </button>

          {/* 18. POSTGRESQL DATABASE SCHEMA AUDIT */}
          <button
            onClick={() => {
              onSelectSection('database_audit');
              onCloseMobile();
            }}
            className={navItemClass(currentSection === 'database_audit')}
          >
            <div className="flex items-center gap-2.5">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>PostgreSQL Schema</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">
              41 Tables
            </span>
          </button>
        </div>

        {/* Admin Footer & Profile */}
        <div className="p-3 border-t border-white/10 bg-white/5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20 shrink-0">
                <img
                  src={CURRENT_ADMIN.avatar}
                  alt={CURRENT_ADMIN.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[#F8FAFC] block truncate">
                  {adminUser?.role ? CURRENT_ADMIN.name : CURRENT_ADMIN.name}
                </span>
                <span className="text-[10px] text-[#94A3B8] block truncate">
                  {adminUser?.role || CURRENT_ADMIN.role}
                </span>
              </div>
            </div>

            <button
              onClick={onLogout}
              title="Logout / Switch Role"
              className="p-1.5 text-slate-300 hover:text-[#DC2626] hover:bg-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
