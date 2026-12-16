import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldOff,
  Lock,
  Plus,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
  RefreshCw,
  FileText,
  History,
  Building2,
  Briefcase,
  KeyRound,
  UserCheck,
  Compass,
  Save,
  X,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { auth } from '../../firebase.ts';
import { syncKycPolicyToFirestore } from '../../services/firestoreSyncService.ts';
import type {
  KycAcceptedFormat,
  KycPolicyAuditEntry,
  KycPortalKey,
  PortalKycDocumentRequirement,
  PortalKycPolicy,
} from '../../types/kycPolicy.ts';

interface AdminKycPolicyViewProps {
  adminUser?: AuthSessionUser | null;
  onToast: (msg: string) => void;
}

const PORTAL_ORDER: KycPortalKey[] = ['LANDLORD', 'AGENT', 'HOST', 'TENANT', 'HUNTER'];

const FORMAT_LABELS: Record<KycAcceptedFormat, string> = {
  IMAGE_OR_PDF: 'Image or PDF',
  IMAGE_ONLY: 'Image / Photo Only',
  PDF_ONLY: 'PDF Document Only',
  REFERENCE_ONLY: 'Reference Number Only',
};

function getPortalIcon(portal: KycPortalKey) {
  switch (portal) {
    case 'LANDLORD':
      return Building2;
    case 'AGENT':
      return Briefcase;
    case 'HOST':
      return KeyRound;
    case 'TENANT':
      return UserCheck;
    case 'HUNTER':
      return Compass;
  }
}

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export const AdminKycPolicyView: React.FC<AdminKycPolicyViewProps> = ({
  adminUser,
  onToast,
}) => {
  const [portals, setPortals] = useState<Record<KycPortalKey, PortalKycPolicy> | null>(null);
  const [auditLog, setAuditLog] = useState<KycPolicyAuditEntry[]>([]);
  const [selectedPortal, setSelectedPortal] = useState<KycPortalKey>('LANDLORD');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  // Add document state
  const [showAddDocForm, setShowAddDocForm] = useState<boolean>(false);
  const [newDocLabel, setNewDocLabel] = useState<string>('');
  const [newDocDesc, setNewDocDesc] = useState<string>('');
  const [newDocFormat, setNewDocFormat] = useState<KycAcceptedFormat>('IMAGE_OR_PDF');
  const [newDocRequiresRef, setNewDocRequiresRef] = useState<boolean>(true);
  const [newDocRequiresFile, setNewDocRequiresFile] = useState<boolean>(true);
  const [newDocRequired, setNewDocRequired] = useState<boolean>(true);
  const [newDocEnabled, setNewDocEnabled] = useState<boolean>(true);

  // Edit document inline state
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    label: string;
    description: string;
    acceptedFormats: KycAcceptedFormat;
    requiresReferenceNumber: boolean;
    requiresFileUpload: boolean;
    enabled: boolean;
    required: boolean;
  } | null>(null);

  // Inline remove confirmation
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const activeRole = adminUser?.role || authClient.getStoredUser()?.role || 'GUEST';

  const fetchPolicySnapshot = useCallback(async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const res = await authClient.authFetch('/api/admin/kyc/policy');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setAccessError(
          data.error || 'Only Super Admin accounts can manage portal KYC & document requirements.'
        );
        setPortals(null);
        return;
      }
      if (data.portals) {
        setPortals(data.portals);
      }
      if (Array.isArray(data.auditLog)) {
        setAuditLog(data.auditLog);
      }
    } catch (err: any) {
      setAccessError(err?.message || 'Unable to load Super Admin KYC policy configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPolicySnapshot();
  }, [fetchPolicySnapshot]);

  const applySnapshot = (data: any, changedPortal?: KycPortalKey) => {
    if (data.portals) {
      setPortals(data.portals);
      if (auth.currentUser) {
        const targetPortals = changedPortal ? [changedPortal] : PORTAL_ORDER;
        targetPortals.forEach((pKey) => {
          const policyObj = data.portals[pKey] as PortalKycPolicy | undefined;
          if (policyObj) {
            void syncKycPolicyToFirestore(policyObj).catch(() => {});
          }
        });
      }
    }
    if (Array.isArray(data.auditLog)) setAuditLog(data.auditLog);
  };

  const activePolicy = useMemo(() => {
    if (!portals) return null;
    return portals[selectedPortal] || null;
  }, [portals, selectedPortal]);

  const handleTogglePortalKyc = async (portal: KycPortalKey, nextEnabled: boolean) => {
    setSaving(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/policy/${encodeURIComponent(portal)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kycEnabled: nextEnabled }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        onToast(data.error || 'Failed to update portal KYC status.');
        return;
      }
      applySnapshot(data, portal);
      onToast(
        data.message || `${portal} KYC verification ${nextEnabled ? 'enabled' : 'disabled'}.`
      );
    } catch (err: any) {
      onToast(err?.message || 'Network error updating portal KYC.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatchDoc = async (
    doc: PortalKycDocumentRequirement,
    patch: Partial<{ enabled: boolean; required: boolean }>
  ) => {
    setSaving(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/policy/${encodeURIComponent(selectedPortal)}/documents/${encodeURIComponent(doc.id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not update document setting.');
        return;
      }
      applySnapshot(data, selectedPortal);
      onToast(data.message || `Updated "${doc.label}".`);
    } catch (err: any) {
      onToast(err?.message || 'Network error updating document rule.');
    } finally {
      setSaving(false);
    }
  };

  const startEditingDoc = (doc: PortalKycDocumentRequirement) => {
    setEditingDocId(doc.id);
    setConfirmRemoveId(null);
    setEditDraft({
      label: doc.label,
      description: doc.description,
      acceptedFormats: doc.acceptedFormats,
      requiresReferenceNumber: doc.requiresReferenceNumber,
      requiresFileUpload: doc.requiresFileUpload,
      enabled: doc.enabled,
      required: doc.required,
    });
  };

  const handleSaveEditDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDocId || !editDraft) return;
    if (editDraft.label.trim().length < 2) {
      onToast('Document label must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/policy/${encodeURIComponent(selectedPortal)}/documents/${encodeURIComponent(editingDocId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            label: editDraft.label.trim(),
            description: editDraft.description.trim(),
            acceptedFormats: editDraft.acceptedFormats,
            requiresReferenceNumber: editDraft.requiresReferenceNumber,
            requiresFileUpload:
              editDraft.acceptedFormats === 'REFERENCE_ONLY'
                ? false
                : editDraft.requiresFileUpload,
            enabled: editDraft.enabled,
            required: editDraft.required,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        onToast(data.error || 'Failed to save document requirement changes.');
        return;
      }
      applySnapshot(data, selectedPortal);
      setEditingDocId(null);
      setEditDraft(null);
      onToast(data.message || 'Document requirement saved.');
    } catch (err: any) {
      onToast(err?.message || 'Network error saving document requirement.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newDocLabel.trim().length < 2) {
      onToast('Enter a clear document name (e.g. "KRA Tax Compliance Certificate").');
      return;
    }
    setSaving(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/policy/${encodeURIComponent(selectedPortal)}/documents`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            label: newDocLabel.trim(),
            description: newDocDesc.trim(),
            acceptedFormats: newDocFormat,
            requiresReferenceNumber: newDocRequiresRef,
            requiresFileUpload:
              newDocFormat === 'REFERENCE_ONLY' ? false : newDocRequiresFile,
            required: newDocRequired,
            enabled: newDocEnabled,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not add document requirement.');
        return;
      }
      applySnapshot(data, selectedPortal);
      setNewDocLabel('');
      setNewDocDesc('');
      setNewDocFormat('IMAGE_OR_PDF');
      setNewDocRequiresRef(true);
      setNewDocRequiresFile(true);
      setNewDocRequired(true);
      setNewDocEnabled(true);
      setShowAddDocForm(false);
      onToast(data.message || 'Document requirement added.');
    } catch (err: any) {
      onToast(err?.message || 'Network error adding document requirement.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveDocument = async (doc: PortalKycDocumentRequirement) => {
    setSaving(true);
    try {
      const res = await authClient.authFetch(
        `/api/admin/kyc/policy/${encodeURIComponent(selectedPortal)}/documents/${encodeURIComponent(doc.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        onToast(data.error || 'Could not remove document requirement.');
        return;
      }
      applySnapshot(data, selectedPortal);
      setConfirmRemoveId(null);
      if (editingDocId === doc.id) {
        setEditingDocId(null);
        setEditDraft(null);
      }
      onToast(data.message || `Removed "${doc.label}".`);
    } catch (err: any) {
      onToast(err?.message || 'Network error removing document rule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Super Admin Governance Header */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-5 rounded-2xl border border-white/15 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#14B8A6] to-[#0F766E] text-white flex items-center justify-center shrink-0 shadow-md">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">
                Portal KYC &amp; Required Document Rules
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-[#14B8A6]/15 text-[#14B8A6] border border-[#14B8A6]/30">
                Super Admin Only
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Super Admin decides whether KYC is enabled for each portal and exactly which documents are required or optional.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchPolicySnapshot()}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 self-start lg:self-auto cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Sync Rules</span>
        </button>
      </div>

      {/* Super Admin Gate */}
      {accessError || activeRole !== 'SUPER_ADMIN' ? (
        <div className="roomee-glass-panel rounded-2xl border border-rose-500/30 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Super Admin Authorization Required
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {accessError ||
                  `Only Super Admin can enable/disable KYC or modify required documents per portal. Current role: ${activeRole}.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchPolicySnapshot()}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : loading && !portals ? (
        <div className="roomee-glass-panel rounded-2xl p-10 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading portal KYC rules...
        </div>
      ) : portals && activePolicy ? (
        <>
          {/* Portal Switcher Grid (All 5 Portals) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {PORTAL_ORDER.map((portalKey) => {
              const p = portals[portalKey];
              if (!p) return null;
              const Icon = getPortalIcon(portalKey);
              const isSelected = selectedPortal === portalKey;
              const requiredCount = p.documents.filter((d) => d.enabled && d.required).length;
              const optionalCount = p.documents.filter((d) => d.enabled && !d.required).length;

              return (
                <div
                  key={portalKey}
                  onClick={() => {
                    setSelectedPortal(portalKey);
                    setEditingDocId(null);
                    setConfirmRemoveId(null);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPortal(portalKey);
                    }
                  }}
                  className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#0F766E] border-[#14B8A6] text-white shadow-md shadow-[#0F766E]/20'
                      : 'roomee-glass-card-hover text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-teal-500/10 text-[#0F766E] dark:text-[#14B8A6]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleTogglePortalKyc(portalKey, !p.kycEnabled);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? p.kycEnabled
                            ? 'bg-white/20 text-white border border-white/30 hover:bg-white/30'
                            : 'bg-black/25 text-teal-100 border border-white/20 hover:bg-black/35'
                          : p.kycEnabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-300/60 dark:border-white/15'
                      }`}
                      title={`Click to ${p.kycEnabled ? 'disable' : 'enable'} KYC on ${portalKey}`}
                    >
                      {p.kycEnabled ? 'KYC ON' : 'KYC OFF'}
                    </button>
                  </div>

                  <div>
                    <div className="text-xs font-bold tracking-tight">
                      {portalKey.charAt(0) + portalKey.slice(1).toLowerCase()} Portal
                    </div>
                    <div
                      className={`text-[11px] mt-1 tabular-nums ${
                        isSelected ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {requiredCount} required · {optionalCount} optional
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Portal Policy Editor */}
          <div className="roomee-glass-panel rounded-2xl overflow-hidden">
            {/* Selected Portal Controls Header */}
            <div className="p-5 border-b border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activePolicy.portalLabel}
                  </h3>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-lg border ${
                      activePolicy.kycEnabled
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/15'
                    }`}
                  >
                    {activePolicy.kycEnabled ? 'KYC Verification Active' : 'KYC Verification Disabled'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                  {activePolicy.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void handleTogglePortalKyc(activePolicy.portal, !activePolicy.kycEnabled)
                  }
                  className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                    activePolicy.kycEnabled
                      ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {activePolicy.kycEnabled ? (
                    <>
                      <ShieldOff className="w-4 h-4" />
                      <span>Disable Portal KYC</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Enable Portal KYC</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddDocForm((prev) => !prev)}
                  className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Document Rule</span>
                </button>
              </div>
            </div>

            {!activePolicy.kycEnabled && (
              <div className="px-5 py-3 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <ShieldOff className="w-4 h-4 shrink-0" />
                <span>
                  KYC is currently disabled for <strong>{activePolicy.portalLabel}</strong>. Users on this portal will bypass KYC prompts until you re-enable it. Document rules below remain saved.
                </span>
              </div>
            )}

            {/* Add Custom Document Form */}
            {showAddDocForm && (
              <form
                onSubmit={(e) => void handleAddDocument(e)}
                className="p-5 bg-slate-100/60 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Add New KYC Document Requirement ({activePolicy.portal})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAddDocForm(false)}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Document Name *
                    </label>
                    <input
                      type="text"
                      value={newDocLabel}
                      onChange={(e) => setNewDocLabel(e.target.value)}
                      placeholder="e.g. Certificate of Good Conduct (DCI)"
                      className="roomee-glass-input w-full h-10 px-3 rounded-xl text-base sm:text-xs font-medium"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Accepted Submission Format
                    </label>
                    <select
                      value={newDocFormat}
                      onChange={(e) => {
                        const fmt = e.target.value as KycAcceptedFormat;
                        setNewDocFormat(fmt);
                        if (fmt === 'REFERENCE_ONLY') {
                          setNewDocRequiresFile(false);
                          setNewDocRequiresRef(true);
                        }
                      }}
                      className="roomee-glass-input w-full h-10 px-3 rounded-xl text-base sm:text-xs font-semibold"
                    >
                      <option value="IMAGE_OR_PDF">Image or PDF</option>
                      <option value="IMAGE_ONLY">Image / Photo Only</option>
                      <option value="PDF_ONLY">PDF Document Only</option>
                      <option value="REFERENCE_ONLY">Reference Number Only</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Instructions Shown to Users
                  </label>
                  <input
                    type="text"
                    value={newDocDesc}
                    onChange={(e) => setNewDocDesc(e.target.value)}
                    placeholder="Explain what users need to provide or upload..."
                    className="roomee-glass-input w-full h-10 px-3 rounded-xl text-base sm:text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-200">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDocEnabled}
                      onChange={(e) => setNewDocEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E] focus:ring-[#14B8A6]"
                    />
                    <span className="font-semibold">Enabled on Portal</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDocRequired}
                      onChange={(e) => setNewDocRequired(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E] focus:ring-[#14B8A6]"
                    />
                    <span className="font-semibold">Mandatory (Required)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDocRequiresRef}
                      onChange={(e) => setNewDocRequiresRef(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E] focus:ring-[#14B8A6]"
                    />
                    <span>Requires Reference / Serial No.</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={newDocFormat === 'REFERENCE_ONLY'}
                      checked={newDocFormat === 'REFERENCE_ONLY' ? false : newDocRequiresFile}
                      onChange={(e) => setNewDocRequiresFile(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E] focus:ring-[#14B8A6] disabled:opacity-50"
                    />
                    <span>Requires File Upload</span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDocForm(false)}
                    className="roomee-glass-card-hover h-9 px-3.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save Document Rule</span>
                  </button>
                </div>
              </form>
            )}

            {/* Document Requirements List */}
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {activePolicy.documents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No documents configured for {activePolicy.portalLabel}. Click &ldquo;Add Document Rule&rdquo; to define requirements.
                </div>
              ) : (
                activePolicy.documents.map((doc) => {
                  const isEditing = editingDocId === doc.id && editDraft;
                  return (
                    <div
                      key={doc.id}
                      className={`p-4 sm:p-5 transition-colors ${
                        !doc.enabled ? 'bg-slate-100/40 dark:bg-white/[0.02] opacity-80' : ''
                      }`}
                    >
                      {isEditing && editDraft ? (
                        <form onSubmit={(e) => void handleSaveEditDoc(e)} className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                Document Title
                              </label>
                              <input
                                type="text"
                                value={editDraft.label}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, label: e.target.value })
                                }
                                className="roomee-glass-input w-full h-10 px-3 rounded-xl text-base sm:text-xs font-semibold"
                                required
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                Accepted Formats
                              </label>
                              <select
                                value={editDraft.acceptedFormats}
                                onChange={(e) => {
                                  const fmt = e.target.value as KycAcceptedFormat;
                                  setEditDraft({
                                    ...editDraft,
                                    acceptedFormats: fmt,
                                    requiresFileUpload:
                                      fmt === 'REFERENCE_ONLY' ? false : editDraft.requiresFileUpload,
                                  });
                                }}
                                className="roomee-glass-input w-full h-10 px-3 rounded-xl text-base sm:text-xs font-semibold"
                              >
                                <option value="IMAGE_OR_PDF">Image or PDF</option>
                                <option value="IMAGE_ONLY">Image / Photo Only</option>
                                <option value="PDF_ONLY">PDF Document Only</option>
                                <option value="REFERENCE_ONLY">Reference Number Only</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                              Description / Guidance
                            </label>
                            <input
                              type="text"
                              value={editDraft.description}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, description: e.target.value })
                              }
                              className="roomee-glass-input w-full h-10 px-3 rounded-xl text-base sm:text-xs"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-200">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.enabled}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, enabled: e.target.checked })
                                }
                              />
                              <span>Enabled</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.required}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, required: e.target.checked })
                                }
                              />
                              <span>Required</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editDraft.requiresReferenceNumber}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    requiresReferenceNumber: e.target.checked,
                                  })
                                }
                              />
                              <span>Requires Ref No.</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={editDraft.acceptedFormats === 'REFERENCE_ONLY'}
                                checked={
                                  editDraft.acceptedFormats === 'REFERENCE_ONLY'
                                    ? false
                                    : editDraft.requiresFileUpload
                                }
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    requiresFileUpload: e.target.checked,
                                  })
                                }
                              />
                              <span>Requires File Upload</span>
                            </label>
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDocId(null);
                                setEditDraft(null);
                              }}
                              className="roomee-glass-card-hover h-9 px-3 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              className="h-9 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save Changes</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                doc.enabled
                                  ? doc.required
                                    ? 'bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6]'
                                    : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                                  : 'bg-slate-200/50 dark:bg-white/5 text-slate-400'
                              }`}
                            >
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-slate-900 dark:text-white">
                                  {doc.label}
                                </span>
                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                  {doc.docKey}
                                </span>
                              </div>
                              {doc.description && (
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                                  {doc.description}
                                </p>
                              )}
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                                {FORMAT_LABELS[doc.acceptedFormats]}
                                {' · '}
                                {doc.requiresReferenceNumber ? 'Reference number checked' : 'No reference required'}
                                {' · '}
                                {doc.requiresFileUpload ? 'File upload checked' : 'No file required'}
                                {doc.isBuiltIn ? ' · Built-in rule' : ' · Custom rule'}
                              </div>
                            </div>
                          </div>

                          {/* Super Admin Controls */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                void handleQuickPatchDoc(doc, { enabled: !doc.enabled })
                              }
                              className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                                doc.enabled
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                                  : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-400 border-slate-300/60 dark:border-white/15'
                              }`}
                            >
                              {doc.enabled ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Enabled</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Disabled</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={saving || !doc.enabled}
                              onClick={() =>
                                void handleQuickPatchDoc(doc, { required: !doc.required })
                              }
                              className={`h-9 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                                doc.required
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                                  : 'roomee-glass-card text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {doc.required ? 'Required' : 'Optional'}
                            </button>

                            <button
                              type="button"
                              onClick={() => startEditingDoc(doc)}
                              className="roomee-glass-card-hover h-9 px-2.5 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              title="Edit document rule"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>

                            {confirmRemoveId === doc.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void handleRemoveDocument(doc)}
                                  className="h-9 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveId(null)}
                                  className="roomee-glass-card-hover h-9 px-2 rounded-xl text-slate-700 dark:text-slate-200 text-xs cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(doc.id)}
                                className="h-9 px-2.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                                title="Remove document rule"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Super Admin KYC Policy Audit Log */}
          <div className="roomee-glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Recent Super Admin Policy Changes
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {auditLog.length} entries
              </span>
            </div>

            {auditLog.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No changes logged yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10 max-h-60 overflow-y-auto no-scrollbar">
                {auditLog.slice(0, 15).map((entry) => (
                  <div
                    key={entry.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#0F766E] dark:text-[#14B8A6] mr-2">
                        {entry.portal}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200">{entry.summary}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {entry.actor} · {formatTimeAgo(entry.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
