import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  Flame,
  Award,
  CheckCircle2,
  Clock,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Layers,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  Calendar,
  MapPin,
  Check,
  FileText,
  RefreshCw,
  Zap,
  Globe,
  Target,
  Search,
} from 'lucide-react';
import type {
  EligibleListingCheckResult,
  PromotionCampaignRecord,
  PromotionGatewayProvider,
  PromotionListingPurpose,
  PromotionPackageRecord,
  PromotionPaymentRecord,
  RegisteredListingSummary,
} from '../../types/promotion.ts';
import {
  promotionClient,
  type PromotionInvoicePayload,
} from '../../services/promotionClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { PromotionInvoiceModal } from './PromotionInvoiceModal.tsx';
import { OfficialPaidStamp, ReceiptQrBadge } from '../tenant/OfficialReceiptModal.tsx';
import { formatStampDate } from '../../utils/receiptPdfGenerator.ts';

export interface LocalPromotableListingSeed {
  listingId: string;
  title: string;
  unitNumber?: string;
  propertyType?: string;
  purpose?: 'RENT' | 'BUY' | 'BNB';
  county?: string;
  neighborhood?: string;
  address?: string;
  priceKsh?: number;
  imageUrl?: string;
  isPublished?: boolean;
  isVerified?: boolean;
  isSuspended?: boolean;
  availabilityStatus?: 'VACANT_NOW' | 'AVAILABLE_SOON' | 'RESERVED' | 'OCCUPIED' | 'OFF_MARKET';
}

interface PromotionCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedListingId?: string;
  localListings?: LocalPromotableListingSeed[];
  onCampaignUpdated?: (campaign: PromotionCampaignRecord) => void;
  onToast?: (msg: string) => void;
}

type CheckoutWizardStep =
  | 'listing'
  | 'package'
  | 'targeting'
  | 'review'
  | 'pending_verify'
  | 'confirmed';

const PACKAGE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  BOOSTED_LISTING: Flame,
  FEATURED_LISTING: Sparkles,
  PREMIUM_SPOTLIGHT: Award,
  HOMEPAGE_FEATURE: Globe,
  CUSTOM_CAMPAIGN: Layers,
};

const SURFACE_LABELS: Record<string, string> = {
  HOMEPAGE_FEATURED: 'Homepage Featured',
  FEATURED_CAROUSEL: 'Featured Carousel',
  BOOSTED_SEARCH: 'Boosted Search Results',
  SPONSORED_MAP_MARKER: 'Sponsored Map Marker',
  FEATURED_NEARBY: 'Featured Nearby',
  CATEGORY_DISCOVERY: 'Category Discovery',
  PROMOTIONAL_SECTION: 'Promotional Spotlight',
};

const WIZARD_STEPS: Array<{ id: CheckoutWizardStep; num: number; label: string }> = [
  { id: 'listing', num: 1, label: 'Listing' },
  { id: 'package', num: 2, label: 'Package' },
  { id: 'targeting', num: 3, label: 'Placement & Timing' },
  { id: 'review', num: 4, label: 'Checkout' },
];

