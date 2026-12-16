import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mail,
  Save,
  RotateCcw,
  Send,
  Eye,
  Code2,
  FileText,
  CheckCircle2,
  AlertCircle,
  Lock,
  RefreshCw,
  SlidersHorizontal,
  Plus,
} from 'lucide-react';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';

export type EmailTemplateKey =
  | 'WELCOME'
  | 'VIEWING_CONFIRMED'
  | 'LEASE_READY'
  | 'PAYMENT_RECEIVED'
  | 'HOST_ARRIVED'
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET';

export type EmailTemplateCategory =
  | 'ONBOARDING'
  | 'VIEWINGS'
  | 'LEASING'
  | 'PAYMENTS'
  | 'SECURITY';

interface TemplateVariableSpec {
  key: string;
  label: string;
  example: string;
}

interface EmailTemplateRecord {
  key: EmailTemplateKey;
  name: string;
  description: string;
  category: EmailTemplateCategory;
  smtpCategory: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  availableVariables: TemplateVariableSpec[];
  sampleData: Record<string, string>;
  version: number;
  isCustomized: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

interface RenderedPreview {
  key: EmailTemplateKey;
  subject: string;
  html: string;
  text: string;
  usedVariables: Record<string, string>;
}

interface AdminEmailTemplatesViewProps {
  adminUser?: AuthSessionUser | null;
  onToast: (msg: string) => void;
}

type EditorField = 'subject' | 'htmlBody' | 'textBody';

const CATEGORY_TABS: Array<{ id: 'ALL' | EmailTemplateCategory; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'ONBOARDING', label: 'Onboarding' },
  { id: 'VIEWINGS', label: 'Viewings' },
  { id: 'LEASING', label: 'Leasing' },
  { id: 'PAYMENTS', label: 'Payments' },
  { id: 'SECURITY', label: 'Security' },
];

