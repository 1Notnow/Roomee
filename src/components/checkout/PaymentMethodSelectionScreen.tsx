import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Smartphone,
  CreditCard,
  Globe,
  Check,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Building,
  CheckCircle2,
  Copy,
  Receipt,
  Sparkles,
  Info
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';

export type PaymentMethodType = 'mpesa' | 'paystack' | 'dpopay';

export type PaymentPurposeType =
  | 'RESERVATION'
  | 'RENT'
  | 'SECURITY_DEPOSIT'
  | 'VIEWING_FEE'
  | 'LANDLORD_SUBSCRIPTION'
  | 'AGENCY_SUBSCRIPTION'
  | 'PROMOTED_LISTING'
  | 'SERVICE_CHARGE';

export interface PropertySummaryInfo {
  id?: string;
  title: string;
  unitNumber?: string;
  address?: string;
  image?: string;
  rentMonthly?: number;
}

export interface CustomerInfo {
  id?: string;
  name?: string;
  phone?: string;
  email?: string;
}

export interface PaymentMethodSelectionScreenProps {
  onClose?: () => void;
  property?: PropertySummaryInfo;
  reference?: string;
  purpose?: PaymentPurposeType;
  amount: number;
  currency?: string;
  country?: string;
  customer?: CustomerInfo;
  onProceedToAuthorization: (initiationResult: {
    provider: PaymentMethodType;
    reference: string;
    totalAmount: number;
    currency: string;
    checkoutUrl?: string;
    customerPhone?: string;
    stkPromptDispatched?: boolean;
    attemptId?: string;
  }) => void;
}

interface EnabledGateway {
  id: PaymentMethodType;
  name: string;
  isSandbox: boolean;
  supportedCurrencies: string[];
  supportedMethods: string[];
  connectionStatus: string;
}

