import { Property } from '../types/index.ts';

export type CommercialCategory = 'shop' | 'kiosk' | 'office' | 'shelves';

const COMMERCIAL_TYPE_KEYWORDS: Array<{ category: CommercialCategory; label: string; keywords: string[] }> = [
  {
    category: 'shelves',
    label: 'Shelves',
    keywords: ['shelf', 'shelves', 'rack', 'display bay', 'cabinet', 'counter bay'],
  },
  {
    category: 'kiosk',
    label: 'Kiosk',
    keywords: ['kiosk', 'stall', 'booth', 'container shop', 'express pod'],
  },
  {
    category: 'office',
    label: 'Office',
    keywords: ['office', 'workspace', 'boardroom', 'desk', 'executive suite'],
  },
  {
    category: 'shop',
    label: 'Shop',
    keywords: ['shop', 'retail', 'storefront', 'boutique', 'showroom', 'salon', 'pharmacy', 'arcade unit'],
  },
];

export function isCommercialPropertyType(propertyType?: string | null): boolean {
  const lower = (propertyType || '').toLowerCase();
  if (!lower) return false;
  return (
    COMMERCIAL_TYPE_KEYWORDS.some((entry) =>
      entry.keywords.some((kw) => lower.includes(kw))
    ) || lower.includes('warehouse') || lower.includes('commercial')
  );
}

export function isCommercialProperty(prop: Pick<Property, 'mode' | 'propertyType' | 'commercialCategory' | 'title'>): boolean {
  if (prop.mode === 'commercial') return true;
  if (prop.commercialCategory) return true;
  return isCommercialPropertyType(prop.propertyType);
}

export function getCommercialCategory(
  prop: Pick<Property, 'commercialCategory' | 'propertyType' | 'title'>
): CommercialCategory {
  if (prop.commercialCategory) return prop.commercialCategory;
  const hay = `${prop.propertyType || ''} ${prop.title || ''}`.toLowerCase();
  for (const entry of COMMERCIAL_TYPE_KEYWORDS) {
    if (entry.keywords.some((kw) => hay.includes(kw))) {
      return entry.category;
    }
  }
  return 'shop';
}

export function getCommercialCategoryLabel(category: CommercialCategory): string {
  switch (category) {
    case 'shelves':
      return 'Display Shelves';
    case 'kiosk':
      return 'Kiosk';
    case 'office':
      return 'Office';
    case 'shop':
    default:
      return 'Retail Shop';
  }
}

export function getCommercialShortBadge(
  prop: Pick<Property, 'commercialCategory' | 'propertyType' | 'title'>
): string {
  const cat = getCommercialCategory(prop);
  switch (cat) {
    case 'shelves':
      return 'Shelves';
    case 'kiosk':
      return 'Kiosk';
    case 'office':
      return 'Office';
    case 'shop':
    default:
      return 'Shop';
  }
}

export function getListingUnitLabel(
  prop: Pick<Property, 'mode' | 'bedrooms' | 'propertyType' | 'commercialCategory' | 'title' | 'commercialSpecs'>
): string {
  if (isCommercialProperty(prop)) {
    const cat = getCommercialCategory(prop);
    if (cat === 'shelves') {
      const shelves = prop.commercialSpecs?.shelfCount;
      return shelves ? `${shelves} Display Shelves` : 'Retail Shelves';
    }
    if (cat === 'kiosk') {
      return 'Commercial Kiosk';
    }
    if (cat === 'office') {
      const desks = prop.commercialSpecs?.deskCapacity;
      return desks ? `Office (${desks} Desks)` : 'Commercial Office';
    }
    return 'Retail Shop';
  }

  if (prop.bedrooms === 0) {
    return prop.propertyType || 'Studio';
  }
  return `${prop.bedrooms} Bed`;
}

export function formatListingPrimarySpec(
  prop: Pick<
    Property,
    'mode' | 'bedrooms' | 'bathrooms' | 'sqft' | 'propertyType' | 'commercialCategory' | 'title' | 'commercialSpecs' | 'maxGuests'
  >
): string {
  if (isCommercialProperty(prop)) {
    const cat = getCommercialCategory(prop);
    if (cat === 'shelves') {
      const shelves = prop.commercialSpecs?.shelfCount;
      const tierInfo = shelves ? `${shelves} Shelves` : `${prop.sqft} sq ft`;
      const traffic = prop.commercialSpecs?.footTraffic ? `${prop.commercialSpecs.footTraffic} Traffic` : 'Retail Bay';
      return `${tierInfo} · ${traffic}`;
    }
    if (cat === 'office') {
      const desks = prop.commercialSpecs?.deskCapacity;
      const deskStr = desks ? `${desks} Desks` : `${prop.sqft} sq ft`;
      return `${deskStr} · ${prop.sqft} sq ft`;
    }
    if (cat === 'kiosk') {
      const frontage = prop.commercialSpecs?.frontageType || 'Street Kiosk';
      return `${frontage} · ${prop.sqft} sq ft`;
    }
    const frontage = prop.commercialSpecs?.frontageType || 'Retail Shop';
    return `${frontage} · ${prop.sqft} sq ft`;
  }

  const bedPart = prop.bedrooms === 0 ? 'Studio' : `${prop.bedrooms} Bed`;
  const bathPart = `${prop.bathrooms} Bath`;
  return `${bedPart} · ${bathPart} · ${prop.sqft} sq ft`;
}

export function getPriceSuffix(prop: Pick<Property, 'mode'>): string {
  if (prop.mode === 'bnb') return '/night';
  if (prop.mode === 'buy') return '';
  return '/mo';
}
