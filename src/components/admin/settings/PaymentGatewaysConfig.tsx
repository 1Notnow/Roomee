import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  Smartphone,
  Globe,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Activity,
  Key,
  Webhook,
  RefreshCw,
  Save,
  Check,
  Lock,
  DollarSign,
  Layers,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  ShieldAlert,
  Server,
  Zap,
  Sliders,
  Clock,
  ArrowRight,
  RotateCcw,
  Receipt,
  History,
  UserCheck,
  FileText,
  X,
  Search,
  Filter,
  BadgeAlert,
  SlidersHorizontal,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import { useTheme } from '../../../context/ThemeContext.tsx';
import { authClient } from '../../../services/authClient.ts';

export type GatewayProviderId = 'mpesa' | 'payhero' | 'paystack' | 'dpopay';

export interface LastSuccessfulTx {
  amount: number;
  currency: string;
  reference: string;
  provider_reference?: string | null;
  purpose: string;
  customer_name?: string;
  created_at: string;
  verified_at?: string | null;
}

export interface LastConnectionCheck {
  latencyMs: number;
  status: string;
  checked_at: string;
}

export interface GatewayAdminConfig {
  provider_id: GatewayProviderId;
  name: string;
  is_enabled: number; // 0 or 1
  is_sandbox: number; // 0 or 1
  routing_priority: number; // 1 = Primary, 2 = Secondary, 3 = Tertiary
  api_key_masked: string;
  secret_key_encrypted: string;
  public_key: string;
  webhook_secret_encrypted: string;
  merchant_id: string;
  supported_currencies: string[];
  supported_methods: string[];
  allowed_purposes: string[];
  connection_status: 'CONNECTED' | 'ERROR' | 'UNCONFIGURED';
  last_tested_at: string | null;
  updated_at: string;
  last_successful_transaction?: LastSuccessfulTx | null;
  last_connection_check?: LastConnectionCheck | null;
}

export interface ProviderTransaction {
  id: string;
  reference: string;
  provider: GatewayProviderId;
  provider_reference: string | null;
  purpose: string;
  amount: number;
  currency: string;
  processing_fee: number;
  platform_fee: number;
  net_amount: number;
  customer_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'CANCELLED';
  created_at: string;
  verified_at: string | null;
}

export interface GatewayAuditLog {
  id: string;
  provider_id: GatewayProviderId;
  action: string;
  changes: string;
  performed_by: string;
  performed_by_role: string;
  ip_address: string | null;
  created_at: string;
}

interface PaymentGatewaysConfigProps {
  onToast: (msg: string) => void;
}

interface SecretModalState {
  providerId: GatewayProviderId;
  providerName: string;
  secretType: 'api_secret' | 'webhook_secret';
  title: string;
  placeholder: string;
}

