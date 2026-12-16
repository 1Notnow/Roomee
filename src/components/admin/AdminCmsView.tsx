import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Newspaper,
  PhoneCall,
  ShieldCheck,
  Inbox,
  Plus,
  Trash2,
  Pencil,
  Eye,
  EyeOff,
  Save,
  Check,
  X,
  ExternalLink,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { useCmsContent } from '../../context/CmsContentContext.tsx';
import type {
  BlogCoverTone,
  BlogPostItem,
  CmsAdminState,
  CmsPageKey,
  ContactChannelItem,
  ContactChannelType,
  ContactFaqItem,
  ContactInquiryStatus,
  LegalSectionItem,
  RefundRequestStatus,
} from '../../types/cms.ts';

interface AdminCmsViewProps {
  onToast: (msg: string) => void;
}

type CmsEditorTab = 'contact' | 'blog' | 'refunds' | 'terms' | 'privacy' | 'inquiries' | 'refund_requests';

export const AdminCmsView: React.FC<AdminCmsViewProps> = ({ onToast }) => {
  const { applyPublicCms, openPublicPage } = useCmsContent();
  const [cmsState, setCmsState] = useState<CmsAdminState | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CmsEditorTab>('contact');

  // Contact form fields
  const [contactDraft, setContactDraft] = useState({
    headline: '',
    subtitle: '',
    supportEmail: '',
    supportPhone: '',
    officeAddress: '',
    officeHours: '',
    formTitle: '',
    formSubmitLabel: '',
  });
  const [newChannel, setNewChannel] = useState({
    label: '',
    value: '',
    detail: '',
    channelType: 'email' as ContactChannelType,
  });
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [channelEditDraft, setChannelEditDraft] = useState<{
    label: string;
    value: string;
    detail: string;
    channelType: ContactChannelType;
  } | null>(null);

  const [newFaq, setNewFaq] = useState({ question: '', answer: '' });
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqEditDraft, setFaqEditDraft] = useState<{ question: string; answer: string } | null>(null);

  // Blog editor fields
  const [blogMetaDraft, setBlogMetaDraft] = useState({ headline: '', subtitle: '' });
  const [showPostForm, setShowPostForm] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postForm, setPostForm] = useState({
    title: '',
    category: 'Market Insights',
    authorName: 'Roomee Editorial',
    authorRole: 'Marketplace Research',
    summary: '',
    content: '',
    readTimeMinutes: 4,
    publishedAt: new Date().toISOString().slice(0, 10),
    coverTone: 'teal' as BlogCoverTone,
    coverImageUrl: '',
    featured: false,
    enabled: true,
  });

  // Legal & Refund Policy editor fields
  const [legalMetaDraft, setLegalMetaDraft] = useState({
    title: '',
    subtitle: '',
    version: 'v2.4',
    effectiveDate: '',
    introText: '',
    supportEmail: 'refunds@roomee.co.ke',
    supportPhone: '+254 709 884 000',
  });
  const [newLegalSection, setNewLegalSection] = useState({ title: '', body: '' });
  const [editingLegalSecId, setEditingLegalSecId] = useState<string | null>(null);
  const [legalSecDraft, setLegalSecDraft] = useState<{ title: string; body: string } | null>(null);

  // Inline removal confirmation id
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const syncDraftsFromState = useCallback((next: CmsAdminState, currentTab: CmsEditorTab) => {
    setContactDraft({
      headline: next.contact.headline,
      subtitle: next.contact.subtitle,
      supportEmail: next.contact.supportEmail,
      supportPhone: next.contact.supportPhone,
      officeAddress: next.contact.officeAddress,
      officeHours: next.contact.officeHours,
      formTitle: next.contact.formTitle,
      formSubmitLabel: next.contact.formSubmitLabel,
    });
    setBlogMetaDraft({
      headline: next.blog.headline,
      subtitle: next.blog.subtitle,
    });
    if (currentTab === 'terms' || currentTab === 'privacy') {
      const doc = next[currentTab];
      setLegalMetaDraft((prev) => ({
        ...prev,
        title: doc.title,
        subtitle: doc.subtitle,
        version: doc.version,
        effectiveDate: doc.effectiveDate,
        introText: doc.introText,
      }));
    } else if (currentTab === 'refunds' && next.refunds) {
      setLegalMetaDraft({
        title: next.refunds.title,
        subtitle: next.refunds.subtitle,
        version: next.refunds.version,
        effectiveDate: next.refunds.effectiveDate,
        introText: next.refunds.introText,
        supportEmail: next.refunds.supportEmail,
        supportPhone: next.refunds.supportPhone,
      });
    }
  }, []);

  const loadAdminCms = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await authClient.authFetch('/api/admin/cms');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data.cms) {
        setErrorBanner(data?.error || 'Could not load CMS configuration.');
        return;
      }
      setCmsState(data.cms);
      syncDraftsFromState(data.cms, activeTab);
      if (data.publicSnapshot) applyPublicCms(data.publicSnapshot);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error loading CMS manager.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, applyPublicCms, syncDraftsFromState]);

  useEffect(() => {
    void loadAdminCms();
  }, [loadAdminCms]);

  useEffect(() => {
    if (!cmsState) return;
    if (activeTab === 'terms' || activeTab === 'privacy') {
      const doc = cmsState[activeTab];
      setLegalMetaDraft((prev) => ({
        ...prev,
        title: doc.title,
        subtitle: doc.subtitle,
        version: doc.version,
        effectiveDate: doc.effectiveDate,
        introText: doc.introText,
      }));
      setEditingLegalSecId(null);
      setLegalSecDraft(null);
    } else if (activeTab === 'refunds' && cmsState.refunds) {
      setLegalMetaDraft({
        title: cmsState.refunds.title,
        subtitle: cmsState.refunds.subtitle,
        version: cmsState.refunds.version,
        effectiveDate: cmsState.refunds.effectiveDate,
        introText: cmsState.refunds.introText,
        supportEmail: cmsState.refunds.supportEmail,
        supportPhone: cmsState.refunds.supportPhone,
      });
      setEditingLegalSecId(null);
      setLegalSecDraft(null);
    }
    setConfirmDeleteId(null);
  }, [activeTab, cmsState]);

  const callCmsApi = async (
    url: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body?: Record<string, any>,
    busyKey = 'saving'
  ) => {
    setSavingKey(busyKey);
    setErrorBanner(null);
    try {
      const res = await authClient.authFetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setErrorBanner(data?.error || 'CMS update failed.');
        return null;
      }
      if (data.publicSnapshot) {
        applyPublicCms(data.publicSnapshot);
      }
      setCmsState((prev) => {
        if (!prev) return prev;
        if (data.cms) return data.cms;
        const next = { ...prev };
        if (data.contact) next.contact = data.contact;
        if (data.blog) next.blog = data.blog;
        if (data.refunds) next.refunds = data.refunds;
        if (data.inquiries) next.inquiries = data.inquiries;
        if (data.refundRequests) next.refundRequests = data.refundRequests;
        if (data.docType === 'terms' && data.document) next.terms = data.document;
        if (data.docType === 'privacy' && data.document) next.privacy = data.document;
        return next;
      });
      if (data.message) onToast(data.message);
      return data;
    } catch (err: any) {
      setErrorBanner(err?.message || 'Network error saving CMS changes.');
      return null;
    } finally {
      setSavingKey(null);
    }
  };

  const handleTogglePage = async (pageKey: CmsPageKey, nextEnabled: boolean) => {
    await callCmsApi(
      `/api/admin/cms/pages/${pageKey}/status`,
      'PATCH',
      { enabled: nextEnabled },
      `toggle-${pageKey}`
    );
  };

  const openNewPostForm = () => {
    setEditingPostId(null);
    setPostForm({
      title: '',
      category: 'Market Insights',
      authorName: 'Roomee Editorial',
      authorRole: 'Marketplace Research',
      summary: '',
      content: '',
      readTimeMinutes: 4,
      publishedAt: new Date().toISOString().slice(0, 10),
      coverTone: 'teal',
      coverImageUrl: '',
      featured: false,
      enabled: true,
    });
    setShowPostForm(true);
  };

  const openEditPostForm = (post: BlogPostItem) => {
    setEditingPostId(post.id);
    setPostForm({
      title: post.title,
      category: post.category,
      authorName: post.authorName,
      authorRole: post.authorRole,
      summary: post.summary,
      content: post.paragraphs.join('\n\n'),
      readTimeMinutes: post.readTimeMinutes,
      publishedAt: post.publishedAt,
      coverTone: post.coverTone,
      coverImageUrl: post.coverImageUrl || '',
      featured: post.featured,
      enabled: post.enabled,
    });
    setShowPostForm(true);
  };

  const handleSaveBlogPost = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...postForm,
      paragraphs: postForm.content
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    };
    const res = editingPostId
      ? await callCmsApi(`/api/admin/cms/blog/posts/${editingPostId}`, 'PATCH', payload, 'save-post')
      : await callCmsApi('/api/admin/cms/blog/posts', 'POST', payload, 'save-post');

    if (res) {
      setShowPostForm(false);
      setEditingPostId(null);
    }
  };

  if (loading && !cmsState) {
    return (
      <div className="roomee-glass-panel rounded-3xl p-8 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
        Loading public pages &amp; CMS configuration...
      </div>
    );
  }

  if (!cmsState) {
    return (
      <div className="roomee-glass-panel rounded-3xl border-rose-500/30 p-6 space-y-3 text-xs">
        <p className="text-[#DC2626] dark:text-rose-300 font-semibold">
          {errorBanner || 'Unable to load CMS data.'}
        </p>
        <button
          type="button"
          onClick={() => void loadAdminCms()}
          className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold cursor-pointer transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const pageSummaries: Array<{
    key: CmsPageKey;
    label: string;
    enabled: boolean;
    detail: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'contact',
      label: 'Contact Page',
      enabled: cmsState.contact.enabled,
      detail: `${cmsState.contact.channels.filter((c) => c.enabled).length} channels · ${cmsState.contact.faqs.filter((f) => f.enabled).length} FAQs`,
      icon: <PhoneCall className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />,
    },
    {
      key: 'blog',
      label: 'Blog Page',
      enabled: cmsState.blog.enabled,
      detail: `${cmsState.blog.posts.filter((p) => p.enabled).length} of ${cmsState.blog.posts.length} articles live`,
      icon: <Newspaper className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
    },
    {
      key: 'terms',
      label: 'Terms & Conditions',
      enabled: cmsState.terms.enabled,
      detail: `${cmsState.terms.version} · ${cmsState.terms.sections.filter((s) => s.enabled).length} active clauses`,
      icon: <FileText className="w-4 h-4 text-[#F59E0B] dark:text-amber-400" />,
    },
    {
      key: 'privacy',
      label: 'Privacy Policy',
      enabled: cmsState.privacy.enabled,
      detail: `${cmsState.privacy.version} · ${cmsState.privacy.sections.filter((s) => s.enabled).length} active clauses`,
      icon: <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />,
    },
    {
      key: 'refunds',
      label: 'Refunds Page',
      enabled: cmsState.refunds.enabled,
      detail: `${cmsState.refunds.version} · ${(cmsState.refundRequests || []).length} customer tickets`,
      icon: <RotateCcw className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />,
    },
  ];

  const newInquiriesCount = cmsState.inquiries.filter((i) => i.status === 'NEW').length;
  const openRefundRequestsCount = (cmsState.refundRequests || []).filter(
    (r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW'
  ).length;

  return (
    <div className="space-y-5 max-w-6xl animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            Site Pages &amp; Content Management (CMS)
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Enable or disable public pages, publish housing blog articles, manage support channels, and maintain legal terms.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminCms()}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl roomee-glass-card hover:border-[#0F766E]/40 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6] ${loading ? 'animate-spin' : ''}`} />
          <span>Sync CMS</span>
        </button>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="p-3 rounded-2xl border border-rose-500/30 bg-[#DC2626]/10 dark:bg-rose-950/40 text-xs text-[#DC2626] dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="font-semibold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 5 Public Page Enable/Disable Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {pageSummaries.map((page) => (
          <div
            key={page.key}
            className="roomee-glass-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-900/5 dark:bg-white/10 flex items-center justify-center shrink-0">
                  {page.icon}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                    {page.label}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate tabular-nums">
                    {page.detail}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                disabled={savingKey === `toggle-${page.key}`}
                onClick={() => void handleTogglePage(page.key, !page.enabled)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  page.enabled
                    ? 'bg-[#16A34A] hover:bg-emerald-600 text-white'
                    : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-300/80 dark:hover:bg-white/15'
                }`}
              >
                {page.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{page.enabled ? 'Enabled' : 'Disabled'}</span>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab(page.key)}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => openPublicPage(page.key)}
                  title={`Preview ${page.label}`}
                  className="p-1.5 rounded-xl text-slate-500 dark:text-[#94A3B8] hover:text-[#0F766E] dark:hover:text-[#14B8A6] hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="CMS Editor Sections"
        className="flex items-center gap-1.5 p-1 rounded-2xl roomee-glass-panel w-fit max-w-full overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'contact', label: 'Contact Page' },
            { id: 'blog', label: `Blog (${cmsState.blog.posts.length})` },
            { id: 'refunds', label: `Refunds (${cmsState.refunds.sections.length})` },
            { id: 'terms', label: `Terms (${cmsState.terms.sections.length})` },
            { id: 'privacy', label: `Privacy (${cmsState.privacy.sections.length})` },
            {
              id: 'inquiries',
              label: `Inquiries${newInquiriesCount > 0 ? ` (${newInquiriesCount} New)` : ` (${cmsState.inquiries.length})`}`,
            },
            {
              id: 'refund_requests',
              label: `Refund Tickets${openRefundRequestsCount > 0 ? ` (${openRefundRequestsCount} Open)` : ` (${(cmsState.refundRequests || []).length})`}`,
            },
          ] as Array<{ id: CmsEditorTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: CONTACT PAGE EDITOR                                           */}
      {/* ==================================================================== */}
      {activeTab === 'contact' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void callCmsApi('/api/admin/cms/contact', 'PUT', contactDraft, 'save-contact');
            }}
            className="roomee-glass-panel rounded-3xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Contact Page Header &amp; Primary Details
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Displayed to visitors, hunters, and landlords when the Contact page is enabled.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingKey === 'save-contact'}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingKey === 'save-contact' ? 'Saving...' : 'Save Contact Details'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Page Headline
                </label>
                <input
                  type="text"
                  required
                  value={contactDraft.headline}
                  onChange={(e) => setContactDraft({ ...contactDraft, headline: e.target.value })}
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Subtitle / Intro Text
                </label>
                <textarea
                  rows={2}
                  value={contactDraft.subtitle}
                  onChange={(e) => setContactDraft({ ...contactDraft, subtitle: e.target.value })}
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Support Email
                </label>
                <input
                  type="email"
                  required
                  value={contactDraft.supportEmail}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, supportEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Support Phone
                </label>
                <input
                  type="text"
                  required
                  value={contactDraft.supportPhone}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, supportPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Office Address
                </label>
                <input
                  type="text"
                  value={contactDraft.officeAddress}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, officeAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Operating Hours
                </label>
                <input
                  type="text"
                  value={contactDraft.officeHours}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, officeHours: e.target.value })
                  }
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Inquiry Form Title
                </label>
                <input
                  type="text"
                  value={contactDraft.formTitle}
                  onChange={(e) => setContactDraft({ ...contactDraft, formTitle: e.target.value })}
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Submit Button Label
                </label>
                <input
                  type="text"
                  value={contactDraft.formSubmitLabel}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, formSubmitLabel: e.target.value })
                  }
                  className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
                />
              </div>
            </div>
          </form>

          {/* Contact Channels CRUD */}
          <div className="roomee-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Direct Contact Channels ({cmsState.contact.channels.length})
            </h3>

            <div className="space-y-2.5">
              {cmsState.contact.channels.map((ch: ContactChannelItem) => (
                <div
                  key={ch.id}
                  className="p-3.5 rounded-2xl roomee-glass-card space-y-2"
                >
                  {editingChannelId === ch.id && channelEditDraft ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={channelEditDraft.label}
                        onChange={(e) =>
                          setChannelEditDraft({ ...channelEditDraft, label: e.target.value })
                        }
                        placeholder="Label"
                        className="px-3 py-2 roomee-glass-input text-xs"
                      />
                      <input
                        type="text"
                        value={channelEditDraft.value}
                        onChange={(e) =>
                          setChannelEditDraft({ ...channelEditDraft, value: e.target.value })
                        }
                        placeholder="Email, phone or address"
                        className="px-3 py-2 roomee-glass-input text-xs"
                      />
                      <input
                        type="text"
                        value={channelEditDraft.detail}
                        onChange={(e) =>
                          setChannelEditDraft({ ...channelEditDraft, detail: e.target.value })
                        }
                        placeholder="Description"
                        className="px-3 py-2 roomee-glass-input text-xs sm:col-span-2"
                      />
                      <div className="sm:col-span-2 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChannelId(null);
                            setChannelEditDraft(null);
                          }}
                          className="px-3 py-1.5 rounded-xl roomee-glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await callCmsApi(
                              `/api/admin/cms/contact/channels/${ch.id}`,
                              'PATCH',
                              channelEditDraft,
                              `ch-${ch.id}`
                            );
                            if (ok) {
                              setEditingChannelId(null);
                              setChannelEditDraft(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save Channel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{ch.label}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6] truncate">
                            {ch.value}
                          </span>
                        </div>
                        {ch.detail && (
                          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                            {ch.detail}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/contact/channels/${ch.id}`,
                              'PATCH',
                              { enabled: !ch.enabled },
                              `ch-toggle-${ch.id}`
                            )
                          }
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                            ch.enabled
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {ch.enabled ? 'Visible' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChannelId(ch.id);
                            setChannelEditDraft({
                              label: ch.label,
                              value: ch.value,
                              detail: ch.detail,
                              channelType: ch.channelType,
                            });
                          }}
                          className="p-1.5 rounded-xl roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-[#0F766E]/40 cursor-pointer"
                          aria-label={`Edit ${ch.label}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/contact/channels/${ch.id}`,
                              'DELETE',
                              undefined,
                              `ch-del-${ch.id}`
                            )
                          }
                          className="p-1.5 rounded-xl border border-rose-500/30 text-[#DC2626] dark:text-rose-400 hover:bg-[#DC2626]/10 cursor-pointer"
                          aria-label={`Remove ${ch.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add Channel Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callCmsApi(
                  '/api/admin/cms/contact/channels',
                  'POST',
                  newChannel,
                  'add-channel'
                );
                if (res) {
                  setNewChannel({ label: '', value: '', detail: '', channelType: 'email' });
                }
              }}
              className="pt-3 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-2.5"
            >
              <input
                type="text"
                required
                value={newChannel.label}
                onChange={(e) => setNewChannel({ ...newChannel, label: e.target.value })}
                placeholder="Channel title (e.g. Media Desk)"
                className="px-3 py-2 roomee-glass-input text-base sm:text-xs"
              />
              <input
                type="text"
                required
                value={newChannel.value}
                onChange={(e) => setNewChannel({ ...newChannel, value: e.target.value })}
                placeholder="Value (email, phone, location)"
                className="px-3 py-2 roomee-glass-input text-base sm:text-xs"
              />
              <input
                type="text"
                value={newChannel.detail}
                onChange={(e) => setNewChannel({ ...newChannel, detail: e.target.value })}
                placeholder="Short helper note"
                className="px-3 py-2 roomee-glass-input text-base sm:text-xs"
              />
              <button
                type="submit"
                disabled={savingKey === 'add-channel'}
                className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Channel</span>
              </button>
            </form>
          </div>

          {/* Contact FAQs CRUD */}
          <div className="roomee-glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
              Quick Help FAQs on Contact Page ({cmsState.contact.faqs.length})
            </h3>

            <div className="space-y-2.5">
              {cmsState.contact.faqs.map((faq: ContactFaqItem) => (
                <div
                  key={faq.id}
                  className="p-3.5 rounded-2xl roomee-glass-card space-y-2"
                >
                  {editingFaqId === faq.id && faqEditDraft ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={faqEditDraft.question}
                        onChange={(e) =>
                          setFaqEditDraft({ ...faqEditDraft, question: e.target.value })
                        }
                        className="w-full px-3 py-2 roomee-glass-input text-xs"
                      />
                      <textarea
                        rows={2}
                        value={faqEditDraft.answer}
                        onChange={(e) =>
                          setFaqEditDraft({ ...faqEditDraft, answer: e.target.value })
                        }
                        className="w-full px-3 py-2 roomee-glass-input text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFaqId(null);
                            setFaqEditDraft(null);
                          }}
                          className="px-3 py-1.5 rounded-xl roomee-glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await callCmsApi(
                              `/api/admin/cms/contact/faqs/${faq.id}`,
                              'PATCH',
                              faqEditDraft,
                              `faq-${faq.id}`
                            );
                            if (ok) {
                              setEditingFaqId(null);
                              setFaqEditDraft(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save FAQ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">
                          {faq.question}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/contact/faqs/${faq.id}`,
                              'PATCH',
                              { enabled: !faq.enabled },
                              `faq-toggle-${faq.id}`
                            )
                          }
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                            faq.enabled
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {faq.enabled ? 'Visible' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFaqId(faq.id);
                            setFaqEditDraft({ question: faq.question, answer: faq.answer });
                          }}
                          className="p-1.5 rounded-xl roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-[#0F766E]/40 cursor-pointer"
                          aria-label="Edit FAQ"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/contact/faqs/${faq.id}`,
                              'DELETE',
                              undefined,
                              `faq-del-${faq.id}`
                            )
                          }
                          className="p-1.5 rounded-xl border border-rose-500/30 text-[#DC2626] dark:text-rose-400 hover:bg-[#DC2626]/10 cursor-pointer"
                          aria-label="Remove FAQ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callCmsApi('/api/admin/cms/contact/faqs', 'POST', newFaq, 'add-faq');
                if (res) setNewFaq({ question: '', answer: '' });
              }}
              className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2.5"
            >
              <input
                type="text"
                required
                value={newFaq.question}
                onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                placeholder="New FAQ question..."
                className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
              />
              <textarea
                rows={2}
                required
                value={newFaq.answer}
                onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                placeholder="Clear answer shown on the Contact page..."
                className="w-full px-3 py-2 roomee-glass-input text-base sm:text-xs"
              />
              <button
                type="submit"
                disabled={savingKey === 'add-faq'}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add FAQ Item</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: BLOG MANAGER                                                  */}
      {/* ==================================================================== */}
      {activeTab === 'blog' && (
        <div className="space-y-5">
          {/* Blog Intro Settings */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void callCmsApi('/api/admin/cms/blog', 'PUT', blogMetaDraft, 'save-blog-meta');
            }}
            className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-white/10">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Blog Header &amp; Editorial Intro
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingKey === 'save-blog-meta'}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-[#0F766E] dark:hover:border-[#14B8A6] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Header</span>
                </button>
                <button
                  type="button"
                  onClick={openNewPostForm}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Blog Post</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Blog Title
                </label>
                <input
                  type="text"
                  required
                  value={blogMetaDraft.headline}
                  onChange={(e) =>
                    setBlogMetaDraft({ ...blogMetaDraft, headline: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={blogMetaDraft.subtitle}
                  onChange={(e) =>
                    setBlogMetaDraft({ ...blogMetaDraft, subtitle: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </form>

          {/* Add / Edit Blog Post Form */}
          {showPostForm && (
            <form
              onSubmit={handleSaveBlogPost}
              className="roomee-glass-panel rounded-2xl border border-[#14B8A6]/60 p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-2.5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {editingPostId ? 'Edit Blog Post' : 'Publish New Blog Post'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowPostForm(false);
                    setEditingPostId(null);
                  }}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-900 dark:text-slate-100">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Headline</label>
                  <input
                    type="text"
                    required
                    value={postForm.title}
                    onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                    placeholder="e.g. Moving Checklist for First-Time Nairobi Renters"
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={postForm.category}
                    onChange={(e) => setPostForm({ ...postForm, category: e.target.value })}
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Publish Date</label>
                  <input
                    type="date"
                    value={postForm.publishedAt}
                    onChange={(e) => setPostForm({ ...postForm, publishedAt: e.target.value })}
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Author Name</label>
                  <input
                    type="text"
                    value={postForm.authorName}
                    onChange={(e) => setPostForm({ ...postForm, authorName: e.target.value })}
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Author Role</label>
                  <input
                    type="text"
                    value={postForm.authorRole}
                    onChange={(e) => setPostForm({ ...postForm, authorRole: e.target.value })}
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Short Summary</label>
                  <textarea
                    rows={2}
                    required
                    value={postForm.summary}
                    onChange={(e) => setPostForm({ ...postForm, summary: e.target.value })}
                    placeholder="Concise deck shown on the blog index..."
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Full Article Paragraphs (separate paragraphs with a blank line)
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={postForm.content}
                    onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
                    placeholder="Write paragraph 1 here...&#10;&#10;Write paragraph 2 here..."
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Optional Cover Image URL (or /local-path)
                  </label>
                  <input
                    type="text"
                    value={postForm.coverImageUrl}
                    onChange={(e) => setPostForm({ ...postForm, coverImageUrl: e.target.value })}
                    placeholder="/assets/... or https://..."
                    className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs"
                  />
                </div>
                <div className="flex items-end gap-4">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={postForm.featured}
                      onChange={(e) => setPostForm({ ...postForm, featured: e.target.checked })}
                      className="rounded border-slate-300 dark:border-white/20 accent-[#0F766E]"
                    />
                    <span>Feature at top</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={postForm.enabled}
                      onChange={(e) => setPostForm({ ...postForm, enabled: e.target.checked })}
                      className="rounded border-slate-300 dark:border-white/20 accent-[#0F766E]"
                    />
                    <span>Published (visible)</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowPostForm(false);
                    setEditingPostId(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200/80 dark:border-white/15 bg-white/70 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingKey === 'save-post'}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{editingPostId ? 'Update Article' : 'Publish Article'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Articles List */}
          <div className="space-y-3">
            {cmsState.blog.posts.map((post) => (
              <div
                key={post.id}
                className="roomee-glass-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                      {post.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.publishedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.readTimeMinutes} min read</span>
                    {post.featured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          Featured
                        </span>
                      </>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{post.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {post.summary}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void callCmsApi(
                        `/api/admin/cms/blog/posts/${post.id}`,
                        'PATCH',
                        { enabled: !post.enabled },
                        `post-toggle-${post.id}`
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      post.enabled
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {post.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditPostForm(post)}
                    className="p-2 rounded-lg border border-slate-200/80 dark:border-white/15 bg-white/60 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:border-[#0F766E] dark:hover:border-[#14B8A6] cursor-pointer"
                    aria-label={`Edit ${post.title}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === post.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await callCmsApi(
                          `/api/admin/cms/blog/posts/${post.id}`,
                          'DELETE',
                          undefined,
                          `post-del-${post.id}`
                        );
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Confirm Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(post.id)}
                      className="p-2 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                      aria-label={`Remove ${post.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {cmsState.blog.posts.length === 0 && (
              <div className="roomee-glass-card rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No blog articles yet. Click "New Blog Post" to publish your first article.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3 & 4: TERMS & CONDITIONS / PRIVACY POLICY EDITOR                */}
      {/* ==================================================================== */}
      {(activeTab === 'terms' || activeTab === 'privacy') && (
        <div className="space-y-5">
          {/* Legal Document Metadata */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void callCmsApi(
                `/api/admin/cms/legal/${activeTab}`,
                'PUT',
                legalMetaDraft,
                `save-${activeTab}-meta`
              );
            }}
            className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {activeTab === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'} Header
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Syncs live with sign-in/sign-up legal links and the public legal reader.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingKey === `save-${activeTab}-meta`}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Document Header</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Page Title
                </label>
                <input
                  type="text"
                  required
                  value={legalMetaDraft.title}
                  onChange={(e) => setLegalMetaDraft({ ...legalMetaDraft, title: e.target.value })}
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Version Label
                </label>
                <input
                  type="text"
                  value={legalMetaDraft.version}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, version: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Effective Date
                </label>
                <input
                  type="date"
                  value={legalMetaDraft.effectiveDate}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, effectiveDate: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={legalMetaDraft.subtitle}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, subtitle: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Intro Summary
                </label>
                <textarea
                  rows={2}
                  value={legalMetaDraft.introText}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, introText: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </form>

          {/* Legal Clauses / Sections List + Add Form */}
          <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Clauses &amp; Sections ({cmsState[activeTab].sections.length})
            </h3>

            <div className="space-y-2.5">
              {cmsState[activeTab].sections.map((sec: LegalSectionItem) => (
                <div
                  key={sec.id}
                  className="roomee-glass-card p-3.5 rounded-xl space-y-2"
                >
                  {editingLegalSecId === sec.id && legalSecDraft ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={legalSecDraft.title}
                        onChange={(e) =>
                          setLegalSecDraft({ ...legalSecDraft, title: e.target.value })
                        }
                        className="roomee-glass-input w-full px-3 py-2 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <textarea
                        rows={3}
                        value={legalSecDraft.body}
                        onChange={(e) =>
                          setLegalSecDraft({ ...legalSecDraft, body: e.target.value })
                        }
                        className="roomee-glass-input w-full px-3 py-2 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLegalSecId(null);
                            setLegalSecDraft(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await callCmsApi(
                              `/api/admin/cms/legal/${activeTab}/sections/${sec.id}`,
                              'PATCH',
                              legalSecDraft,
                              `sec-${sec.id}`
                            );
                            if (ok) {
                              setEditingLegalSecId(null);
                              setLegalSecDraft(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save Clause
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {sec.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {sec.body}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/legal/${activeTab}/sections/${sec.id}`,
                              'PATCH',
                              { enabled: !sec.enabled },
                              `sec-toggle-${sec.id}`
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                            sec.enabled
                              ? 'bg-[#0F766E] text-white'
                              : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {sec.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLegalSecId(sec.id);
                            setLegalSecDraft({ title: sec.title, body: sec.body });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#14B8A6] hover:text-[#0F766E] dark:hover:text-[#14B8A6] cursor-pointer transition-colors"
                          aria-label={`Edit ${sec.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === sec.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await callCmsApi(
                                `/api/admin/cms/legal/${activeTab}/sections/${sec.id}`,
                                'DELETE',
                                undefined,
                                `sec-del-${sec.id}`
                              );
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sec.id)}
                            className="p-1.5 rounded-lg border border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            aria-label={`Remove ${sec.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callCmsApi(
                  `/api/admin/cms/legal/${activeTab}/sections`,
                  'POST',
                  newLegalSection,
                  `add-${activeTab}-sec`
                );
                if (res) setNewLegalSection({ title: '', body: '' });
              }}
              className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2.5"
            >
              <input
                type="text"
                required
                value={newLegalSection.title}
                onChange={(e) => setNewLegalSection({ ...newLegalSection, title: e.target.value })}
                placeholder={`New ${activeTab === 'terms' ? 'Terms' : 'Privacy'} section heading...`}
                className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={3}
                required
                value={newLegalSection.body}
                onChange={(e) => setNewLegalSection({ ...newLegalSection, body: e.target.value })}
                placeholder="Write the section legal text..."
                className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={savingKey === `add-${activeTab}-sec`}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Section</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: PUBLIC CONTACT INQUIRIES INBOX                                */}
      {/* ==================================================================== */}
      {activeTab === 'inquiries' && (
        <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Contact Form Messages ({cmsState.inquiries.length})
              </h3>
            </div>
          </div>

          {cmsState.inquiries.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No messages submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {cmsState.inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="roomee-glass-card p-3.5 rounded-xl space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{inq.subject}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#0F766E] dark:text-[#14B8A6] font-medium">
                          {inq.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {inq.name} · {inq.email}
                        {inq.phone ? ` · ${inq.phone}` : ''} ·{' '}
                        {new Date(inq.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={inq.status}
                        onChange={(e) =>
                          void callCmsApi(
                            `/api/admin/cms/inquiries/${inq.id}`,
                            'PATCH',
                            { status: e.target.value as ContactInquiryStatus },
                            `inq-${inq.id}`
                          )
                        }
                        aria-label={`Status for ${inq.subject}`}
                        className="roomee-glass-input px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="NEW">NEW</option>
                        <option value="IN_PROGRESS">IN PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          void callCmsApi(
                            `/api/admin/cms/inquiries/${inq.id}`,
                            'DELETE',
                            undefined,
                            `inq-del-${inq.id}`
                          )
                        }
                        className="p-1.5 rounded-lg border border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        aria-label="Delete inquiry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {inq.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 6: REFUNDS PAGE POLICY EDITOR                                    */}
      {/* ==================================================================== */}
      {activeTab === 'refunds' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void callCmsApi('/api/admin/cms/refunds', 'PUT', legalMetaDraft, 'save-refunds-meta');
            }}
            className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/10">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Refunds Page Header &amp; Desk Contact
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Controls the public Refund Policy &amp; Escrow Protection page.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingKey === 'save-refunds-meta'}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Refunds Header</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Page Title
                </label>
                <input
                  type="text"
                  required
                  value={legalMetaDraft.title}
                  onChange={(e) => setLegalMetaDraft({ ...legalMetaDraft, title: e.target.value })}
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Version Label
                </label>
                <input
                  type="text"
                  value={legalMetaDraft.version}
                  onChange={(e) => setLegalMetaDraft({ ...legalMetaDraft, version: e.target.value })}
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Effective Date
                </label>
                <input
                  type="date"
                  value={legalMetaDraft.effectiveDate}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, effectiveDate: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Refunds Desk Email
                </label>
                <input
                  type="email"
                  required
                  value={legalMetaDraft.supportEmail}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, supportEmail: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Escrow Phone Line
                </label>
                <input
                  type="text"
                  required
                  value={legalMetaDraft.supportPhone}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, supportPhone: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={legalMetaDraft.subtitle}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, subtitle: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Intro Summary
                </label>
                <textarea
                  rows={2}
                  value={legalMetaDraft.introText}
                  onChange={(e) =>
                    setLegalMetaDraft({ ...legalMetaDraft, introText: e.target.value })
                  }
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </form>

          <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Refund Policy Clauses ({cmsState.refunds.sections.length})
            </h3>

            <div className="space-y-2.5">
              {cmsState.refunds.sections.map((sec: LegalSectionItem) => (
                <div key={sec.id} className="roomee-glass-card p-3.5 rounded-xl space-y-2">
                  {editingLegalSecId === sec.id && legalSecDraft ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={legalSecDraft.title}
                        onChange={(e) =>
                          setLegalSecDraft({ ...legalSecDraft, title: e.target.value })
                        }
                        className="roomee-glass-input w-full px-3 py-2 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <textarea
                        rows={3}
                        value={legalSecDraft.body}
                        onChange={(e) =>
                          setLegalSecDraft({ ...legalSecDraft, body: e.target.value })
                        }
                        className="roomee-glass-input w-full px-3 py-2 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLegalSecId(null);
                            setLegalSecDraft(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await callCmsApi(
                              `/api/admin/cms/refunds/sections/${sec.id}`,
                              'PATCH',
                              legalSecDraft,
                              `refsec-${sec.id}`
                            );
                            if (ok) {
                              setEditingLegalSecId(null);
                              setLegalSecDraft(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save Clause
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {sec.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {sec.body}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/refunds/sections/${sec.id}`,
                              'PATCH',
                              { enabled: !sec.enabled },
                              `refsec-toggle-${sec.id}`
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                            sec.enabled
                              ? 'bg-[#0F766E] text-white'
                              : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {sec.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLegalSecId(sec.id);
                            setLegalSecDraft({ title: sec.title, body: sec.body });
                          }}
                          className="p-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                          aria-label={`Edit ${sec.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void callCmsApi(
                              `/api/admin/cms/refunds/sections/${sec.id}`,
                              'DELETE',
                              undefined,
                              `refsec-del-${sec.id}`
                            )
                          }
                          className="p-1.5 rounded-lg border border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 cursor-pointer"
                          aria-label={`Remove ${sec.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await callCmsApi(
                  '/api/admin/cms/refunds/sections',
                  'POST',
                  newLegalSection,
                  'add-refund-sec'
                );
                if (res) setNewLegalSection({ title: '', body: '' });
              }}
              className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2.5"
            >
              <input
                type="text"
                required
                value={newLegalSection.title}
                onChange={(e) => setNewLegalSection({ ...newLegalSection, title: e.target.value })}
                placeholder="New refund policy section heading..."
                className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={3}
                required
                value={newLegalSection.body}
                onChange={(e) => setNewLegalSection({ ...newLegalSection, body: e.target.value })}
                placeholder="Write the refund policy clause..."
                className="roomee-glass-input w-full px-3 py-2 rounded-xl text-base sm:text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={savingKey === 'add-refund-sec'}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Refund Clause</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 7: PUBLIC REFUND REQUESTS QUEUE                                  */}
      {/* ==================================================================== */}
      {activeTab === 'refund_requests' && (
        <div className="roomee-glass-panel rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Submitted Refund Requests ({(cmsState.refundRequests || []).length})
              </h3>
            </div>
          </div>

          {(cmsState.refundRequests || []).length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No public refund requests submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {(cmsState.refundRequests || []).map((reqItem) => (
                <div key={reqItem.id} className="roomee-glass-card p-3.5 rounded-xl space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-mono font-bold text-[#0F766E] dark:text-[#14B8A6]">
                          {reqItem.ticketCode}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          KSh {Number(reqItem.amountKsh).toLocaleString()}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {reqItem.category.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {reqItem.requesterName} · {reqItem.requesterEmail} · Ref:{' '}
                        <span className="font-mono">{reqItem.transactionRef}</span> (
                        {reqItem.paymentRail.toUpperCase()})
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={reqItem.status}
                        onChange={(e) =>
                          void callCmsApi(
                            `/api/admin/cms/refund-requests/${reqItem.id}`,
                            'PATCH',
                            { status: e.target.value as RefundRequestStatus },
                            `rf-${reqItem.id}`
                          )
                        }
                        aria-label={`Status for ${reqItem.ticketCode}`}
                        className="roomee-glass-input px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="SUBMITTED">SUBMITTED</option>
                        <option value="UNDER_REVIEW">UNDER REVIEW</option>
                        <option value="APPROVED">APPROVED</option>
                        <option value="SETTLED">SETTLED</option>
                        <option value="DECLINED">DECLINED</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          void callCmsApi(
                            `/api/admin/cms/refund-requests/${reqItem.id}`,
                            'DELETE',
                            undefined,
                            `rf-del-${reqItem.id}`
                          )
                        }
                        className="p-1.5 rounded-lg border border-rose-200/80 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        aria-label="Delete refund request"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {reqItem.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
