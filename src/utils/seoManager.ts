import type { Property } from '../types/index.ts';

export type SeoListingContextKind =
  | 'detail'
  | 'bnb_booking'
  | 'virtual_tour'
  | 'viewing'
  | 'qr_pass';

export interface SeoRuntimeContext {
  activeListing: {
    property: Property;
    kind: SeoListingContextKind;
  } | null;
  hunterView: {
    quickMode: 'Rent' | 'Buy' | 'BNB' | 'Commercial';
    activeTab: 'home' | 'explore' | 'saved' | 'viewings' | 'profile';
    location: string;
  } | null;
  publicPage: {
    pageKey: string;
    title: string;
    description: string;
  } | null;
}

export interface ResolvedSeoMetadata {
  title: string;
  description: string;
  ogType: 'website' | 'article' | 'product';
  siteName: string;
  canonicalUrl: string;
  imageUrl?: string;
  robots: string;
  structuredData: Record<string, unknown>;
}

const SEO_EVENT_NAME = 'roomee:seo-context-change';

let runtimeSeoState: SeoRuntimeContext = {
  activeListing: null,
  hunterView: null,
  publicPage: null,
};

function cleanMetaText(value: unknown, maxLen = 180): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function clampLength(text: string, maxLen: number): string {
  const cleaned = cleanMetaText(text, maxLen + 40);
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

function notifySeoListeners(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SEO_EVENT_NAME, { detail: runtimeSeoState }));
}

export function getRuntimeSeoState(): SeoRuntimeContext {
  return runtimeSeoState;
}

export function subscribeRuntimeSeoState(
  listener: (state: SeoRuntimeContext) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener(runtimeSeoState);
  window.addEventListener(SEO_EVENT_NAME, handler);
  return () => window.removeEventListener(SEO_EVENT_NAME, handler);
}

export function publishActiveListingSeo(
  property: Property | null,
  kind: SeoListingContextKind = 'detail'
): void {
  const prev = runtimeSeoState.activeListing;
  if (!property && !prev) return;
  if (
    property &&
    prev &&
    prev.property.id === property.id &&
    prev.property.title === property.title &&
    prev.property.rentMonthly === property.rentMonthly &&
    prev.property.status === property.status &&
    prev.kind === kind
  ) {
    return;
  }
  runtimeSeoState = {
    ...runtimeSeoState,
    activeListing: property ? { property, kind } : null,
  };
  notifySeoListeners();
}

export function publishHunterViewSeo(
  hunterView: {
    quickMode: 'Rent' | 'Buy' | 'BNB' | 'Commercial';
    activeTab: 'home' | 'explore' | 'saved' | 'viewings' | 'profile';
    location: string;
  } | null
): void {
  const prev = runtimeSeoState.hunterView;
  if (!hunterView && !prev) return;
  if (
    hunterView &&
    prev &&
    prev.quickMode === hunterView.quickMode &&
    prev.activeTab === hunterView.activeTab &&
    prev.location === hunterView.location
  ) {
    return;
  }
  runtimeSeoState = {
    ...runtimeSeoState,
    hunterView,
  };
  notifySeoListeners();
}

export function publishPublicPageSeo(
  publicPage: {
    pageKey: string;
    title: string;
    description: string;
  } | null
): void {
  const prev = runtimeSeoState.publicPage;
  if (!publicPage && !prev) return;
  if (
    publicPage &&
    prev &&
    prev.pageKey === publicPage.pageKey &&
    prev.title === publicPage.title &&
    prev.description === publicPage.description
  ) {
    return;
  }
  runtimeSeoState = {
    ...runtimeSeoState,
    publicPage,
  };
  notifySeoListeners();
}

function buildCanonicalUrl(propertyId?: string): string {
  if (typeof window === 'undefined') return 'https://roomee.co.ke/';
  const base = `${window.location.origin}${window.location.pathname || '/'}`;
  if (!propertyId) return base;
  const sp = new URLSearchParams();
  sp.set('propertyId', propertyId);
  return `${base}?${sp.toString()}`;
}