export const PaymentMethodSelectionScreen: React.FC<PaymentMethodSelectionScreenProps> = ({
  onClose,
  property = {
    title: '1 Bedroom Modern Apartment',
    unitNumber: 'Unit 3B',
    address: '14 Parklands Avenue, Westlands',
    image: '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
  },
  reference = 'RM-RES-20491',
  purpose = 'RESERVATION',
  amount = 1000,
  currency = 'KES',
  country = 'KE',
  customer = {
    id: 'user_mohammed',
    name: 'Mohammed Kamau',
    phone: '0712 345 678',
    email: 'mohammed.k@example.com',
  },
  onProceedToAuthorization,
}) => {
  const { isDark } = useTheme();

  // State
  const [selectedProvider, setSelectedProvider] = useState<PaymentMethodType>('mpesa');
  const [customerPhone, setCustomerPhone] = useState<string>(customer.phone || '0712 345 678');
  const [customerEmail, setCustomerEmail] = useState<string>(customer.email || 'mohammed.k@example.com');
  const [availableGateways, setAvailableGateways] = useState<EnabledGateway[]>([]);
  const [isLoadingGateways, setIsLoadingGateways] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<boolean>(false);

  // Human-readable labels for payment purposes
  const purposeDisplayLabels: Record<PaymentPurposeType, string> = {
    RESERVATION: 'Property Reservation Hold',
    RENT: 'Monthly Rent Payment',
    SECURITY_DEPOSIT: 'Tenancy Security Deposit',
    VIEWING_FEE: 'Verified In-Person Viewing Fee',
    LANDLORD_SUBSCRIPTION: 'Landlord Portfolio Subscription',
    AGENCY_SUBSCRIPTION: 'Agency Brokerage Subscription',
    PROMOTED_LISTING: 'Priority Map Promotion',
    SERVICE_CHARGE: 'Platform Service Fee',
  };

  // Fetch only gateways enabled and available for transaction currency, country, and purpose
  const loadAvailableGateways = () => {
    setIsLoadingGateways(true);
    setErrorMessage(null);

    const queryParams = new URLSearchParams({
      purpose,
      currency,
      country,
    });

    fetch(`/api/payments/gateways?${queryParams.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (data.success && Array.isArray(data.gateways)) {
          setAvailableGateways(data.gateways);
          // If previously selected provider is not in the filtered list, pick the first enabled
          if (data.gateways.length > 0) {
            const hasSelected = data.gateways.some((g: EnabledGateway) => g.id === selectedProvider);
            if (!hasSelected) {
              setSelectedProvider(data.gateways[0].id);
            }
          }
        } else {
          throw new Error('Invalid gateway response format');
        }
      })
      .catch((err) => {
        console.warn('Using default available gateways fallback:', err);
        // Resilient fallback ensuring valid UI
        const defaultGateways: EnabledGateway[] = [
          {
            id: 'mpesa',
            name: 'Safaricom M-Pesa Daraja',
            isSandbox: true,
            supportedCurrencies: ['KES'],
            supportedMethods: ['STK Push', 'Lipa na M-Pesa'],
            connectionStatus: 'CONNECTED',
          },
          {
            id: 'paystack',
            name: 'Paystack Multi-Currency',
            isSandbox: true,
            supportedCurrencies: ['KES', 'USD'],
            supportedMethods: ['Cards', 'Apple Pay', 'Bank Transfer'],
            connectionStatus: 'CONNECTED',
          },
          {
            id: 'dpopay',
            name: 'DPO Pay by Network',
            isSandbox: true,
            supportedCurrencies: ['KES', 'USD'],
            supportedMethods: ['Visa / Mastercard', 'Airtel Money', 'MTN MoMo'],
            connectionStatus: 'CONNECTED',
          },
        ];
        // Filter by currency if applicable
        const filtered = defaultGateways.filter((g) => g.supportedCurrencies.includes(currency));
        setAvailableGateways(filtered.length > 0 ? filtered : defaultGateways);
      })
      .finally(() => {
        setIsLoadingGateways(false);
      });
  };

  useEffect(() => {
    loadAvailableGateways();
  }, [purpose, currency, country]);

  const [serverQuoteFee, setServerQuoteFee] = useState<number | null>(null);
  const [quoteBeneficiary, setQuoteBeneficiary] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      purpose: purpose || 'RESERVATION',
      amount: String(amount || 0),
      provider: selectedProvider,
      currency: currency || 'KES',
    });
    if (property?.id) params.set('propertyId', property.id);
    fetch(`/api/payments/quote?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.success && data.quote) {
          setServerQuoteFee(Number(data.quote.disclosedCustomerFee ?? 0));
          setQuoteBeneficiary(data.quote.beneficiaryName || null);
        }
      })
      .catch(() => {
        if (active) setServerQuoteFee(null);
      });
    return () => {
      active = false;
    };
  }, [purpose, amount, selectedProvider, currency, property?.id]);

  // Fallback fee calculation when offline
  const calculateFallbackServiceFee = (provider: PaymentMethodType, baseAmount: number): number => {
    if (provider === 'mpesa') {
      return Math.max(15, Math.round(baseAmount * 0.015));
    } else if (provider === 'paystack') {
      return Math.round(baseAmount * 0.029);
    } else {
      return Math.round(baseAmount * 0.035);
    }
  };

  const serviceFee = serverQuoteFee !== null ? serverQuoteFee : calculateFallbackServiceFee(selectedProvider, amount);
  const totalPayable = amount + serviceFee;

  // Copy reference code
  const handleCopyReference = () => {
    if (reference) {
      navigator.clipboard.writeText(reference);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    }
  };

function formatKenyanPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('254')) {
    const p1 = digits.slice(0, 3);
    const p2 = digits.slice(3, 6);
    const p3 = digits.slice(6, 9);
    const p4 = digits.slice(9, 12);
    let res = `+${p1}`;
    if (p2) res += ` ${p2}`;
    if (p3) res += ` ${p3}`;
    if (p4) res += ` ${p4}`;
    return res;
  }

  if (digits.startsWith('0')) {
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 7);
    const p3 = digits.slice(7, 10);
    let res = p1;
    if (p2) res += ` ${p2}`;
    if (p3) res += ` ${p3}`;
    return res;
  }

  return value;
}

