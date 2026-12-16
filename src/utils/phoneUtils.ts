export interface CountryPhoneConfig {
  iso: string;
  name: string;
  dialCode: string;
  flag: string;
  placeholder: string;
  minDigits: number; // local subscriber digits (without country code or leading 0)
  maxDigits: number;
  pattern?: RegExp;
  hint: string;
}

export const SUPPORTED_COUNTRIES: CountryPhoneConfig[] = [
  {
    iso: 'KE',
    name: 'Kenya',
    dialCode: '+254',
    flag: '🇰🇪',
    placeholder: '712 345 678',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^(7|1)\d{8}$/,
    hint: 'Start with 7 or 1 (e.g. 712 345 678 or 112 345 678)',
  },
  {
    iso: 'UG',
    name: 'Uganda',
    dialCode: '+256',
    flag: '🇺🇬',
    placeholder: '0772 123 456',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^7\d{8}$/,
    hint: 'Ugandan mobile number (9 digits after +256)',
  },
  {
    iso: 'TZ',
    name: 'Tanzania',
    dialCode: '+255',
    flag: '🇹🇿',
    placeholder: '0712 123 456',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^[67]\d{8}$/,
    hint: 'Tanzanian mobile number (9 digits after +255)',
  },
  {
    iso: 'RW',
    name: 'Rwanda',
    dialCode: '+250',
    flag: '🇷🇼',
    placeholder: '0788 123 456',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^7\d{8}$/,
    hint: 'Rwandan mobile number (9 digits after +250)',
  },
  {
    iso: 'NG',
    name: 'Nigeria',
    dialCode: '+234',
    flag: '🇳🇬',
    placeholder: '0803 123 4567',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^[789]\d{9}$/,
    hint: 'Nigerian mobile number (10 digits after +234)',
  },
  {
    iso: 'ZA',
    name: 'South Africa',
    dialCode: '+27',
    flag: '🇿🇦',
    placeholder: '082 123 4567',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^[678]\d{8}$/,
    hint: 'South African mobile number (9 digits after +27)',
  },
  {
    iso: 'GB',
    name: 'United Kingdom',
    dialCode: '+44',
    flag: '🇬🇧',
    placeholder: '7700 900077',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^7\d{9}$/,
    hint: 'UK mobile number (10 digits starting with 7)',
  },
  {
    iso: 'US',
    name: 'United States',
    dialCode: '+1',
    flag: '🇺🇸',
    placeholder: '415 555 0132',
    minDigits: 10,
    maxDigits: 10,
    pattern: /^[2-9]\d{9}$/,
    hint: 'US/Canada 10-digit phone number',
  },
  {
    iso: 'AE',
    name: 'UAE',
    dialCode: '+971',
    flag: '🇦🇪',
    placeholder: '50 123 4567',
    minDigits: 9,
    maxDigits: 9,
    pattern: /^5\d{8}$/,
    hint: 'UAE mobile number (9 digits starting with 5)',
  },
];

export interface PhoneValidationResult {
  valid: boolean;
  e164: string | null;
  formatted: string;
  country: CountryPhoneConfig;
  error?: string;
}

export function getCountryByIso(iso: string = 'KE'): CountryPhoneConfig {
  return SUPPORTED_COUNTRIES.find((c) => c.iso === iso.toUpperCase()) || SUPPORTED_COUNTRIES[0];
}

