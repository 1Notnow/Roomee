import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Smartphone,
  Globe,
  CheckCircle2,
  AlertCircle,
  Settings,
  ShieldCheck,
  Activity,
  History,
  Lock,
  Eye,
  EyeOff,
  RotateCcw,
  Sliders,
  X
} from 'lucide-react';
import { GatewayConfig, GatewayProvider } from '../../server/financeDb.ts';

interface PaymentGatewaysAdminViewProps {
  onToast?: (msg: string) => void;
}

export const PaymentGatewaysAdminView: React.FC<PaymentGatewaysAdminViewProps> = ({ onToast }) => {
  const [gateways, setGateways] = useState<GatewayConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingGateway, setEditingGateway] = useState<GatewayConfig | null>(null);
  const [logsGateway, setLogsGateway] = useState<GatewayProvider | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [isTesting, setIsTesting] = useState<Record<string, boolean>>({});

  // Form state
  const [isEnabled, setIsEnabled] = useState(false);
  const [isSandbox, setIsSandbox] = useState(true);
  const [publicKey, setPublicKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const [companyToken, setCompanyToken] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [routingPriority, setRoutingPriority] = useState(1);
  const [currencies, setCurrencies] = useState<string[]>(['KES']);
  const [callbackUrl, setCallbackUrl] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  const loadGateways = () => {
    setIsLoading(true);
    fetch('/api/admin/gateways/config', {
      headers: { 'x-roomee-role': 'FINANCE_ADMIN' },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.gateways)) {
          setGateways(data.gateways);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadGateways();
  }, []);

  const openSettings = (gw: GatewayConfig) => {
    setEditingGateway(gw);
    setIsEnabled(gw.is_enabled);
    setIsSandbox(gw.is_sandbox);
    setPublicKey(gw.public_key || '');
    setSecretKey(''); // Never populate plaintext secret
    setMerchantId(gw.merchant_id || '');
    setCompanyToken(gw.company_token || '');
    setServiceType(gw.service_type || '');
    setRoutingPriority(gw.routing_priority || 1);
    setCurrencies(gw.supported_currencies || ['KES']);
    setCallbackUrl(gw.callback_url || '');
    setShowSecret(false);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGateway) return;

    try {
      const res = await fetch(`/api/admin/gateways/config/${editingGateway.provider_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-roomee-role': 'FINANCE_ADMIN',
        },
        body: JSON.stringify({
          is_enabled: isEnabled,
          is_sandbox: isSandbox,
          public_key: publicKey,
          secret_key: secretKey || undefined,
          merchant_id: merchantId,
          company_token: companyToken,
          service_type: serviceType,
          routing_priority: Number(routingPriority),
          supported_currencies: currencies,
          callback_url: callbackUrl,
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast?.(`${editingGateway.name} settings saved securely & audited.`);
        setEditingGateway(null);
        loadGateways();
      } else {
        onToast?.(`Save failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast?.(`Error: ${err.message}`);
    }
  };

  const handleTestConnection = async (provider: GatewayProvider) => {
    setIsTesting((prev) => ({ ...prev, [provider]: true }));
    try {
      const res = await fetch(`/api/admin/gateways/${provider}/test-connection`, {
        method: 'POST',
        headers: { 'x-roomee-role': 'FINANCE_ADMIN' },
      });
      const data = await res.json();
      if (data.success) {
        onToast?.(`✓ ${provider.toUpperCase()}: Connection healthy (${data.latencyMs}ms).`);
        loadGateways();
      } else {
        onToast?.(`Connection failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast?.(`Test error: ${err.message}`);
    } finally {
      setIsTesting((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const openLogs = async (provider: GatewayProvider) => {
    setLogsGateway(provider);
    try {
      const res = await fetch(`/api/admin/gateways/audit-logs?provider=${provider}`, {
        headers: { 'x-roomee-role': 'FINANCE_ADMIN' },
      });
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs || []);
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  const getProviderIcon = (provider: GatewayProvider) => {
    switch (provider) {
      case 'mpesa':
        return <Smartphone className="w-6 h-6 text-emerald-600" />;
      case 'paystack':
        return <CreditCard className="w-6 h-6 text-cyan-600" />;
      case 'dpopay':
        return <Globe className="w-6 h-6 text-indigo-600" />;
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold tracking-wide uppercase text-slate-900 dark:text-slate-100">
            Payment Gateways Admin
          </h2>
          <p className="text-slate-500 dark:text-slate-400">
            Configure M-Pesa Daraja, Paystack, and DPO Pay by Network credentials, sandbox mode, and routing priority.
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-500/15 text-[#0F766E] dark:text-[#14B8A6] font-mono text-[10px] font-bold border border-teal-500/30">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
          <span>Finance Admin RBAC Protected</span>
        </div>
      </div>

      {/* 3 Provider Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {gateways.map((gw) => (
          <div
            key={gw.provider_id}
            className="roomee-glass-card-hover p-5 rounded-2xl space-y-4 transition-colors"
          >
            {/* Header: Logo, Name, Enabled/Disabled */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0">
                  {getProviderIcon(gw.provider_id)}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                    {gw.name}
                  </h3>
                  <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Priority #{gw.routing_priority}
                  </span>
                </div>
              </div>

              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                  gw.is_enabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-200/70 text-slate-600 border-slate-300/60 dark:bg-white/10 dark:text-slate-400 dark:border-white/10'
                }`}
              >
                {gw.is_enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            {/* Status Specs */}
            <div className="roomee-glass-card space-y-1.5 font-mono text-[11px] p-3 rounded-2xl">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Environment:</span>
                <strong className={gw.is_sandbox ? 'text-[#F59E0B]' : 'text-[#16A34A] dark:text-emerald-400'}>
                  {gw.is_sandbox ? 'SANDBOX / TEST' : 'LIVE PRODUCTION'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Config Status:</span>
                <span className="text-[#16A34A] dark:text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {gw.connection_status || 'HEALTHY'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Last Tx:</span>
                <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                  {gw.last_successful_transaction ? gw.last_successful_transaction.split('T')[0] : 'None'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Last Check:</span>
                <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                  {gw.last_connection_check ? new Date(gw.last_connection_check).toLocaleTimeString() : 'Recent'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Currencies:</span>
                <span className="text-[#0F766E] dark:text-[#14B8A6] font-bold">
                  {gw.supported_currencies?.join(', ')}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => openSettings(gw)}
                className="flex-1 py-2 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </button>
              <button
                onClick={() => handleTestConnection(gw.provider_id)}
                disabled={isTesting[gw.provider_id]}
                className="py-2 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 font-bold text-slate-700 dark:text-slate-200 text-xs flex items-center gap-1 cursor-pointer transition-colors"
                title="Test Gateway API Connection"
              >
                <Activity className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                <span>{isTesting[gw.provider_id] ? 'Testing...' : 'Test'}</span>
              </button>
              <button
                onClick={() => openLogs(gw.provider_id)}
                className="p-2 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400 cursor-pointer transition-colors"
                title="View Audit Logs"
              >
                <History className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* EDIT SETTINGS MODAL */}
      {editingGateway && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="roomee-glass-modal w-full max-w-lg rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/10">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Configure {editingGateway.name}
              </h3>
              <button
                onClick={() => setEditingGateway(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3">
              <div className="roomee-glass-card flex items-center justify-between p-3 rounded-xl">
                <span className="font-bold text-slate-900 dark:text-slate-100">Enable Gateway</span>
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  className="rounded accent-[#0F766E] h-4 w-4 cursor-pointer"
                />
              </div>

              <div className="roomee-glass-card flex items-center justify-between p-3 rounded-xl">
                <div>
                  <span className="font-bold block text-slate-900 dark:text-slate-100">Sandbox / Test Mode</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Turn off for live real transactions
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isSandbox}
                  onChange={(e) => setIsSandbox(e.target.checked)}
                  className="rounded accent-[#F59E0B] h-4 w-4 cursor-pointer"
                />
              </div>

              <div>
                <label className="font-bold block mb-1 text-slate-700 dark:text-slate-300">
                  Public Key / Merchant ID
                </label>
                <input
                  type="text"
                  value={publicKey || merchantId}
                  onChange={(e) => {
                    setPublicKey(e.target.value);
                    setMerchantId(e.target.value);
                  }}
                  className="roomee-glass-input w-full p-2.5 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="font-bold block mb-1 text-slate-700 dark:text-slate-300">
                  Secret Key / Passkey (Stored securely, masked)
                </label>
                <div className="relative">
                  <input
                    type={showSecret ? 'text' : 'password'}
                    placeholder="Enter new secret key to update..."
                    value={secretKey}
                    onChange={(e) => setSecretKey(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 pr-9 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret(!showSecret)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                  Never transmitted to browser or shown in plaintext.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    Routing Priority (1-5)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={routingPriority}
                    onChange={(e) => setRoutingPriority(Number(e.target.value))}
                    className="roomee-glass-input w-full p-2.5 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-slate-700 dark:text-slate-300">
                    Callback URL
                  </label>
                  <input
                    type="text"
                    value={callbackUrl}
                    onChange={(e) => setCallbackUrl(e.target.value)}
                    className="roomee-glass-input w-full p-2.5 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold rounded-xl shadow-md cursor-pointer transition-colors"
                >
                  Save Gateway Settings
                </button>
                <button
                  type="button"
                  onClick={() => setEditingGateway(null)}
                  className="py-2.5 px-4 rounded-xl border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AUDIT LOGS MODAL */}
      {logsGateway && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="roomee-glass-modal w-full max-w-md rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-white/10">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                {logsGateway.toUpperCase()} Audit Logs
              </h3>
              <button
                onClick={() => setLogsGateway(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-2 font-mono text-[11px]">
              {logs.length === 0 ? (
                <p className="text-slate-400">No logs found.</p>
              ) : (
                logs.map((lg) => (
                  <div
                    key={lg.id}
                    className="roomee-glass-card p-2.5 rounded-xl border border-slate-200/80 dark:border-white/10"
                  >
                    <span className="font-bold text-[#0F766E] dark:text-[#14B8A6]">{lg.action}</span>
                    <p className="text-slate-500 dark:text-slate-400 text-[10px] tabular-nums">{lg.timestamp}</p>
                  </div>
                ))
              )}
            </div>
            <button
              onClick={() => setLogsGateway(null)}
              className="w-full py-2 bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200/80 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 rounded-xl font-bold cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
