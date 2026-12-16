import React, { useCallback, useEffect, useState } from 'react';
import {
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Send,
  RefreshCw,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';

interface SmsDeliveryRecord {
  id: string;
  timestamp: string;
  maskedRecipient: string;
  senderId: string;
  messagePreview: string;
  category: string;
  gateway: 'TALKSASA';
  status: 'SENT' | 'FAILED';
  messageId?: string;
  costOrUnits?: string;
  error?: string;
}

interface TalksasaPublicStatus {
  configured: boolean;
  gateway: 'TALKSASA' | 'SANDBOX';
  source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  baseUrl: string;
  senderId: string;
  apiTokenMasked: string;
  hasApiToken: boolean;
  verifiedAt: string | null;
  lastVerifyOk: boolean | null;
  lastVerifyError: string | null;
  balanceLabel: string | null;
  recentDeliveries: SmsDeliveryRecord[];
}

interface AdminTalksasaSmsPanelProps {
  onToast: (msg: string) => void;
  onConfigChanged?: () => void;
}

export const AdminTalksasaSmsPanel: React.FC<AdminTalksasaSmsPanelProps> = ({
  onToast,
  onConfigChanged,
}) => {
  const [status, setStatus] = useState<TalksasaPublicStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testing, setTesting] = useState(false);

  const [apiToken, setApiToken] = useState('');
  const [senderId, setSenderId] = useState('TALKSASA');
  const [baseUrl, setBaseUrl] = useState('https://bulksms.talksasa.com/api/v3');
  const [testPhone, setTestPhone] = useState(
    () => authClient.getStoredUser()?.phoneE164 || '+254712345678'
  );
  const [testMessage, setTestMessage] = useState(
    'Roomee verification test: TalkSasa Bulk SMS API v3 gateway is live.'
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const syncFormFromStatus = useCallback((ts: TalksasaPublicStatus) => {
    setStatus(ts);
    setSenderId(ts.senderId || 'TALKSASA');
    setBaseUrl(ts.baseUrl || 'https://bulksms.talksasa.com/api/v3');
    setApiToken('');
  }, []);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch('/api/admin/sms/talksasa/status');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.talksasa) {
        syncFormFromStatus(data.talksasa);
      } else {
        setFeedback({
          type: 'error',
          message:
            data?.error || 'Sign in as Finance or Super Admin to view TalkSasa SMS settings.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to reach TalkSasa SMS configuration endpoint.',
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
        senderId: senderId.trim(),
        baseUrl: baseUrl.trim(),
      };
      if (apiToken.trim()) {
        payload.apiToken = apiToken.trim();
      }

      const res = await authClient.authFetch('/api/admin/sms/talksasa/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Could not save TalkSasa SMS Gateway settings.',
        });
        return;
      }
      syncFormFromStatus(data.talksasa);
      setFeedback({
        type: 'success',
        message: data.message || 'TalkSasa SMS Gateway settings updated.',
      });
      onToast('TalkSasa SMS Gateway settings saved.');
      onConfigChanged?.();
    } catch {
      setFeedback({
        type: 'error',
        message: 'Network error saving TalkSasa SMS Gateway configuration.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyConnection = async () => {
    setFeedback(null);
    setVerifying(true);
    try {
      const res = await authClient.authFetch('/api/admin/sms/talksasa/verify', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (data?.talksasa) setStatus(data.talksasa);
      if (res.ok && data?.verified) {
        setFeedback({
          type: 'success',
          message: `TalkSasa API v3 connected (${data.balanceLabel || 'Authenticated'}).`,
        });
        onToast('TalkSasa SMS API connection verified.');
      } else {
        setFeedback({
          type: 'error',
          message: data?.error || 'TalkSasa API connection check failed.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Failed to reach TalkSasa verify endpoint.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleClearOverride = async () => {
    setFeedback(null);
    try {
      const res = await authClient.authFetch('/api/admin/sms/talksasa/config', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.talksasa) {
        syncFormFromStatus(data.talksasa);
        setFeedback({
          type: 'success',
          message: data.message || 'Reverted to environment TalkSasa variables.',
        });
        onConfigChanged?.();
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Could not revert TalkSasa configuration.',
      });
    }
  };

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setTesting(true);
    try {
      const res = await authClient.authFetch('/api/admin/sms/talksasa/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toPhone: testPhone.trim(),
          countryIso: 'KE',
          message: testMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.talksasa) setStatus(data.talksasa);
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'TalkSasa test SMS delivery failed.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        message: `${data.message}${data.messageId ? ` · UID: ${data.messageId}` : ''}`,
      });
      onToast(`Test SMS dispatched to ${testPhone.trim()}.`);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to dispatch test SMS.',
      });
    } finally {
      setTesting(false);
    }
  };

  const gatewayLabel = status?.configured
    ? `TalkSasa API v3 (Sender: ${status.senderId})`
    : 'Sandbox Preview (Token Unconfigured)';

  return (
    <div className="roomee-glass-panel p-5 rounded-2xl space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              TalkSasa Bulk SMS API v3 Gateway
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Delivers phone OTP codes, viewing host arrival SMS, and rental payment confirmations. Bearer tokens remain strictly on the server.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus()}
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
            Gateway: <strong className="text-slate-900 dark:text-slate-100">{gatewayLabel}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span>
            Source:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {status.source === 'ADMIN_RUNTIME'
                ? 'Admin Runtime Config'
                : status.source === 'ENVIRONMENT'
                ? 'Server Environment'
                : 'Unconfigured'}
            </strong>
          </span>
          {status.apiTokenMasked && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                Bearer Token:{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {status.apiTokenMasked}
                </span>
              </span>
            </>
          )}
          {status.balanceLabel && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#16A34A] dark:text-emerald-400 font-semibold">
                Balance: {status.balanceLabel}
              </span>
            </>
          )}
          {status.lastVerifyOk !== null && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                className={
                  status.lastVerifyOk
                    ? 'text-[#16A34A] dark:text-emerald-400 font-semibold'
                    : 'text-[#DC2626] dark:text-rose-400 font-semibold'
                }
              >
                {status.lastVerifyOk
                  ? 'API Verified'
                  : `Verify Failed: ${status.lastVerifyError}`}
              </span>
            </>
          )}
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
      <form onSubmit={handleSaveConfig} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="talksasa-token"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              TalkSasa API Bearer Token
            </label>
            <input
              id="talksasa-token"
              type="password"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              placeholder={
                status?.hasApiToken
                  ? `Saved: ${status.apiTokenMasked} (leave blank to keep)`
                  : 'e.g. 1234|TalkSasaBearerTokenKey'
              }
              className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="talksasa-sender-id"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              Approved Sender ID
            </label>
            <input
              id="talksasa-sender-id"
              type="text"
              maxLength={11}
              value={senderId}
              onChange={(e) => setSenderId(e.target.value)}
              placeholder="TALKSASA"
              required
              className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono uppercase text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="talksasa-base-url"
            className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
          >
            TalkSasa API v3 Base URL
          </label>
          <input
            id="talksasa-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://bulksms.talksasa.com/api/v3"
            required
            className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            {saving ? 'Saving...' : 'Save TalkSasa Settings'}
          </button>

          <button
            type="button"
            onClick={() => void handleVerifyConnection()}
            disabled={verifying || !status?.configured}
            className="px-3.5 py-2.5 bg-teal-500/15 hover:bg-teal-500/25 disabled:opacity-50 border border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{verifying ? 'Checking...' : 'Verify & Check Balance'}</span>
          </button>

          {status?.source === 'ADMIN_RUNTIME' && (
            <button
              type="button"
              onClick={() => void handleClearOverride()}
              className="px-3 py-2.5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Revert to Env</span>
            </button>
          )}
        </div>
      </form>

      {/* Live Test SMS Dispatcher */}
      <form
        onSubmit={handleSendTestSms}
        className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2.5"
      >
        <label
          htmlFor="talksasa-test-phone"
          className="font-semibold text-slate-700 dark:text-slate-300 block"
        >
          Send Verification Test SMS
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <PhoneInput
            id="talksasa-test-phone"
            label=""
            required
            compact
            showE164Preview={false}
            defaultCountryIso="KE"
            value={testPhone}
            onChange={(val) => setTestPhone(val)}
          />
          <input
            type="text"
            aria-label="Test SMS Message Body"
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            placeholder="Test SMS message"
            required
            className="roomee-glass-input sm:col-span-2 px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={testing || !status?.configured}
            className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Dispatching...' : 'Send Test SMS'}</span>
          </button>
        </div>
      </form>

      {/* Outbound SMS Delivery Log */}
      {status && status.recentDeliveries.length > 0 && (
        <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2">
          <h4 className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            Recent TalkSasa SMS Dispatches ({status.recentDeliveries.length})
          </h4>
          <div className="overflow-x-auto border border-slate-200/80 dark:border-white/10 rounded-xl bg-white/40 dark:bg-white/[0.02]">
            <table className="w-full min-w-[600px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Recipient</th>
                  <th className="py-2 px-3">Sender ID</th>
                  <th className="py-2 px-3">Message</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {status.recentDeliveries.slice(0, 10).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums">{item.maskedRecipient}</td>
                    <td className="py-2 px-3 font-mono">{item.senderId}</td>
                    <td className="py-2 px-3 truncate max-w-[200px]">{item.messagePreview}</td>
                    <td
                      className={`py-2 px-3 font-semibold ${
                        item.status === 'SENT'
                          ? 'text-[#16A34A] dark:text-emerald-400'
                          : 'text-[#DC2626] dark:text-rose-400'
                      }`}
                    >
                      {item.status === 'SENT'
                        ? `Sent${item.messageId ? ` (${item.messageId})` : ''}`
                        : item.error || 'Failed'}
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