export function detectCountryFromE164(phone: string): CountryPhoneConfig {
  const cleaned = (phone || '').trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return SUPPORTED_COUNTRIES[0];
  // Sort dial codes longest first so +254/+971 match before +1
  const sorted = [...SUPPORTED_COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
  for (const country of sorted) {
    if (cleaned.startsWith(country.dialCode) || cleaned.startsWith(country.dialCode.slice(1))) {
      return country;
    }
  }
  return SUPPORTED_COUNTRIES[0];
}

/**
 * Normalizes any phone input into strict E.164 format (defaulting to Kenya +254).
 * Examples (KE):
 *   "0712345678"    -> "+254712345678"
 *   "0112345678"    -> "+254112345678"
 *   "712345678"     -> "+254712345678"
 *   "254712345678"  -> "+254712345678"
 *   "+254712345678" -> "+254712345678"
 */
export function validateAndNormalizePhone(
  rawInput: string,
  selectedCountryIso: string = 'KE'
): PhoneValidationResult {
  const country = getCountryByIso(selectedCountryIso);
  const raw = (rawInput || '').trim();

  if (!raw) {
    return {
      valid: false,
      e164: null,
      formatted: '',
      country,
      error: 'Phone number is required.',
    };
  }

  // Allow only digits, +, spaces, hyphens, parentheses
  if (/[^0-9+\s\-()]/.test(raw)) {
    return {
      valid: false,
      e164: null,
      formatted: raw,
      country,
      error: 'Phone number may only contain digits, spaces, and country dial code.',
    };
  }

  let digits = raw.replace(/[\s\-()]/g, '');
  let activeCountry = country;

  // If user pasted an explicit +<dialCode>, infer country or strip dialCode
  if (digits.startsWith('+')) {
    const detected = detectCountryFromE164(digits);
    activeCountry = detected;
    const dialDigits = detected.dialCode.slice(1);
    if (digits.slice(1).startsWith(dialDigits)) {
      digits = digits.slice(1 + dialDigits.length);
    } else {
      // Unknown international prefix: validate generic E.164 (8-15 digits)
      const generic = digits.slice(1);
      if (!/^\d{8,15}$/.test(generic)) {
        return {
          valid: false,
          e164: null,
          formatted: raw,
          country: activeCountry,
          error: 'Enter a valid international phone number in E.164 format (8–15 digits).',
        };
      }
      const e164 = `+${generic}`;
      return {
        valid: true,
        e164,
        formatted: e164,
        country: activeCountry,
      };
    }
  } else {
    const dialDigits = activeCountry.dialCode.slice(1);
    if (digits.startsWith(dialDigits) && digits.length >= dialDigits.length + activeCountry.minDigits - 1) {
      digits = digits.slice(dialDigits.length);
    }
  }

  // Strip a leading zero after dial code or local entry (e.g. 0712345678 -> 712345678, +2540712345678 -> 712345678)
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!/^\d+$/.test(digits)) {
    return {
      valid: false,
      e164: null,
      formatted: raw,
      country: activeCountry,
      error: `Invalid characters for ${activeCountry.name} phone number.`,
    };
  }

  if (digits.length < activeCountry.minDigits || digits.length > activeCountry.maxDigits) {
    return {
      valid: false,
      e164: null,
      formatted: raw,
      country: activeCountry,
      error: `${activeCountry.name} mobile numbers require ${activeCountry.minDigits} digits (${activeCountry.hint}).`,
    };
  }

  if (activeCountry.pattern && !activeCountry.pattern.test(digits)) {
    return {
      valid: false,
      e164: null,
      formatted: raw,
      country: activeCountry,
      error:
        activeCountry.iso === 'KE'
          ? 'Kenyan mobile numbers start with 7 or 1 after +254 (e.g. 712345678 or 112345678).'
          : `Enter a valid ${activeCountry.hint}.`,
    };
  }

  const e164 = `${activeCountry.dialCode}${digits}`;
  return {
    valid: true,
    e164,
    formatted: formatRawE164(e164),
    country: activeCountry,
  };
}

function formatRawE164(e164: string): string {
  const cleaned = (e164 || '').trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+254') && cleaned.length === 13) {
    return `+254 ${cleaned.slice(4, 7)} ${cleaned.slice(7, 10)} ${cleaned.slice(10, 13)}`;
  }
  const country = detectCountryFromE164(cleaned);
  if (cleaned.startsWith(country.dialCode)) {
    const rest = cleaned.slice(country.dialCode.length);
    if (rest.length >= 6) {
      return `${country.dialCode} ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`.trim();
    }
  }
  return cleaned;
}

export function normalizePhoneToE164(rawInput: string, defaultCountryIso: string = 'KE'): string | null {
  const res = validateAndNormalizePhone(rawInput, defaultCountryIso);
  return res.valid ? res.e164 : null;
}

export function formatE164ForDisplay(e164: string): string {
  if (!e164) return '';
  const cleaned = e164.trim().replace(/[\s\-()]/g, '');
  if (/^\+\d{8,15}$/.test(cleaned)) {
    return formatRawE164(cleaned);
  }
  const normalized = normalizePhoneToE164(e164, detectCountryFromE164(e164).iso);
  return normalized ? formatRawE164(normalized) : e164;
}

export function extractLocalDigitsForInput(value: string, countryIso: string = 'KE'): string {
  if (!value) return '';
  const cleaned = value.trim().replace(/[\s\-()]/g, '');
  const detected = cleaned.startsWith('+') ? detectCountryFromE164(cleaned) : getCountryByIso(countryIso);
  const dialCode = detected.dialCode;
  const dialDigits = dialCode.slice(1);

  let rest = cleaned;
  if (cleaned.startsWith(dialCode)) {
    rest = cleaned.slice(dialCode.length);
  } else if (cleaned.startsWith('+')) {
    const matched = SUPPORTED_COUNTRIES.find((c) => cleaned.startsWith(c.dialCode));
    if (matched) {
      rest = cleaned.slice(matched.dialCode.length);
    }
  } else if (
    cleaned.startsWith(dialDigits) &&
    (cleaned.length > dialDigits.length || cleaned === dialDigits)
  ) {
    rest = cleaned.slice(dialDigits.length);
  }

  // Always strip leading 0 after country code (e.g. 0712345678 -> 712345678, 0112345678 -> 112345678)
  if (rest.startsWith('0')) {
    rest = rest.slice(1);
  }

  return rest;
}

export function formatLocalSubscriberForDisplay(rawOrE164: string, countryIso: string = 'KE'): string {
  const local = extractLocalDigitsForInput(rawOrE164, countryIso).replace(/\D/g, '');
  if (!local) return '';
  if (countryIso.toUpperCase() === 'KE' && local.length === 9) {
    return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 9)}`;
  }
  if (local.length >= 7) {
    return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`.trim();
  }
  return local;
}
