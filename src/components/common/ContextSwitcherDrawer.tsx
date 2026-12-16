import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Home,
  Briefcase,
  Building2,
  KeyRound,
  UserCheck,
  Landmark,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  Layers,
  AlertCircle,
  Mail,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { notificationService } from '../../services/notificationService.ts';
import { EmailNotificationSettingsModal } from '../notifications/EmailNotificationSettingsPanel.tsx';
import { useCmsContent } from '../../context/CmsContentContext.tsx';

interface ContextSwitcherDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthSessionUser | null;
  onContextSwitched: (message: string, newRole: string) => void;
  onSignOut: () => void;
}

interface ContextMetadata {
  title: string;
  portalName: string;
  summary: string;
  icon: React.ReactNode;
  accentClass: string;
}

function getContextMetadata(role: string): ContextMetadata {
  switch (role.toUpperCase()) {
    case 'HUNTER':
      return {
        title: 'Hunter',
        portalName: 'Hunter Discovery Portal',
        summary: 'Browse listings, book property viewings, and manage search shortlists.',
        icon: <Home className="w-4 h-4" />,
        accentClass: 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800',
      };
    case 'AGENT':
      return {
        title: 'Real Estate Agent',
        portalName: 'Agent Brokerage Portal',
        summary: 'Manage agency listings, client leads, viewing schedules, and commissions.',
        icon: <Briefcase className="w-4 h-4" />,
        accentClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800',
      };
    case 'LANDLORD':
      return {
        title: 'Landlord / Owner',
        portalName: 'Landlord Property Portal',
        summary: 'Oversee properties, units, leases, occupancy, and rent disbursements.',
        icon: <Building2 className="w-4 h-4" />,
        accentClass: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800',
      };
    case 'TENANT':
      return {
        title: 'Resident Tenant',
        portalName: 'Tenant Billing & Lease Portal',
        summary: 'View lease terms, pay monthly rent, and submit maintenance requests.',
        icon: <KeyRound className="w-4 h-4" />,
        accentClass: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800',
      };
    case 'CARETAKER':
    case 'HOST':
    case 'PROPERTY_MANAGER':
      return {
        title: 'Viewing Host',
        portalName: 'Viewing Host Operations Portal',
        summary: 'Check in hunters for scheduled tours and verify tour attendance.',
        icon: <UserCheck className="w-4 h-4" />,
        accentClass: 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800',
      };
    case 'FINANCE_ADMIN':
      return {
        title: 'Finance Controller',
        portalName: 'Platform Finance Ledger',
        summary: 'Reconcile gateway settlements, payouts, and commission policies.',
        icon: <Landmark className="w-4 h-4" />,
        accentClass: 'text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 border-cyan-200 dark:border-cyan-800',
      };
    case 'SUPER_ADMIN':
      return {
        title: 'Super Admin',
        portalName: 'Super Admin Command Center',
        summary: 'Manage platform governance, SMTP email templates, users, and audits.',
        icon: <ShieldCheck className="w-4 h-4" />,
        accentClass: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800',
      };
    default:
      return {
        title: role,
        portalName: `${role} Portal`,
        summary: 'Authorized workspace context for this role.',
        icon: <ShieldCheck className="w-4 h-4" />,
        accentClass: 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
      };
  }
}

