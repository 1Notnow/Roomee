import { Property } from '../types/index.ts';

export interface PropertySharePayload {
  title: string;
  text: string;
  url: string;
}

export type WebShareOutcome = 'shared' | 'aborted' | 'unsupported';

export function buildPropertyShareUrl(property: Property): string {
  if (typeof window === 'undefined') {
    return `https://roomee.co.ke/?propertyId=${encodeURIComponent(property.id)}`;
  }

  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('propertyId', property.id);
    if (property.mode === 'bnb') {
      url.searchParams.set('mode', 'bnb');
    } else if (property.mode === 'commercial') {
      url.searchParams.set('mode', 'commercial');
    }
    return url.toString();
  } catch {
    return window.location.href;
  }
}

export function buildPropertySharePayload(property: Property): PropertySharePayload {
  const displayPrice =
    property.mode === 'bnb'
      ? property.nightlyRate || property.rentMonthly
      : property.rentMonthly;
  const unitLabel = property.mode === 'bnb' ? '/night' : property.mode === 'buy' ? '' : '/month';
  const url = buildPropertyShareUrl(property);
  const locationLabel = [property.neighborhood, property.city]
    .filter(Boolean)
    .join(', ');
  const suffixTag =
    property.mode === 'bnb'
      ? ' BNB'
      : property.mode === 'commercial'
      ? ' Commercial'
      : '';

  return {
    title: `${property.title} · Roomee${suffixTag}`,
    text: `Check out ${property.title} in ${locationLabel} on Roomee for KSh ${displayPrice.toLocaleString()}${unitLabel}.`,
    url,
  };
}

export async function copyTextToClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }

  return false;
}

export async function sharePropertyViaWebShare(
  property: Property
): Promise<WebShareOutcome> {
  const payload = buildPropertySharePayload(property);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (
        typeof navigator.canShare === 'function' &&
        !navigator.canShare({ title: payload.title, text: payload.text, url: payload.url })
      ) {
        return 'unsupported';
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return 'aborted';
      }
      return 'unsupported';
    }
  }

  return 'unsupported';
}

export function getMessagingShareLinks(property: Property) {
  const payload = buildPropertySharePayload(property);
  const combinedText = `${payload.text} ${payload.url}`;

  return {
    payload,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(combinedText)}`,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(
      payload.url
    )}&text=${encodeURIComponent(payload.text)}`,
    smsUrl: `sms:?body=${encodeURIComponent(combinedText)}`,
    emailUrl: `mailto:?subject=${encodeURIComponent(
      payload.title
    )}&body=${encodeURIComponent(combinedText)}`,
  };
}