function isValidKenyanPhone(input: string): boolean {
  return Boolean(normalizePhoneToE164(input, 'KE'));
}

  // Continue to Pay: Creates backend payment attempt and initializes transaction
  const handleContinuePayment = async () => {
    setErrorMessage(null);

    // Validate payment amount
    if (amount <= 0) {
      setErrorMessage('Payment amount must be greater than zero.');
      return;
    }

    const normalizedCustomerPhone = normalizePhoneToE164(customerPhone, 'KE');

    // Strict validation for Safaricom M-Pesa phone number
    if (selectedProvider === 'mpesa') {
      if (!normalizedCustomerPhone) {
        setErrorMessage('Please enter a valid mobile number (e.g. 0712345678 or +254712345678).');
        return;
      }
    }

    // Strict validation for Paystack and DPO billing email
    if (selectedProvider === 'paystack' || selectedProvider === 'dpopay') {
      if (!customerEmail || !customerEmail.includes('@') || !customerEmail.includes('.')) {
        setErrorMessage(`A valid customer email is required for ${selectedProvider === 'dpopay' ? 'DPO Pay' : 'Paystack'} hosted checkout.`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // 1.  Requirement: Create backend payment attempt
      const attemptRes = await fetch('/api/payments/attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          reference,
          purpose,
          amount: totalPayable,
          currency,
          customerPhone,
          customerEmail,
          customerName: customer.name,
          propertyId: property.id,
          unitId: property.unitNumber,
        }),
      });

      const attemptData = await attemptRes.json();
      const attemptId = attemptData?.attempt?.id;

      // 2. Initialize unified payment transaction on backend
      const initRes = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          purpose,
          amount,
          currency,
          customerId: customer.id || 'user_mohammed',
          customerName: customer.name || 'Mohammed Kamau',
          customerEmail,
          customerPhone,
          propertyId: property.id,
          unitId: property.unitNumber || 'unit_3b',
          metadata: {
            reference,
            attemptId,
            propertyTitle: property.title,
          },
        }),
      });

      const initData = await initRes.json();
      if (!initData.success) {
        throw new Error(initData.error || 'Payment gateway initialization failed.');
      }

      // 3. Operational constraint: NEVER treat selecting a provider as a successful payment!
      // Forward to authoritative authorization workflow with reference
      onProceedToAuthorization({
        provider: selectedProvider,
        reference: initData.reference || reference,
        totalAmount: totalPayable,
        currency,
        checkoutUrl: initData.checkoutUrl,
        customerPhone,
        stkPromptDispatched: initData.stkPromptDispatched,
        attemptId,
      });
    } catch (err: any) {
      console.error('Payment initiation error:', err);
      setErrorMessage(err.message || 'Unable to connect to payment provider. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 transition-all font-sans relative">
      
      {/* 1. HEADER */}
      <div className="p-4 sm:p-5 bg-slate-900 border-b border-slate-800 text-white relative">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-pulse" />
              <h1 className="text-base sm:text-lg font-bold uppercase tracking-wider text-white">
                Roomee Checkout
              </h1>
            </div>
            <p className="text-xs text-slate-300 font-medium">
              Choose how you'd like to pay.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-950/80 border border-teal-500/40 text-[10px] font-mono font-bold text-teal-300">
              <Lock className="w-3 h-3 text-teal-400" />
              <span>TLS 256-BIT</span>
            </div>

            {onClose && (
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close Checkout"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ERROR ALERT BANNER */}
      {errorMessage && (
        <div className="m-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-shake">
          <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
          <div className="flex-1">
            <span className="font-bold block">Payment Alert</span>
            <p className="text-[11px] opacity-90 mt-0.5">{errorMessage}</p>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 hover:text-rose-800 p-1 text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* SCROLLABLE MAIN CONTENT */}
      <div className="p-4 sm:p-5 overflow-y-auto space-y-5 max-h-[calc(85vh-140px)] no-scrollbar">

        {/* 2. PAYMENT SUMMARY CARD */}
        <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3.5 shadow-xs">
          
          {/* Property Photo & Name */}
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800/80">
            {property.image ? (
              <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800 shadow-xs border border-slate-200 dark:border-slate-700">
                <img
                  src={property.image}
                  alt={property.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-600 shrink-0">
                <Building className="w-6 h-6" />
              </div>
            )}

            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 block truncate">
                {purposeDisplayLabels[purpose] || 'Payment'}
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {property.title}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {property.unitNumber ? `${property.unitNumber} · ` : ''}
                {property.address || 'Nairobi Metro'}
              </p>
            </div>
          </div>

          {/* Reference & Purpose Tag */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Reference:</span>
              <button
                type="button"
                onClick={handleCopyReference}
                className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-[11px] hover:border-teal-500 transition-colors cursor-pointer"
                title="Click to copy reference"
              >
                <span>{reference}</span>
                {copiedRef ? (
                  <Check className="w-3 h-3 text-teal-500" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>
            </div>

            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
              {purpose}
            </span>
          </div>

          {/* Line Item Breakdown */}
          <div className="space-y-1.5 pt-1 text-xs">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Base Amount</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {currency} {amount.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <span>Applicable Service Fee</span>
                <span className="text-[10px] text-slate-400 font-mono">({selectedProvider})</span>
              </span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                +{currency} {serviceFee.toLocaleString()}
              </span>
            </div>

            {/* Total Payable */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm font-bold text-slate-900 dark:text-slate-100">
              <div className="flex items-center gap-1.5">
                <span>Total Payable</span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {currency}
                </span>
              </div>
              <span className="font-mono text-base font-bold text-teal-700 dark:text-teal-400">
                {currency} {totalPayable.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* 3. PAYMENT METHODS SECTION */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Select Payment Method
            </h3>
            <span className="text-[10px] font-mono text-slate-400">
              {availableGateways.length} rail{availableGateways.length === 1 ? '' : 's'} active
            </span>
          </div>

          {/* Loading State */}
          {isLoadingGateways ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800/50 animate-pulse border border-slate-200/50 dark:border-slate-800/50"
                />
              ))}
            </div>
          ) : availableGateways.length === 0 ? (
            <div className="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <AlertCircle className="w-6 h-6 text-amber-500 mx-auto" />
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No payment gateways are currently configured for {currency} in {country}.
              </p>
              <button
                onClick={loadAvailableGateways}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 mx-auto cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Connection</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* CARD 1: M-PESA */}
              {availableGateways.some((g) => g.id === 'mpesa') && (
                <div
                  onClick={() => setSelectedProvider('mpesa')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                    selectedProvider === 'mpesa'
                      ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-md ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                        <Smartphone className="w-6 h-6" />
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            M-Pesa
                          </h4>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                            Instant STK
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                          Instant M-Pesa STK Push
                        </p>
                      </div>
                    </div>

                    {/* Radio Indicator */}
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 mt-0.5 ${
                        selectedProvider === 'mpesa'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selectedProvider === 'mpesa' && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                  </div>

                  {/* Expanded M-Pesa Phone Input when selected */}
                  {selectedProvider === 'mpesa' && (
                    <div className="mt-3.5 pt-3.5 border-t border-emerald-200/80 dark:border-emerald-900/60 space-y-3 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                      {/* Amount Banner */}
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-100/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs">
                        <span className="font-semibold text-emerald-900 dark:text-emerald-200">Amount:</span>
                        <span className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-300">
                          KSh {amount.toLocaleString()}
                        </span>
                      </div>

                      {/* Standardized Phone Number Field */}
                      <PhoneInput
                        id="checkout-mpesa-phone"
                        label="M-Pesa Phone Number"
                        required
                        compact
                        defaultCountryIso="KE"
                        value={customerPhone}
                        onChange={(val) => setCustomerPhone(val)}
                      />

                      <p className="text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Enter your M-Pesa PIN only on your phone&apos;s SIM prompt.</span>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* CARD 2: PAYSTACK */}
              {availableGateways.some((g) => g.id === 'paystack') && (
                <div
                  onClick={() => setSelectedProvider('paystack')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                    selectedProvider === 'paystack'
                      ? 'border-sky-600 dark:border-sky-500 bg-sky-50/40 dark:bg-sky-950/20 shadow-md ring-2 ring-sky-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-md">
                        <CreditCard className="w-6 h-6" />
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            Paystack
                          </h4>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300">
                            Pan-African
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                          Pay through available supported methods.
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Visa · Mastercard · Verve · Apple Pay · Direct Bank
                        </p>
                      </div>
                    </div>

                    {/* Radio Indicator */}
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 mt-0.5 ${
                        selectedProvider === 'paystack'
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selectedProvider === 'paystack' && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                  </div>

                  {selectedProvider === 'paystack' && (
                    <div className="mt-3.5 pt-3.5 border-t border-sky-200/80 dark:border-sky-900/60 space-y-3 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                      {/* Amount Banner */}
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-sky-100/70 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-800 text-xs">
                        <span className="font-semibold text-sky-900 dark:text-sky-200">Total Payable:</span>
                        <span className="font-mono font-bold text-sm text-sky-800 dark:text-sky-300">
                          {currency} {totalPayable.toLocaleString()}
                        </span>
                      </div>

                      {/* Currency-Specific Channels Display */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-sky-900 dark:text-sky-300 flex items-center justify-between">
                          <span>Available Payment Channels for {currency}:</span>
                          <span className="text-[10px] text-sky-700 dark:text-sky-400 font-mono font-semibold">
                            Paystack Pan-African Rails
                          </span>
                        </label>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {(currency === 'KES'
                            ? ['Visa / Mastercard', 'M-Pesa (via Paystack)', 'Apple Pay']
                            : currency === 'NGN'
                            ? ['Debit / Credit Card', 'Bank Transfer', 'USSD *737#', 'Direct Bank']
                            : currency === 'GHS'
                            ? ['Visa / Mastercard', 'MTN MoMo', 'Vodafone Cash']
                            : currency === 'ZAR'
                            ? ['Visa / Mastercard / Amex', 'Instant EFT']
                            : ['International Cards', 'Apple Pay']
                          ).map((ch) => (
                            <span
                              key={ch}
                              className="px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-300 text-[10px] font-medium border border-sky-200 dark:border-sky-800"
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Billing Email Field */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-sky-900 dark:text-sky-300 flex items-center justify-between">
                          <span>Customer Billing Email:</span>
                          <span className="text-[10px] text-sky-700 dark:text-sky-400 font-mono">
                            Required for 3DS Receipts
                          </span>
                        </label>
                        <input
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="your.email@example.com"
                          className="w-full p-2.5 bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-hidden focus:ring-2 focus:ring-sky-500 shadow-xs"
                        />
                      </div>

                      {/* Security Notice */}
                      <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/60 text-[10px] text-sky-900 dark:text-sky-300 flex items-start gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-sky-600 mt-0.5 shrink-0" />
                        <p className="leading-tight">
                          <strong>PCI-DSS Compliant:</strong> Zero card numbers or CVVs are stored on Roomee servers. Payment is tokenized on Paystack and verified via HMAC SHA-512 authentication.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CARD 3: DPO PAY BY NETWORK */}
              {availableGateways.some((g) => g.id === 'dpopay') && (
                <div
                  onClick={() => setSelectedProvider('dpopay')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                    selectedProvider === 'dpopay'
                      ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20 shadow-md ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
                        <Globe className="w-6 h-6" />
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            DPO Pay by Network
                          </h4>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300">
                            Global & MoMo
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                          Pay through the provider's supported hosted checkout methods.
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Cross-Border Visa/Mastercard/Amex · Airtel Money · MTN MoMo
                        </p>
                      </div>
                    </div>

                    {/* Radio Indicator */}
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 mt-0.5 ${
                        selectedProvider === 'dpopay'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selectedProvider === 'dpopay' && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                  </div>

                  {selectedProvider === 'dpopay' && (
                    <div className="mt-3.5 pt-3.5 border-t border-indigo-200/80 dark:border-indigo-900/60 space-y-3 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                      {/* Amount Banner */}
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-100/70 dark:bg-indigo-950/40 border border-indigo-300 dark:border-indigo-800 text-xs">
                        <span className="font-semibold text-indigo-900 dark:text-indigo-200">Total Payable:</span>
                        <span className="font-mono font-bold text-sm text-indigo-800 dark:text-indigo-300">
                          {currency} {totalPayable.toLocaleString()}
                        </span>
                      </div>

                      {/* Currency-Specific Channels Display */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-indigo-900 dark:text-indigo-300 flex items-center justify-between">
                          <span>DPO Supported Payment Methods:</span>
                          <span className="text-[10px] text-indigo-700 dark:text-indigo-400 font-mono font-semibold">
                            Direct Pay Online Pan-African
                          </span>
                        </label>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {['Visa', 'Mastercard', 'American Express', 'Airtel Money', 'MTN MoMo', 'M-Pesa (Global)'].map((ch) => (
                            <span
                              key={ch}
                              className="px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-300 text-[10px] font-medium border border-indigo-200 dark:border-indigo-800"
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Billing Email Field */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-indigo-900 dark:text-indigo-300 flex items-center justify-between">
                          <span>Customer Notification Email:</span>
                          <span className="text-[10px] text-indigo-700 dark:text-indigo-400 font-mono">
                            DPO Token & Receipt Dispatch
                          </span>
                        </label>
                        <input
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="customer@example.com"
                          className="w-full p-2.5 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-slate-100 outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-xs"
                        />
                      </div>

                      {/* Security Notice */}
                      <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 text-[10px] text-indigo-900 dark:text-indigo-300 flex items-start gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 mt-0.5 shrink-0" />
                        <p className="leading-tight">
                          <strong>DPO Hosted Checkout:</strong> You will be securely redirected to DPO Group's PCI-DSS Level 1 terminal. Never share card details or OTPs on non-official pages.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. SECURITY & COMPLIANCE INDICATORS */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Zero Card Storage Guarantee
            </span>
          </div>
          <span className="font-mono text-[10px] text-teal-600 dark:text-teal-400 font-bold">
            PCI-DSS Level 1
          </span>
        </div>
      </div>

      {/* 5. STICKY CONTINUE BUTTON (Mobile-First) */}
      <div className="sticky bottom-0 z-20 bg-white/95 dark:bg-[#172033]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <button
          onClick={handleContinuePayment}
          disabled={isSubmitting || isLoadingGateways || availableGateways.length === 0}
          className="w-full h-13 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] active:scale-98 text-white font-bold text-sm shadow-xl transition-all flex items-center justify-between px-5 cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? (
            <div className="flex items-center gap-2 mx-auto font-mono text-xs">
              <RefreshCw className="w-4 h-4 animate-spin text-teal-300" />
              <span>Recording Attempt & Initializing…</span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-left">
                {selectedProvider === 'mpesa' ? (
                  <>
                    <Smartphone className="w-4 h-4 text-emerald-300" />
                    <span className="text-xs uppercase tracking-wider font-bold">
                      Send M-Pesa Request
                    </span>
                  </>
                ) : selectedProvider === 'paystack' ? (
                  <>
                    <CreditCard className="w-4 h-4 text-sky-300" />
                    <span className="text-xs uppercase tracking-wider font-bold">
                      Continue with Paystack
                    </span>
                  </>
                ) : selectedProvider === 'dpopay' ? (
                  <>
                    <Globe className="w-4 h-4 text-indigo-300" />
                    <span className="text-xs uppercase tracking-wider font-bold">
                      Continue to DPO Pay by Network
                    </span>
                  </>
                ) : (
                  <span className="text-xs uppercase tracking-wider font-bold">
                    Continue with Payment
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-teal-200">
                  {selectedProvider === 'mpesa' ? `KSh ${totalPayable.toLocaleString()}` : `${currency} ${totalPayable.toLocaleString()}`}
                </span>
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </>
          )}
        </button>

        <p className="text-[10px] text-center text-slate-400 mt-2 font-mono">
          Tapping Continue records a pending payment attempt. Payment is confirmed only upon authorization.
        </p>
      </div>
    </div>
  );
};
