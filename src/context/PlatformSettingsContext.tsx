import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface PlatformBrandState {
  platformName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  regionLabel: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string;
  receiptFooterText: string;
}

export interface PlatformPublicOpsState {
  defaultCurrency: 'KES' | 'USD' | 'UGX' | 'TZS';
  reservationHoldFeeKes: number;
  reservationHoldMinutes: number;
  instantViewingFeeKes: number;
  defaultDepositMonths: number;
  allowGuestBrowsing: boolean;
  maintenanceMode: boolean;
  maintenanceBannerText: string;
}

export interface PublicPlatformSnapshot {
  brand: PlatformBrandState;
  publicOps: PlatformPublicOpsState;
  updatedAt?: string;
}

interface PlatformSettingsContextValue {
  brand: PlatformBrandState;
  publicOps: PlatformPublicOpsState;
  loaded: boolean;
  refreshBranding: () => Promise<void>;
  applyPublicSnapshot: (snapshot: Partial<PublicPlatformSnapshot>) => void;
}

export const DEFAULT_PLATFORM_BRAND: PlatformBrandState = {
  platformName: 'Roomee',
  tagline: 'Verified Student & Young Professional Housing in Kenya',
  supportEmail: 'support@roomee.co.ke',
  supportPhone: '+254 709 884 000',
  regionLabel: 'Nairobi Metro & Kenya',
  primaryColor: '#0F766E',
  accentColor: '#14B8A6',
  logoUrl: '',
  receiptFooterText: 'Roomee Escrow & Verified Leasing · Nairobi, Kenya',
};

export const DEFAULT_PLATFORM_PUBLIC_OPS: PlatformPublicOpsState = {
  defaultCurrency: 'KES',
  reservationHoldFeeKes: 1500,
  reservationHoldMinutes: 45,
  instantViewingFeeKes: 300,
  defaultDepositMonths: 1,
  allowGuestBrowsing: true,
  maintenanceMode: false,
  maintenanceBannerText:
    'Scheduled platform maintenance is in progress. New bookings may take a few extra seconds.',
};

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function isSafeLogoUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function darkenHex(hex: string, factor = 0.82): string {
  if (!HEX_COLOR_RE.test(hex)) return '#115E59';
  const r = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

const PlatformSettingsContext = createContext<PlatformSettingsContextValue>({
  brand: DEFAULT_PLATFORM_BRAND,
  publicOps: DEFAULT_PLATFORM_PUBLIC_OPS,
  loaded: false,
  refreshBranding: async () => {},
  applyPublicSnapshot: () => {},
});

export const PlatformSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [brand, setBrand] = useState<PlatformBrandState>(DEFAULT_PLATFORM_BRAND);
  const [publicOps, setPublicOps] = useState<PlatformPublicOpsState>(DEFAULT_PLATFORM_PUBLIC_OPS);
  const [loaded, setLoaded] = useState(false);

  const applyBrandToDocument = useCallback((nextBrand: PlatformBrandState) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (HEX_COLOR_RE.test(nextBrand.primaryColor)) {
      root.style.setProperty('--color-brand-primary', nextBrand.primaryColor);
      root.style.setProperty('--color-brand-primary-light', nextBrand.primaryColor);
      root.style.setProperty('--color-brand-primary-dark', darkenHex(nextBrand.primaryColor));
    }
    if (HEX_COLOR_RE.test(nextBrand.accentColor)) {
      root.style.setProperty('--color-brand-accent', nextBrand.accentColor);
    }
    if (nextBrand.platformName) {
      document.title = nextBrand.tagline
        ? `${nextBrand.platformName} - ${nextBrand.tagline}`
        : nextBrand.platformName;
    }
  }, []);

  const applyPublicSnapshot = useCallback(
    (snapshot: Partial<PublicPlatformSnapshot>) => {
      if (snapshot.brand) {
        const mergedBrand = { ...DEFAULT_PLATFORM_BRAND, ...snapshot.brand };
        setBrand(mergedBrand);
        applyBrandToDocument(mergedBrand);
      }
      if (snapshot.publicOps) {
        setPublicOps((prev) => ({ ...prev, ...snapshot.publicOps }));
      }
    },
    [applyBrandToDocument]
  );

  const refreshBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/platform/branding');
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.success && data.brand) {
        applyPublicSnapshot({
          brand: data.brand,
          publicOps: data.publicOps,
          updatedAt: data.updatedAt,
        });
      }
    } catch {
      // Fall back silently to defaults if offline
    } finally {
      setLoaded(true);
    }
  }, [applyPublicSnapshot]);

  useEffect(() => {
    applyBrandToDocument(DEFAULT_PLATFORM_BRAND);
    void refreshBranding();
  }, [applyBrandToDocument, refreshBranding]);

  return (
    <PlatformSettingsContext.Provider
      value={{ brand, publicOps, loaded, refreshBranding, applyPublicSnapshot }}
    >
      {children}
    </PlatformSettingsContext.Provider>
  );
};

export const usePlatformSettings = () => useContext(PlatformSettingsContext);
