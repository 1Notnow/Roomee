import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  X,
  Phone,
  MessageCircle,
  Check,
  CheckCheck,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';
import { p2pMessagingClient } from '../../services/p2pMessagingClient.ts';
import { authClient } from '../../services/authClient.ts';
import type { ConversationThread, UserRoleType } from '../../types/messaging.ts';
import { buildWhatsAppUrl, launchWhatsAppUrl } from '../../utils/whatsappHelper.ts';
import { RiskSignalsEngine } from '../../data/riskSignalsDb.ts';

export interface ViewingP2PChatModalProps {
  peerUserId?: string;
  peerName: string;
  peerRole?: UserRoleType;
  peerRoleLabel?: string;
  peerAvatar?: string;
  peerPhone?: string;
  statusSubline?: string;
  propertyId?: string;
  propertyTitle: string;
  propertyAddress?: string;
  rentMonthly?: number;
  quickReplies?: string[];
  headerExtra?: React.ReactNode;
  enablePaymentSafetyBanner?: boolean;
  onReportPayment?: (snippet?: string) => void;
  onClose: () => void;
}

function isSameUser(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const norm = (v: string) =>
    v === 'usr_mohammed' ? 'user_mohammed' : v === 'ct_james' ? 'host_james' : v;
  const na = norm(a);
  const nb = norm(b);
  if (na === nb) return true;
  return (
    (na === 'user_mohammed' && nb === 'user_mohammed_tenant') ||
    (na === 'user_mohammed_tenant' && nb === 'user_mohammed')
  );
}

