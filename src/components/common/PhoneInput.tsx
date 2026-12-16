import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, ShieldAlert, ChevronDown } from 'lucide-react';
import {
  SUPPORTED_COUNTRIES,
  CountryPhoneConfig,
  validateAndNormalizePhone,
  detectCountryFromE164,
  getCountryByIso,
  extractLocalDigitsForInput,
  formatLocalSubscriberForDisplay,
} from '../../utils/phoneUtils.ts';

interface PhoneInputProps {
  value: string;
  onChange: (rawOrE164: string, validation: { valid: boolean; e164: string | null; error?: string }) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  isVerified?: boolean;
  onRequestVerify?: () => void;
  externalError?: string | null;
  defaultCountryIso?: string;
  id?: string;
  showE164Preview?: boolean;
  compact?: boolean;
  helperText?: string;
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  value,
  onChange,
  label = 'Phone Number',
  required = false,
  disabled = false,
  isVerified = false,
  onRequestVerify,
  externalError = null,
  defaultCountryIso = 'KE',
  id = 'phone-input',
  showE164Preview = true,
  compact = false,
  helperText,
}) => {
  const [countryIso, setCountryIso] = useState<string>(() => {
    if (value && value.trim().startsWith('+')) {
      return detectCountryFromE164(value).iso;
    }
    return defaultCountryIso;
  });

  const [localInput, setLocalInput] = useState<string>(() => {
    const iso = value && value.trim().startsWith('+') ? detectCountryFromE164(value).iso : defaultCountryIso;
    const stripped = extractLocalDigitsForInput(value || '', iso);
    const digitsOnly = stripped.replace(/\D/g, '');
    return digitsOnly.length >= 7 ? formatLocalSubscriberForDisplay(digitsOnly, iso) : stripped;
  });
  const [touched, setTouched] = useState(false);
  const isFocusedRef = useRef(false);

  const countryIsoRef = useRef(countryIso);
  countryIsoRef.current = countryIso;
  const localInputRef = useRef(localInput);
  localInputRef.current = localInput;

  // Sync when parent updates value programmatically (never re-inserting +254 into local box)
  useEffect(() => {
    if (isFocusedRef.current) return;
    const currentIso = countryIsoRef.current;
    const currentLocal = localInputRef.current;
    const trimmed = (value || '').trim();
    const detectedIso = trimmed.startsWith('+') ? detectCountryFromE164(trimmed).iso : currentIso;
    if (trimmed.startsWith('+') && detectedIso !== currentIso) {
      setCountryIso(detectedIso);
    }

    const incomingLocal = extractLocalDigitsForInput(trimmed, detectedIso);
    const incomingDigits = incomingLocal.replace(/\D/g, '');
    const currentDigits = extractLocalDigitsForInput(currentLocal, detectedIso).replace(/\D/g, '');

    if (incomingDigits !== currentDigits || (!trimmed && currentLocal)) {
      setLocalInput(
        incomingDigits.length >= 7
          ? formatLocalSubscriberForDisplay(incomingDigits, detectedIso)
          : incomingLocal
      );
    }
  }, [value]);

  const activeCountry: CountryPhoneConfig = getCountryByIso(countryIso);
  const validation = validateAndNormalizePhone(localInput, countryIso);
  const displayError =
    externalError ||
    (touched && localInput.trim().length > 0 && !validation.valid ? validation.error : null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let nextRaw = e.target.value;
    let targetIso = countryIso;

    const compactRaw = nextRaw.trim().replace(/[\s\-()]/g, '');

    // If user pastes/types "+2547..." or "+2567...", auto-switch dial code & strip prefix so input stays clean (e.g. "712345678")
    if (compactRaw.startsWith('+')) {
      const matched = [...SUPPORTED_COUNTRIES]
        .sort((a, b) => b.dialCode.length - a.dialCode.length)
        .find((c) => compactRaw.startsWith(c.dialCode));
      if (matched && compactRaw.length > matched.dialCode.length) {
        targetIso = matched.iso;
        if (matched.iso !== countryIso) {
          setCountryIso(matched.iso);
        }
        nextRaw = compactRaw.slice(matched.dialCode.length);
      }
    } else {
      const dialDigits = activeCountry.dialCode.slice(1);
      // If user pasted/typed bare "2547..." (when at least dialDigits + 1 subscriber digit present), strip leading "254"
      if (
        compactRaw.startsWith(dialDigits) &&
        compactRaw.length > dialDigits.length &&
        (activeCountry.iso !== 'KE' || /^[071]/.test(compactRaw.slice(dialDigits.length)))
      ) {
        nextRaw = compactRaw.slice(dialDigits.length);
      }
    }

    // For Kenya & East Africa codes where country prefix (+254) is shown on left,
    // allow typing "07..." or "01..." cleanly or starting directly with "7" or "1":
    // Strip leading zero once subscriber digit ("07..." -> "7...", "01..." -> "1...") is entered
    const sanitized = nextRaw.replace(/[^\d\s]/g, '');
    const digitsOnly = sanitized.replace(/\s/g, '');
    let displayLocal = sanitized;

    if (targetIso === 'KE' && /^0[71]/.test(digitsOnly)) {
      displayLocal = digitsOnly.slice(1);
    } else if (targetIso !== 'US' && /^0\d/.test(digitsOnly)) {
      displayLocal = digitsOnly.slice(1);
    }

    // Enforce sensible local max digit count when pure digits exceed subscriber max
    const targetCfg = getCountryByIso(targetIso);
    const cleanDigits = displayLocal.replace(/\D/g, '');
    if (cleanDigits.length > targetCfg.maxDigits && !displayLocal.startsWith('0')) {
      displayLocal = cleanDigits.slice(0, targetCfg.maxDigits);
    }

    setLocalInput(displayLocal);

    const res = validateAndNormalizePhone(displayLocal, targetIso);
    onChange(res.valid && res.e164 ? res.e164 : displayLocal, {
      valid: res.valid,
      e164: res.e164,
      error: res.error,
    });
  };

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newIso = e.target.value;
    setCountryIso(newIso);
    const stripped = extractLocalDigitsForInput(localInput, newIso);
    setLocalInput(stripped);
    const res = validateAndNormalizePhone(stripped, newIso);
    onChange(res.valid && res.e164 ? res.e164 : stripped, {
      valid: res.valid,
      e164: res.e164,
      error: res.error,
    });
  };

  const handleFocus = () => {
    isFocusedRef.current = true;
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    setTouched(true);
    if (validation.valid && validation.e164) {
      // Keep local subscriber format inside box (e.g. "712 345 678"), emit E.164 ("+254712345678") to parent
      setLocalInput(formatLocalSubscriberForDisplay(validation.e164, countryIso));
      onChange(validation.e164, {
        valid: true,
        e164: validation.e164,
      });
    }
  };

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="text-xs font-medium text-[#0F172A] dark:text-slate-200 flex items-center gap-1"
          >
            <span>{label}</span>
            {required && <span className="text-[#DC2626]">*</span>}
          </label>

          {isVerified ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A] dark:text-emerald-400">
              <CheckCircle2 className="w-3 h-3" />
              <span>OTP Verified</span>
            </span>
          ) : onRequestVerify && validation.valid ? (
            <button
              type="button"
              onClick={onRequestVerify}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
            >
              <ShieldAlert className="w-3 h-3" />
              <span>Verify via OTP</span>
            </button>
          ) : null}
        </div>
      )}

      <div
        className={`flex items-stretch rounded-xl border bg-white dark:bg-[#172033] transition-colors overflow-hidden ${
          displayError
            ? 'border-[#DC2626] ring-1 ring-[#DC2626]/20'
            : validation.valid && localInput.trim()
            ? 'border-[#16A34A]/60 dark:border-emerald-600/70'
            : 'border-slate-300 dark:border-slate-700 focus-within:border-[#0F766E] dark:focus-within:border-[#14B8A6]'
        }`}
      >
        {/* Country Code Selector */}
        <div className="relative flex items-center bg-slate-50 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 shrink-0">
          <select
            aria-label="Country dial code"
            value={countryIso}
            onChange={handleCountryChange}
            disabled={disabled}
            className={`appearance-none bg-transparent pl-2.5 pr-6 ${
              compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
            } font-medium text-[#0F172A] dark:text-slate-100 focus:outline-none cursor-pointer tabular-nums`}
          >
            {SUPPORTED_COUNTRIES.map((c) => (
              <option
                key={c.iso}
                value={c.iso}
                className="bg-white dark:bg-[#172033] text-[#0F172A] dark:text-slate-100"
              >
                {c.flag} {c.dialCode}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-1.5" />
        </div>

        {/* Local Subscriber Number Input (starts with 7 or 1 for KE, never repeating +254) */}
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          disabled={disabled}
          value={localInput}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={activeCountry.placeholder}
          className={`flex-1 min-w-0 bg-transparent px-3 ${
            compact ? 'py-2 text-sm' : 'py-2.5 text-sm'
          } text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none tabular-nums`}
        />

        {validation.valid && localInput.trim() && !displayError && (
          <div className="flex items-center pr-3 text-[#16A34A]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          </div>
        )}
      </div>

      {displayError && (
        <p className="text-xs text-[#DC2626] flex items-start gap-1.5 leading-snug">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{displayError}</span>
        </p>
      )}

      {!displayError && showE164Preview && validation.valid && validation.e164 && (
        <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
          Full number: <span className="font-medium text-[#0F172A] dark:text-slate-200">{validation.e164}</span>
        </p>
      )}

      {!displayError && helperText && (
        <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">
          {helperText}
        </p>
      )}
    </div>
  );
};