export const ContextSwitcherDrawer: React.FC<ContextSwitcherDrawerProps> = ({
  isOpen,
  onClose,
  user,
  onContextSwitched,
  onSignOut,
}) => {
  const [switchingRole, setSwitchingRole] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isEmailSettingsOpen, setIsEmailSettingsOpen] = useState(false);
  const { cms, openPublicPage } = useCmsContent();
  const [emailPrefs, setEmailPrefs] = useState(() => notificationService.getEmailPreferences());

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      setEmailPrefs(notificationService.getEmailPreferences());
    });
    return () => unsub();
  }, []);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      setSwitchingRole(null);
      setErrorMsg(null);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isEmailSettingsOpen) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isEmailSettingsOpen]);

  if (!user) return null;

  const activeRole = (user.role || '').toUpperCase();
  const rawGranted =
    Array.isArray(user.grantedRoles) && user.grantedRoles.length > 0
      ? user.grantedRoles
      : [user.role];
  const grantedRoles = Array.from(new Set(rawGranted.map((r) => r.toUpperCase())));
  const activeMeta = getContextMetadata(activeRole);

  const handleSelectRole = async (targetRole: string) => {
    const normalized = targetRole.toUpperCase();
    if (normalized === activeRole || switchingRole) return;
    setErrorMsg(null);
    setSwitchingRole(normalized);
    try {
      const res = await authClient.switchContext(normalized);
      if (!res.ok || !res.success) {
        setErrorMsg(res.error || `Unable to switch to ${normalized} portal context.`);
        return;
      }
      const meta = getContextMetadata(normalized);
      onContextSwitched(
        res.message || `Switched to ${meta.portalName} without re-authenticating.`,
        normalized
      );
      onClose();
    } catch {
      setErrorMsg('Network error while switching portal context. Please try again.');
    } finally {
      setSwitchingRole(null);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[70] ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
      aria-hidden={!isOpen}
    >
      {/* Backdrop scrim */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-200 motion-reduce:transition-none ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Slide-out drawer panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Multi-Role Context Switcher"
        className={`fixed inset-y-0 right-0 w-full max-w-md bg-white/90 dark:bg-[#0B1220]/90 backdrop-blur-xl border-l border-slate-200/85 dark:border-white/12 shadow-[0_24px_64px_rgba(2,6,23,0.45)] flex flex-col transform transition-transform duration-250 ease-out motion-reduce:transition-none ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/75 dark:border-white/10 bg-white/50 dark:bg-[#101B2D]/45 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-50/90 dark:bg-teal-950/70 border border-teal-200/80 dark:border-teal-700/60 flex items-center justify-center text-teal-700 dark:text-teal-300 shrink-0 shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
                Switch Portal Context
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                Move between authorized portals without re-authenticating
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close context switcher drawer"
            className="w-10 h-10 rounded-xl border border-slate-200/80 dark:border-white/12 bg-white/75 dark:bg-[#101B2D]/80 hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Active Identity Summary */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-[#101B2D]/75 backdrop-blur-md p-4 space-y-2.5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Signed-In Identity
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {user.fullName}
                </p>
                <p className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                {grantedRoles.length} {grantedRoles.length === 1 ? 'role' : 'roles'}
              </span>
            </div>

            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-400">Current Context</span>
              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                {activeMeta.icon}
                <span>{activeMeta.portalName}</span>
              </span>
            </div>
          </div>

          {/* Account Email Notification Preferences Trigger */}
          <button
            type="button"
            onClick={() => setIsEmailSettingsOpen(true)}
            className="w-full text-left rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-[#101B2D]/70 backdrop-blur-md hover:border-teal-500/45 dark:hover:border-teal-400/40 hover:bg-white/95 dark:hover:bg-[#14233A]/85 p-3.5 min-h-[60px] flex items-center justify-between gap-3 cursor-pointer transition-all shadow-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-50/90 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-700/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Email Notification Preferences
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate tabular-nums">
                  {[
                    emailPrefs.newListings,
                    emailPrefs.viewingReminders,
                    emailPrefs.paymentConfirmations,
                  ].filter(Boolean).length}{' '}
                  of 3 alert types active · Listings, viewings & payments
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200/80 dark:border-rose-700/60 bg-rose-50/90 dark:bg-rose-950/60 backdrop-blur-md px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Authorized Context Options */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Authorized Portals
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Instant 1-click switch
              </span>
            </div>

            <div className="space-y-2">
              {grantedRoles.map((roleKey) => {
                const meta = getContextMetadata(roleKey);
                const isActive = roleKey === activeRole;
                const isLoading = switchingRole === roleKey;

                return (
                  <button
                    key={roleKey}
                    type="button"
                    disabled={isActive || Boolean(switchingRole)}
                    onClick={() => void handleSelectRole(roleKey)}
                    className={`w-full text-left rounded-2xl border backdrop-blur-md p-3.5 min-h-[68px] transition-all flex items-center justify-between gap-3 ${
                      isActive
                        ? 'border-teal-500/70 dark:border-teal-400/50 bg-teal-50/80 dark:bg-teal-950/45 shadow-sm shadow-teal-900/10 cursor-default'
                        : 'border-slate-200/80 dark:border-white/10 bg-white/75 dark:bg-[#101B2D]/70 hover:border-teal-500/45 dark:hover:border-teal-400/40 hover:bg-white/95 dark:hover:bg-[#14233A]/85 cursor-pointer disabled:opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.accentClass}`}
                      >
                        {meta.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {meta.title}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">
                              • Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {meta.summary}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isActive ? (
                        <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                      ) : isLoading ? (
                        <Loader2 className="w-5 h-5 text-teal-600 dark:text-teal-400 animate-spin" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {grantedRoles.length <= 1 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                This account currently has access to 1 portal context. Multi-role permissions can be granted by a platform administrator.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200/75 dark:border-white/10 bg-white/60 dark:bg-[#101B2D]/60 backdrop-blur-md space-y-2.5">
          {(cms.enabledPages.contact ||
            cms.enabledPages.blog ||
            cms.enabledPages.refunds ||
            cms.enabledPages.terms ||
            cms.enabledPages.privacy) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pb-1">
              {cms.enabledPages.contact && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openPublicPage('contact');
                  }}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Contact
                </button>
              )}
              {cms.enabledPages.blog && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openPublicPage('blog');
                  }}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Blog
                </button>
              )}
              {cms.enabledPages.refunds && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openPublicPage('refunds');
                  }}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Refunds
                </button>
              )}
              {cms.enabledPages.terms && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openPublicPage('terms');
                  }}
                  className="font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                >
                  Terms
                </button>
              )}
              {cms.enabledPages.privacy && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openPublicPage('privacy');
                  }}
                  className="font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                >
                  Privacy
                </button>
              )}
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Switching contexts re-signs your active session token with server-verified permissions.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200/90 dark:border-white/12 bg-white/80 dark:bg-[#101B2D]/80 hover:bg-rose-50 dark:hover:bg-rose-950/45 hover:border-rose-300 dark:hover:border-rose-700/60 text-slate-800 dark:text-slate-200 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Account / Sign Out</span>
          </button>
        </div>
      </aside>

      <EmailNotificationSettingsModal
        isOpen={isEmailSettingsOpen}
        onClose={() => setIsEmailSettingsOpen(false)}
        recipientEmailOverride={user.email}
      />
    </div>
  );
};