export const PaymentGatewaysConfig: React.FC<PaymentGatewaysConfigProps> = ({ onToast }) => {
  const { isDark } = useTheme();

  // Role simulation & RBAC guard
  const [activeRole, setActiveRole] = useState<'FINANCE_ADMIN' | 'SUPER_ADMIN' | 'LANDLORD' | 'HOST' | 'HUNTER'>('FINANCE_ADMIN');
  const isFinanceAuthorized = activeRole === 'FINANCE_ADMIN' || activeRole === 'SUPER_ADMIN';

  // Config State
  const [gateways, setGateways] = useState<GatewayAdminConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>('mpesa');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pingLatencies, setPingLatencies] = useState<Record<string, LastConnectionCheck>>({});

  // Secret Rotation Modal
  const [secretModal, setSecretModal] = useState<SecretModalState | null>(null);
  const [newSecretValue, setNewSecretValue] = useState('');
  const [showSecretValue, setShowSecretValue] = useState(false);
  const [isRotatingSecret, setIsRotatingSecret] = useState(false);

  // Live Mode Activation Pre-Flight Validation Modal
  const [liveValidationModal, setLiveValidationModal] = useState<{
    providerId: GatewayProviderId;
    providerName: string;
    isOpen: boolean;
    errors: string[];
    canProceed: boolean;
  } | null>(null);

  // Provider Transaction Logs Drawer / Modal
  const [selectedLogsProvider, setSelectedLogsProvider] = useState<GatewayProviderId | null>(null);
  const [providerLogs, setProviderLogs] = useState<ProviderTransaction[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsSearch, setLogsSearch] = useState('');
  const [logsStatusFilter, setLogsStatusFilter] = useState<'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED'>('ALL');
  const [receiptTx, setReceiptTx] = useState<ProviderTransaction | null>(null);

  // Audit Trail Modal
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditLogs, setAuditLogs] = useState<GatewayAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Available Purposes for Roomee Transactions
  const allPurposes = [
    { key: 'RESERVATION', label: 'Reservation Holds', desc: 'Holding deposit to lock rental units during viewing' },
    { key: 'RENT', label: 'Monthly Rent', desc: 'Direct tenant rent collection credited to landlord ledger' },
    { key: 'SECURITY_DEPOSIT', label: 'Security Deposits', desc: 'Escrow refundable tenancy deposit' },
    { key: 'VIEWING_FEE', label: 'Viewing Fees', desc: 'Instant dispatch viewing fee for verified hosts' },
    { key: 'LANDLORD_SUBSCRIPTION', label: 'Landlord Subscriptions', desc: 'Monthly/annual portfolio management plan' },
    { key: 'AGENCY_SUBSCRIPTION', label: 'Agency Subscriptions', desc: 'Brokerage and multi-agent dispatch seats' },
    { key: 'PROMOTED_LISTING', label: 'Promoted Listings', desc: 'Featured map placement & priority search boost' },
    { key: 'LISTING_PROMOTION', label: 'Listing Promotions (Paid Ads)', desc: 'Dedicated listing advertising billed to promoter account' },
    { key: 'SERVICE_CHARGE', label: 'Platform Service Fees', desc: 'Standard platform convenience processing fee' },
  ];

  // Available Currencies
  const availableCurrencies = ['KES', 'USD', 'EUR', 'GBP', 'NGN', 'GHS', 'ZAR', 'TZS', 'UGX', 'RWF'];

  // Load configs from backend
  const loadConfigs = () => {
    setIsLoading(true);
    authClient.authFetch('/api/admin/gateways/config', {
      headers: { 'x-roomee-role': activeRole },
    })
      .then((res) => {
        if (res.status === 403) {
          throw new Error('403 Forbidden: Gateway settings require FINANCE_ADMIN access.');
        }
        return res.json();
      })
      .then((data) => {
        if (data.success && Array.isArray(data.gateways)) {
          setGateways(data.gateways);
        }
      })
      .catch((err) => {
        console.warn('Gateway config load warning:', err.message);
        if (isFinanceAuthorized) {
          onToast('Failed to load gateway configs from server.');
        }
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadConfigs();
  }, [activeRole]);

  // Copy to clipboard helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    onToast(`Copied ${label} to clipboard`);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Toggle Enable / Disable
  const handleToggleEnabled = (providerId: GatewayProviderId, current: number) => {
    const nextVal = current === 1 ? 0 : 1;
    setGateways((prev) =>
      prev.map((g) => (g.provider_id === providerId ? { ...g, is_enabled: nextVal } : g))
    );
    onToast(`${providerId.toUpperCase()} payment rail is now ${nextVal === 1 ? 'ENABLED' : 'DISABLED'}`);
  };

  // Toggle Sandbox / Live mode with pre-flight validation
  const handleToggleSandbox = (providerId: GatewayProviderId, current: number) => {
    const gw = gateways.find((g) => g.provider_id === providerId);
    if (!gw) return;

    if (current === 1) {
      // Trying to switch from Sandbox to LIVE: run pre-flight checklist
      const errors: string[] = [];
      if (!gw.merchant_id || gw.merchant_id.trim().length < 3) {
        errors.push('Production Merchant ID / Shortcode is missing or unconfigured.');
      }
      if (!gw.public_key || gw.public_key.trim().length < 4) {
        errors.push('Production Public Key / Lipa Passkey is missing.');
      }
      if (!gw.secret_key_encrypted || gw.secret_key_encrypted.length < 5) {
        errors.push('Hardware KMS API Secret Key has not been rotated.');
      }

      setLiveValidationModal({
        providerId,
        providerName: gw.name,
        isOpen: true,
        errors,
        canProceed: errors.length === 0,
      });
      return;
    }

    // Switching back to Sandbox
    setGateways((prev) =>
      prev.map((g) => (g.provider_id === providerId ? { ...g, is_sandbox: 1 } : g))
    );
    onToast(`${providerId.toUpperCase()} switched to SANDBOX (Test Mode)`);
  };

  // Confirm Live Activation after pre-flight review
  const handleConfirmLiveActivation = () => {
    if (!liveValidationModal) return;
    const { providerId } = liveValidationModal;
    setGateways((prev) =>
      prev.map((g) => (g.provider_id === providerId ? { ...g, is_sandbox: 0 } : g))
    );
    setLiveValidationModal(null);
    onToast(`Activated LIVE production processing for ${providerId.toUpperCase()}`);
  };

  // Change Routing Priority
  const handleChangePriority = (providerId: GatewayProviderId, newPriority: number) => {
    setGateways((prev) =>
      prev.map((g) => (g.provider_id === providerId ? { ...g, routing_priority: newPriority } : g))
    );
    onToast(`Updated routing priority for ${providerId.toUpperCase()} to #${newPriority}`);
  };

  // Ping / Test connection
  const handleTestConnection = async (providerId: GatewayProviderId) => {
    setTestingId(providerId);
    try {
      const res = await authClient.authFetch('/api/admin/gateways/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-roomee-role': activeRole,
        },
        body: JSON.stringify({ provider: providerId }),
      });
      const data = await res.json();
      if (data.success) {
        const checkInfo: LastConnectionCheck = {
          latencyMs: data.latencyMs || 42,
          status: 'CONNECTED',
          checked_at: new Date().toISOString(),
        };
        setPingLatencies((prev) => ({
          ...prev,
          [providerId]: checkInfo,
        }));
        setGateways((prev) =>
          prev.map((g) =>
            g.provider_id === providerId
              ? {
                  ...g,
                  connection_status: 'CONNECTED',
                  last_tested_at: checkInfo.checked_at,
                  last_connection_check: checkInfo,
                }
              : g
          )
        );
        onToast(`Connection verified: ${data.message} (${data.latencyMs}ms)`);
      } else {
        const errInfo: LastConnectionCheck = {
          latencyMs: 0,
          status: 'ERROR',
          checked_at: new Date().toISOString(),
        };
        setPingLatencies((prev) => ({
          ...prev,
          [providerId]: errInfo,
        }));
        onToast(`Connection error: ${data.error}`);
      }
    } catch (err: any) {
      onToast(`Test ping failed: ${err.message}`);
    } finally {
      setTestingId(null);
    }
  };

  // Ping All Rails simultaneously
  const handlePingAll = async () => {
    for (const gw of gateways) {
      await handleTestConnection(gw.provider_id);
    }
  };

  // Save Gateway Configuration
  const handleSaveConfig = async (gw: GatewayAdminConfig) => {
    setSavingId(gw.provider_id);
    try {
      const res = await authClient.authFetch('/api/admin/gateways/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-roomee-role': activeRole,
          'x-roomee-admin-name': 'Alex Mwangi (Lead Finance Architect)',
        },
        body: JSON.stringify({
          providerId: gw.provider_id,
          isEnabled: gw.is_enabled,
          isSandbox: gw.is_sandbox,
          routingPriority: gw.routing_priority,
          merchantId: gw.merchant_id,
          publicKey: gw.public_key,
          supportedCurrencies: gw.supported_currencies,
          supportedMethods: gw.supported_methods,
          allowedPurposes: gw.allowed_purposes,
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast(`${gw.name} configuration saved & audited successfully.`);
        loadConfigs();
      } else {
        onToast(`Error saving configuration: ${data.error}`);
      }
    } catch (err: any) {
      onToast(`Failed to save: ${err.message}`);
    } finally {
      setSavingId(null);
    }
  };

  // Submit Secret Rotation (Hardware-vault protected)
  const handleSubmitSecretRotation = async () => {
    if (!secretModal || !newSecretValue.trim()) return;

    setIsRotatingSecret(true);
    try {
      const bodyPayload: any = {
        providerId: secretModal.providerId,
      };

      if (secretModal.secretType === 'api_secret') {
        bodyPayload.newSecretKey = newSecretValue.trim();
      } else {
        bodyPayload.newWebhookSecret = newSecretValue.trim();
      }

      const res = await authClient.authFetch('/api/admin/gateways/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-roomee-role': activeRole,
          'x-roomee-admin-name': 'Alex Mwangi (Lead Finance Architect)',
        },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();
      if (data.success) {
        onToast(`${secretModal.providerName} ${secretModal.title} rotated and hardware-encrypted.`);
        setSecretModal(null);
        setNewSecretValue('');
        setShowSecretValue(false);
        loadConfigs();
      } else {
        onToast(`Secret rotation error: ${data.error}`);
      }
    } catch (err: any) {
      onToast(`Failed to rotate secret: ${err.message}`);
    } finally {
      setIsRotatingSecret(false);
    }
  };

  // Open Provider Transaction Logs Drawer
  const handleOpenProviderLogs = async (providerId: GatewayProviderId) => {
    setSelectedLogsProvider(providerId);
    setLogsLoading(true);
    try {
      const res = await authClient.authFetch(`/api/admin/gateways/${providerId}/transactions`, {
        headers: { 'x-roomee-role': activeRole },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.transactions)) {
        setProviderLogs(data.transactions);
      } else {
        setProviderLogs([]);
      }
    } catch (err) {
      console.error('Failed to load provider logs:', err);
      onToast('Failed to load transaction logs for provider.');
    } finally {
      setLogsLoading(false);
    }
  };

  // Open Audit Trail Modal
  const handleOpenAuditModal = async () => {
    setShowAuditModal(true);
    setAuditLoading(true);
    try {
      const res = await authClient.authFetch('/api/admin/gateways/audit-logs', {
        headers: { 'x-roomee-role': activeRole },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.logs)) {
        setAuditLogs(data.logs);
      }
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setAuditLoading(false);
    }
  };

  // Filtered Provider Logs
  const filteredLogs = useMemo(() => {
    return providerLogs.filter((tx) => {
      const matchSearch =
        logsSearch.trim() === '' ||
        tx.reference.toLowerCase().includes(logsSearch.toLowerCase()) ||
        (tx.provider_reference && tx.provider_reference.toLowerCase().includes(logsSearch.toLowerCase())) ||
        tx.customer_name.toLowerCase().includes(logsSearch.toLowerCase()) ||
        tx.purpose.toLowerCase().includes(logsSearch.toLowerCase());

      const matchStatus = logsStatusFilter === 'ALL' || tx.status === logsStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [providerLogs, logsSearch, logsStatusFilter]);

  // Provider visual brandings
  const providerMetaMap: Record<GatewayProviderId, {
    brandBg: string;
    brandText: string;
    borderActive: string;
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    shortTitle: string;
    subtitle: string;
    consumerKeyLabel: string;
    merchantLabel: string;
    merchantPlaceholder: string;
    publicLabel: string;
    publicPlaceholder: string;
    secretLabel: string;
    webhookTypeLabel: string;
    endpointSandbox: string;
    endpointLive: string;
  }> = {
    mpesa: {
      brandBg: 'bg-emerald-600',
      brandText: 'text-emerald-600 dark:text-emerald-400',
      borderActive: 'border-emerald-500',
      icon: Smartphone,
      title: 'Safaricom M-Pesa Daraja 3.0',
      shortTitle: 'M-Pesa Daraja',
      subtitle: 'Direct STK Push, Paybill C2B, & Automated B2C Payouts in Kenya',
      consumerKeyLabel: 'Consumer Key (Daraja App Key)',
      merchantLabel: 'Shortcode (Paybill / Till Number)',
      merchantPlaceholder: 'e.g., 174379 (Sandbox) or 408102 (Live Paybill)',
      publicLabel: 'Lipa na M-Pesa Online Passkey',
      publicPlaceholder: 'e.g., enter Daraja Lipa na M-Pesa Online Passkey',
      secretLabel: 'Consumer Secret (API Secret)',
      webhookTypeLabel: 'STK Callback & Result URL Listener',
      endpointSandbox: 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      endpointLive: 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
    },
    payhero: {
      brandBg: 'bg-teal-600',
      brandText: 'text-teal-600 dark:text-teal-400',
      borderActive: 'border-teal-500',
      icon: Smartphone,
      title: 'Pay Hero Kenya (M-Pesa / PesaLink)',
      shortTitle: 'Pay Hero',
      subtitle: 'Fast M-Pesa Express STK Push, Bank PesaLink & Merchant Settlement',
      consumerKeyLabel: 'Pay Hero API Username',
      merchantLabel: 'Channel ID',
      merchantPlaceholder: 'e.g., 1042 (Pay Hero Payment Channel)',
      publicLabel: 'Channel Settlement Label',
      publicPlaceholder: 'e.g., ROOMEE Promotion Channel',
      secretLabel: 'API Password / Basic Token Secret',
      webhookTypeLabel: 'Pay Hero Express Callback Listener (HMAC SHA-256)',
      endpointSandbox: 'https://backend.payhero.co.ke/api/v2/payments (Sandbox)',
      endpointLive: 'https://backend.payhero.co.ke/api/v2/payments (Live)',
    },
    paystack: {
      brandBg: 'bg-sky-600',
      brandText: 'text-sky-600 dark:text-sky-400',
      borderActive: 'border-sky-500',
      icon: CreditCard,
      title: 'Paystack Payment Engine',
      shortTitle: 'Paystack',
      subtitle: 'Credit/Debit Cards, Apple Pay, Bank Transfers & Pan-African Settlement',
      consumerKeyLabel: 'API / Client Public Key',
      merchantLabel: 'Subaccount / Split Settlement ID',
      merchantPlaceholder: 'e.g., ACCT_merchant_code',
      publicLabel: 'Public Key (Client SDK)',
      publicPlaceholder: 'e.g., enter Paystack public key',
      secretLabel: 'Secret Key (Authorization Bearer)',
      webhookTypeLabel: 'Paystack Webhook & Event Listener (HMAC SHA-512)',
      endpointSandbox: 'https://api.paystack.co/transaction/initialize (Test Mode)',
      endpointLive: 'https://api.paystack.co/transaction/initialize (Live Mode)',
    },
    dpopay: {
      brandBg: 'bg-indigo-600',
      brandText: 'text-indigo-600 dark:text-indigo-400',
      borderActive: 'border-indigo-500',
      icon: Globe,
      title: 'DPO Pay by Network (Direct Pay Online)',
      shortTitle: 'DPO Pay',
      subtitle: 'Multi-Currency Hosted Gateways, Cross-Border Visa/Mastercard/Amex & Mobile Money',
      consumerKeyLabel: 'API / Client Public Key',
      merchantLabel: 'DPO Company Token (UUID)',
      merchantPlaceholder: 'e.g., enter DPO Company Token UUID',
      publicLabel: 'Service Type Code',
      publicPlaceholder: 'e.g., 5525 (Real Estate / Accommodation)',
      secretLabel: 'Company Secret Key / Token',
      webhookTypeLabel: 'DPO XML IPN & Notification Listener',
      endpointSandbox: 'https://secure.3gdirectpay.com/API/v6/ (Test Terminal)',
      endpointLive: 'https://secure.3gdirectpay.com/API/v6/ (Live Terminal)',
    },
  };

  // Helper for formatting time ago
  const formatTimeAgo = (isoString?: string | null) => {
    if (!isoString) return 'No recorded transactions';
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHrs = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHrs / 24);

    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHrs > 0) return `${diffHrs}h ago`;
    if (diffMin > 0) return `${diffMin}m ago`;
    return 'Just now';
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Top Breadcrumb & Infrastructure Header */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#14B8A6]/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] ring-4 ring-[#14B8A6]/25 shrink-0" />
              <h1 className="text-base sm:text-lg font-bold tracking-wide uppercase text-white">
                Admin Dashboard → Settings → Payment Gateways
              </h1>
            </div>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Configure multi-provider payment rails across <strong>Safaricom M-Pesa Daraja 3.0</strong>, <strong>Paystack</strong>, and <strong>DPO Pay by Network</strong>.
              All credentials and secrets are hardware-vault encrypted via KMS and strictly restricted from unauthorized user roles.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] font-mono text-[#14B8A6]">
                <Lock className="w-3 h-3 text-[#14B8A6]" />
                HSM KMS Encryption Active
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] font-mono text-emerald-300">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                PCI-DSS Level 1 Hostless
              </span>
              <button
                onClick={handleOpenAuditModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-mono text-amber-300 transition-colors cursor-pointer"
              >
                <History className="w-3 h-3 text-amber-400" />
                Audit Trail (KMS Logs)
              </button>
            </div>
          </div>

          {/* Role Simulator Pill & Quick Actions */}
          <div className="flex flex-col items-start md:items-end gap-3 w-full md:w-auto shrink-0">
            {/* RBAC Role Selector Simulator */}
            <div className="bg-white/10 backdrop-blur-md border border-white/15 p-2 rounded-2xl flex flex-wrap items-center gap-2 text-xs w-full md:w-auto">
              <UserCheck className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
              <span className="text-[11px] text-slate-300">RBAC Role:</span>
              <select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as any)}
                className="bg-[#0B1220]/80 text-[#14B8A6] font-mono font-bold text-xs px-2.5 py-1 rounded-xl border border-white/15 focus:outline-hidden cursor-pointer flex-1 md:flex-none"
              >
                <option value="FINANCE_ADMIN">FINANCE_ADMIN (Authorized)</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN (Authorized)</option>
                <option value="LANDLORD">LANDLORD (Restricted)</option>
                <option value="HOST">HOST (Restricted)</option>
                <option value="HUNTER">HUNTER (Restricted)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                onClick={handlePingAll}
                disabled={!isFinanceAuthorized}
                className="flex-1 md:flex-none min-h-9 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#14B8A6]/40 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Ping All Rails</span>
              </button>
              <button
                onClick={loadConfigs}
                className="flex-1 md:flex-none min-h-9 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RBAC Barrier for Non-Admin / Landlord / Host / Hunter */}
      {!isFinanceAuthorized ? (
        <div className="roomee-glass-panel border-rose-500/40 rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-lg">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-bold text-rose-800 dark:text-rose-200">
              403 Forbidden: Finance Administrator Access Required
            </h3>
            <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              Payment gateway secret keys, routing priorities, and live payment processing switches are strictly restricted.
              Normal users, landlords, hosts, and property agents cannot view or alter payment rails.
            </p>
          </div>
          <div className="pt-2">
            <button
              onClick={() => setActiveRole('FINANCE_ADMIN')}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer"
            >
              Switch Role to FINANCE_ADMIN (Authorized Preview)
            </button>
          </div>
        </div>
      ) : isLoading ? (
        <div className="roomee-glass-panel rounded-2xl sm:rounded-3xl p-8 sm:p-12 space-y-4 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-[#94A3B8]">
            <RefreshCw className="w-4 h-4 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
            <span>Loading encrypted payment rail configurations from hardware KMS vault…</span>
          </div>
          <div className="space-y-3 max-w-3xl mx-auto">
            <div className="roomee-skeleton h-16 rounded-2xl" />
            <div className="roomee-skeleton h-16 rounded-2xl" />
            <div className="roomee-skeleton h-16 rounded-2xl" />
          </div>
        </div>
      ) : (
        /* THREE PROVIDER CARDS */
        <div className="space-y-6">
          {gateways.map((gw) => {
            const isExpanded = expandedId === gw.provider_id;
            const isEnabled = gw.is_enabled === 1;
            const isSandbox = gw.is_sandbox === 1;
            const providerMeta = providerMetaMap[gw.provider_id] || providerMetaMap.mpesa;
            const ProviderIcon = providerMeta.icon;
            const pingInfo = pingLatencies[gw.provider_id] || gw.last_connection_check;
            const lastTx = gw.last_successful_transaction;

            return (
              <div
                key={gw.provider_id}
                className={`roomee-glass-panel rounded-2xl sm:rounded-3xl transition-colors overflow-hidden ${
                  isEnabled ? '' : 'opacity-80'
                }`}
              >
                {/* 1. Main Header Card Row */}
                <div className="p-5 sm:p-6 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-5 border-b border-slate-200/60 dark:border-white/10">
                  {/* Left: Brand Logo & Title & Badges */}
                  <div className="flex items-start sm:items-center gap-4">
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-white shadow-md shrink-0 ${providerMeta.brandBg}`}
                    >
                      <ProviderIcon className="w-7 h-7" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
                          {providerMeta.title}
                        </h3>

                        {/* Routing Priority Badge */}
                        <span
                          className={`text-[10px] font-mono tabular-nums font-bold px-2.5 py-0.5 rounded-full border ${
                            gw.routing_priority === 1
                              ? 'bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border-[#0F766E]/30 dark:border-[#14B8A6]/30'
                              : gw.routing_priority === 2
                              ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30'
                              : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                          }`}
                        >
                          #{gw.routing_priority} {gw.routing_priority === 1 ? 'Primary Rail' : gw.routing_priority === 2 ? 'Secondary Rail' : gw.routing_priority === 3 ? 'Tertiary Rail' : 'Quaternary Rail'}
                        </span>

                        {/* Configuration Status Indicator */}
                        <div
                          className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                            gw.connection_status === 'CONNECTED'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                              : gw.connection_status === 'ERROR'
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              gw.connection_status === 'CONNECTED'
                                ? 'bg-emerald-500'
                                : gw.connection_status === 'ERROR'
                                ? 'bg-rose-500'
                                : 'bg-amber-500'
                            }`}
                          />
                          <span>{gw.connection_status}</span>
                        </div>

                        {/* Sandbox / Live Mode Indicator */}
                        <div
                          className={`inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                            isSandbox
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                              : 'bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] border-[#0F766E]/30 dark:border-[#14B8A6]/30'
                          }`}
                        >
                          <Zap className="w-3 h-3" />
                          <span>{isSandbox ? 'SANDBOX' : 'LIVE'}</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                        {providerMeta.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Right: Quick Action Buttons & Toggles */}
                  <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-start xl:justify-end">
                    {/* Enabled / Disabled Toggle */}
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(gw.provider_id, gw.is_enabled)}
                      className={`min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs ${
                        isEnabled
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-[#94A3B8] hover:bg-white/90 dark:hover:bg-white/10'
                      }`}
                      title={isEnabled ? 'Click to disable gateway' : 'Click to enable gateway'}
                    >
                      <span className={`w-2 h-2 rounded-full ${isEnabled ? 'bg-white' : 'bg-slate-400'}`} />
                      <span>{isEnabled ? 'Enabled' : 'Disabled'}</span>
                    </button>

                    {/* Sandbox / Live Toggle Button */}
                    <button
                      type="button"
                      onClick={() => handleToggleSandbox(gw.provider_id, gw.is_sandbox)}
                      className={`min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-colors border cursor-pointer ${
                        isSandbox
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                          : 'bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 border-[#0F766E]/30 dark:border-[#14B8A6]/30 text-[#0F766E] dark:text-[#14B8A6] hover:bg-[#0F766E]/20'
                      }`}
                      title="Switch between Sandbox test mode and Live production mode"
                    >
                      {isSandbox ? 'Switch to Live ➔' : 'Switch to Sandbox ➔'}
                    </button>

                    {/* View Provider Logs Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenProviderLogs(gw.provider_id)}
                      className="roomee-glass-card min-h-9 px-3.5 py-1.5 rounded-xl hover:bg-white/90 dark:hover:bg-white/10 text-slate-800 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-[#94A3B8]" />
                      <span>Provider Logs</span>
                    </button>

                    {/* Settings Accordion Button */}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : gw.provider_id)}
                      className={`min-h-9 px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isExpanded
                          ? 'bg-[#0F766E] hover:bg-[#115E59] text-white shadow-sm'
                          : 'roomee-glass-card text-slate-800 dark:text-[#F8FAFC] hover:border-[#14B8A6]/40'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Settings</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* 2. Transaction & Health Status Bar (Visible on Card) */}
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/60 dark:divide-white/10 bg-white/40 dark:bg-white/[0.03] p-4 text-xs">
                  {/* Last Successful Transaction */}
                  <div className="flex items-center justify-between gap-2 pr-0 md:pr-4 py-2 md:py-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] uppercase font-mono block">
                          Last Successful Transaction
                        </span>
                        {lastTx ? (
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                              {lastTx.currency} {lastTx.amount.toLocaleString()}
                            </span>
                            <span className="text-slate-500 dark:text-[#94A3B8] font-mono text-[11px] truncate">
                              • {lastTx.reference}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/10 text-[10px] font-mono text-slate-700 dark:text-[#F8FAFC]">
                              {lastTx.purpose}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] italic">No processed transactions yet</span>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#94A3B8] block">
                        {lastTx ? formatTimeAgo(lastTx.created_at) : 'N/A'}
                      </span>
                      {lastTx && (
                        <button
                          type="button"
                          onClick={() => handleOpenProviderLogs(gw.provider_id)}
                          className="text-[10px] font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                        >
                          View receipt
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Last Connection Check */}
                  <div className="flex items-center justify-between gap-2 pl-0 md:pl-4 pt-3 pb-1 md:py-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] uppercase font-mono block">
                          Last Connection Check
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {pingInfo?.latencyMs ? `${pingInfo.latencyMs} ms` : 'Pending'}
                          </span>
                          <span className="text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums text-[11px]">
                            • {pingInfo?.checked_at ? formatTimeAgo(pingInfo.checked_at) : 'Not tested'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={testingId === gw.provider_id}
                      onClick={() => handleTestConnection(gw.provider_id)}
                      className="roomee-glass-card min-h-9 px-3 py-1 rounded-xl hover:bg-white/90 dark:hover:bg-white/10 text-slate-800 dark:text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Activity className={`w-3 h-3 text-[#0F766E] dark:text-[#14B8A6] ${testingId === gw.provider_id ? 'animate-spin' : ''}`} />
                      <span>{testingId === gw.provider_id ? 'Testing…' : 'Test Ping'}</span>
                    </button>
                  </div>
                </div>

                {/* 3. Detailed Settings Drawer / Panel (Expandable) */}
                {isExpanded && (
                  <div className="p-5 sm:p-6 border-t border-slate-200/60 dark:border-white/10 bg-white/30 dark:bg-white/[0.02] space-y-6 text-xs">
                    {/* Routing Priority & Sandbox Mode Banner */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Priority Selector */}
                      <div className="roomee-glass-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <label className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs block">
                            Checkout Gateway Routing Priority
                          </label>
                          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                            Determines auto-routing order when multi-channel payments are evaluated.
                          </p>
                        </div>
                        <select
                          value={gw.routing_priority}
                          onChange={(e) => handleChangePriority(gw.provider_id, Number(e.target.value))}
                          className="roomee-glass-input px-3 py-1.5 rounded-xl font-bold font-mono text-xs text-slate-800 dark:text-[#F8FAFC] cursor-pointer shrink-0"
                        >
                          <option value={1}>#1 Primary (Default)</option>
                          <option value={2}>#2 Secondary</option>
                          <option value={3}>#3 Tertiary</option>
                          <option value={4}>#4 Quaternary (Fallback)</option>
                        </select>
                      </div>

                      {/* Runtime Endpoint Notice */}
                      <div className="roomee-glass-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs block">
                            Active Operating Runtime
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] truncate block max-w-xs">
                            {isSandbox ? providerMeta.endpointSandbox : providerMeta.endpointLive}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold border shrink-0 w-fit ${
                            isSandbox
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {isSandbox ? 'Sandbox' : 'Live Production'}
                        </span>
                      </div>
                    </div>

                    {/* Merchant Identifiers & Hardware Vault Credentials */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Column 1: Public Identifiers */}
                      <div className="roomee-glass-card p-5 rounded-2xl space-y-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] font-bold">
                            <Key className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                            <span>Merchant Identifiers & Keys</span>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-2 py-0.5 rounded border border-[#0F766E]/30 dark:border-[#14B8A6]/30 shrink-0">
                            Client Safe
                          </span>
                        </div>

                        {/* Public Key */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1">
                            {providerMeta.publicLabel}
                          </label>
                          <input
                            type="text"
                            value={gw.public_key}
                            placeholder={providerMeta.publicPlaceholder}
                            onChange={(e) => {
                              const val = e.target.value;
                              setGateways((prev) =>
                                prev.map((g) => (g.provider_id === gw.provider_id ? { ...g, public_key: val } : g))
                              );
                            }}
                            className="roomee-glass-input w-full p-2.5 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC] text-xs"
                          />
                        </div>

                        {/* Merchant ID / Shortcode */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1">
                            {providerMeta.merchantLabel}
                          </label>
                          <input
                            type="text"
                            value={gw.merchant_id}
                            placeholder={providerMeta.merchantPlaceholder}
                            onChange={(e) => {
                              const val = e.target.value;
                              setGateways((prev) =>
                                prev.map((g) => (g.provider_id === gw.provider_id ? { ...g, merchant_id: val } : g))
                              );
                            }}
                            className="roomee-glass-input w-full p-2.5 rounded-xl font-mono text-slate-900 dark:text-[#F8FAFC] text-xs"
                          />
                        </div>

                        {/* Secret API Key (Masked & Protected) */}
                        <div className="pt-1">
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC]">
                              {providerMeta.secretLabel}
                            </label>
                            <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">
                              KMS Vault Masked
                            </span>
                          </div>

                          <div className="roomee-glass-input flex items-center gap-2 p-2.5 rounded-xl font-mono text-slate-500 dark:text-[#94A3B8] text-xs">
                            <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span className="flex-1 truncate tracking-wider">
                              ••••••••••••••••••••••••
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSecretModal({
                                  providerId: gw.provider_id,
                                  providerName: gw.name,
                                  secretType: 'api_secret',
                                  title: providerMeta.secretLabel,
                                  placeholder: `Enter new ${providerMeta.secretLabel}...`,
                                });
                                setNewSecretValue('');
                                setShowSecretValue(false);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-[11px] transition-colors cursor-pointer shrink-0"
                            >
                              Rotate Secret
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-1">
                            Encrypted server-side with AES-256-GCM. Stored credentials are never rendered in plaintext.
                          </p>
                        </div>
                      </div>

                      {/* Column 2: Webhooks & Callbacks */}
                      <div className="roomee-glass-card p-5 rounded-2xl space-y-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] font-bold">
                            <Webhook className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                            <span>{providerMeta.webhookTypeLabel}</span>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30 shrink-0">
                            HMAC Active
                          </span>
                        </div>

                        {/* Webhook Listener URL */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1">
                            Webhook / IPN Callback URL
                          </label>
                          <div className="roomee-glass-input flex items-center gap-2 p-2 rounded-xl">
                            <span className="flex-1 font-mono text-[11px] text-slate-800 dark:text-[#F8FAFC] truncate select-all">
                              https://roomee.africa/api/payments/webhook/{gw.provider_id}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  `https://roomee.africa/api/payments/webhook/${gw.provider_id}`,
                                  `${gw.name} Webhook URL`
                                )
                              }
                              className="roomee-glass-card px-2 py-1 rounded-lg hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-[#F8FAFC] font-semibold text-[10px] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                            >
                              {copiedKey === `${gw.name} Webhook URL` ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Provider Specific Secondary URLs */}
                        {gw.provider_id === 'mpesa' && (
                          <div>
                            <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1">
                              Daraja STK Queue Timeout URL
                            </label>
                            <div className="roomee-glass-input flex items-center gap-2 p-2 rounded-xl">
                              <span className="flex-1 font-mono text-[11px] text-slate-800 dark:text-[#F8FAFC] truncate select-all">
                                https://roomee.africa/api/payments/webhook/mpesa/timeout
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    'https://roomee.africa/api/payments/webhook/mpesa/timeout',
                                    'M-Pesa Timeout URL'
                                  )
                                }
                                className="roomee-glass-card px-2 py-1 rounded-lg hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-[#F8FAFC] text-[10px] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {gw.provider_id === 'dpopay' && (
                          <div className="space-y-2">
                            <div>
                              <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] block mb-1">
                                DPO RedirectURL (Success Return)
                              </label>
                              <div className="roomee-glass-input flex items-center gap-2 p-2 rounded-xl">
                                <span className="flex-1 font-mono text-[11px] text-slate-800 dark:text-[#F8FAFC] truncate select-all">
                                  https://roomee.africa/api/dpopay/verify
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy('https://roomee.africa/api/dpopay/verify', 'DPO Redirect URL')}
                                  className="roomee-glass-card px-2 py-1 rounded-lg hover:bg-white/90 dark:hover:bg-white/10 text-slate-700 dark:text-[#F8FAFC] text-[10px] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                >
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Webhook Secret Salt */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC]">
                              Webhook Signature Salt / Passkey
                            </label>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                              HMAC SHA-512
                            </span>
                          </div>
                          <div className="roomee-glass-input flex items-center gap-2 p-2.5 rounded-xl font-mono text-slate-500 dark:text-[#94A3B8] text-xs">
                            <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span className="flex-1 truncate tracking-wider">
                              ••••••••••••••••••••••••
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSecretModal({
                                  providerId: gw.provider_id,
                                  providerName: gw.name,
                                  secretType: 'webhook_secret',
                                  title: 'Webhook Signature Salt / Passkey',
                                  placeholder: 'Enter new webhook salt / signature secret...',
                                });
                                setNewSecretValue('');
                                setShowSecretValue(false);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-[11px] transition-colors cursor-pointer shrink-0"
                            >
                              Update Salt
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Supported Currencies Configuration Pills */}
                    <div className="roomee-glass-card p-5 rounded-2xl space-y-3 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs block">
                            Supported Settlement Currencies for {gw.name}
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                            Toggle which currency units can be processed via this gateway:
                          </p>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-2.5 py-1 rounded-lg border border-[#0F766E]/30 dark:border-[#14B8A6]/30 font-bold">
                          {gw.supported_currencies.length} Currencies Active
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {availableCurrencies.map((curr) => {
                          const isSelected = gw.supported_currencies.includes(curr);
                          return (
                            <button
                              key={curr}
                              type="button"
                              onClick={() => {
                                const next = isSelected
                                  ? gw.supported_currencies.filter((c) => c !== curr)
                                  : [...gw.supported_currencies, curr];
                                setGateways((prev) =>
                                  prev.map((g) =>
                                    g.provider_id === gw.provider_id ? { ...g, supported_currencies: next } : g
                                  )
                                );
                              }}
                              className={`min-h-9 px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors border cursor-pointer ${
                                isSelected
                                  ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                                  : 'bg-white/60 dark:bg-white/5 border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-[#94A3B8] hover:border-[#14B8A6]/40'
                              }`}
                            >
                              {curr}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Transaction Types & Purposes Checkbox Matrix */}
                    <div className="roomee-glass-card p-5 rounded-2xl space-y-3 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs block">
                            Authorized Payment Purposes Matrix
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                            Select permitted transaction categories to route through this gateway:
                          </p>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-[#0F766E] dark:text-[#14B8A6] bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-2.5 py-1 rounded-lg border border-[#0F766E]/30 dark:border-[#14B8A6]/30 font-bold">
                          {gw.allowed_purposes.length} of {allPurposes.length} Authorized
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                        {allPurposes.map((p) => {
                          const isAllowed = gw.allowed_purposes.includes(p.key);
                          return (
                            <label
                              key={p.key}
                              className={`p-3 rounded-2xl border flex flex-col justify-between cursor-pointer transition-colors ${
                                isAllowed
                                  ? 'bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 border-[#0F766E]/50 dark:border-[#14B8A6]/50 shadow-xs'
                                  : 'bg-white/50 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/10 hover:border-[#14B8A6]/30'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span
                                  className={`text-xs font-bold ${
                                    isAllowed
                                      ? 'text-[#0F766E] dark:text-[#14B8A6]'
                                      : 'text-slate-700 dark:text-[#F8FAFC]'
                                  }`}
                                >
                                  {p.label}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={isAllowed}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    const updated = checked
                                      ? [...gw.allowed_purposes, p.key]
                                      : gw.allowed_purposes.filter((x) => x !== p.key);

                                    setGateways((prev) =>
                                      prev.map((g) =>
                                        g.provider_id === gw.provider_id ? { ...g, allowed_purposes: updated } : g
                                      )
                                    );
                                  }}
                                  className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
                                />
                              </div>
                              <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] leading-tight">
                                {p.desc}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Bottom Save Bar for Gateway Card */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2 text-slate-500 dark:text-[#94A3B8] text-[11px] font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Config Last Updated: {new Date(gw.updated_at).toLocaleString()}</span>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          type="button"
                          onClick={() => loadConfigs()}
                          className="roomee-glass-card min-h-9 px-3.5 py-2 rounded-xl text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold hover:bg-white/90 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          Discard
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSaveConfig(gw)}
                          disabled={savingId === gw.provider_id}
                          className="min-h-9 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingId === gw.provider_id ? 'Saving to Vault…' : 'Save Configuration'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Secret Rotation Modal */}
      {secretModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-md">
          <div className="w-full max-w-lg roomee-glass-modal rounded-2xl sm:rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0F766E]/15 border border-[#0F766E]/30 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Rotate Secret Key — {secretModal.providerName}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Hardware Security Module (HSM) AES-256-GCM Vault
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSecretModal(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F8FAFC] text-xs p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-800 dark:text-[#F8FAFC] block">
                {secretModal.title}
              </label>

              <div className="relative">
                <input
                  type={showSecretValue ? 'text' : 'password'}
                  value={newSecretValue}
                  onChange={(e) => setNewSecretValue(e.target.value)}
                  placeholder={secretModal.placeholder}
                  className="roomee-glass-input w-full p-3 rounded-xl font-mono text-xs text-slate-900 dark:text-[#F8FAFC] pr-10"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowSecretValue(!showSecretValue)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 dark:hover:text-[#F8FAFC] cursor-pointer"
                >
                  {showSecretValue ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <div className="roomee-glass-card p-3 rounded-xl text-[11px] text-slate-600 dark:text-[#94A3B8] space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                  <span>Security & Zero-Exposure Guarantee</span>
                </div>
                <p>
                  Upon saving, this credential is encrypted server-side immediately and stored in hardware vault.
                  Plaintext is never rendered in UI or browser devtools.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSecretModal(null);
                  setNewSecretValue('');
                }}
                className="roomee-glass-card min-h-9 px-4 py-2 rounded-xl text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold hover:bg-white/90 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isRotatingSecret || !newSecretValue.trim()}
                onClick={handleSubmitSecretRotation}
                className="min-h-9 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-colors cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isRotatingSecret ? 'Encrypting & Storing…' : 'Encrypt & Save Secret'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Pre-Flight Live Validation Modal */}
      {liveValidationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-md">
          <div className="w-full max-w-lg roomee-glass-modal rounded-2xl sm:rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200/60 dark:border-white/10">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Pre-Flight Checklist: Activate Live Mode
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {liveValidationModal.providerName}
                </p>
              </div>
            </div>

            {liveValidationModal.errors.length > 0 ? (
              <div className="space-y-3">
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-800 dark:text-rose-300 space-y-2">
                  <span className="font-bold block">Production configuration requirements missing:</span>
                  <ul className="list-disc list-inside space-y-1 text-[11px]">
                    {liveValidationModal.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                  To protect Roomee financial operations and tenant rent flow, Live mode cannot be activated until production credentials and keys are provided in the settings drawer.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Configuration Validation Passed</span>
                  </div>
                  <p className="text-[11px] opacity-90">
                    Production Merchant Token, Public Key, and KMS hardware secret are valid. Real customer money will be charged upon activating Live processing.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLiveValidationModal(null)}
                className="roomee-glass-card min-h-9 px-4 py-2 rounded-xl text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold hover:bg-white/90 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Close
              </button>

              {liveValidationModal.canProceed && (
                <button
                  type="button"
                  onClick={handleConfirmLiveActivation}
                  className="min-h-9 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Activate Live Mode Now</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DRAWER 1: Provider Transaction Logs Drawer */}
      {selectedLogsProvider && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0B1220]/60 backdrop-blur-md">
          <div className="w-full max-w-2xl roomee-glass-modal h-full shadow-2xl border-l border-slate-200/60 dark:border-white/15 flex flex-col">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200/60 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-xs ${
                    providerMetaMap[selectedLogsProvider]?.brandBg || 'bg-[#0F766E]'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {providerMetaMap[selectedLogsProvider]?.title} — Transaction Logs
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Live transaction history and settlement verification audits
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedLogsProvider(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-[#F8FAFC] hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filters Bar */}
            <div className="p-4 border-b border-slate-200/60 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={logsSearch}
                  onChange={(e) => setLogsSearch(e.target.value)}
                  placeholder="Search ref, provider token, customer..."
                  className="roomee-glass-input w-full pl-8 pr-3 py-1.5 rounded-xl text-xs font-mono text-slate-800 dark:text-[#F8FAFC]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'SUCCESS', 'PENDING', 'FAILED'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setLogsStatusFilter(st)}
                    className={`min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      logsStatusFilter === st
                        ? 'bg-[#0F766E] text-white'
                        : 'roomee-glass-card text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Logs Table / List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {logsLoading ? (
                <div className="p-8 space-y-3 text-center text-slate-500 dark:text-[#94A3B8] text-xs font-mono">
                  <div className="inline-flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
                    <span>Loading transactions from ledger…</span>
                  </div>
                  <div className="roomee-skeleton h-16 rounded-2xl" />
                  <div className="roomee-skeleton h-16 rounded-2xl" />
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="p-12 text-center text-slate-500 dark:text-[#94A3B8] text-xs font-mono">
                  No transactions match the selected filters.
                </div>
              ) : (
                filteredLogs.map((tx) => (
                  <div
                    key={tx.id || tx.reference}
                    onClick={() => setReceiptTx(tx)}
                    className="roomee-glass-card p-4 rounded-2xl hover:border-[#14B8A6]/50 shadow-xs transition-colors cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {tx.reference}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-white/10 font-mono text-[10px] text-slate-700 dark:text-[#F8FAFC] shrink-0">
                          {tx.purpose}
                        </span>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 ${
                          tx.status === 'SUCCESS'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                            : tx.status === 'PENDING'
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400'
                            : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="text-slate-600 dark:text-[#94A3B8] block font-medium truncate">
                          {tx.customer_name} ({tx.customer_phone || tx.customer_email || 'N/A'})
                        </span>
                        {tx.provider_reference && (
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] font-mono block truncate">
                            Gateway Ref: {tx.provider_reference}
                          </span>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC] text-sm">
                          {tx.currency} {tx.amount.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums block">
                          {new Date(tx.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-200/60 dark:border-white/10 bg-white/40 dark:bg-white/[0.03] flex items-center justify-between text-xs">
              <span className="font-mono tabular-nums text-slate-500 dark:text-[#94A3B8]">
                Total Shown: {filteredLogs.length} Records
              </span>
              <button
                onClick={() => setSelectedLogsProvider(null)}
                className="min-h-9 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Audit Trail History Modal */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-md">
          <div className="w-full max-w-2xl roomee-glass-modal rounded-2xl sm:rounded-3xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                    Payment Gateway Audit Trail (Immutable KMS Log)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Records every change made to credentials, routing priority, and live status
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowAuditModal(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F8FAFC] text-xs p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {auditLoading ? (
                <div className="p-6 space-y-3 text-center text-slate-500 dark:text-[#94A3B8] font-mono">
                  <div className="inline-flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
                    <span>Fetching audit events…</span>
                  </div>
                  <div className="roomee-skeleton h-16 rounded-2xl" />
                  <div className="roomee-skeleton h-16 rounded-2xl" />
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="p-8 text-center text-slate-500 dark:text-[#94A3B8] font-mono">
                  No gateway configuration audits logged yet.
                </div>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="roomee-glass-card p-3.5 rounded-2xl space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-[#F8FAFC] font-mono uppercase text-[11px]">
                          {log.provider_id.toUpperCase()}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold">
                          {log.action}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] font-mono tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                      Performed by: <strong>{log.performed_by}</strong> ({log.performed_by_role})
                    </p>

                    <div className="roomee-glass-input p-2 rounded-xl font-mono text-[10px] text-slate-700 dark:text-[#94A3B8] overflow-x-auto">
                      {log.changes}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 flex justify-end shrink-0">
              <button
                onClick={() => setShowAuditModal(false)}
                className="min-h-9 px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Close Audit Trail
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Transaction Receipt Viewer */}
      {receiptTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-md">
          <div className="w-full max-w-md roomee-glass-modal rounded-2xl sm:rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#0F766E] dark:text-[#14B8A6]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Transaction Receipt Details
                </h3>
              </div>
              <button
                onClick={() => setReceiptTx(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F8FAFC] text-xs p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="roomee-glass-card p-4 rounded-2xl space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Internal Reference:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">{receiptTx.reference}</span>
                </div>
                {receiptTx.provider_reference && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-[#94A3B8]">Provider Token:</span>
                    <span className="font-mono text-[#0F766E] dark:text-[#14B8A6]">{receiptTx.provider_reference}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Payment Gateway:</span>
                  <span className="font-bold uppercase font-mono text-slate-900 dark:text-[#F8FAFC]">{receiptTx.provider}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Purpose:</span>
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{receiptTx.purpose}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Customer:</span>
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">{receiptTx.customer_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-[#94A3B8]">Status:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">{receiptTx.status}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200/60 dark:border-white/10">
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">Total Amount:</span>
                  <span className="font-mono tabular-nums font-bold text-base text-slate-900 dark:text-[#F8FAFC]">
                    {receiptTx.currency} {receiptTx.amount.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setReceiptTx(null)}
                className="min-h-9 px-5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
