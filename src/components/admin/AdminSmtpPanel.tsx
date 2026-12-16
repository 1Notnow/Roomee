import React, { useCallback, useEffect, useState } from 'react';
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  Send,
  RefreshCw,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';

interface SmtpDeliveryRecord {
  id: string;
  timestamp: string;
  maskedRecipient: string;
  subject: string;
  category: string;
  transport: string;
  status: 'SENT' | 'FAILED';
  messageId?: string;
  error?: string;
}

interface SmtpPublicStatus {
  configured: boolean;
  transportType: 'SMTP' | 'RESEND' | 'NONE';
  source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  host: string;
  port: number;
  secure: boolean;
  userMasked: string;
  from: string;
  hasPassword: boolean;
  verifiedAt: string | null;
  lastVerifyOk: boolean | null;
  lastVerifyError: string | null;
  recentDeliveries: SmtpDeliveryRecord[];
}

interface AdminSmtpPanelProps {
  onToast: (msg: string) => void;
  onConfigChanged?: () => void;
}

export const AdminSmtpPanel: React.FC<AdminSmtpPanelProps> = ({ onToast, onConfigChanged }) => {
  const [status, setStatus] = useState<SmtpPublicStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testing, setTesting] = useState(false);

  const [host, setHost] = useState('');
  const [port, setPort] = useState<number>(587);
  const [secure, setSecure] = useState<boolean>(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [from, setFrom] = useState('Roomee Notifications <no-reply@roomee.co.ke>');
  const [testEmail, setTestEmail] = useState(
    () => authClient.getStoredUser()?.email || 'admin@roomee.co.ke'
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const syncFormFromStatus = useCallback((smtp: SmtpPublicStatus) => {
    setStatus(smtp);
    setHost(smtp.host || '');
    setPort(smtp.port || 587);
    setSecure(Boolean(smtp.secure));
    setFrom(smtp.from || 'Roomee Notifications <no-reply@roomee.co.ke>');
    setUser('');
    setPass('');
  }, []);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authClient.authFetch('/api/admin/smtp/status');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.smtp) {
        syncFormFromStatus(data.smtp);
      } else {
        setFeedback({
          type: 'error',
          message: data?.error || 'Sign in as Finance or Super Admin to view SMTP settings.',
        });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Unable to reach SMTP configuration endpoint.' });
    } finally {
      setLoading(false);
    }
  }, [syncFormFromStatus]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        host: host.trim(),
        port: Number(port),
        secure,
        from: from.trim(),
      };
      if (user.trim()) payload.user = user.trim();
      if (pass.trim()) payload.pass = pass.trim();

      const res = await authClient.authFetch('/api/admin/smtp/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setFeedback({ type: 'error', message: data?.error || 'Could not save SMTP settings.' });
        return;
      }
      syncFormFromStatus(data.smtp);
      setFeedback({ type: 'success', message: data.message || 'SMTP configuration saved.' });
      onToast('SMTP outbound configuration saved.');
      onConfigChanged?.();
    } catch {
      setFeedback({ type: 'error', message: 'Network error saving SMTP configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyConnection = async () => {
    setFeedback(null);
    setVerifying(true);
    try {
      const res = await authClient.authFetch('/api/admin/smtp/verify', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (data?.smtp) setStatus(data.smtp);
      if (res.ok && data?.verified) {
        setFeedback({
          type: 'success',
          message: `SMTP handshake succeeded via ${data.transportType}.`,
        });
        onToast('SMTP server connection verified.');
      } else {
        setFeedback({
          type: 'error',
          message: data?.error || 'SMTP connection verification failed.',
        });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Failed to reach SMTP verify endpoint.' });
    } finally {
      setVerifying(false);
    }
  };

  const handleClearOverride = async () => {
    setFeedback(null);
    try {
      const res = await authClient.authFetch('/api/admin/smtp/config', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.smtp) {
        syncFormFromStatus(data.smtp);
        setFeedback({
          type: 'success',
          message: data.message || 'Reverted to environment SMTP variables.',
        });
        onConfigChanged?.();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Could not revert SMTP configuration.' });
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setTesting(true);
    try {
      const res = await authClient.authFetch('/api/admin/smtp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toEmail: testEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.smtp) setStatus(data.smtp);
      if (!res.ok || !data?.success) {
        setFeedback({
          type: 'error',
          message: data?.error || 'Test email delivery failed.',
        });
        return;
      }
      setFeedback({
        type: 'success',
        message: `${data.message}${data.messageId ? ` (ID: ${data.messageId})` : ''}`,
      });
      onToast(`Test email sent to ${testEmail.trim()}.`);
    } catch {
      setFeedback({ type: 'error', message: 'Unable to send test email.' });
    } finally {
      setTesting(false);
    }
  };

  const transportLabel =
    status?.transportType === 'SMTP'
      ? `SMTP (${status.host}:${status.port})`
      : status?.transportType === 'RESEND'
      ? 'Resend Official SDK'
      : 'Not Configured';

  return (
    <div className="roomee-glass-panel p-5 rounded-2xl space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              SMTP Outbound Mail Transport
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Delivers password reset links, tenant notices, and security alerts. Credentials stay on the server.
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
            Transport: <strong className="text-slate-900 dark:text-slate-100">{transportLabel}</strong>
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
          {status.userMasked && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span>
                Account:{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {status.userMasked}
                </span>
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
                {status.lastVerifyOk ? 'Handshake Verified' : `Verify Failed: ${status.lastVerifyError}`}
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
              htmlFor="smtp-host"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              SMTP Host
            </label>
            <input
              id="smtp-host"
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="e.g. smtp.gmail.com or smtp.sendgrid.net"
              required
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="smtp-port"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              Port
            </label>
            <input
              id="smtp-port"
              type="number"
              min={1}
              max={65535}
              value={port}
              onChange={(e) => {
                const nextPort = Number(e.target.value) || 587;
                setPort(nextPort);
                if (nextPort === 465) setSecure(true);
                else if (nextPort === 587) setSecure(false);
              }}
              required
              className="roomee-glass-input w-full px-3 py-2 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Port Quick Presets + TLS Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '587 STARTTLS', port: 587, secure: false },
              { label: '465 SSL/TLS', port: 465, secure: true },
              { label: '2525 Relay', port: 2525, secure: false },
            ].map((preset) => (
              <button
                key={preset.port}
                type="button"
                onClick={() => {
                  setPort(preset.port);
                  setSecure(preset.secure);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                  port === preset.port && secure === preset.secure
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white/60 dark:bg-white/5 hover:bg-white/90 dark:hover:bg-white/10 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={secure}
              onChange={(e) => setSecure(e.target.checked)}
              className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
            />
            <span>Direct SSL/TLS (port 465)</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="smtp-user"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              SMTP Username
            </label>
            <input
              id="smtp-user"
              type="text"
              value={user}
              onChange={(e) => setUser(e.target.value)}
              placeholder={
                status?.userMasked
                  ? `Saved: ${status.userMasked} (leave blank to keep)`
                  : 'e.g. apikey or user@domain.com'
              }
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="smtp-pass"
              className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
            >
              SMTP Password / App Key
            </label>
            <input
              id="smtp-pass"
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder={
                status?.hasPassword
                  ? '•••••••• Saved on server (leave blank to keep)'
                  : 'Enter SMTP password or API token'
              }
              className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="smtp-from"
            className="font-semibold text-slate-700 dark:text-slate-300 block mb-1"
          >
            Default Sender (From) Address
          </label>
          <input
            id="smtp-from"
            type="text"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            placeholder="Roomee Notifications <no-reply@roomee.co.ke>"
            required
            className="roomee-glass-input w-full px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            {saving ? 'Saving...' : 'Save SMTP Settings'}
          </button>

          <button
            type="button"
            onClick={handleVerifyConnection}
            disabled={verifying || !status?.configured}
            className="px-3.5 py-2.5 bg-teal-500/15 hover:bg-teal-500/25 disabled:opacity-50 border border-teal-500/30 text-[#0F766E] dark:text-[#14B8A6] font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{verifying ? 'Verifying...' : 'Verify Connection'}</span>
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

      {/* Live Test Email Dispatcher */}
      <form
        onSubmit={handleSendTestEmail}
        className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2"
      >
        <label
          htmlFor="smtp-test-recipient"
          className="font-semibold text-slate-700 dark:text-slate-300 block"
        >
          Send Verification Test Email
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="smtp-test-recipient"
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="recipient@domain.com"
            required
            className="roomee-glass-input flex-1 px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={testing || !status?.configured}
            className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Sending...' : 'Send Test Email'}</span>
          </button>
        </div>
      </form>

      {/* Outbound Delivery Log */}
      {status && status.recentDeliveries.length > 0 && (
        <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 space-y-2">
          <h4 className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
            Recent Outbound Deliveries ({status.recentDeliveries.length})
          </h4>
          <div className="overflow-x-auto border border-slate-200/80 dark:border-white/10 rounded-xl bg-white/40 dark:bg-white/[0.02]">
            <table className="w-full min-w-[600px] text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-white/[0.04] border-b border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Recipient</th>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Transport</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300">
                {status.recentDeliveries.slice(0, 10).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-3 font-mono">{item.maskedRecipient}</td>
                    <td className="py-2 px-3 truncate max-w-[180px]">{item.subject}</td>
                    <td className="py-2 px-3 font-mono">{item.transport}</td>
                    <td
                      className={`py-2 px-3 font-semibold ${
                        item.status === 'SENT'
                          ? 'text-[#16A34A] dark:text-emerald-400'
                          : 'text-[#DC2626] dark:text-rose-400'
                      }`}
                    >
                      {item.status === 'SENT' ? 'Delivered' : item.error || 'Failed'}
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
