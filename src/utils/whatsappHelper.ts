/**
 * WhatsApp Direct Handoff Utilities
 * Builds context-rich wa.me links and triggers external launch without window.open.
 */

export interface WhatsAppLaunchOptions {
  phone?: string | null;
  recipientName?: string;
  propertyTitle?: string;
  propertyLocation?: string;
  messageText?: string;
}

const WHATSAPP_PREF_KEY = 'roomee_chat_whatsapp_auto_open';

export function normalizeWhatsAppDigits(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  // Ignore already-masked strings like "+254 7•• ••• 419"
  if (rawPhone.includes('•') || rawPhone.includes('*')) return null;

  let digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('0') && digits.length === 10) {
    digits = `254${digits.slice(1)}`;
  } else if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    digits = `254${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  return digits;
}

export function buildWhatsAppMessage(opts: WhatsAppLaunchOptions): string {
  const custom = opts.messageText?.trim();
  if (custom) {
    const contextParts: string[] = [];
    if (opts.propertyTitle) contextParts.push(opts.propertyTitle);
    if (opts.propertyLocation) contextParts.push(opts.propertyLocation);
    const contextSuffix =
      contextParts.length > 0 ? ` (${contextParts.join(' · ')})` : '';
    return `${custom}${contextSuffix}`;
  }

  const greetingName = opts.recipientName ? ` ${opts.recipientName}` : '';
  if (opts.propertyTitle) {
    const loc = opts.propertyLocation ? ` in ${opts.propertyLocation}` : '';
    return `Hello${greetingName}, I'm reaching out on Roomee regarding ${opts.propertyTitle}${loc}. Is it available for a viewing?`;
  }
  return `Hello${greetingName}, I'm messaging you from Roomee regarding an active listing / viewing.`;
}

export function buildWhatsAppUrl(opts: WhatsAppLaunchOptions): string {
  const digits = normalizeWhatsAppDigits(opts.phone);
  const text = encodeURIComponent(buildWhatsAppMessage(opts));
  if (digits) {
    return `https://wa.me/${digits}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

export function launchWhatsAppUrl(url: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}

export function getAutoOpenWhatsAppPref(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return false;
  }
  try {
    return localStorage.getItem(WHATSAPP_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAutoOpenWhatsAppPref(enabled: boolean): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(WHATSAPP_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}
