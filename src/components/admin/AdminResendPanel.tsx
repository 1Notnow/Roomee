import React, { useCallback, useEffect, useState } from 'react';
import {
  Zap,
  CheckCircle2,
  AlertCircle,
  Send,
  RefreshCw,
  ShieldCheck,
  RotateCcw,
  Copy,
  Check,
  Globe,
  Webhook,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';

export type ResendPreferredProvider = 'AUTO' | 'RESEND' | 'SMTP';

interface ResendDomainSummary {
  id: string;
  name: string;
  status: string;
  region?: string;
}

interface ResendWebhookEventSummary {
  id: string;
  type: string;
  emailId?: string;
  receivedAt: string;
}

interface ResendPublicStatus {
  configured: boolean;
  source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  preferredProvider: ResendPreferredProvider;
  apiKeyMasked: string;
  hasApiKey: boolean;
  senderFrom: string;
  senderDomain: string;
  replyTo: string;
  webhookSecretMasked: string;
  hasWebhookSecret: boolean;
  enableIdempotency: boolean;
  verifiedAt: string | null;
  lastVerifyOk: boolean | null;
  lastVerifyError: string | null;
  keyType: 'FULL_ACCESS' | 'SENDING_ONLY' | 'UNKNOWN' | 'UNCONFIGURED';
  domainStatus: 'verified' | 'pending' | 'unregistered' | 'unknown';
  domains: ResendDomainSummary[];
  recentWebhooks: ResendWebhookEventSummary[];
}

interface AdminResendPanelProps {
  onToast: (msg: string) => void;
  onConfigChanged?: () => void;
}

export const AdminResendPanel: React.FC<AdminResendPanelProps> = ({
  onToast,
  onConfigChanged,
}) => {
  const [status, setStatus] = useState<ResendPublicStatus | null>(null);
  const [activeTransport, setActiveTransport] = useState<'SMTP' | 'RESEND' | 'NONE'>('NONE');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [apiKey, setApiKey] = useState('');
  const [from, setFrom] = useState('Roomee <no-reply@mail.roomee.co.ke>');
  const [replyTo, setReplyTo] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [preferredProvider, setPreferredProvider] = useState<ResendPreferredProvider>('AUTO');
  const [enableIdempotency, setEnableIdempotency] = useState(true);
  const [testEmail, setTestEmail] = useState(
    () => authClient.getStoredUser()?.email || 'delivered@resend.dev'
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const webhookEndpointUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhooks/resend`
      : '/api/webhooks/resend';

  const syncFormFromStatus = useCallback(
    (resend: ResendPublicStatus, transport?: 'SMTP' | 'RESEND' | 'NONE') => {
      setStatus(resend);
      if (transport) setActiveTransport(transport);
      setFrom(resend.senderFrom || 'Roomee <no-reply@mail.roomee.co.ke>');
      setReplyTo(resend.replyTo || '');
      setPreferredProvider(resend.preferredProvider || 'AUTO');
      setEnableIdempotency(Boolean(resend.enableIdempotency));
      setApiKey('');
      setWebhookSecret('');
    },
    []
  );

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch('/api/admin/resend/status');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.resend) {
        syncFormFromStatus(data.resend, data.activeTransport);
      } else {
        setFeedback({
          type: 'error',
          message:
            data?.error || 'Sign in as Super Admin to view and configure Resend settings.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to reach Resend configuration endpoint.',
      });
    } finally {
      setLoading(false);
    }
  }, [syncFormFromStatus]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        from: from.trim(),
        replyTo: replyTo.trim(),
        preferredProvider,
        enableIdempotency,
      };
      if (apiKey.trim()) payload.apiKey = apiKey.trim();
      if (webhookSecret.trim()) payload.webhookSecret = webhookSecret.trim();

      const res = await authClient.authFetch('/api/admin/resend/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not save Resend configuration.',
        });
        return;
      }
      syncFormFromStatus(data.resend, data.activeTransport);
      setFeedback({
        type: 'success',
        message: data.message || 'Resend configuration saved.',
      });
      onToast('Resend configuration updated.');
      onConfigChanged?.();
    } catch {
      setFeedback({
        type: 'error',
        message: 'Network error saving Resend configuration.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyResend = async () => {
    setFeedback(null);
    setVerifying(true);
    try {
      const res = await authClient.authFetch('/api/admin/resend/verify', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (data?.resend) {
        syncFormFromStatus(data.resend, data.activeTransport);
      }
      if (res.ok && data?.verified) {
        const domainNote = data.error
          ? ` (${data.error})`
          : data.keyType === 'SENDING_ONLY'
          ? ' (Sending-only key verified)'
          : ` (Domain ${data.senderDomain}: ${data.domainStatus})`;
        setFeedback({
          type: data.error ? 'error' : 'success',
          message: `Resend API key verified${domainNote}`,
        });
        onToast('Resend API credentials verified.');
      } else {
        setFeedback({
          type: 'error',
          message: data?.error || 'Resend verification failed.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Failed to reach Resend verification endpoint.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleClearOverride = async () => {
    setFeedback(null);
    try {
      const res = await authClient.authFetch('/api/admin/resend/config', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.resend) {
        syncFormFromStatus(data.resend, data.activeTransport);
        setFeedback({
          type: 'success',
          message: data.message || 'Reverted Resend config to environment variables.',
        });
        onToast('Resend configuration reverted to server environment.');
        onConfigChanged?.();
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Could not clear Resend runtime override.',
      });
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setTesting(true);
    try {
      const res = await authClient.authFetch('/api/admin/resend/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toEmail: testEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.resend) {
        setStatus(data.resend);
      }
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Resend test email delivery failed.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        message: data.message || `Test email sent via Resend (ID: ${data.messageId}).`,
      });
      onToast(`Resend test email sent to ${testEmail.trim()}.`);
      onConfigChanged?.();
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to dispatch Resend test email.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookEndpointUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const domainStatusLabel =
    status?.domainStatus === 'verified'
      ? 'Verified'
      : status?.domainStatus === 'pending'
      ? 'Pending DNS'
      : status?.domainStatus === 'unregistered'
      ? 'Not Added in Resend'
      : 'Unchecked';

  return (
    <div className="roomee-glass-panel p-5 rounded-2xl space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Resend Transactional Email API (Super Admin)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Configure API credentials, verified sender identity, routing priority, idempotency, and Svix delivery webhooks.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadStatus}
          disabled={loading}
          className="px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Status Summary Row */}
      {status && (
        <div className="roomee-glass-card flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400 px-3.5 py-2.5 rounded-xl">
          <span>
            Active Rail:{' '}
            <strong
              className={
                activeTransport === 'RESEND'
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : 'text-slate-900 dark:text-slate-100'
              }
            >
              {activeTransport === 'RESEND'
                ? 'Resend Official SDK'
                : activeTransport === 'SMTP'
                ? 'SMTP (Resend Standby)'
                : 'Not Configured'}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>
            Source:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {status.source === 'ADMIN_RUNTIME'
                ? 'Super Admin Runtime'
                : status.source === 'ENVIRONMENT'
                ? 'Server Environment'
                : 'Unconfigured'}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>
            API Key:{' '}
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {status.hasApiKey ? status.apiKeyMasked : 'Not Set'}
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>
            Domain ({status.senderDomain || '—'}):{' '}
            <strong
              className={
                status.domainStatus === 'verified'
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : status.domainStatus === 'pending'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-700 dark:text-slate-300'
              }
            >
              {domainStatusLabel}
            </strong>
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-xl border flex items-start gap-2 text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#DC2626] dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={handleSaveConfig} className="space-y-3.5">
        {/* Routing Priority */}
        <div className="space-y-1.5">
          <label className="font-semibold text-slate-700 dark:text-slate-300 block">
            Outbound Mail Routing Priority
          </label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { value: 'RESEND', label: 'Resend Primary' },
                { value: 'AUTO', label: 'Auto (Env / Fallback)' },
                { value: 'SMTP', label: 'SMTP Primary' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPreferredProvider(opt.value)}
                className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                  preferredProvider === opt.value
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* API Key & Webhook Secret */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="resend-api-key"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              Resend API Key
            </label>
            <input
              id="resend-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                status?.hasApiKey
                  ? `Saved: ${status.apiKeyMasked} (leave blank to keep)`
                  : 're_xxxxxxxxxxxxxxxxxxxxxxxxx'
              }
              autoComplete="off"
              className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="resend-webhook-secret"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              Webhook Signing Secret (Optional)
            </label>
            <input
              id="resend-webhook-secret"
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder={
                status?.hasWebhookSecret
                  ? `Saved: ${status.webhookSecretMasked} (leave blank to keep)`
                  : 'whsec_xxxxxxxxxxxxxxxxxxxxxxx'
              }
              autoComplete="off"
              className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Sender & Reply-To */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="resend-from"
                className="font-semibold text-slate-700 dark:text-slate-300"
              >
                Sender (From) Address
              </label>
              <button
                type="button"
                onClick={() => setFrom('Roomee <onboarding@resend.dev>')}
                className="text-[10px] font-semibold text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
              >
                Use Test Sender
              </button>
            </div>
            <input
              id="resend-from"
              type="text"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="Roomee <no-reply@mail.roomee.co.ke>"
              required
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="resend-reply-to"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              Reply-To Address (Optional)
            </label>
            <input
              id="resend-reply-to"
              type="email"
              value={replyTo}
              onChange={(e) => setReplyTo(e.target.value)}
              placeholder="support@roomee.co.ke"
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Webhook URL & Idempotency Toggle */}
        <div className="roomee-glass-card rounded-xl p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Webhook className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                <span>Resend Webhook Endpoint</span>
              </span>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {webhookEndpointUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyWebhook}
              className="px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedWebhook ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy URL</span>
                </>
              )}
            </button>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={enableIdempotency}
              onChange={(e) => setEnableIdempotency(e.target.checked)}
              className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
            />
            <span>
              Enable 24h Idempotency Keys (prevents duplicate verification, reset, welcome &amp; alert emails)
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            {saving ? 'Saving...' : 'Save Resend Config'}
          </button>

          <button
            type="button"
            onClick={handleVerifyResend}
            disabled={verifying || !status?.configured}
            className="px-3.5 py-2.5 bg-teal-500/15 hover:bg-teal-500/25 disabled:opacity-50 border border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{verifying ? 'Verifying...' : 'Verify Key & Domains'}</span>
          </button>

          {status?.source === 'ADMIN_RUNTIME' && (
            <button
              type="button"
              onClick={handleClearOverride}
              className="px-3 py-2.5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Revert to Env</span>
            </button>
          )}
        </div>
      </form>

      {/* Verified Resend Domains (populated after verification with full-access key) */}
      {status && status.domains.length > 0 && (
        <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2">
          <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
            <span>Resend Account Domains ({status.domains.length})</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {status.domains.map((dom) => (
              <div
                key={dom.id || dom.name}
                className="roomee-glass-card px-3 py-2 rounded-xl flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {dom.name}
                  </div>
                  {dom.region && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Region: {dom.region}
                    </div>
                  )}
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                    dom.status === 'verified'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {dom.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Resend Test Email Dispatcher */}
      <form
        onSubmit={handleSendTest}
        className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="resend-test-recipient"
            className="font-semibold text-slate-700 dark:text-slate-300"
          >
            Send Resend Test Email
          </label>
          <div className="flex items-center gap-2 text-[10px]">
            <button
              type="button"
              onClick={() => setTestEmail('delivered@resend.dev')}
              className="font-mono text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
            >
              delivered@resend.dev
            </button>
            <button
              type="button"
              onClick={() => setTestEmail('bounced@resend.dev')}
              className="font-mono text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
            >
              bounced@resend.dev
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="resend-test-recipient"
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="delivered@resend.dev"
            required
            className="roomee-glass-input flex-1 px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={testing || !status?.configured}
            className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Sending...' : 'Send Resend Test'}</span>
          </button>
        </div>
      </form>

      {/* Recent Resend Webhook Events */}
      {status && status.recentWebhooks.length > 0 && (
        <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2">
          <h4 className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            Recent Resend Webhook Events ({status.recentWebhooks.length})
          </h4>
          <div className="overflow-x-auto border border-slate-200/80 dark:border-white/10 rounded-xl bg-white/40 dark:bg-white/[0.02]">
            <table className="w-full min-w-[480px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Event Type</th>
                  <th className="py-2 px-3">Resend Email ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {status.recentWebhooks.slice(0, 10).map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(evt.receivedAt).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold">{evt.type}</td>
                    <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {evt.emailId || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