export const ViewingP2PChatModal: React.FC<ViewingP2PChatModalProps> = ({
  peerUserId,
  peerName,
  peerRole = 'host',
  peerRoleLabel = 'Verified Participant',
  peerAvatar,
  peerPhone,
  statusSubline,
  propertyId,
  propertyTitle,
  propertyAddress,
  rentMonthly,
  quickReplies = [],
  headerExtra,
  enablePaymentSafetyBanner = false,
  onReportPayment,
  onClose,
}) => {
  const [snap, setSnap] = useState(() => p2pMessagingClient.getSnapshot());
  const [threadId, setThreadId] = useState<string | null>(null);
  const [guestMessages, setGuestMessages] = useState<
    Array<{ id: string; senderName: string; text: string; time: string; isSelf: boolean }>
  >([]);
  const [inputVal, setInputVal] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const authUser = authClient.getStoredUser();
  const isAuthenticated = snap.isAuthenticated;
  const currentUserId = snap.currentUserId || authUser?.id || 'user_mohammed';

  useEffect(() => {
    const unsub = p2pMessagingClient.subscribe(() => {
      setSnap(p2pMessagingClient.getSnapshot());
    });

    if (authClient.getStoredToken()) {
      void p2pMessagingClient.refreshThreads();
      void p2pMessagingClient
        .openDirectThread({
          targetUserId: peerUserId,
          targetName: peerName,
          targetRole: peerRole,
          contextType: 'viewing',
          property: propertyTitle
            ? {
                id: propertyId || 'prop_viewing',
                title: propertyTitle,
                rentMonthly: rentMonthly || 0,
                priceFormatted: rentMonthly
                  ? `KSh ${rentMonthly.toLocaleString()}/month`
                  : 'Viewing Listing',
                address: propertyAddress || 'Nairobi',
                neighborhood: propertyAddress || 'Nairobi',
                image:
                  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
                bedrooms: 1,
                bathrooms: 1,
              }
            : undefined,
        })
        .then((thread) => {
          if (thread) {
            setThreadId(thread.id);
          }
        });
    }

    return () => unsub();
  }, [peerUserId, peerName, peerRole, propertyId, propertyTitle, propertyAddress, rentMonthly]);

  const activeThread: ConversationThread | null = useMemo(() => {
    if (!threadId) return snap.threads[0] || null;
    return snap.threads.find((t) => t.id === threadId) || null;
  }, [snap.threads, threadId]);

  const visibleMessages = useMemo(() => {
    if (!activeThread) return [];
    return activeThread.messages.filter(
      (m) => !(m.type === 'system' && m.isSafetyWarning && !m.id.startsWith('m_sys_rep_'))
    );
  }, [activeThread]);

  useEffect(() => {
    if (!isAuthenticated || !activeThread) return;
    if ((activeThread.unreadCount || 0) > 0) {
      void p2pMessagingClient.markThreadRead(activeThread.id);
    }
  }, [isAuthenticated, activeThread?.id, activeThread?.unreadCount]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length, guestMessages.length]);

  const otherPeer = useMemo(() => {
    if (!activeThread) return null;
    return (
      activeThread.participants.find((p) => !isSameUser(p.id, currentUserId)) ||
      activeThread.participants[1] ||
      activeThread.participants[0] ||
      null
    );
  }, [activeThread, currentUserId]);

  const resolvedPeerPhone = useMemo(() => {
    if (otherPeer && activeThread?.peerWhatsAppTargets?.[otherPeer.id]) {
      return activeThread.peerWhatsAppTargets[otherPeer.id] || peerPhone;
    }
    const dirMatch = otherPeer
      ? snap.directory.find((d) => isSameUser(d.id, otherPeer.id))
      : undefined;
    return dirMatch?.whatsappDigits || peerPhone;
  }, [activeThread, otherPeer, snap.directory, peerPhone]);

  const launchWhatsApp = (messageText?: string) => {
    const url = buildWhatsAppUrl({
      phone: resolvedPeerPhone,
      recipientName: otherPeer?.name || peerName,
      propertyTitle,
      propertyLocation: propertyAddress,
      messageText,
    });
    launchWhatsAppUrl(url);
  };

  const handleSend = async (customText?: string) => {
    const trimmed = (customText ?? inputVal).trim();
    if (!trimmed) return;
    setErrorMsg(null);

    if (isAuthenticated && activeThread) {
      setIsSending(true);
      try {
        await p2pMessagingClient.sendMessage(activeThread.id, {
          text: trimmed,
          type: 'text',
        });
        if (!customText) setInputVal('');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Failed to send peer message.');
      } finally {
        setIsSending(false);
      }
      return;
    }

    // Unauthenticated guest mode: record local message cleanly (no simulated peer replies)
    setGuestMessages((prev) => [
      ...prev,
      {
        id: `local_${Date.now()}`,
        senderName: authUser?.fullName || 'You',
        text: trimmed,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSelf: true,
      },
    ]);
    if (!customText) setInputVal('');
  };

  const displayName = otherPeer?.name || peerName;
  const displayAvatar =
    otherPeer?.avatar ||
    peerAvatar ||
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80';
  const headerSubline = statusSubline
    ? `${peerRoleLabel} · ${statusSubline}`
    : `${peerRoleLabel} · ${propertyTitle}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#172033] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[90dvh] sm:h-[620px] max-h-[92dvh] border border-slate-200 dark:border-slate-700 animate-slide-up sm:animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Responsive Header (WhatsApp action placed at top only) */}
        <div className="px-3 py-3 sm:px-4 sm:py-3.5 bg-gradient-to-r from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between gap-2 shadow-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="relative shrink-0">
              <img
                src={displayAvatar}
                alt={displayName}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-emerald-400"
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full ring-2 ring-[#0B1220]" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-bold text-white truncate leading-tight">
                {displayName}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5">
                {headerSubline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => launchWhatsApp(inputVal.trim() || undefined)}
              className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] active:scale-[0.98] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer shadow-xs"
              title={`Open WhatsApp with ${displayName}`}
              aria-label={`Open WhatsApp chat with ${displayName}`}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </button>

            {resolvedPeerPhone && (
              <a
                href={`tel:${resolvedPeerPhone.startsWith('+') ? resolvedPeerPhone : `+${resolvedPeerPhone}`}`}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-300 flex items-center justify-center shrink-0 transition-colors"
                title={`Call ${displayName}`}
                aria-label={`Call ${displayName}`}
              >
                <Phone className="w-4 h-4" />
              </a>
            )}

            {headerExtra}

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean Messages Stream (no disclaimer banners above chats) */}
        <div className="flex-1 min-h-0 px-3.5 py-4 sm:px-4 overflow-y-auto space-y-3 bg-slate-50 dark:bg-[#0B1220]">
          {isAuthenticated && activeThread ? (
            visibleMessages.length > 0 ? (
              visibleMessages.map((m) => {
                if (m.type === 'system') {
                  return (
                    <div key={m.id} className="flex justify-center">
                      <div className="max-w-sm px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 text-center">
                        {m.text}
                      </div>
                    </div>
                  );
                }

                const isSelf = isSameUser(m.senderId, currentUserId);
                const detection =
                  enablePaymentSafetyBanner && !isSelf
                    ? RiskSignalsEngine.detectSuspiciousPaymentPatterns(m.text)
                    : { isSuspicious: false, detectedKeywords: [] };

                if (m.type === 'property_card' && m.propertyCard) {
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'} space-y-1`}
                    >
                      {!isSelf && (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                          {m.senderName}
                        </span>
                      )}
                      <div className="max-w-[82%] sm:max-w-xs bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
                        {m.propertyCard.image && (
                          <img
                            src={m.propertyCard.image}
                            alt={m.propertyCard.title}
                            className="w-full h-28 object-cover"
                          />
                        )}
                        <div className="p-2.5 space-y-0.5">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {m.propertyCard.title}
                          </p>
                          <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                            {m.propertyCard.priceFormatted}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {m.propertyCard.address}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-400 px-1 font-mono">
                        <span>{m.timeFormatted}</span>
                        {isSelf &&
                          (m.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                          ) : m.status === 'delivered' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-slate-400" />
                          ))}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'} space-y-1`}
                  >
                    {!isSelf && (
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1">
                        {m.senderName}
                      </span>
                    )}
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] px-3.5 py-2.5 rounded-2xl text-[13px] sm:text-sm leading-relaxed break-words ${
                        isSelf
                          ? 'bg-[#0F766E] text-white rounded-br-xs shadow-xs'
                          : detection.isSuspicious
                          ? 'bg-amber-50 text-slate-900 border-2 border-amber-400 rounded-bl-xs'
                          : 'bg-white dark:bg-[#172033] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-xs shadow-xs'
                      }`}
                    >
                      <p>{m.text}</p>
                    </div>

                    {detection.isSuspicious && onReportPayment && (
                      <div className="max-w-[90%] p-2.5 bg-amber-100 rounded-2xl border border-amber-300 text-xs text-amber-950 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>Possible off-platform payment mention detected.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onReportPayment(m.text)}
                          className="px-2.5 py-1.5 bg-amber-900 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Report</span>
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1 text-[11px] text-slate-400 px-1 font-mono">
                      <span>{m.timeFormatted}</span>
                      {isSelf &&
                        (m.status === 'read' ? (
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                        ) : m.status === 'delivered' ? (
                          <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-slate-400" />
                        ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-full flex items-center justify-center px-6 text-center">
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Start your conversation with {displayName} below, or tap WhatsApp at the top.
                </p>
              </div>
            )
          ) : guestMessages.length > 0 ? (
            guestMessages.map((gm) => (
              <div
                key={gm.id}
                className={`flex flex-col ${gm.isSelf ? 'items-end' : 'items-start'} space-y-1`}
              >
                <div className="max-w-[85%] sm:max-w-[78%] px-3.5 py-2.5 rounded-2xl text-[13px] sm:text-sm leading-relaxed break-words bg-[#0F766E] text-white rounded-br-xs shadow-xs">
                  <p>{gm.text}</p>
                </div>
                <span className="text-[11px] text-slate-400 px-1 font-mono">{gm.time}</span>
              </div>
            ))
          ) : (
            <div className="h-full flex items-center justify-center px-6 text-center">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Send a message to {displayName} below, or tap WhatsApp at the top.
              </p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Wrapped Quick Replies (never sliced mid-word on narrow screens) */}
        {quickReplies.length > 0 && (
          <div className="px-3.5 py-2 bg-white dark:bg-[#172033] border-t border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {quickReplies.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void handleSend(chip)}
                  className="px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="px-3.5 py-2 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 text-xs flex items-center justify-between gap-2 shrink-0">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="p-1 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Responsive Touch-Friendly Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white dark:bg-[#172033] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder={`Message ${displayName}...`}
            className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-xl text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={!inputVal.trim() || isSending}
            className="w-11 h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer shadow-xs"
            title="Send message"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
