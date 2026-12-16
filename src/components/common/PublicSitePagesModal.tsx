import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Phone,
  MapPin,
  Clock,
  Globe,
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FileText,
  ShieldCheck,
  Newspaper,
  PhoneCall,
  ArrowRight,
  Search,
  RotateCcw,
  Wallet,
  Copy,
  Check,
} from 'lucide-react';
import { useCmsContent } from '../../context/CmsContentContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { authClient } from '../../services/authClient.ts';
import { RoomeeLogo } from './RoomeeLogo.tsx';
import { publishPublicPageSeo } from '../../utils/seoManager.ts';
import type {
  BlogPageConfig,
  BlogPostItem,
  CmsPageKey,
  ContactChannelType,
  ContactPageConfig,
  LegalDocumentConfig,
  RefundPageConfig,
  RefundRequestCategory,
  RefundRequestRail,
} from '../../types/cms.ts';

function getChannelIcon(channelType: ContactChannelType) {
  switch (channelType) {
    case 'phone':
      return <Phone className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />;
    case 'address':
      return <MapPin className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />;
    case 'hours':
      return <Clock className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />;
    case 'link':
      return <Globe className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />;
    default:
      return <Mail className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />;
  }
}

export const PublicSitePagesModal: React.FC = () => {
  const { isDark } = useTheme();
  const { cms, activePublicPage, activeBlogSlugOrId, openPublicPage, closePublicPage } =
    useCmsContent();

  const [selectedPost, setSelectedPost] = useState<BlogPostItem | null>(null);
  const [blogSearch, setBlogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  // Public contact form state
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phone: '',
    category: 'General Inquiry',
    subject: '',
    message: '',
  });
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Refund Page state (Request submission, user payment quick-pick & status lookup)
  const [refundForm, setRefundForm] = useState<{
    requesterName: string;
    requesterEmail: string;
    requesterPhone: string;
    transactionRef: string;
    paymentRail: RefundRequestRail;
    category: RefundRequestCategory;
    amountKsh: string;
    reason: string;
  }>({
    requesterName: '',
    requesterEmail: '',
    requesterPhone: '',
    transactionRef: '',
    paymentRail: 'mpesa',
    category: 'VIEWING_FEE',
    amountKsh: '',
    reason: '',
  });
  const [recentUserPayments, setRecentUserPayments] = useState<
    Array<{ reference: string; amount: number; provider?: string; purpose?: string; date?: string }>
  >([]);
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [refundFeedback, setRefundFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    ticketCode?: string;
  } | null>(null);
  const [copiedTicket, setCopiedTicket] = useState(false);

  const [trackCode, setTrackCode] = useState('');
  const [trackingRefund, setTrackingRefund] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedRecord, setTrackedRecord] = useState<{
    ticketCode: string;
    transactionRef: string;
    category: string;
    paymentRail: string;
    amountKsh: number;
    status: string;
    adminNote?: string;
    createdAt: string;
    updatedAt: string;
  } | null>(null);

  useEffect(() => {
    if (activePublicPage !== 'blog') {
      setSelectedPost((prev) => (prev === null ? prev : null));
      return;
    }
    if (cms.blog.enabled && activeBlogSlugOrId) {
      const match = (cms.blog as BlogPageConfig).posts.find(
        (p) => p.id === activeBlogSlugOrId || p.slug === activeBlogSlugOrId
      );
      if (match) {
        setSelectedPost((prev) => (prev?.id === match.id ? prev : match));
      }
    } else {
      setSelectedPost((prev) => (prev === null ? prev : null));
    }
  }, [activePublicPage, activeBlogSlugOrId, cms.blog]);

  useEffect(() => {
    setContactFeedback(null);
    setRefundFeedback(null);
    setTrackError(null);
    if (activePublicPage === 'refunds') {
      const user = authClient.getStoredUser();
      if (user) {
        setRefundForm((prev) => ({
          ...prev,
          requesterName: prev.requesterName || user.fullName || '',
          requesterEmail: prev.requesterEmail || user.email || '',
          requesterPhone: prev.requesterPhone || user.phoneE164 || '',
        }));
        if (user.role?.toUpperCase() === 'HUNTER' || user.role?.toUpperCase() === 'TENANT') {
          authClient
            .authFetch(`/api/hunter/payments?hunterId=${encodeURIComponent(user.id)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (data?.success && Array.isArray(data.payments)) {
                setRecentUserPayments(
                  data.payments.filter((p: any) => p.direction === 'OUTGOING').slice(0, 12)
                );
              }
            })
            .catch(() => {});
        }
      }
    }
  }, [activePublicPage]);

  useEffect(() => {
    if (!activePublicPage) {
      publishPublicPageSeo(null);
      return;
    }
    if (activePublicPage === 'blog') {
      const blogCfg = cms.blog.enabled ? (cms.blog as BlogPageConfig) : null;
      if (selectedPost) {
        publishPublicPageSeo({
          pageKey: 'blog',
          title: selectedPost.title,
          description: selectedPost.summary || blogCfg?.subtitle,
        });
      } else {
        publishPublicPageSeo({
          pageKey: 'blog',
          title: blogCfg?.headline || 'Housing & BNB Guides',
          description: blogCfg?.subtitle,
        });
      }
    } else if (activePublicPage === 'contact') {
      const contactCfg = cms.contact.enabled ? (cms.contact as ContactPageConfig) : null;
      publishPublicPageSeo({
        pageKey: 'contact',
        title: contactCfg?.headline || 'Contact Roomee Support',
        description: contactCfg?.subtitle,
      });
    } else if (activePublicPage === 'terms') {
      const termsCfg = cms.terms.enabled ? (cms.terms as LegalDocumentConfig) : null;
      publishPublicPageSeo({
        pageKey: 'terms',
        title: termsCfg?.title || 'Terms & Conditions',
        description: termsCfg?.subtitle,
      });
    } else if (activePublicPage === 'privacy') {
      const privacyCfg = cms.privacy.enabled ? (cms.privacy as LegalDocumentConfig) : null;
      publishPublicPageSeo({
        pageKey: 'privacy',
        title: privacyCfg?.title || 'Privacy Policy',
        description: privacyCfg?.subtitle,
      });
    } else if (activePublicPage === 'refunds') {
      const refundsCfg = cms.refunds.enabled ? (cms.refunds as RefundPageConfig) : null;
      publishPublicPageSeo({
        pageKey: 'refunds',
        title: refundsCfg?.title || 'Refund Policy & Escrow Protection',
        description: refundsCfg?.subtitle,
      });
    }
  }, [activePublicPage, selectedPost, cms]);

  useEffect(() => {
    return () => publishPublicPageSeo(null);
  }, []);

  if (!activePublicPage) return null;

  const navItems: Array<{ key: CmsPageKey; label: string; enabled: boolean }> = [
    { key: 'contact', label: 'Contact', enabled: cms.enabledPages.contact },
    { key: 'blog', label: 'Blog', enabled: cms.enabledPages.blog },
    { key: 'refunds', label: 'Refunds', enabled: cms.enabledPages.refunds },
    { key: 'terms', label: 'Terms & Conditions', enabled: cms.enabledPages.terms },
    { key: 'privacy', label: 'Privacy Policy', enabled: cms.enabledPages.privacy },
  ];

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingContact(true);
    setContactFeedback(null);
    try {
      const res = await fetch('/api/cms/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setContactFeedback({
          type: 'error',
          text: data?.error || 'Could not send message. Please check your details.',
        });
      } else {
        setContactFeedback({
          type: 'success',
          text: data.message || 'Your message has been sent to our team.',
        });
        setContactForm({
          name: '',
          email: '',
          phone: '',
          category: 'General Inquiry',
          subject: '',
          message: '',
        });
      }
    } catch {
      setContactFeedback({
        type: 'error',
        text: 'Network error sending your message. Please try again.',
      });
    } finally {
      setSubmittingContact(false);
    }
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRefund(true);
    setRefundFeedback(null);
    try {
      const token = authClient.getStoredToken();
      const res = await fetch('/api/cms/refunds/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...refundForm,
          amountKsh: Number(refundForm.amountKsh),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setRefundFeedback({
          type: 'error',
          text: data?.error || 'Could not submit refund request. Check your details.',
        });
      } else {
        const ticket = data.ticket;
        setRefundFeedback({
          type: 'success',
          text:
            data.message ||
            'Refund request submitted and queued for escrow verification.',
          ticketCode: ticket?.ticketCode,
        });
        if (ticket) {
          setTrackCode(ticket.ticketCode);
          setTrackedRecord({
            ...ticket,
            updatedAt: ticket.createdAt,
          });
          setTrackError(null);
        }
        setRefundForm((prev) => ({
          ...prev,
          transactionRef: '',
          amountKsh: '',
          reason: '',
        }));
      }
    } catch {
      setRefundFeedback({
        type: 'error',
        text: 'Network error submitting refund request. Please try again.',
      });
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleTrackRefund = async (e?: React.FormEvent, explicitCode?: string) => {
    if (e) e.preventDefault();
    const q = (explicitCode ?? trackCode).trim();
    if (!q) {
      setTrackError('Enter a refund ticket (e.g. RF-2026-8410) or payment reference.');
      setTrackedRecord(null);
      return;
    }
    setTrackingRefund(true);
    setTrackError(null);
    try {
      const res = await fetch(`/api/cms/refunds/track?code=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data.record) {
        setTrackedRecord(null);
        setTrackError(data?.error || `No refund record found for '${q}'.`);
      } else {
        setTrackedRecord(data.record);
      }
    } catch {
      setTrackedRecord(null);
      setTrackError('Network error checking refund status.');
    } finally {
      setTrackingRefund(false);
    }
  };

  const renderDisabledNotice = (pageTitle: string) => (
    <div className="max-w-lg mx-auto my-12 bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 text-center space-y-3">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
        {pageTitle} is Currently Unavailable
      </h2>
      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
        This page has been temporarily disabled by the platform administrator.
      </p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        {navItems
          .filter((item) => item.enabled && item.key !== activePublicPage)
          .map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => openPublicPage(item.key)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-600 cursor-pointer"
            >
              Open {item.label}
            </button>
          ))}
        <button
          type="button"
          onClick={closePublicPage}
          className="px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
        >
          Back to Roomee
        </button>
      </div>
    </div>
  );

  const renderContactPage = (config: ContactPageConfig) => (
    <div className="space-y-8">
      <div className="max-w-3xl space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-teal-400">
          <PhoneCall className="w-4 h-4" />
          <span>Support &amp; Operations Desk</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {config.headline}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {config.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Channels + Summary + FAQs */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Direct Contact Information
            </h2>
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Primary Email</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {config.supportEmail}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Phone &amp; Dispatch</span>
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {config.supportPhone}
                  </span>
                </div>
              </div>
              {config.officeAddress && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Office Location</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {config.officeAddress}
                    </span>
                  </div>
                </div>
              )}
              {config.officeHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Operating Hours</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {config.officeHours}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {config.channels.length > 0 && (
            <div className="space-y-2.5">
              {config.channels.map((ch) => (
                <div
                  key={ch.id}
                  className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center shrink-0">
                    {getChannelIcon(ch.channelType)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">{ch.label}</h3>
                    <p className="text-xs font-mono text-[#0F766E] dark:text-teal-400 mt-0.5 break-all">
                      {ch.value}
                    </p>
                    {ch.detail && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {ch.detail}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {config.faqs.length > 0 && (
            <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Frequently Asked Questions
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {config.faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div key={faq.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                      >
                        <span>{faq.question}</span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                      {isOpen && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Interactive Inquiry Form */}
        <form
          onSubmit={handleSubmitContact}
          className="lg:col-span-7 bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {config.formTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Submissions are logged directly to our support inbox.
            </p>
          </div>

          {contactFeedback && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                contactFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              {contactFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{contactFeedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Full Name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                placeholder="Jane Wanjiku"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                placeholder="jane@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="contact-phone"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Phone (Optional)
              </label>
              <input
                id="contact-phone"
                type="tel"
                value={contactForm.phone}
                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                placeholder="+254 712 345 678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="contact-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Inquiry Topic
              </label>
              <select
                id="contact-category"
                value={contactForm.category}
                onChange={(e) => setContactForm({ ...contactForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              >
                <option value="General Inquiry">General Inquiry</option>
                <option value="Viewing & Tour Help">Viewing &amp; Tour Help</option>
                <option value="Escrow & Refunds">Escrow &amp; Refunds</option>
                <option value="Landlord Onboarding">Landlord Onboarding</option>
                <option value="Account & Verification">Account &amp; Verification</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-subject"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Subject
            </label>
            <input
              id="contact-subject"
              type="text"
              required
              value={contactForm.subject}
              onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
              placeholder="How can our team assist you?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              required
              minLength={10}
              value={contactForm.message}
              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
              placeholder="Share details, property title, or reference number..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={submittingContact}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{submittingContact ? 'Sending...' : config.formSubmitLabel}</span>
          </button>
        </form>
      </div>
    </div>
  );

  const renderBlogPage = (config: BlogPageConfig) => {
    if (selectedPost) {
      return (
        <article className="max-w-3xl mx-auto space-y-6">
          <button
            type="button"
            onClick={() => setSelectedPost(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to all articles</span>
          </button>

          <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-[#0F766E] dark:text-teal-400">
                  {selectedPost.category}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedPost.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedPost.readTimeMinutes} min read</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {selectedPost.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedPost.summary}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                By <strong className="text-slate-900 dark:text-white">{selectedPost.authorName}</strong>{' '}
                <span className="text-slate-400">·</span> {selectedPost.authorRole}
              </div>
            </div>

            {selectedPost.coverImageUrl && (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 max-h-80">
                <img
                  src={selectedPost.coverImageUrl}
                  alt={selectedPost.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-4 text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed">
              {selectedPost.paragraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </div>
        </article>
      );
    }

    const categories = ['ALL', ...Array.from(new Set(config.posts.map((p) => p.category)))];
    const query = blogSearch.trim().toLowerCase();
    const visiblePosts = config.posts.filter((post) => {
      const catMatch = selectedCategory === 'ALL' || post.category === selectedCategory;
      const textMatch =
        !query ||
        post.title.toLowerCase().includes(query) ||
        post.summary.toLowerCase().includes(query) ||
        post.category.toLowerCase().includes(query);
      return catMatch && textMatch;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-teal-400">
              <Newspaper className="w-4 h-4" />
              <span>Housing Journal &amp; Guides</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {config.headline}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{config.subtitle}</p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={blogSearch}
              onChange={(e) => setBlogSearch(e.target.value)}
              placeholder="Search articles..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#172033] text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>

        {/* Clean Category Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 dark:bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {cat === 'ALL' ? 'All Articles' : cat}
            </button>
          ))}
        </div>

        {visiblePosts.length === 0 ? (
          <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No articles match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visiblePosts.map((post) => (
              <div
                key={post.id}
                className={`bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 hover:border-teal-600/70 transition-colors ${
                  post.featured && visiblePosts.length > 2 ? 'md:col-span-2 lg:col-span-2' : ''
                }`}
              >
                <div className="space-y-2.5">
                  {post.coverImageUrl && (
                    <div className="rounded-xl overflow-hidden h-44 border border-slate-100 dark:border-slate-800">
                      <img
                        src={post.coverImageUrl}
                        alt={post.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#0F766E] dark:text-teal-400">
                      {post.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.publishedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.readTimeMinutes} min read</span>
                  </div>

                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {post.title}
                  </h2>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {post.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    {post.authorName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPost(post)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer shrink-0"
                  >
                    <span>Read article</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderLegalDocument = (doc: LegalDocumentConfig, kind: 'terms' | 'privacy') => (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-teal-400">
          {kind === 'terms' ? (
            <FileText className="w-4 h-4" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
          <span>
            {doc.version} · Effective {doc.effectiveDate}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {doc.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{doc.subtitle}</p>
      </div>

      <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 space-y-6">
        {doc.introText && (
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed pb-4 border-b border-slate-100 dark:border-slate-800">
            {doc.introText}
          </p>
        )}

        {doc.sections.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No published sections yet.
          </p>
        ) : (
          <div className="space-y-5">
            {doc.sections.map((section) => (
              <section key={section.id} className="space-y-1.5">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {section.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {section.body}
                </p>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const renderRefundPage = (config: RefundPageConfig) => {
    const getStatusBadgeStyle = (status: string) => {
      switch (status.toUpperCase()) {
        case 'SETTLED':
        case 'COMPLETED':
          return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
        case 'APPROVED':
          return 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border-teal-200 dark:border-teal-800';
        case 'DECLINED':
          return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
        default:
          return 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      }
    };

    return (
      <div className="space-y-8">
        {/* Editorial Hero Header */}
        <div className="max-w-3xl space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-teal-400">
            <RotateCcw className="w-4 h-4" />
            <span>
              {config.version} · Effective {config.effectiveDate}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {config.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {config.subtitle}
          </p>
          {config.introText && (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
              {config.introText}
            </p>
          )}
        </div>

        {/* Eligibility Matrix */}
        {config.eligibilityRules.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Refund Eligibility &amp; Escrow Windows
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {config.eligibilityRules.map((rule) => (
                <div
                  key={rule.id}
                  className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {rule.category}
                    </h3>
                    <span className="text-[11px] font-bold text-[#0F766E] dark:text-teal-300 shrink-0">
                      {rule.refundRateLabel}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {rule.windowLabel}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {rule.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Payment Rail Timelines */}
        {config.railTimelines.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Settlement Speed by Payment Rail
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {config.railTimelines.map((rail) => (
                <div
                  key={rail.id}
                  className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <Wallet className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    <span>{rail.railName}</span>
                  </div>
                  <div className="text-sm font-bold font-mono text-[#0F766E] dark:text-teal-300 tabular-nums pl-6">
                    {rail.speedLabel}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pl-6">
                    {rail.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Interactive Track + Request Refund Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Track Refund Status + Refund Desk */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={(e) => void handleTrackRefund(e)}
              className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
            >
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Track Refund Status
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Enter your refund ticket (e.g. RF-2026-8410) or original payment reference.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="RF-2026-8410 or PAY-..."
                  aria-label="Refund ticket or payment reference"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
                <button
                  type="submit"
                  disabled={trackingRefund}
                  className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 hover:opacity-95 disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer transition-opacity"
                >
                  {trackingRefund ? 'Checking...' : 'Check Status'}
                </button>
              </div>

              {trackError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{trackError}</span>
                </div>
              )}

              {trackedRecord && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {trackedRecord.ticketCode}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${getStatusBadgeStyle(
                        trackedRecord.status
                      )}`}
                    >
                      {trackedRecord.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Amount</span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        KSh {Number(trackedRecord.amountKsh).toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Payment Rail</span>
                      <span className="font-semibold uppercase text-slate-900 dark:text-white">
                        {trackedRecord.paymentRail}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Payment Ref</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 truncate block">
                        {trackedRecord.transactionRef}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Last Updated</span>
                      <span className="tabular-nums text-slate-700 dark:text-slate-300">
                        {new Date(trackedRecord.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {trackedRecord.adminNote && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-200/70 dark:border-slate-800">
                      {trackedRecord.adminNote}
                    </p>
                  )}
                </div>
              )}
            </form>

            <div className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Escrow &amp; Refund Desk
              </h3>
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Refunds Desk</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {config.supportEmail}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#0F766E] dark:text-teal-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Urgent Escrow Line</span>
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                      {config.supportPhone}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {cms.enabledPages.contact && (
                  <button
                    type="button"
                    onClick={() => openPublicPage('contact')}
                    className="text-xs font-semibold text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Open Contact Support
                  </button>
                )}
                {cms.enabledPages.contact && cms.enabledPages.terms && (
                  <span className="text-slate-400" aria-hidden="true">
                    ·
                  </span>
                )}
                {cms.enabledPages.terms && (
                  <button
                    type="button"
                    onClick={() => openPublicPage('terms')}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    Read Terms &amp; Conditions
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Submit Refund Request Form */}
          <form
            onSubmit={(e) => void handleSubmitRefund(e)}
            className="lg:col-span-7 bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Request a Refund
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Submit an eligible viewing fee, BNB booking, or holding deposit for escrow review.
              </p>
            </div>

            {refundFeedback && (
              <div
                role="status"
                className={`p-3.5 rounded-xl border text-xs flex flex-col gap-2 ${
                  refundFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {refundFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{refundFeedback.text}</span>
                </div>
                {refundFeedback.ticketCode && (
                  <div className="flex items-center justify-between gap-2 pl-6 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/50">
                    <span className="font-mono font-bold">Ticket: {refundFeedback.ticketCode}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(refundFeedback.ticketCode || '').catch(() => {});
                        setCopiedTicket(true);
                        setTimeout(() => setCopiedTicket(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
                    >
                      {copiedTicket ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedTicket ? 'Copied' : 'Copy Ticket'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {recentUserPayments.length > 0 && (
              <div>
                <label
                  htmlFor="refund-quick-pick"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Auto-fill From Your Recent Payments (Optional)
                </label>
                <select
                  id="refund-quick-pick"
                  defaultValue=""
                  onChange={(e) => {
                    const chosen = recentUserPayments.find((p) => p.reference === e.target.value);
                    if (!chosen) return;
                    const normalizedRail = String(chosen.provider || 'mpesa').toLowerCase();
                    const mappedRail: RefundRequestRail =
                      normalizedRail === 'paystack' ||
                      normalizedRail === 'payhero' ||
                      normalizedRail === 'dpopay' ||
                      normalizedRail === 'bank'
                        ? (normalizedRail as RefundRequestRail)
                        : 'mpesa';
                    const purposeStr = String(chosen.purpose || '').toUpperCase();
                    const mappedCat: RefundRequestCategory = purposeStr.includes('BNB')
                      ? 'BNB_BOOKING'
                      : purposeStr.includes('HOLD') || purposeStr.includes('RESERV')
                      ? 'HOLDING_DEPOSIT'
                      : purposeStr.includes('RENT') || purposeStr.includes('SECURITY')
                      ? 'SECURITY_DEPOSIT'
                      : 'VIEWING_FEE';
                    setRefundForm((prev) => ({
                      ...prev,
                      transactionRef: chosen.reference,
                      paymentRail: mappedRail,
                      category: mappedCat,
                      amountKsh: String(chosen.amount || ''),
                    }));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                >
                  <option value="">Choose one of your recent payments...</option>
                  {recentUserPayments.map((p) => (
                    <option key={p.reference} value={p.reference}>
                      {p.reference} · KSh {Number(p.amount).toLocaleString()} ·{' '}
                      {String(p.purpose || 'Payment').replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="refund-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="refund-name"
                  type="text"
                  required
                  value={refundForm.requesterName}
                  onChange={(e) => setRefundForm({ ...refundForm, requesterName: e.target.value })}
                  placeholder="Mohammed Hassan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="refund-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="refund-email"
                  type="email"
                  required
                  value={refundForm.requesterEmail}
                  onChange={(e) => setRefundForm({ ...refundForm, requesterEmail: e.target.value })}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="refund-phone"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  M-PESA / Phone (Optional)
                </label>
                <input
                  id="refund-phone"
                  type="tel"
                  value={refundForm.requesterPhone}
                  onChange={(e) => setRefundForm({ ...refundForm, requesterPhone: e.target.value })}
                  placeholder="+254 712 345 678"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="refund-category"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Payment Category
                </label>
                <select
                  id="refund-category"
                  value={refundForm.category}
                  onChange={(e) =>
                    setRefundForm({
                      ...refundForm,
                      category: e.target.value as RefundRequestCategory,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                >
                  <option value="VIEWING_FEE">Instant Viewing Fee</option>
                  <option value="BNB_BOOKING">Serviced BNB Booking</option>
                  <option value="HOLDING_DEPOSIT">24h Holding Deposit</option>
                  <option value="SECURITY_DEPOSIT">Lease Security Deposit</option>
                  <option value="DUPLICATE_CHARGE">Duplicate / Failed STK Debit</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="refund-ref"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Payment / M-PESA Reference
                </label>
                <input
                  id="refund-ref"
                  type="text"
                  required
                  value={refundForm.transactionRef}
                  onChange={(e) => setRefundForm({ ...refundForm, transactionRef: e.target.value })}
                  placeholder="PAY-MPESA-... or UB94K..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="refund-rail"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Payment Rail
                  </label>
                  <select
                    id="refund-rail"
                    value={refundForm.paymentRail}
                    onChange={(e) =>
                      setRefundForm({
                        ...refundForm,
                        paymentRail: e.target.value as RefundRequestRail,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                  >
                    <option value="mpesa">M-PESA</option>
                    <option value="payhero">Pay Hero</option>
                    <option value="paystack">Paystack</option>
                    <option value="dpopay">DPO Pay</option>
                    <option value="bank">Bank EFT</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="refund-amount"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Amount (KSh)
                  </label>
                  <input
                    id="refund-amount"
                    type="number"
                    min={1}
                    max={5000000}
                    required
                    value={refundForm.amountKsh}
                    onChange={(e) => setRefundForm({ ...refundForm, amountKsh: e.target.value })}
                    placeholder="500"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="refund-reason"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Reason for Refund
              </label>
              <textarea
                id="refund-reason"
                rows={4}
                required
                minLength={10}
                value={refundForm.reason}
                onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                placeholder="Describe what happened (e.g. cancelled 4 hours before tour, host unavailable at gate, or duplicate charge)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <button
              type="submit"
              disabled={submittingRefund}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{submittingRefund ? 'Submitting...' : 'Submit Refund Request'}</span>
            </button>
          </form>
        </section>

        {/* Detailed Policy Sections */}
        {config.sections.length > 0 && (
          <section className="bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Detailed Refund &amp; Dispute Terms
            </h2>
            <div className="space-y-4">
              {config.sections.map((section) => (
                <div key={section.id} className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {section.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {section.body}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  };

  return (
    <div
      className={`fixed inset-0 z-[70] overflow-y-auto transition-colors animate-fade-in ${
        isDark ? 'bg-[#0B1220] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
      }`}
    >
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-10 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <RoomeeLogo size="sm" variant={isDark ? 'dark' : 'light'} showSubtitle={false} />

            <nav
              aria-label="Public Information Pages"
              className="hidden sm:flex items-center gap-1 overflow-x-auto"
            >
              {navItems
                .filter((item) => item.enabled || item.key === activePublicPage)
                .map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => openPublicPage(item.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activePublicPage === item.key
                        ? 'bg-slate-900 dark:bg-teal-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
            </nav>
          </div>

          <button
            type="button"
            onClick={closePublicPage}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-600 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {/* Mobile Secondary Nav */}
        <div className="sm:hidden border-t border-slate-100 dark:border-slate-800 px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems
            .filter((item) => item.enabled || item.key === activePublicPage)
            .map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => openPublicPage(item.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  activePublicPage === item.key
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-16">
        {activePublicPage === 'contact' &&
          (cms.contact.enabled
            ? renderContactPage(cms.contact as ContactPageConfig)
            : renderDisabledNotice('Contact Page'))}

        {activePublicPage === 'blog' &&
          (cms.blog.enabled
            ? renderBlogPage(cms.blog as BlogPageConfig)
            : renderDisabledNotice('Blog Page'))}

        {activePublicPage === 'refunds' &&
          (cms.refunds.enabled
            ? renderRefundPage(cms.refunds as RefundPageConfig)
            : renderDisabledNotice('Refunds Page'))}

        {activePublicPage === 'terms' &&
          (cms.terms.enabled
            ? renderLegalDocument(cms.terms as LegalDocumentConfig, 'terms')
            : renderDisabledNotice('Terms & Conditions'))}

        {activePublicPage === 'privacy' &&
          (cms.privacy.enabled
            ? renderLegalDocument(cms.privacy as LegalDocumentConfig, 'privacy')
            : renderDisabledNotice('Privacy Policy'))}
      </main>
    </div>
  );
};