export function resolveSeoMetadata(params: {
  platformName?: string;
  regionLabel?: string;
  activeRole: string | null;
  isGuestBrowsing: boolean;
  requestedPortalRole?: string;
  scannedProperty?: Property | null;
  runtime: SeoRuntimeContext;
}): ResolvedSeoMetadata {
  const brand = cleanMetaText(params.platformName || 'Roomee', 40) || 'Roomee';
  const defaultRegion = cleanMetaText(params.regionLabel || 'Nairobi, Kenya', 50) || 'Nairobi, Kenya';

  // 1. Public CMS Page Modal (Blog Article / Contact / Terms / Privacy) takes foreground precedence
  if (params.runtime.publicPage) {
    const pageTitle = clampLength(`${params.runtime.publicPage.title} | ${brand}`, 68);
    const pageDesc = clampLength(params.runtime.publicPage.description, 160);
    const canonicalUrl = buildCanonicalUrl();
    return {
      title: pageTitle,
      description: pageDesc,
      ogType: params.runtime.publicPage.pageKey === 'blog' ? 'article' : 'website',
      siteName: brand,
      canonicalUrl,
      robots: 'index, follow',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': params.runtime.publicPage.pageKey === 'blog' ? 'Article' : 'WebPage',
        name: pageTitle,
        description: pageDesc,
        url: canonicalUrl,
        publisher: {
          '@type': 'Organization',
          name: brand,
        },
      },
    };
  }

  // 2. Active Property Listing View (QR pass, Detail modal, BNB booking, 360 Virtual Tour, or Live Viewing)
  const listing = params.scannedProperty || params.runtime.activeListing?.property || null;
  const listingKind = params.scannedProperty
    ? 'qr_pass'
    : params.runtime.activeListing?.kind || 'detail';

  if (listing) {
    const cleanTitle = cleanMetaText(listing.title, 55);
    const area = cleanMetaText(listing.neighborhood || defaultRegion, 35);
    const city = cleanMetaText(listing.city || 'Kenya', 30);
    const firstImage =
      Array.isArray(listing.images) && listing.images.length > 0 && /^https?:\/\//i.test(listing.images[0])
        ? listing.images[0]
        : undefined;
    const isBnb = listing.mode === 'bnb' || listingKind === 'bnb_booking';
    const isBuy = listing.mode === 'buy';
    const isCommercial = listing.mode === 'commercial';
    const bedLabel =
      listing.bedrooms === 0
        ? 'Studio'
        : `${listing.bedrooms} Bedroom`;

    let title: string;
    let description: string;
    let schemaType: string;
    let priceValue: number;

    if (isBnb) {
      priceValue = listing.nightlyRate || listing.rentMonthly;
      title = clampLength(
        `${cleanTitle} – BNB in ${area} | ${brand}`,
        65
      );
      description = clampLength(
        `Book ${cleanTitle} in ${area}, ${city} from KSh ${Number(priceValue).toLocaleString()}/night. Verified host, instant BNB calendar & M-Pesa checkout on ${brand}.`,
        160
      );
      schemaType = 'LodgingBusiness';
    } else if (isCommercial) {
      priceValue = listing.rentMonthly;
      const spaceKind = cleanMetaText(listing.propertyType || 'Commercial Space', 24);
      title = clampLength(
        `${cleanTitle} – ${spaceKind} in ${area} | ${brand}`,
        65
      );
      description = clampLength(
        `Lease ${cleanTitle} (${spaceKind}) in ${area}, ${city} at KSh ${Number(priceValue).toLocaleString()}/month. Book instant space inspection & escrow reservation on ${brand}.`,
        160
      );
      schemaType = 'Place';
    } else if (isBuy) {
      priceValue = listing.rentMonthly;
      title = clampLength(
        `${cleanTitle} – For Sale in ${area} | ${brand}`,
        65
      );
      description = clampLength(
        `Explore ${cleanTitle} (${bedLabel}) in ${area}, ${city} listed at KSh ${Number(priceValue).toLocaleString()}. Schedule verified viewings on ${brand}.`,
        160
      );
      schemaType = 'Residence';
    } else {
      priceValue = listing.rentMonthly;
      title = clampLength(
        `${cleanTitle} – ${bedLabel} Rental in ${area} | ${brand}`,
        65
      );
      description = clampLength(
        `Rent ${cleanTitle} in ${area}, ${city} at KSh ${Number(priceValue).toLocaleString()}/month. Book instant smart-lock viewings & escrow reservation on ${brand}.`,
        160
      );
      schemaType = 'Apartment';
    }

    if (listingKind === 'virtual_tour') {
      title = clampLength(`360° Virtual Tour: ${cleanTitle} | ${brand}`, 65);
    }

    const canonicalUrl = buildCanonicalUrl(listing.id);

    return {
      title,
      description,
      ogType: 'product',
      siteName: brand,
      canonicalUrl,
      imageUrl: firstImage,
      robots: 'index, follow',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': schemaType,
        name: cleanTitle,
        description,
        url: canonicalUrl,
        ...(firstImage ? { image: [firstImage] } : {}),
        address: {
          '@type': 'PostalAddress',
          streetAddress: cleanMetaText(listing.address || area, 100),
          addressLocality: area,
          addressRegion: city,
          addressCountry: 'KE',
        },
        offers: {
          '@type': 'Offer',
          price: String(priceValue),
          priceCurrency: 'KES',
          availability:
            listing.status === 'vacant_now'
              ? 'https://schema.org/InStock'
              : 'https://schema.org/LimitedAvailability',
        },
      },
    };
  }

  // 3. Hunter Portal or Guest Marketplace Discovery (Rent / Buy / BNB modes & tabs)
  const upperRole = params.activeRole?.toUpperCase() || null;
  if ((!upperRole && params.isGuestBrowsing) || upperRole === 'HUNTER') {
    const hv = params.runtime.hunterView;
    const loc = cleanMetaText(hv?.location || defaultRegion, 40);
    const mode = hv?.quickMode || 'Rent';
    const tab = hv?.activeTab || 'home';
    const canonicalUrl = buildCanonicalUrl();

    let title = `${brand} – Verified Rentals & BNBs in ${loc}`;
    let description = `Browse verified apartments, studios, bedsitters, and BNB short stays across ${loc} with instant tours and M-Pesa escrow on ${brand}.`;

    if (tab === 'saved') {
      title = `Saved Homes & Short Stays | ${brand}`;
      description = `Review your shortlisted rental apartments and verified BNB stays in ${loc} on ${brand}.`;
    } else if (tab === 'viewings') {
      title = `Scheduled Property Viewings & Activity | ${brand}`;
      description = `Track your upcoming on-site apartment tours, live host dispatches, and reservation status in ${brand}.`;
    } else if (tab === 'profile') {
      title = `Hunter Profile, Receipts & Preferences | ${brand}`;
      description = `Manage your contact profile, M-Pesa booking receipts, and housing preferences in ${brand}.`;
    } else if (mode === 'BNB') {
      title = `Verified Short-Stay BNBs in ${loc} | ${brand}`;
      description = `Discover & book verified short-stay BNB apartments and serviced suites in ${loc} with instant calendar booking and M-Pesa/card checkout on ${brand}.`;
    } else if (mode === 'Commercial') {
      title = `Commercial Shops, Kiosks, Offices & Shelves in ${loc} | ${brand}`;
      description = `Find verified retail shops, street kiosks, private offices, and display shelves across ${loc} with instant tours and escrow protection on ${brand}.`;
    } else if (mode === 'Buy') {
      title = `Verified Homes & Apartments for Sale in ${loc} | ${brand}`;
      description = `Find verified properties for sale in ${loc} with title checks and instant on-site viewings scheduled directly through ${brand}.`;
    } else if (tab === 'explore') {
      title = `Explore Rentals & Commercial Spaces in ${loc} | ${brand}`;
      description = `Filter verified rentals, commercial shops, kiosks, offices, shelves, and short-stay BNBs across ${loc} on ${brand}.`;
    }

    return {
      title: clampLength(title, 65),
      description: clampLength(description, 160),
      ogType: 'website',
      siteName: brand,
      canonicalUrl,
      robots: 'index, follow',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: brand,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'All',
        description: clampLength(description, 160),
        url: canonicalUrl,
        areaServed: loc,
      },
    };
  }

  // 4. Role-Specific Authenticated Portals
  const canonicalUrl = buildCanonicalUrl();
  let portalTitle = `${brand} – Verified Rentals & Short-Stay BNBs in Kenya`;
  let portalDescription = `Discover verified rentals, studios, and short-stay BNBs in Kenya with instant smart-lock viewings, M-Pesa escrow, and digital leases on ${brand}.`;
  let robots = 'index, follow';

  switch (upperRole) {
    case 'TENANT':
      portalTitle = `Tenant Portal – Rent, Receipts & Leases | ${brand}`;
      portalDescription = `Pay rent securely via M-Pesa or card, download official payment receipts, access digital leases, and submit maintenance requests on ${brand}.`;
      robots = 'noindex, nofollow';
      break;
    case 'LANDLORD':
      portalTitle = `Landlord Portal – Property & Payout Hub | ${brand}`;
      portalDescription = `Publish verified rental & BNB units, automate rent collection, sign digital leases, and manage M-Pesa/bank disbursements on ${brand}.`;
      robots = 'noindex, nofollow';
      break;
    case 'CARETAKER':
    case 'HOST':
    case 'PROPERTY_MANAGER':
      portalTitle = `Viewing Host Portal – Live Tour Dispatch | ${brand}`;
      portalDescription = `Accept live viewing dispatches, coordinate smart-lock tours, and manage field concierge schedules in the ${brand} Host Portal.`;
      robots = 'noindex, nofollow';
      break;
    case 'AGENT':
      portalTitle = `Real Estate Agent Portal – CRM & Listings | ${brand}`;
      portalDescription = `Manage client leads, schedule property tours, publish EARB-verified listings, and track rental or BNB commissions on ${brand}.`;
      robots = 'noindex, nofollow';
      break;
    case 'FINANCE_ADMIN':
      portalTitle = `Finance Control Center – Escrow & Gateways | ${brand}`;
      portalDescription = `Audit M-Pesa, Paystack, and DPO settlements, manage escrow ledgers, and oversee landlord payouts in ${brand}.`;
      robots = 'noindex, nofollow';
      break;
    case 'SUPER_ADMIN':
      portalTitle = `Super Admin Console – Governance & KYC | ${brand}`;
      portalDescription = `Configure portal KYC document policies, verify properties, moderate CMS pages, and govern marketplace operations across ${brand}.`;
      robots = 'noindex, nofollow';
      break;
    default: {
      if (params.requestedPortalRole) {
        const reqLabel = cleanMetaText(params.requestedPortalRole, 25);
        portalTitle = `${reqLabel} Sign In – Rentals & BNBs | ${brand}`;
        portalDescription = `Sign in to your ${reqLabel} portal on ${brand}, or browse verified rental apartments and short-stay BNBs across Kenya as a guest.`;
      }
      break;
    }
  }

  return {
    title: clampLength(portalTitle, 65),
    description: clampLength(portalDescription, 160),
    ogType: 'website',
    siteName: brand,
    canonicalUrl,
    robots,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: brand,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'All',
      description: clampLength(portalDescription, 160),
      url: canonicalUrl,
    },
  };
}

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(
    `meta[${attrName}="${attrValue}"]`
  ) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTagIfPresent(attrName: 'name' | 'property', attrValue: string): void {
  if (typeof document === 'undefined') return;
  const el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (el) el.remove();
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let linkEl = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!linkEl) {
    linkEl = document.createElement('link');
    linkEl.setAttribute('rel', 'canonical');
    document.head.appendChild(linkEl);
  }
  linkEl.setAttribute('href', href);
}

function upsertJsonLd(schema: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  let scriptEl = document.head.querySelector(
    'script#roomee-seo-jsonld[type="application/ld+json"]'
  ) as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'roomee-seo-jsonld';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(schema);
}

export function applyDocumentSeoTags(meta: ResolvedSeoMetadata): void {
  if (typeof document === 'undefined') return;

  if (document.title !== meta.title) {
    document.title = meta.title;
  }

  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots);

  // OpenGraph social share cards
  upsertMetaTag('property', 'og:type', meta.ogType);
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:site_name', meta.siteName);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  if (meta.imageUrl) {
    upsertMetaTag('property', 'og:image', meta.imageUrl);
  } else {
    removeMetaTagIfPresent('property', 'og:image');
  }

  // Twitter / X cards
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  if (meta.imageUrl) {
    upsertMetaTag('name', 'twitter:image', meta.imageUrl);
  } else {
    removeMetaTagIfPresent('name', 'twitter:image');
  }

  upsertCanonicalLink(meta.canonicalUrl);
  upsertJsonLd(meta.structuredData);
}
