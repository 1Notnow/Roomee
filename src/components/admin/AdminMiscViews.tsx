import React, { useState } from 'react';
import {
  Store,
  Award,
  Bell,
  BarChart3,
  FileCode,
  LifeBuoy,
  History,
  Settings,
  Send,
  Check,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  Users,
  ShieldCheck,
  Eye,
  KeyRound,
  Lock,
  Unlock,
  Radio
} from 'lucide-react';
import { AdminSmtpPanel } from './AdminSmtpPanel.tsx';
import { AdminTalksasaSmsPanel } from './AdminTalksasaSmsPanel.tsx';
import { AdminSmsManagerPanel } from './AdminSmsManagerPanel.tsx';
import { AdminRentRemindersPanel } from './AdminRentRemindersPanel.tsx';
import { SettingsActivityLogPanel } from './settings/SettingsActivityLogPanel.tsx';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { notificationService } from '../../services/notificationService.ts';
import {
  AdminControlCenterStore,
  AdminSubscription,
  AdminSupportTicket,
  AdminAuditLog,
  AdminCmsNotice,
  AdminSystemSettings
} from '../../data/adminControlCenterDb.ts';

interface MiscProps {
  onToast: (msg: string) => void;
  adminUser?: AuthSessionUser | null;
}

// ============================================================================
// 1. MARKETPLACE HEALTH VIEW
// ============================================================================
export const AdminMarketplaceView: React.FC<MiscProps> = ({ onToast }) => {
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="roomee-glass-panel p-5 rounded-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Roomee Marketplace Conversion Funnel
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Live funnel from search discovery to verified physical lease handover.
            </p>
          </div>
          <span className="text-xs font-bold text-[#16A34A] dark:text-emerald-400 bg-[#16A34A]/10 dark:bg-[#16A34A]/20 px-3 py-1 rounded-full tabular-nums border border-[#16A34A]/20">
            18.2% Search-to-Tour Ratio
          </span>
        </div>

        {/* Funnel Steps */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { step: '1. Discovery Searches', count: '14,280', delta: '+22% wk' },
            { step: '2. View Now Clicks', count: '2,610', delta: '18.2% conv' },
            { step: '3. Host Dispatches', count: '1,940', delta: '74.3% matched' },
            { step: '4. Completed Tours', count: '1,862', delta: '96% verified' },
            { step: '5. Holding Deposits', count: '318', delta: '17.1% tour-to-lease' },
          ].map((f, i) => (
            <div key={i} className="p-3.5 roomee-glass-card rounded-2xl">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-[#94A3B8] block">{f.step}</span>
              <div className="text-lg font-bold text-slate-900 dark:text-[#F8FAFC] mt-1 tabular-nums">{f.count}</div>
              <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold tabular-nums">{f.delta}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Neighborhood Heatmap & Median Rents */}
      <div className="roomee-glass-panel p-5 rounded-3xl space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          Nairobi Metro Neighborhood Demand &amp; Median Rents
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { area: 'Westlands & Mpaka Rd', medianRent: 'KSh 45,000', demand: 'VERY HIGH', activeListings: 42, avgETA: '3.2m' },
            { area: 'Kilimani & Yaya Centre', medianRent: 'KSh 42,000', demand: 'HIGH', activeListings: 38, avgETA: '4.1m' },
            { area: 'Parklands & 4th Parklands', medianRent: 'KSh 35,000', demand: 'STEADY', activeListings: 29, avgETA: '2.8m' },
            { area: 'Kileleshwa (Oloitokitok)', medianRent: 'KSh 50,000', demand: 'HIGH', activeListings: 24, avgETA: '4.5m' },
            { area: 'Lavington & Valley Arcade', medianRent: 'KSh 65,000', demand: 'STEADY', activeListings: 18, avgETA: '5.2m' },
            { area: 'Downtown Arts Corridor', medianRent: 'KSh 22,000', demand: 'SURGE', activeListings: 16, avgETA: '2.1m' },
          ].map((n, idx) => (
            <div key={idx} className="p-3.5 roomee-glass-card rounded-2xl text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-[#F8FAFC] truncate">{n.area}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300 font-bold shrink-0">
                  {n.demand}
                </span>
              </div>
              <div className="text-slate-600 dark:text-slate-300 text-[11px] tabular-nums">
                Median: <strong>{n.medianRent}</strong> · {n.activeListings} units
              </div>
              <span className="text-[10px] text-slate-400 dark:text-[#94A3B8] block tabular-nums">Avg Host Response: {n.avgETA}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. SUBSCRIPTIONS VIEW
// ============================================================================
export const AdminSubscriptionsView: React.FC<MiscProps> = ({ onToast }) => {
  const subscriptions = AdminControlCenterStore.getSubscriptions();

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Monthly Recurring Revenue</span>
          <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-1 tabular-nums">
            KSh {subscriptions.reduce((acc, s) => acc + s.monthlyFee, 0).toLocaleString()}
          </div>
          <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold">+18% this month</span>
        </div>
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Active Subscribers</span>
          <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-1 tabular-nums">
            {subscriptions.filter((s) => s.status === 'ACTIVE').length} Enterprises
          </div>
          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">Agencies &amp; Large Landlords</span>
        </div>
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Churn Rate</span>
          <div className="text-xl font-bold text-[#16A34A] dark:text-emerald-400 mt-1 tabular-nums">
            0.8%
          </div>
          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">Industry benchmark: 3.5%</span>
        </div>
      </div>

      {/* Subscribers Table */}
      <div className="roomee-glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                <th className="py-3 px-4">Subscriber</th>
                <th className="py-3 px-4">Plan Tier</th>
                <th className="py-3 px-4">Monthly Fee</th>
                <th className="py-3 px-4">Listings Allowance</th>
                <th className="py-3 px-4">Renewal</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-200 tabular-nums">
              {subscriptions.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#0F766E]/5 dark:hover:bg-white/5 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-[#F8FAFC]">{sub.subscriberName}</td>
                  <td className="py-3.5 px-4 text-[11px] font-medium">{sub.type}</td>
                  <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-[#F8FAFC]">
                    KSh {sub.monthlyFee.toLocaleString()}/mo
                  </td>
                  <td className="py-3.5 px-4">{sub.listingsIncluded} units</td>
                  <td className="py-3.5 px-4 text-slate-500 dark:text-[#94A3B8]">{sub.renewalDate}</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-400">
                      {sub.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. NOTIFICATIONS BROADCAST VIEW
// ============================================================================
export const AdminNotificationsView: React.FC<MiscProps> = ({ onToast }) => {
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'HUNTERS' | 'HOSTS' | 'LANDLORDS'>('ALL');
  const [channel, setChannel] = useState<'PUSH_AND_SMS' | 'PUSH_ONLY' | 'SMS_ONLY'>('PUSH_AND_SMS');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage) return;

    setSending(true);
    setBroadcastFeedback(null);

    try {
      let smsSummaryText = '';
      if (channel === 'PUSH_AND_SMS' || channel === 'SMS_ONLY') {
        const res = await authClient.authFetch('/api/admin/sms-manager/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetAudience,
            message: cleanMessage,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setBroadcastFeedback(data?.error || 'Could not dispatch TalkSasa SMS broadcast.');
          setSending(false);
          return;
        }
        smsSummaryText = data?.message || `SMS broadcast processed for ${targetAudience}.`;
      }

      if (channel === 'PUSH_AND_SMS' || channel === 'PUSH_ONLY') {
        notificationService.addRoomeeNotification({
          category: 'account',
          categoryEmoji: '📣',
          categoryLabel: `BROADCAST · ${targetAudience}`,
          title: 'Roomee Operations Broadcast',
          message: cleanMessage,
          channels: {
            in_app: true,
            push: true,
            email: false,
            sms: false,
          },
          actionLabel: 'ACKNOWLEDGE',
        });
      }

      const finalMsg =
        smsSummaryText || `Push notification broadcast transmitted to ${targetAudience}.`;
      setBroadcastFeedback(finalMsg);
      onToast(finalMsg);
      setMessage('');
      setRefreshSignal((prev) => prev + 1);
    } catch {
      setBroadcastFeedback('Network error transmitting broadcast.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl animate-fade-in">
      <div className="roomee-glass-panel p-5 rounded-3xl space-y-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            System Push &amp; SMS Broadcast Dispatcher
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Send real-time alerts to mobile hunters, roaming hosts, or building landlords via TalkSasa SMS and Push channels.
          </p>
        </div>

        {broadcastFeedback && (
          <div
            role="status"
            className="p-3 rounded-xl border border-[#14B8A6]/30 bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-xs text-[#0F766E] dark:text-[#14B8A6] font-medium"
          >
            {broadcastFeedback}
          </div>
        )}

        <form onSubmit={handleSendBroadcast} className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
              Target Audience
            </label>
            <div className="flex flex-wrap gap-2">
              {(['ALL', 'HUNTERS', 'HOSTS', 'LANDLORDS'] as const).map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setTargetAudience(aud)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    targetAudience === aud
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-[#0F766E]/40'
                  }`}
                >
                  {aud}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
              Channel
            </label>
            <div className="flex flex-wrap gap-2">
              {(['PUSH_AND_SMS', 'PUSH_ONLY', 'SMS_ONLY'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    channel === ch
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-[#0F766E]/40'
                  }`}
                >
                  {ch.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">
              Message Content
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Enter operational notice, viewing alert, or billing announcement..."
              className="w-full p-3 text-xs roomee-glass-input"
              required
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="w-full py-2.5 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Transmitting...' : 'Transmit System Broadcast'}</span>
          </button>
        </form>
      </div>

      <AdminRentRemindersPanel onToast={onToast} />

      <AdminSmsManagerPanel onToast={onToast} refreshSignal={refreshSignal} />
    </div>
  );
};

// ============================================================================
// 4. ANALYTICS VIEW
// ============================================================================
export const AdminAnalyticsView: React.FC<MiscProps> = () => {
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Viewing Fulfillment SLA</span>
          <div className="text-xl font-bold text-[#16A34A] dark:text-emerald-400 mt-1 tabular-nums">98.4%</div>
          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">Tours attended within 15 min</span>
        </div>
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Avg Rating Across Tours</span>
          <div className="text-xl font-bold text-[#F59E0B] mt-1 tabular-nums">★ 4.84 / 5.0</div>
          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">1,240 verified reviews</span>
        </div>
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Safety Incident Rate</span>
          <div className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] mt-1 tabular-nums">0.12%</div>
          <span className="text-[10px] text-[#16A34A] dark:text-emerald-400 font-semibold">Zero critical escalations</span>
        </div>
        <div className="p-4 roomee-glass-card rounded-2xl">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] uppercase">Platform Take Rate</span>
          <div className="text-xl font-bold text-[#0F766E] dark:text-[#14B8A6] mt-1 tabular-nums">5.0%</div>
          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">KSh 300 tour booking fee</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. CMS VIEW
// ============================================================================
export const AdminCmsView: React.FC<MiscProps> = ({ onToast }) => {
  const notices = AdminControlCenterStore.getCmsNotices();

  const handleToggle = (id: string) => {
    AdminControlCenterStore.toggleCmsNotice(id);
    onToast(`Toggled visibility for notice ${id}`);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
        <span className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          Content &amp; In-App Trust Guidelines Notices
        </span>
        <span className="font-semibold tabular-nums">{notices.length} Active Modules</span>
      </div>

      <div className="space-y-3">
        {notices.map((n) => (
          <div
            key={n.id}
            className="p-4 roomee-glass-card rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">{n.id}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-bold">
                  Audience: {n.audience}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F59E0B]/15 text-amber-800 dark:text-amber-300 border border-[#F59E0B]/25 font-bold">
                  {n.priority}
                </span>
              </div>
              <h4 className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs">{n.title}</h4>
              <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] max-w-2xl">{n.content}</p>
            </div>

            <button
              onClick={() => handleToggle(n.id)}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors cursor-pointer shrink-0 ${
                n.isActive
                  ? 'bg-[#16A34A] text-white'
                  : 'roomee-glass-card text-slate-500 dark:text-[#94A3B8]'
              }`}
            >
              {n.isActive ? 'Published (Live)' : 'Draft (Hidden)'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 6. SUPPORT VIEW
// ============================================================================
export const AdminSupportView: React.FC<MiscProps> = ({ onToast }) => {
  const tickets = AdminControlCenterStore.getSupportTickets();
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(tickets[0]?.id || null);
  const [replyText, setReplyText] = useState('');

  const activeTicket = tickets.find((t) => t.id === selectedTicketId);

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicketId) return;
    AdminControlCenterStore.replySupportTicket(selectedTicketId, replyText);
    onToast(`Replied to ticket ${selectedTicketId} and marked RESOLVED.`);
    setReplyText('');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
      {/* Ticket List */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] block">
          Support Inquiries ({tickets.length})
        </span>
        {tickets.map((t) => (
          <div
            key={t.id}
            onClick={() => setSelectedTicketId(t.id)}
            className={`p-3.5 rounded-2xl border text-xs cursor-pointer transition-all ${
              selectedTicketId === t.id
                ? 'bg-[#0F766E] text-white border-[#14B8A6]/40 shadow-md'
                : 'roomee-glass-card-hover text-slate-800 dark:text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold">{t.id}</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${selectedTicketId === t.id ? 'bg-white/15 text-amber-200' : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'}`}>
                {t.priority}
              </span>
            </div>
            <div className="font-semibold truncate mt-1">{t.subject}</div>
            <div className={`text-[10px] mt-0.5 tabular-nums ${selectedTicketId === t.id ? 'text-teal-100' : 'text-slate-500 dark:text-[#94A3B8]'}`}>
              {t.userName} ({t.userRole}) · {t.lastReply}
            </div>
          </div>
        ))}
      </div>

      {/* Ticket Details & Chat */}
      <div className="md:col-span-2 roomee-glass-panel rounded-3xl p-4 sm:p-5 flex flex-col justify-between min-h-[380px]">
        {activeTicket ? (
          <div className="space-y-4 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/10">
              <div>
                <span className="font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">{activeTicket.id}</span>
                <h4 className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs mt-0.5">{activeTicket.subject}</h4>
                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  From: {activeTicket.userName} ({activeTicket.userRole})
                </span>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-400">
                {activeTicket.status}
              </span>
            </div>

            {/* Message Thread */}
            <div className="space-y-2.5 max-h-60 overflow-y-auto no-scrollbar py-2">
              {activeTicket.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl text-xs max-w-md ${
                    m.sender.includes('Alex') || m.sender.includes('Ops')
                      ? 'bg-[#0F766E] text-white ml-auto'
                      : 'roomee-glass-card text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] opacity-80 mb-1 tabular-nums">
                    <span>{m.sender}</span>
                    <span>{m.time}</span>
                  </div>
                  <div>{m.text}</div>
                </div>
              ))}
            </div>

            {/* Composer */}
            <form onSubmit={handleSendReply} className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type response to user..."
                className="flex-1 px-3 py-2 text-xs roomee-glass-input"
                required
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Send
              </button>
            </form>
          </div>
        ) : (
          <div className="text-center text-slate-400 dark:text-[#94A3B8] py-12">Select a ticket to view thread</div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 7. AUDIT LOGS VIEW (Configuration Activity + Operations Audit Ledger)
// ============================================================================
export const AdminAuditLogsView: React.FC<MiscProps> = ({ onToast, adminUser }) => {
  const logs = AdminControlCenterStore.getAuditLogs();
  const isSuperAdmin = !adminUser?.role || adminUser.role === 'SUPER_ADMIN';
  const [auditTab, setAuditTab] = useState<'config_activity' | 'operations_ledger'>(() =>
    isSuperAdmin ? 'config_activity' : 'operations_ledger'
  );

  return (
    <div className="space-y-4 max-w-6xl animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Audit Log Sections"
          className="inline-flex items-center p-1 rounded-2xl roomee-glass-panel overflow-x-auto no-scrollbar max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={auditTab === 'config_activity'}
            onClick={() => setAuditTab('config_activity')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              auditTab === 'config_activity'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Critical Settings Activity
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={auditTab === 'operations_ledger'}
            onClick={() => setAuditTab('operations_ledger')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              auditTab === 'operations_ledger'
                ? 'bg-[#0F766E] text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Operations Audit Trail
          </button>
        </div>

        <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
          Super Admin Security &amp; Configuration Ledger
        </span>
      </div>

      {auditTab === 'config_activity' ? (
        <SettingsActivityLogPanel onToast={onToast} />
      ) : (
        <div className="roomee-glass-panel rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-900/5 dark:bg-white/5 border-b border-slate-200/70 dark:border-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  <th className="py-3 px-4">Log ID</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Admin Operator</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Target Entity</th>
                  <th className="py-3 px-4">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-slate-700 dark:text-slate-300 tabular-nums">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#0F766E]/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">{log.id}</td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-100">{log.adminName}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-900/5 dark:bg-white/10 text-slate-800 dark:text-slate-200 font-mono text-[10px] font-bold">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-[11px]">{log.target}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-[10px] font-bold ${
                          log.outcome === 'SUCCESS'
                            ? 'text-[#16A34A] dark:text-emerald-400'
                            : 'text-[#F59E0B] dark:text-amber-400'
                        }`}
                      >
                        {log.outcome}
                      </span>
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

// ============================================================================
// 8. SYSTEM SETTINGS VIEW
// ============================================================================
export const AdminSystemSettingsView: React.FC<MiscProps> = ({ onToast }) => {
  const [settings, setSettings] = useState<AdminSystemSettings>(() =>
    AdminControlCenterStore.getSettings()
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    AdminControlCenterStore.updateSettings(settings);
    onToast('Platform operational settings saved successfully.');
  };

  return (
    <div className="space-y-5 max-w-3xl animate-fade-in">
      <AdminSmtpPanel onToast={onToast} />
      <AdminTalksasaSmsPanel onToast={onToast} />

      <form onSubmit={handleSave} className="roomee-glass-panel p-5 rounded-3xl space-y-4 text-xs">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Core Platform Operating Parameters
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Configures viewing fees, holding deposit grace period, and auto-dispatch radius.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">Instant Viewing Fee (KSh)</label>
            <input
              type="number"
              value={settings.instantViewingFee}
              onChange={(e) => setSettings({ ...settings, instantViewingFee: Number(e.target.value) })}
              className="w-full p-2.5 roomee-glass-input tabular-nums font-bold"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">Holding Deposit Default (KSh)</label>
            <input
              type="number"
              value={settings.holdingDepositDefault}
              onChange={(e) => setSettings({ ...settings, holdingDepositDefault: Number(e.target.value) })}
              className="w-full p-2.5 roomee-glass-input tabular-nums font-bold"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">Inspection Grace (Hours)</label>
            <input
              type="number"
              value={settings.reservationGraceHours}
              onChange={(e) => setSettings({ ...settings, reservationGraceHours: Number(e.target.value) })}
              className="w-full p-2.5 roomee-glass-input tabular-nums font-bold"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1.5">Host Dispatch Radius (km)</label>
            <input
              type="number"
              step="0.5"
              value={settings.hostDispatchRadiusKm}
              onChange={(e) => setSettings({ ...settings, hostDispatchRadiusKm: Number(e.target.value) })}
              className="w-full p-2.5 roomee-glass-input tabular-nums font-bold"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-3">
          <div>
            <span className="font-bold text-slate-800 dark:text-[#F8FAFC] block">Master Smart Lock Bypass Standby</span>
            <span className="text-[10px] text-slate-500 dark:text-[#94A3B8]">Allows emergency gate pings during caretaker phone downtime.</span>
          </div>
          <button
            type="button"
            onClick={() => setSettings({ ...settings, emergencySmartLockBypass: !settings.emergencySmartLockBypass })}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
              settings.emergencySmartLockBypass
                ? 'bg-[#DC2626] text-white'
                : 'roomee-glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {settings.emergencySmartLockBypass ? 'ENABLED' : 'DISABLED'}
          </button>
        </div>

        <button
          type="submit"
          className="w-full py-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold rounded-xl transition-colors cursor-pointer shadow-sm"
        >
          Save Configuration
        </button>
      </form>
    </div>
  );
};
