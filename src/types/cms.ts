export type CmsPageKey = 'contact' | 'blog' | 'terms' | 'privacy' | 'refunds';

export type ContactChannelType = 'email' | 'phone' | 'address' | 'hours' | 'link';

export interface ContactChannelItem {
  id: string;
  label: string;
  value: string;
  detail: string;
  channelType: ContactChannelType;
  enabled: boolean;
}

export interface ContactFaqItem {
  id: string;
  question: string;
  answer: string;
  enabled: boolean;
}

export interface ContactPageConfig {
  enabled: boolean;
  headline: string;
  subtitle: string;
  supportEmail: string;
  supportPhone: string;
  officeAddress: string;
  officeHours: string;
  formTitle: string;
  formSubmitLabel: string;
  channels: ContactChannelItem[];
  faqs: ContactFaqItem[];
  updatedAt: string;
}

export type ContactInquiryStatus = 'NEW' | 'IN_PROGRESS' | 'RESOLVED';

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  category: string;
  subject: string;
  message: string;
  status: ContactInquiryStatus;
  createdAt: string;
}

export type BlogCoverTone = 'teal' | 'slate' | 'amber' | 'emerald';

export interface BlogPostItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  authorName: string;
  authorRole: string;
  summary: string;
  paragraphs: string[];
  readTimeMinutes: number;
  publishedAt: string;
  coverTone: BlogCoverTone;
  coverImageUrl?: string;
  featured: boolean;
  enabled: boolean;
  updatedAt: string;
}

export interface BlogPageConfig {
  enabled: boolean;
  headline: string;
  subtitle: string;
  posts: BlogPostItem[];
  updatedAt: string;
}

export interface LegalSectionItem {
  id: string;
  title: string;
  body: string;
  enabled: boolean;
  updatedAt: string;
}

export interface LegalDocumentConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  version: string;
  effectiveDate: string;
  introText: string;
  sections: LegalSectionItem[];
  updatedAt: string;
}

export interface RefundEligibilityRule {
  id: string;
  category: string;
  windowLabel: string;
  refundRateLabel: string;
  summary: string;
  enabled: boolean;
}

export interface RefundRailTimeline {
  id: string;
  railName: string;
  speedLabel: string;
  detail: string;
  enabled: boolean;
}

export interface RefundPageConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  version: string;
  effectiveDate: string;
  introText: string;
  supportEmail: string;
  supportPhone: string;
  eligibilityRules: RefundEligibilityRule[];
  railTimelines: RefundRailTimeline[];
  sections: LegalSectionItem[];
  updatedAt: string;
}

export type RefundRequestCategory =
  | 'VIEWING_FEE'
  | 'BNB_BOOKING'
  | 'HOLDING_DEPOSIT'
  | 'SECURITY_DEPOSIT'
  | 'DUPLICATE_CHARGE';

export type RefundRequestRail = 'mpesa' | 'payhero' | 'paystack' | 'dpopay' | 'bank';

export type RefundRequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'SETTLED'
  | 'DECLINED';

export interface RefundRequestItem {
  id: string;
  ticketCode: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string;
  userId?: string;
  transactionRef: string;
  paymentRail: RefundRequestRail;
  category: RefundRequestCategory;
  amountKsh: number;
  reason: string;
  status: RefundRequestStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsDisabledPageState {
  enabled: false;
  updatedAt: string;
}

export interface CmsPublicPayload {
  contact: ContactPageConfig | CmsDisabledPageState;
  blog: BlogPageConfig | CmsDisabledPageState;
  terms: LegalDocumentConfig | CmsDisabledPageState;
  privacy: LegalDocumentConfig | CmsDisabledPageState;
  refunds: RefundPageConfig | CmsDisabledPageState;
  enabledPages: Record<CmsPageKey, boolean>;
}

export interface CmsAdminState {
  contact: ContactPageConfig;
  blog: BlogPageConfig;
  terms: LegalDocumentConfig;
  privacy: LegalDocumentConfig;
  refunds: RefundPageConfig;
  inquiries: ContactInquiry[];
  refundRequests: RefundRequestItem[];
}
