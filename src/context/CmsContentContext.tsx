import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CmsPageKey, CmsPublicPayload } from '../types/cms.ts';

const DEFAULT_PUBLIC_CMS: CmsPublicPayload = {
  contact: {
    enabled: true,
    headline: 'Talk to Roomee Support & Operations',
    subtitle:
      'Questions about an instant property tour, 24-hour escrow hold, landlord onboarding, or account verification? Reach our Nairobi team directly.',
    supportEmail: 'support@roomee.co.ke',
    supportPhone: '+254 709 884 000',
    officeAddress: '9th Floor, Delta Corner Tower, Westlands, Nairobi, Kenya',
    officeHours: 'Mon–Sat · 07:30 – 21:00 EAT',
    formTitle: 'Send Us a Direct Message',
    formSubmitLabel: 'Send Message',
    channels: [],
    faqs: [],
    updatedAt: '',
  },
  blog: {
    enabled: true,
    headline: 'Roomee Housing Journal',
    subtitle:
      'Neighborhood rental benchmarks, tenancy safety guides, and transparent housing updates across Nairobi and major Kenyan towns.',
    posts: [],
    updatedAt: '',
  },
  terms: {
    enabled: true,
    title: 'Terms & Conditions',
    subtitle: 'Marketplace, instant viewing, escrow reservation, and smart-lock access terms.',
    version: 'v2.4',
    effectiveDate: '2026-11-01',
    introText:
      'By creating an account or booking a viewing on Roomee, you agree to comply with the operating terms below.',
    sections: [],
    updatedAt: '',
  },
  privacy: {
    enabled: true,
    title: 'Privacy Policy',
    subtitle: 'How Roomee collects, protects, and minimizes personal and location data.',
    version: 'v2.4',
    effectiveDate: '2026-11-01',
    introText:
      'Roomee is committed to transparent, lawful handling of personal information in accordance with the Kenya Data Protection Act, 2019.',
    sections: [],
    updatedAt: '',
  },
  refunds: {
    enabled: true,
    title: 'Refund Policy & Escrow Protection',
    subtitle:
      'Transparent refund eligibility, escrow release rules, and fast M-PESA, Paystack, and card settlement timelines.',
    version: 'v2.4',
    effectiveDate: '2026-11-01',
    introText:
      'All viewing fees, BNB stays, and holding deposits on Roomee are protected in escrow until verified arrival or lease confirmation.',
    supportEmail: 'refunds@roomee.co.ke',
    supportPhone: '+254 709 884 000',
    eligibilityRules: [],
    railTimelines: [],
    sections: [],
    updatedAt: '',
  },
  enabledPages: {
    contact: true,
    blog: true,
    terms: true,
    privacy: true,
    refunds: true,
  },
};

interface CmsContentContextValue {
  cms: CmsPublicPayload;
  loaded: boolean;
  activePublicPage: CmsPageKey | null;
  activeBlogSlugOrId: string | null;
  openPublicPage: (page: CmsPageKey, blogSlugOrId?: string) => void;
  closePublicPage: () => void;
  refreshCms: () => Promise<void>;
  applyPublicCms: (payload: Partial<CmsPublicPayload> | null | undefined) => void;
}

const CmsContentContext = createContext<CmsContentContextValue>({
  cms: DEFAULT_PUBLIC_CMS,
  loaded: false,
  activePublicPage: null,
  activeBlogSlugOrId: null,
  openPublicPage: () => {},
  closePublicPage: () => {},
  refreshCms: async () => {},
  applyPublicCms: () => {},
});

export const CmsContentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cms, setCms] = useState<CmsPublicPayload>(DEFAULT_PUBLIC_CMS);
  const [loaded, setLoaded] = useState(false);
  const [activePublicPage, setActivePublicPage] = useState<CmsPageKey | null>(null);
  const [activeBlogSlugOrId, setActiveBlogSlugOrId] = useState<string | null>(null);

  const applyPublicCms = useCallback((payload: Partial<CmsPublicPayload> | null | undefined) => {
    if (!payload) return;
    setCms((prev) => ({
      contact: payload.contact ?? prev.contact,
      blog: payload.blog ?? prev.blog,
      terms: payload.terms ?? prev.terms,
      privacy: payload.privacy ?? prev.privacy,
      refunds: payload.refunds ?? prev.refunds,
      enabledPages: payload.enabledPages ?? prev.enabledPages,
    }));
  }, []);

  const refreshCms = useCallback(async () => {
    try {
      const res = await fetch('/api/cms/public');
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.success) {
        applyPublicCms({
          contact: data.contact,
          blog: data.blog,
          terms: data.terms,
          privacy: data.privacy,
          refunds: data.refunds,
          enabledPages: data.enabledPages,
        });
      }
    } catch {
      // Keep default fallback when offline
    } finally {
      setLoaded(true);
    }
  }, [applyPublicCms]);

  useEffect(() => {
    void refreshCms();
  }, [refreshCms]);

  const openPublicPage = useCallback((page: CmsPageKey, blogSlugOrId?: string) => {
    setActivePublicPage(page);
    setActiveBlogSlugOrId(blogSlugOrId || null);
  }, []);

  const closePublicPage = useCallback(() => {
    setActivePublicPage(null);
    setActiveBlogSlugOrId(null);
  }, []);

  return (
    <CmsContentContext.Provider
      value={{
        cms,
        loaded,
        activePublicPage,
        activeBlogSlugOrId,
        openPublicPage,
        closePublicPage,
        refreshCms,
        applyPublicCms,
      }}
    >
      {children}
    </CmsContentContext.Provider>
  );
};

export const useCmsContent = () => useContext(CmsContentContext);