export const AdminEmailTemplatesView: React.FC<AdminEmailTemplatesViewProps> = ({
  adminUser,
  onToast,
}) => {
  const [templates, setTemplates] = useState<EmailTemplateRecord[]>([]);
  const [selectedKey, setSelectedKey] = useState<EmailTemplateKey>('WELCOME');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | EmailTemplateCategory>('ALL');

  const [draftSubject, setDraftSubject] = useState('');
  const [draftHtml, setDraftHtml] = useState('');
  const [draftText, setDraftText] = useState('');
  const [sampleVars, setSampleVars] = useState<Record<string, string>>({});

  const [editorTab, setEditorTab] = useState<'html' | 'text'>('html');
  const [previewMode, setPreviewMode] = useState<'html' | 'text'>('html');
  const [showSampleVars, setShowSampleVars] = useState(false);

  const [preview, setPreview] = useState<RenderedPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const [accessError, setAccessError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [testEmail, setTestEmail] = useState(
    () => adminUser?.email || authClient.getStoredUser()?.email || 'admin@roomee.co.ke'
  );

  const activeFieldRef = useRef<EditorField>('htmlBody');
  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const htmlTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const textTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.key === selectedKey) || null,
    [templates, selectedKey]
  );

  const isDirty = useMemo(() => {
    if (!selectedTemplate) return false;
    return (
      draftSubject !== selectedTemplate.subject ||
      draftHtml !== selectedTemplate.htmlBody ||
      draftText !== selectedTemplate.textBody
    );
  }, [selectedTemplate, draftSubject, draftHtml, draftText]);

  const filteredTemplates = useMemo(() => {
    if (categoryFilter === 'ALL') return templates;
    return templates.filter((t) => t.category === categoryFilter);
  }, [templates, categoryFilter]);

  const hydrateDraftFromTemplate = useCallback((tpl: EmailTemplateRecord) => {
    setDraftSubject(tpl.subject);
    setDraftHtml(tpl.htmlBody);
    setDraftText(tpl.textBody);
    setSampleVars({ ...tpl.sampleData });
  }, []);

  const fetchPreview = useCallback(
    async (
      key: EmailTemplateKey,
      subject: string,
      htmlBody: string,
      textBody: string,
      variables: Record<string, string>
    ) => {
      setPreviewLoading(true);
      try {
        const res = await authClient.authFetch(`/api/admin/email-templates/${key}/preview`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subject, htmlBody, textBody, variables }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.preview) {
          setPreview(data.preview);
        }
      } catch {
        // Leave last preview visible cleanly on transient fetch error
      } finally {
        setPreviewLoading(false);
      }
    },
    []
  );

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const res = await authClient.authFetch('/api/admin/email-templates');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAccessError(
          data?.error || 'Super Admin authorization is required to manage email templates.'
        );
        setTemplates([]);
        return;
      }

      const list: EmailTemplateRecord[] = Array.isArray(data?.templates) ? data.templates : [];
      setTemplates(list);
      const initial = list.find((t) => t.key === selectedKey) || list[0];
      if (initial) {
        setSelectedKey(initial.key);
        hydrateDraftFromTemplate(initial);
        void fetchPreview(
          initial.key,
          initial.subject,
          initial.htmlBody,
          initial.textBody,
          initial.sampleData
        );
      }
    } catch {
      setAccessError('Unable to reach the Email Template Manager service.');
    } finally {
      setLoading(false);
    }
  }, [fetchPreview, hydrateDraftFromTemplate, selectedKey]);

  useEffect(() => {
    void loadTemplates();
    // Load template catalog once on mount / role change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminUser?.role]);

  // Debounced live preview whenever draft or sample variables change
  useEffect(() => {
    if (!selectedTemplate || accessError) return;
    const timer = window.setTimeout(() => {
      void fetchPreview(selectedTemplate.key, draftSubject, draftHtml, draftText, sampleVars);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [selectedTemplate, draftSubject, draftHtml, draftText, sampleVars, accessError, fetchPreview]);

  const handleSelectTemplate = (tpl: EmailTemplateRecord) => {
    setSelectedKey(tpl.key);
    hydrateDraftFromTemplate(tpl);
    setFeedback(null);
  };

  const insertVariableToken = (varKey: string) => {
    const token = `{{${varKey}}}`;
    const field = activeFieldRef.current;
    const el =
      field === 'subject'
        ? subjectInputRef.current
        : field === 'textBody'
        ? textTextareaRef.current
        : htmlTextareaRef.current;

    const currentVal =
      field === 'subject' ? draftSubject : field === 'textBody' ? draftText : draftHtml;

    let nextVal = `${currentVal}${token}`;
    let nextCursor = nextVal.length;

    if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      nextVal = `${currentVal.slice(0, start)}${token}${currentVal.slice(end)}`;
      nextCursor = start + token.length;
    }

    if (field === 'subject') {
      setDraftSubject(nextVal);
    } else if (field === 'textBody') {
      setDraftText(nextVal);
      setEditorTab('text');
    } else {
      setDraftHtml(nextVal);
      setEditorTab('html');
    }

    window.requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await authClient.authFetch(
        `/api/admin/email-templates/${selectedTemplate.key}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: draftSubject,
            htmlBody: draftHtml,
            textBody: draftText,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.template) {
        setFeedback({ type: 'error', message: data?.error || 'Could not save template.' });
        return;
      }

      const updated: EmailTemplateRecord = data.template;
      setTemplates((prev) => prev.map((t) => (t.key === updated.key ? updated : t)));
      hydrateDraftFromTemplate(updated);
      const msg = data.message || `Saved '${updated.name}' template.`;
      setFeedback({ type: 'success', message: msg });
      onToast(msg);
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving template.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetTemplate = async () => {
    if (!selectedTemplate) return;
    setResetting(true);
    setFeedback(null);

    try {
      const res = await authClient.authFetch(
        `/api/admin/email-templates/${selectedTemplate.key}/reset`,
        { method: 'POST' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.template) {
        setFeedback({ type: 'error', message: data?.error || 'Could not reset template.' });
        return;
      }

      const restored: EmailTemplateRecord = data.template;
      setTemplates((prev) => prev.map((t) => (t.key === restored.key ? restored : t)));
      hydrateDraftFromTemplate(restored);
      const msg = data.message || `Restored '${restored.name}' to factory default.`;
      setFeedback({ type: 'success', message: msg });
      onToast(msg);
    } catch {
      setFeedback({ type: 'error', message: 'Network error while resetting template.' });
    } finally {
      setResetting(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setSendingTest(true);
    setFeedback(null);

    try {
      const res = await authClient.authFetch(
        `/api/admin/email-templates/${selectedTemplate.key}/test-send`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            toEmail: testEmail.trim(),
            subject: draftSubject,
            htmlBody: draftHtml,
            textBody: draftText,
            variables: sampleVars,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: 'error',
          message:
            data?.error || 'Failed to dispatch test email. Verify SMTP settings under System Settings.',
        });
        return;
      }

      const msg = data.message || `Test email sent to ${testEmail.trim()}.`;
      setFeedback({ type: 'success', message: msg });
      onToast(msg);
    } catch {
      setFeedback({ type: 'error', message: 'Network error while sending test email.' });
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <div className="roomee-glass-panel rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="roomee-skeleton h-5 w-52 rounded-lg" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-3 roomee-skeleton h-64 rounded-2xl" />
          <div className="xl:col-span-5 roomee-skeleton h-64 rounded-2xl" />
          <div className="xl:col-span-4 roomee-skeleton h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="max-w-2xl roomee-glass-panel border border-rose-500/30 rounded-2xl p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Super Admin Authorization Required
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {accessError}
            </p>
            {adminUser?.role && (
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                Active session role: {adminUser.role}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadTemplates()}
          className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry Authorization Check</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Centralized Email Template Manager
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Edit automated HTML and plain text email templates delivered through the configured SMTP gateway.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedTemplate && (
            <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 px-2.5 py-1.5 rounded-lg bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10">
              v{selectedTemplate.version} · {selectedTemplate.isCustomized ? 'Customized' : 'Factory Default'}
            </div>
          )}

          <button
            type="button"
            onClick={handleResetTemplate}
            disabled={resetting || !selectedTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{resetting ? 'Restoring...' : 'Restore Default'}</span>
          </button>

          <button
            type="submit"
            form="email-template-editor-form"
            disabled={saving || !isDirty}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : isDirty ? 'Save Template' : 'Saved'}</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Main 3-Pane Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Template Directory (3 cols) */}
        <aside className="xl:col-span-3 roomee-glass-panel rounded-2xl overflow-hidden">
          <div className="p-3 border-b border-slate-200/80 dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Notification Templates
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {filteredTemplates.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {CATEGORY_TABS.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F766E] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-slate-200/70 dark:divide-white/10">
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.key === selectedKey;
              return (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 ring-1 ring-inset ring-[#0F766E]/30 dark:ring-[#14B8A6]/35'
                      : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-bold truncate ${
                          isSelected
                            ? 'text-[#0F766E] dark:text-[#14B8A6]'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tpl.name}
                      </span>
                      {tpl.isCustomized && (
                        <span
                          title="Customized by Super Admin"
                          className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                        />
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">{tpl.key}</p>
                  </div>

                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                    v{tpl.version}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Editor Workspace (5 cols) */}
        <section className="xl:col-span-5 roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
          {selectedTemplate && (
            <form
              id="email-template-editor-form"
              onSubmit={handleSaveTemplate}
              className="space-y-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {selectedTemplate.name}
                  </h3>
                  {selectedTemplate.updatedAt && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Updated {new Date(selectedTemplate.updatedAt).toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedTemplate.description}
                </p>
              </div>

              {/* Subject Field */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="template-subject-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Email Subject Line
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {draftSubject.length}/200
                  </span>
                </div>
                <input
                  id="template-subject-input"
                  ref={subjectInputRef}
                  type="text"
                  maxLength={200}
                  required
                  value={draftSubject}
                  onFocus={() => {
                    activeFieldRef.current = 'subject';
                  }}
                  onChange={(e) => setDraftSubject(e.target.value)}
                  className="roomee-glass-input w-full px-3 min-h-[40px] rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100"
                  placeholder="Enter email subject..."
                />
              </div>

              {/* Click-to-Insert Dynamic Variables */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Insert Variable Into Focused Field
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSampleVars((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>{showSampleVars ? 'Hide Sample Values' : 'Edit Sample Values'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {selectedTemplate.availableVariables.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariableToken(v.key)}
                      title={`Insert {{${v.key}}} (${v.label})`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/[0.04] hover:border-[#0F766E] dark:hover:border-[#14B8A6] text-[11px] font-mono text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-[#0F766E] dark:text-[#14B8A6]" />
                      <span>{`{{${v.key}}}`}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sample Variable Inputs for Live Preview */}
              {showSampleVars && (
                <div className="roomee-glass-card p-3 rounded-xl space-y-2">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Sample Payload Used for Preview &amp; Test Send
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedTemplate.availableVariables.map((v) => (
                      <div key={v.key}>
                        <label
                          htmlFor={`sample-var-${v.key}`}
                          className="block text-[10px] font-mono text-slate-500 dark:text-slate-400 mb-0.5"
                        >
                          {v.label} ({v.key})
                        </label>
                        <input
                          id={`sample-var-${v.key}`}
                          type="text"
                          value={sampleVars[v.key] ?? ''}
                          onChange={(e) =>
                            setSampleVars((prev) => ({ ...prev, [v.key]: e.target.value }))
                          }
                          className="roomee-glass-input w-full px-2.5 py-1.5 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* HTML vs Plain Text Tabs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditorTab('html');
                        activeFieldRef.current = 'htmlBody';
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                        editorTab === 'html'
                          ? 'border-[#0F766E] text-[#0F766E] dark:text-[#14B8A6] dark:border-[#14B8A6]'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>HTML Body</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorTab('text');
                        activeFieldRef.current = 'textBody';
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                        editorTab === 'text'
                          ? 'border-[#0F766E] text-[#0F766E] dark:text-[#14B8A6] dark:border-[#14B8A6]'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Plain Text Body</span>
                    </button>
                  </div>

                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {editorTab === 'html'
                      ? `${draftHtml.length.toLocaleString()} chars`
                      : `${draftText.length.toLocaleString()} chars`}
                  </span>
                </div>

                {editorTab === 'html' ? (
                  <textarea
                    id="template-html-textarea"
                    ref={htmlTextareaRef}
                    rows={14}
                    required
                    value={draftHtml}
                    onFocus={() => {
                      activeFieldRef.current = 'htmlBody';
                    }}
                    onChange={(e) => setDraftHtml(e.target.value)}
                    spellCheck={false}
                    className="roomee-glass-input w-full p-3 rounded-xl font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100 resize-y"
                  />
                ) : (
                  <textarea
                    id="template-text-textarea"
                    ref={textTextareaRef}
                    rows={14}
                    required
                    value={draftText}
                    onFocus={() => {
                      activeFieldRef.current = 'textBody';
                    }}
                    onChange={(e) => setDraftText(e.target.value)}
                    className="roomee-glass-input w-full p-3 rounded-xl font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100 resize-y"
                  />
                )}
              </div>
            </form>
          )}
        </section>

        {/* Right: Sandboxed Live Preview & Test Dispatch (4 cols) */}
        <aside className="xl:col-span-4 roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Safe Live Preview
              </h3>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setPreviewMode('html')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  previewMode === 'html'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('text')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  previewMode === 'text'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Plain Text
              </button>
            </div>
          </div>

          {/* Rendered Subject Line */}
          <div className="roomee-glass-card p-3 rounded-xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Rendered Subject
              </span>
              {previewLoading && (
                <span className="text-[10px] font-mono text-[#0F766E] dark:text-[#14B8A6]">
                  Rendering...
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 break-words">
              {preview?.subject || draftSubject || '—'}
            </p>
          </div>

          {/* Sandboxed Email Canvas (zero dangerouslySetInnerHTML) */}
          {previewMode === 'html' ? (
            <iframe
              title={`Preview for ${selectedTemplate?.name || 'email template'}`}
              sandbox=""
              srcDoc={preview?.html || ''}
              className="w-full h-[360px] rounded-xl border border-slate-200/80 dark:border-white/10 bg-white"
            />
          ) : (
            <pre className="w-full h-[360px] overflow-auto p-3.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#0B1220] font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
              {preview?.text || draftText}
            </pre>
          )}

          {/* Test Send via SMTP */}
          <form
            onSubmit={handleSendTest}
            className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2.5"
          >
            <label
              htmlFor="template-test-recipient"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Send Test Dispatch via SMTP
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="template-test-recipient"
                type="email"
                required
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="recipient@example.com"
                className="roomee-glass-input flex-1 px-3 min-h-[40px] rounded-xl text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={sendingTest || !selectedTemplate}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingTest ? 'Sending...' : 'Send Test Email'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Dispatches your current draft with sample variables through the live SMTP/Resend transport.
            </p>
          </form>
        </aside>
      </div>
    </div>
  );
};