export const PromotionCheckoutModal: React.FC<PromotionCheckoutModalProps> = ({
  isOpen,
  onClose,
  preselectedListingId,
  localListings = [],
  onCampaignUpdated,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [listings, setListings] = useState<EligibleListingCheckResult[]>([]);
  const [listingSearch, setListingSearch] = useState('');
  const [packages, setPackages] = useState<PromotionPackageRecord[]>([]);
  const [termsText, setTermsText] = useState('');
  const [refundPolicySummary, setRefundPolicySummary] = useState('');
  const [gateways, setGateways] = useState<
    Array<{ id: PromotionGatewayProvider; name: string; priority: number }>
  >([]);

  const [selectedListingId, setSelectedListingId] = useState<string>(preselectedListingId || '');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [scheduleMode, setScheduleMode] = useState<'NOW' | 'SCHEDULED'>('NOW');
  const [scheduledDateLocal, setScheduledDateLocal] = useState<string>(() => {
    const tmrw = new Date(Date.now() + 24 * 3600_000);
    return tmrw.toISOString().slice(0, 16);
  });

  // Targeting overrides
  const [targetCounty, setTargetCounty] = useState<string>('');
  const [targetNeighborhood, setTargetNeighborhood] = useState<string>('');
  const [targetPropertyType, setTargetPropertyType] = useState<string>('');
  const [targetPurpose, setTargetPurpose] = useState<PromotionListingPurpose>('RENT');

  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [paymentProvider, setPaymentProvider] = useState<PromotionGatewayProvider>('mpesa');
  const [customerPhone, setCustomerPhone] = useState<string>('+254712345678');
  const [customerEmail, setCustomerEmail] = useState<string>('');
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');

  const [step, setStep] = useState<CheckoutWizardStep>('listing');
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [activeCampaign, setActiveCampaign] = useState<PromotionCampaignRecord | null>(null);
  const [activePayment, setActivePayment] = useState<PromotionPaymentRecord | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [gatewayMessage, setGatewayMessage] = useState<string>('');
  const [invoiceModal, setInvoiceModal] = useState<PromotionInvoicePayload | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;

    const loadData = async () => {
      setLoading(true);
      setLoadError(null);
      setActionError(null);
      setStep(preselectedListingId ? 'package' : 'listing');
      setListingSearch('');
      setAcceptedTerms(false);
      setIdempotencyKey(`promo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

      try {
        const [pkgData, gwList, promoterListings] = await Promise.all([
          promotionClient.getPublicPackages(),
          promotionClient.getEnabledGateways(),
          promotionClient.getPromoterListings(),
        ]);

        let mergedListings = promoterListings;

        // Register any custom local unit not yet in backend catalog
        const knownIds = new Set(promoterListings.map((x) => x.listing.listingId));
        const missingLocal = localListings.filter(
          (item) => item.listingId && !knownIds.has(item.listingId)
        );
        if (missingLocal.length > 0) {
          for (const item of missingLocal.slice(0, 5)) {
            await promotionClient
              .registerListing({
                listingId: item.listingId,
                title: item.title,
                unitNumber: item.unitNumber || 'Unit 1',
                propertyType: item.propertyType || 'Apartment',
                purpose: item.purpose || 'RENT',
                county: item.county || 'Nairobi',
                neighborhood: item.neighborhood || 'Westlands',
                address: item.address || 'Nairobi',
                priceKsh: item.priceKsh || 15000,
                imageUrl: item.imageUrl,
                isPublished: item.isPublished ?? true,
                isVerified: item.isVerified ?? true,
                isSuspended: item.isSuspended ?? false,
                availabilityStatus: item.availabilityStatus || 'VACANT_NOW',
              })
              .catch(() => null);
          }
          mergedListings = await promotionClient.getPromoterListings();
        }

        if (!mounted) return;
        setPackages(pkgData.packages);
        setTermsText(pkgData.termsText);
        setRefundPolicySummary(pkgData.refundPolicySummary);
        setGateways(gwList);
        if (gwList.length > 0) {
          setPaymentProvider(gwList[0].id);
        }
        setListings(mergedListings);

        const initialListingObj =
          (preselectedListingId &&
            mergedListings.find((l) => l.listing.listingId === preselectedListingId)) ||
          mergedListings.find((l) => l.eligible) ||
          mergedListings[0] ||
          null;

        if (initialListingObj) {
          setSelectedListingId(initialListingObj.listing.listingId);
          setTargetCounty(initialListingObj.listing.county || 'Nairobi');
          setTargetNeighborhood(initialListingObj.listing.neighborhood || '');
          setTargetPropertyType(initialListingObj.listing.propertyType || 'Apartment');
          setTargetPurpose(initialListingObj.listing.purpose || 'RENT');
        } else {
          setSelectedListingId('');
        }

        if (pkgData.packages.length > 0) {
          const defaultPkg =
            pkgData.packages.find((p) => p.packageType === 'FEATURED_LISTING') || pkgData.packages[0];
          setSelectedPackageId(defaultPkg.id);
        }
      } catch (err: unknown) {
        if (!mounted) return;
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load listing promotion options.'
        );
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadData();
    return () => {
      mounted = false;
    };
  }, [isOpen, preselectedListingId]);

  const selectedListingCheck = useMemo(
    () => listings.find((l) => l.listing.listingId === selectedListingId) || listings[0] || null,
    [listings, selectedListingId]
  );

  // Sync default targeting fields when selected listing changes
  useEffect(() => {
    if (!selectedListingCheck) return;
    setTargetCounty(selectedListingCheck.listing.county || 'Nairobi');
    setTargetNeighborhood(selectedListingCheck.listing.neighborhood || '');
    setTargetPropertyType(selectedListingCheck.listing.propertyType || 'Apartment');
    setTargetPurpose(selectedListingCheck.listing.purpose || 'RENT');
  }, [selectedListingCheck?.listing.listingId]);

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter((item) => {
      const l = item.listing;
      return (
        l.title.toLowerCase().includes(q) ||
        (l.unitNumber || '').toLowerCase().includes(q) ||
        l.neighborhood.toLowerCase().includes(q) ||
        l.county.toLowerCase().includes(q)
      );
    });
  }, [listings, listingSearch]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === selectedPackageId) || packages[0] || null,
    [packages, selectedPackageId]
  );

  const recommendedPackageId = useMemo(() => {
    const featured = packages.find((p) => p.packageType === 'FEATURED_LISTING');
    if (featured) return featured.id;
    const spotlight = packages.find((p) => p.packageType === 'PREMIUM_SPOTLIGHT');
    return spotlight?.id || null;
  }, [packages]);

  const packageEligibilityReasons = useMemo(() => {
    if (!selectedListingCheck || !selectedPackage) return [];
    const reasons = [...selectedListingCheck.blockingReasons];
    const listing: RegisteredListingSummary = selectedListingCheck.listing;
    if (!selectedPackage.eligibilityRules.allowedPurposes.includes(listing.purpose)) {
      reasons.push(
        `Package "${selectedPackage.name}" is not enabled for ${listing.purpose} listings.`
      );
    }
    if (listing.photosCount < selectedPackage.eligibilityRules.minPhotos) {
      reasons.push(
        `Requires at least ${selectedPackage.eligibilityRules.minPhotos} verified photo(s).`
      );
    }
    return reasons;
  }, [selectedListingCheck, selectedPackage]);

  const isSelectedEligible = packageEligibilityReasons.length === 0;

  if (!isOpen) return null;

  const handleInitiateCheckout = async () => {
    if (!selectedListingCheck || !selectedPackage) return;
    if (!isSelectedEligible) {
      setActionError(
        packageEligibilityReasons[0] || 'This listing is not eligible for promotion.'
      );
      return;
    }
    if (!acceptedTerms) {
      setActionError('Please accept the promotion terms and conditions before proceeding.');
      return;
    }

    setSubmitting(true);
    setActionError(null);

    try {
      const scheduledStartIso =
        scheduleMode === 'SCHEDULED' && scheduledDateLocal
          ? new Date(scheduledDateLocal).toISOString()
          : null;

      const res = await promotionClient.initiateCheckout({
        listingId: selectedListingCheck.listing.listingId,
        packageId: selectedPackage.id,
        provider: paymentProvider,
        scheduledStartAt: scheduledStartIso,
        acceptedTerms: true,
        idempotencyKey,
        customerPhone: normalizePhoneToE164(customerPhone, 'KE') || customerPhone,
        customerEmail: customerEmail.trim() || undefined,
        expectedPriceKsh: selectedPackage.priceKsh,
        targeting: {
          county: targetCounty || selectedListingCheck.listing.county,
          neighborhood: targetNeighborhood || selectedListingCheck.listing.neighborhood,
          propertyType: targetPropertyType || selectedListingCheck.listing.propertyType,
          purpose: targetPurpose || selectedListingCheck.listing.purpose,
        },
      });

      setActiveCampaign(res.campaign);
      setActivePayment(res.payment);
      setCheckoutUrl(res.checkoutUrl);
      setGatewayMessage(res.gatewayMessage);
      setStep('pending_verify');
      onCampaignUpdated?.(res.campaign);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to initiate promotion payment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyServerPayment = async () => {
    if (!activeCampaign) return;
    setVerifying(true);
    setActionError(null);
    try {
      const result = await promotionClient.verifyPayment(activeCampaign.id);
      if (result.campaign) setActiveCampaign(result.campaign);
      if (result.payment) setActivePayment(result.payment);

      if (result.verified) {
        setStep('confirmed');
        onCampaignUpdated?.(result.campaign);
        onToast?.(
          result.campaign.status === 'SCHEDULED'
            ? `Payment verified. Campaign scheduled for ${new Date(
                result.campaign.startAt!
              ).toLocaleDateString()}.`
            : `Payment verified. "${result.campaign.listingTitle}" promotion is now ACTIVE!`
        );
      } else {
        setActionError(
          result.error ||
            'Payment has not cleared yet. Please authorize the prompt on your phone/gateway and verify again.'
        );
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to verify payment status.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleRetryNewCheckout = () => {
    setIdempotencyKey(`promo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    setActionError(null);
    setStep('review');
  };

  const handleOpenInvoice = async () => {
    if (!activeCampaign) return;
    try {
      const inv = await promotionClient.getInvoice(activeCampaign.id);
      setInvoiceModal(inv);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Failed to load invoice.');
    }
  };

  const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const activeWizardIdx = WIZARD_STEPS.findIndex((s) => s.id === step);

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
      >
        <div
          className="relative overflow-hidden bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl text-slate-900 dark:text-[#F8FAFC] rounded-t-3xl sm:rounded-3xl max-w-4xl w-full max-h-[93vh] flex flex-col shadow-[0_24px_70px_-15px_rgba(2,6,23,0.7)] border border-slate-200/90 dark:border-white/15"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Ambient glow inside modal */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-[#14B8A6]/15 blur-3xl"
          />

          {/* Modal Header */}
          <div className="relative px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#101B2D]/75 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white flex items-center justify-center shrink-0 shadow-[0_8px_18px_-6px_rgba(15,118,110,0.65)]">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold truncate">
                  Promote Property Listing
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-[#94A3B8] truncate">
                  Paid advertising billed to your account — isolated from rent, deposits, sales &amp; payouts
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close promotion modal"
              className="w-9 h-9 rounded-full bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Multi-Step Progress Bar (steps 1–4) */}
          {!loading && !loadError && activeWizardIdx >= 0 && (
            <div className="relative px-4 sm:px-6 py-3 border-b border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-[#101B2D]/50">
              <div className="grid grid-cols-4 gap-2">
                {WIZARD_STEPS.map((ws, idx) => {
                  const isCurrent = ws.id === step;
                  const isCompleted = idx < activeWizardIdx;
                  const canJump =
                    isCompleted ||
                    (ws.id === 'package' && Boolean(selectedListingCheck)) ||
                    (ws.id === 'targeting' &&
                      Boolean(selectedListingCheck && selectedPackage)) ||
                    (ws.id === 'review' &&
                      Boolean(selectedListingCheck && selectedPackage && isSelectedEligible));

                  return (
                    <button
                      key={ws.id}
                      type="button"
                      disabled={!canJump}
                      onClick={() => {
                        if (canJump) {
                          setActionError(null);
                          setStep(ws.id);
                        }
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-left transition-all flex items-center gap-2 min-w-0 ${
                        isCurrent
                          ? 'border-[#0F766E] dark:border-[#14B8A6] bg-teal-500/12 dark:bg-[#0F766E]/25 text-[#0F766E] dark:text-[#14B8A6] cursor-pointer'
                          : isCompleted
                          ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300 cursor-pointer'
                          : 'border-slate-200/80 dark:border-white/10 bg-white/50 dark:bg-white/[0.03] text-slate-500 dark:text-[#94A3B8] disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? 'bg-[#0F766E] text-white'
                            : isCompleted
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isCompleted ? <Check className="w-3 h-3" /> : ws.num}
                      </span>
                      <span className="text-[11px] font-semibold truncate">{ws.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scrollable Body */}
          <div className="relative flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
            {loading ? (
              <div className="py-16 text-center space-y-2.5 text-slate-500 dark:text-[#94A3B8]">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#14B8A6]" />
                <p className="font-medium">Loading packages, eligibility &amp; enabled gateways…</p>
              </div>
            ) : loadError ? (
              <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
                  <span>Promotion Access Notice</span>
                </div>
                <p>{loadError}</p>
              </div>
            ) : step === 'listing' ? (
              /* STEP 1: SELECT LISTING */
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      Step 1: Choose Property Listing
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      Select any published, verified, and available property in your portfolio.
                    </p>
                  </div>
                  {listings.length > 3 && (
                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={listingSearch}
                        onChange={(e) => setListingSearch(e.target.value)}
                        placeholder="Filter by title or area…"
                        className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#101B2D] text-xs"
                      />
                    </div>
                  )}
                </div>

                {listings.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200">
                    You have no published or managed property listings available yet. Create and verify a property first.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredListings.map((item) => {
                      const isSel = selectedListingId === item.listing.listingId;
                      return (
                        <button
                          key={item.listing.listingId}
                          type="button"
                          onClick={() => setSelectedListingId(item.listing.listingId)}
                          className={`text-left p-3.5 rounded-2xl border backdrop-blur-md transition-all cursor-pointer flex items-center gap-3 ${
                            isSel
                              ? 'border-[#0F766E] dark:border-[#14B8A6] bg-teal-500/10 dark:bg-[#0F766E]/25 shadow-[0_0_0_1px_rgba(20,184,166,0.35),0_12px_28px_-12px_rgba(15,118,110,0.4)]'
                              : 'border-slate-200/85 dark:border-white/10 bg-white/80 dark:bg-[#101B2D]/70 hover:border-teal-500/40'
                          }`}
                        >
                          <img
                            src={item.listing.imageUrl}
                            alt={item.listing.title}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-white/15"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                                {item.listing.title}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                                  item.eligible
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {item.eligible ? 'ELIGIBLE' : item.listing.publicationStatus}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#94A3B8] flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-[#14B8A6] shrink-0" />
                              <span className="truncate">
                                {item.listing.neighborhood}, {item.listing.county}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                                KSh {item.listing.priceKsh.toLocaleString()} · {item.listing.purpose}
                              </span>
                              {item.listing.unitNumber && (
                                <span className="text-slate-500 dark:text-[#94A3B8] font-mono text-[10px]">
                                  {item.listing.unitNumber}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedListingCheck && selectedListingCheck.blockingReasons.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1 text-rose-800 dark:text-rose-200">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                      <span>Listing Eligibility Notice</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                      {selectedListingCheck.blockingReasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!selectedListingCheck}
                    onClick={() => setStep('package')}
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] disabled:opacity-45 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Select Package</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : step === 'package' ? (
              /* STEP 2: SELECT PROMOTION PACKAGE */
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      Step 2: Choose Promotion Package ({packages.length} Tiers)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      Compare visibility tiers and placements for{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedListingCheck?.listing.title || 'your listing'}
                      </span>
                      .
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-teal-500/10 text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-semibold border border-teal-500/20 self-start sm:self-auto">
                    Dynamic ROOMEE Pricing (KES)
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {packages.map((pkg) => {
                    const isSel = selectedPackage?.id === pkg.id;
                    const isRecommended = pkg.id === recommendedPackageId;
                    const IconComp = PACKAGE_ICONS[pkg.packageType] || Sparkles;

                    return (
                      <div
                        key={pkg.id}
                        onClick={() => setSelectedPackageId(pkg.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPackageId(pkg.id);
                          }
                        }}
                        className={`relative text-left p-4 sm:p-5 rounded-2xl border backdrop-blur-md transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3.5 ${
                          isSel
                            ? 'border-[#0F766E] dark:border-[#14B8A6] bg-gradient-to-br from-teal-50/90 via-white/95 to-emerald-50/50 dark:from-[#0F766E]/28 dark:via-[#101B2D]/90 dark:to-[#115E59]/20 shadow-[0_0_0_1px_rgba(20,184,166,0.45),0_14px_34px_-12px_rgba(20,184,166,0.45)]'
                            : 'border-slate-200/90 dark:border-white/12 bg-white/80 dark:bg-white/[0.04] hover:border-teal-500/45 dark:hover:border-[#14B8A6]/45'
                        }`}
                      >
                        {isRecommended && (
                          <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white text-[10px] font-bold tracking-wide shadow-sm">
                            Recommended
                          </span>
                        )}

                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                  isSel
                                    ? 'bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-sm'
                                    : 'bg-teal-500/12 text-[#0F766E] dark:text-[#14B8A6]'
                                }`}
                              >
                                <IconComp className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-sm text-slate-900 dark:text-[#F8FAFC] truncate">
                                  {pkg.name}
                                </h4>
                                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                  {pkg.durationDays} Days · Badge: &ldquo;{pkg.badgeLabel}&rdquo;
                                </span>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="font-bold text-base sm:text-lg tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                                KSh {pkg.priceKsh.toLocaleString()}
                              </div>
                              {pkg.isExamplePricing && (
                                <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                  Example Price
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                            {pkg.description}
                          </p>

                          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                            {pkg.benefits.slice(0, 4).map((b, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0 mt-0.5" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-2.5 pt-2.5 border-t border-slate-200/70 dark:border-white/10">
                          <div className="flex flex-wrap gap-1.5">
                            {pkg.availablePlacements.slice(0, 4).map((p) => (
                              <span
                                key={p}
                                className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300"
                              >
                                {SURFACE_LABELS[p] || p}
                              </span>
                            ))}
                          </div>

                          <div
                            className={`w-full h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                              isSel
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10'
                            }`}
                          >
                            {isSel && <CheckCircle2 className="w-3.5 h-3.5" />}
                            <span>{isSel ? 'Selected Package' : 'Select Package'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!isSelectedEligible && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1 text-rose-800 dark:text-rose-200">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                      <span>Listing Eligibility Check</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                      {packageEligibilityReasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setStep('listing')}
                    className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Change Listing</span>
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPackage || !selectedListingCheck || !isSelectedEligible}
                    onClick={() => setStep('targeting')}
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] disabled:opacity-45 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Placement &amp; Timing</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : step === 'targeting' && selectedPackage && selectedListingCheck ? (
              /* STEP 3: PLACEMENT, TARGETING & DURATION */
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Step 3: Placement, Audience Targeting &amp; Duration
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Verify included marketplace placements, regional targeting, and campaign start schedule.
                  </p>
                </div>

                {/* Placement Surfaces Included */}
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-[#F8FAFC]">
                      <Target className="w-4 h-4 text-[#14B8A6]" />
                      <span>Active Discovery Placements ({selectedPackage.availablePlacements.length})</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                      {selectedPackage.durationDays} Days Coverage
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedPackage.availablePlacements.map((surface) => (
                      <span
                        key={surface}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/10 dark:bg-[#14B8A6]/15 border border-teal-500/25 dark:border-[#14B8A6]/30 text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{SURFACE_LABELS[surface] || surface}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Regional & Category Targeting */}
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-3">
                  <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-[#F8FAFC]">
                    <MapPin className="w-4 h-4 text-[#14B8A6]" />
                    <span>Hunter Audience Targeting</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] block">
                        Target County
                      </label>
                      <input
                        type="text"
                        value={targetCounty}
                        onChange={(e) => setTargetCounty(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220]/90 text-xs font-medium text-slate-900 dark:text-[#F8FAFC]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] block">
                        Target Neighborhood / Estate
                      </label>
                      <input
                        type="text"
                        value={targetNeighborhood}
                        onChange={(e) => setTargetNeighborhood(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220]/90 text-xs font-medium text-slate-900 dark:text-[#F8FAFC]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] block">
                        Property Category
                      </label>
                      <input
                        type="text"
                        value={targetPropertyType}
                        onChange={(e) => setTargetPropertyType(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220]/90 text-xs font-medium text-slate-900 dark:text-[#F8FAFC]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] block">
                        Discovery Intent
                      </label>
                      <select
                        value={targetPurpose}
                        onChange={(e) =>
                          setTargetPurpose(e.target.value as PromotionListingPurpose)
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220]/90 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]"
                      >
                        {(selectedPackage.eligibilityRules.allowedPurposes.length > 0
                          ? selectedPackage.eligibilityRules.allowedPurposes
                          : (['RENT', 'BUY', 'BNB', 'COMMERCIAL'] as PromotionListingPurpose[])
                        ).map((purp) => (
                          <option key={purp} value={purp}>
                            {purp}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Duration & Schedule Selection */}
                {selectedPackage.schedulingRules.allowScheduling && (
                  <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-[#F8FAFC]">
                        <Calendar className="w-4 h-4 text-[#14B8A6]" />
                        <span>Campaign Duration &amp; Start Schedule</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                        Local TZ: {userTz}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setScheduleMode('NOW')}
                        className={`py-2.5 px-3.5 rounded-xl font-bold border text-xs cursor-pointer transition-all ${
                          scheduleMode === 'NOW'
                            ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white border-[#0F766E]'
                            : 'bg-white dark:bg-[#0B1220]/70 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Activate Immediately ({selectedPackage.durationDays} Days)
                      </button>
                      <button
                        type="button"
                        onClick={() => setScheduleMode('SCHEDULED')}
                        className={`py-2.5 px-3.5 rounded-xl font-bold border text-xs cursor-pointer transition-all ${
                          scheduleMode === 'SCHEDULED'
                            ? 'bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white border-[#0F766E]'
                            : 'bg-white dark:bg-[#0B1220]/70 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Schedule Future Start Date
                      </button>
                    </div>

                    {scheduleMode === 'SCHEDULED' && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                        <input
                          type="datetime-local"
                          value={scheduledDateLocal}
                          onChange={(e) => setScheduledDateLocal(e.target.value)}
                          className="h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220]/90 font-mono text-xs text-slate-900 dark:text-[#F8FAFC]"
                        />
                        <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          Schedule up to {selectedPackage.schedulingRules.maxAdvanceScheduleDays}{' '}
                          days in advance. Runs {selectedPackage.durationDays} days after activation.
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setStep('package')}
                    className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setStep('review');
                    }}
                    className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      Review &amp; Pay (KSh {selectedPackage.priceKsh.toLocaleString()})
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : step === 'review' && selectedPackage && selectedListingCheck ? (
              /* STEP 4: PAYMENT CHECKOUT */
              <div className="space-y-4">
                {/* High-Readability Selected Property & Total Summary */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-white/15 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={selectedListingCheck.listing.imageUrl}
                      alt={selectedListingCheck.listing.title}
                      className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-white/15"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#14B8A6]">
                        Selected Property &amp; Package
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {selectedListingCheck.listing.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {selectedPackage.name}
                        </span>{' '}
                        · {selectedPackage.durationDays} days ·{' '}
                        {targetNeighborhood || selectedListingCheck.listing.neighborhood},{' '}
                        {targetCounty || selectedListingCheck.listing.county}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                        {scheduleMode === 'SCHEDULED'
                          ? `Starts ${new Date(scheduledDateLocal).toLocaleString()}`
                          : 'Starts immediately upon server verification'}
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-white/10">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                      Total Payable
                    </span>
                    <div className="text-xl sm:text-2xl font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                      KSh {selectedPackage.priceKsh.toLocaleString()}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep('package')}
                      className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] hover:underline cursor-pointer"
                    >
                      Change package
                    </button>
                  </div>
                </div>

                {/* Gateway Selection */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
                    Select Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {gateways
                      .filter((gw) => gw.id === 'mpesa' || gw.id === 'payhero' || gw.id === 'paystack')
                      .map((gw) => {
                        const active = paymentProvider === gw.id;
                        const companyName =
                          gw.id === 'mpesa'
                            ? 'M-PESA'
                            : gw.id === 'payhero'
                            ? 'PAYHERO'
                            : 'PAYSTACK';
                        return (
                          <button
                            key={gw.id}
                            type="button"
                            onClick={() => setPaymentProvider(gw.id)}
                            className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer ${
                              active
                                ? 'border-[#0F766E] dark:border-[#14B8A6] bg-teal-500/12 dark:bg-[#0F766E]/25 shadow-[0_0_0_1px_rgba(20,184,166,0.35)] font-bold'
                                : 'border-slate-200 dark:border-white/12 bg-white/80 dark:bg-white/[0.04] hover:border-teal-500/40'
                            }`}
                          >
                            {gw.id === 'mpesa' || gw.id === 'payhero' ? (
                              <Smartphone className="w-5 h-5 mx-auto mb-1.5 text-[#14B8A6]" />
                            ) : (
                              <CreditCard className="w-5 h-5 mx-auto mb-1.5 text-sky-500" />
                            )}
                            <span className="block text-xs sm:text-sm font-extrabold tracking-wide text-slate-900 dark:text-[#F8FAFC]">
                              {companyName}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {(paymentProvider === 'mpesa' || paymentProvider === 'payhero') && (
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#101B2D] border border-teal-500/30 space-y-2">
                    <PhoneInput
                      id="promo-checkout-phone"
                      label={
                        paymentProvider === 'payhero'
                          ? 'PAYHERO Mobile Number'
                          : 'M-PESA Mobile Number'
                      }
                      required
                      compact
                      defaultCountryIso="KE"
                      value={customerPhone}
                      onChange={(val) => setCustomerPhone(normalizePhoneToE164(val, 'KE') || val)}
                    />
                  </div>
                )}

                {paymentProvider === 'paystack' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      PAYSTACK Receipt Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="promoter@company.co.ke"
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1220] text-xs"
                    />
                  </div>
                )}

                {/* Terms & Refund Policy */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2">
                  <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-[#F8FAFC]">
                    <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
                    <span>Promotion Terms &amp; Refund Policy</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                    {termsText}
                  </p>
                  {refundPolicySummary && (
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] italic">
                      {refundPolicySummary}
                    </p>
                  )}
                  <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
                    />
                    <span className="font-semibold text-xs text-slate-900 dark:text-[#F8FAFC]">
                      I accept the ROOMEE Listing Promotion Terms and confirm payment of{' '}
                      <span className="tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                        KSh {selectedPackage.priceKsh.toLocaleString()}
                      </span>{' '}
                      from my own account.
                    </span>
                  </label>
                </div>

                {actionError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
                    <span>{actionError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setStep('targeting')}
                    className="h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !acceptedTerms}
                    onClick={() => void handleInitiateCheckout()}
                    className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-[0_10px_24px_-8px_rgba(15,118,110,0.65)]"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Initiating Checkout…</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span className="tabular-nums">
                          Pay KSh {selectedPackage.priceKsh.toLocaleString()}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : step === 'pending_verify' && activeCampaign ? (
              /* STEP 5A: PENDING SERVER VERIFICATION */
              <div className="py-4 space-y-4">
                <div className="p-5 rounded-2xl bg-amber-500/12 border border-amber-500/35 space-y-2 text-center">
                  <Clock className="w-9 h-9 text-[#F59E0B] mx-auto" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Payment Pending Server Verification
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto">
                    {gatewayMessage ||
                      'Campaign will only activate after payment is confirmed and verified by ROOMEE server.'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-white/12 space-y-2.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Campaign Status:</span>
                    <span className="font-mono font-bold text-[#F59E0B]">
                      {activeCampaign.status}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Gateway Reference:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {activePayment?.internalReference}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Total Payable:</span>
                    <span className="font-bold tabular-nums text-base text-[#0F766E] dark:text-[#14B8A6]">
                      KSh {activeCampaign.amountKsh.toLocaleString()}
                    </span>
                  </div>
                  {checkoutUrl && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-[#0F766E] dark:text-[#14B8A6] break-all">
                      Hosted Gateway Session URL:{' '}
                      <span className="font-mono">{checkoutUrl}</span>
                    </div>
                  )}
                </div>

                {actionError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
                    <span>{actionError}</span>
                    <button
                      type="button"
                      onClick={handleRetryNewCheckout}
                      className="px-3 py-1 rounded-lg bg-[#DC2626] text-white font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Retry Payment
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleRetryNewCheckout}
                    className="h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-semibold text-xs cursor-pointer"
                  >
                    Switch Gateway / Retry
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => void handleVerifyServerPayment()}
                    className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                  >
                    {verifying ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verifying with Gateway…</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify Payment Status</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : activeCampaign ? (
              /* STEP 5B: CONFIRMED ACTIVE / SCHEDULED */
              <div className="py-4 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[#16A34A] dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div>
                  <span className="px-3 py-1 rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] text-white text-[10px] font-bold uppercase tracking-wider">
                    {activeCampaign.status === 'SCHEDULED'
                      ? 'CAMPAIGN SCHEDULED'
                      : 'CAMPAIGN ACTIVE'}
                  </span>
                  <h3 className="text-lg font-bold mt-2 text-slate-900 dark:text-[#F8FAFC]">
                    {activeCampaign.listingTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
                    {activeCampaign.packageName} · Payment verified server-side.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-white/12 text-left space-y-2 max-w-md mx-auto">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Campaign Code:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {activeCampaign.campaignCode}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Receipt No:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {activePayment?.receiptNumber}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Active Window:</span>
                    <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {activeCampaign.startAt
                        ? new Date(activeCampaign.startAt).toLocaleDateString()
                        : 'Now'}{' '}
                      –{' '}
                      {activeCampaign.endAt
                        ? new Date(activeCampaign.endAt).toLocaleDateString()
                        : ''}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200/70 dark:border-white/10 pt-2 font-bold">
                    <span>Paid:</span>
                    <span className="font-bold tabular-nums text-[#0F766E] dark:text-[#14B8A6]">
                      KSh {activeCampaign.amountKsh.toLocaleString()}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      Verified Roomee Promotion Receipt
                    </span>
                    <OfficialPaidStamp
                      status="PAID"
                      dateText={formatStampDate(activePayment?.verifiedAt || activePayment?.createdAt || activeCampaign.createdAt || new Date().toISOString())}
                      serial={activePayment?.receiptNumber || activeCampaign.campaignCode}
                      size="sm"
                    />
                  </div>
                  <ReceiptQrBadge
                    compact
                    identifier={activePayment?.receiptNumber || activePayment?.internalReference || activeCampaign.campaignCode}
                    label="Scan QR to Verify Payment"
                    className="mt-2 text-left"
                  />
                </div>

                <div className="flex items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleOpenInvoice()}
                    className="h-11 px-4 rounded-xl border border-slate-200 dark:border-white/15 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#14B8A6]" />
                    <span>View Invoice</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-11 px-6 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] hover:from-[#14B8A6] hover:to-[#0F766E] text-white font-bold text-xs cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <PromotionInvoiceModal invoice={invoiceModal} onClose={() => setInvoiceModal(null)} />
    </>
  );
};
