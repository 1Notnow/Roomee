import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  MessageCircle,
  Send,
  Check,
  CheckCheck,
  Phone,
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Ban,
  Flag,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Calendar,
  Home as HomeIcon,
  Lock,
  ChevronRight,
  X,
  Search,
  UserCheck,
  RefreshCw,
  KeyRound,
  Download,
  PhoneCall,
  ArrowLeft,
  UserPlus,
  Wifi,
} from 'lucide-react';
import {
  ConversationThread,
  MessageDeliveryStatus,
  ContextType,
  PropertyContextData,
  ViewingContextData,
  AbuseReportSubmission,
  P2PPeerContact,
  UserRoleType,
} from '../../types/messaging.ts';
import { MessagingDb } from '../../data/messagingDb.ts';
import { p2pMessagingClient } from '../../services/p2pMessagingClient.ts';
import { authClient } from '../../services/authClient.ts';
import { useFirebase } from '../../context/FirebaseContext.tsx';
import { syncConversationMessageToFirestore } from '../../services/firestoreSyncService.ts';
import { buildWhatsAppUrl, launchWhatsAppUrl } from '../../utils/whatsappHelper.ts';

interface SecureMessagingViewProps {
  initialConversationId?: string;
  targetUserId?: string;
  targetName?: string;
  targetRole?: UserRoleType;
  targetPhone?: string;
  targetProperty?: PropertyContextData;
  onClose?: () => void;
  onViewPropertyDetails?: (propertyId: string) => void;
  onManageViewing?: (viewingId: string) => void;
  onManageReservation?: (reservationId: string) => void;
  isEmbedded?: boolean;
}

function isSameParticipant(a?: string | null, b?: string | null): boolean {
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

export const SecureMessagingView: React.FC<SecureMessagingViewProps> = ({
  initialConversationId,
  targetUserId,
  targetName,
  targetRole,
  targetPhone,
  targetProperty,
  onClose,
  onViewPropertyDetails,
  onManageViewing,
  onManageReservation,
  isEmbedded = false,
}) => {
  const { firebaseUser } = useFirebase();
  const [storeSnap, setStoreSnap] = useState(() => p2pMessagingClient.getSnapshot());
  const [guestConversations, setGuestConversations] = useState<ConversationThread[]>(() =>
    MessagingDb.getConversations()
  );
  const [activeConvId, setActiveConvId] = useState<string>(
    initialConversationId || 'conv_mohammed_james'
  );
  const [filterContext, setFilterContext] = useState<'all' | ContextType | 'safety_hold'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [peerSearchQuery, setPeerSearchQuery] = useState('');

  // Input bar & WhatsApp handoff state
  const [inputText, setInputText] = useState('');
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  // Modals & Drawers
  const [showReportModal, setShowReportModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showDirectoryModal, setShowDirectoryModal] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showQuickChips, setShowQuickChips] = useState(true);
  const [reportReason, setReportReason] =
    useState<AbuseReportSubmission['reason']>('off_platform_payment');
  const [reportNotes, setReportNotes] = useState('');
  const [reportTriggerHold, setReportTriggerHold] = useState(true);

  // Mobile navigation state
  const [showMobileList, setShowMobileList] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const openedTargetRef = useRef<string | null>(null);

  const authUser = authClient.getStoredUser();
  const isAuthenticated = storeSnap.isAuthenticated;
  const activeUserId = storeSnap.currentUserId || authUser?.id || 'user_mohammed';
  const activeUserName = authUser?.fullName || 'Roomee Member';
  const activeUserRoleLabel = authUser?.role || 'Member';
  const activeSenderRole: 'hunter' | 'host' | 'landlord' = useMemo(() => {
    const upper = String(authUser?.role || '').toUpperCase();
    if (upper === 'CARETAKER' || upper === 'HOST' || upper === 'PROPERTY_MANAGER') return 'host';
    if (upper === 'LANDLORD' || upper === 'AGENT') return 'landlord';
    return 'hunter';
  }, [authUser?.role]);

  // Subscribe to P2P client store & local fallback store
  useEffect(() => {
    const unsubP2P = p2pMessagingClient.subscribe(() => {
      setStoreSnap(p2pMessagingClient.getSnapshot());
    });
    const unsubGuest = MessagingDb.subscribe(() => {
      setGuestConversations(MessagingDb.getConversations());
    });

    if (authClient.getStoredToken()) {
      void p2pMessagingClient.refreshThreads();
      void p2pMessagingClient.fetchDirectory();
    }

    return () => {
      unsubP2P();
      unsubGuest();
    };
  }, []);

  // Automatically open or create P2P thread if targetUserId or targetName prop is supplied
  useEffect(() => {
    if (!isAuthenticated) return;
    if (!targetUserId && !targetName) return;
    const key = `${activeUserId}::${targetUserId || ''}::${targetName || ''}::${targetProperty?.id || ''}`;
    if (openedTargetRef.current === key) return;
    openedTargetRef.current = key;

    void p2pMessagingClient
      .openDirectThread({
        targetUserId,
        targetName,
        targetRole,
        property: targetProperty,
      })
      .then((thread) => {
        if (thread) {
          setActiveConvId(thread.id);
          setShowMobileList(false);
        }
      });
  }, [isAuthenticated, activeUserId, targetUserId, targetName, targetRole, targetProperty]);

  const conversations: ConversationThread[] = useMemo(() => {
    if (isAuthenticated) {
      return storeSnap.threads;
    }
    return guestConversations;
  }, [isAuthenticated, storeSnap.threads, guestConversations]);

  const activeThread = useMemo(() => {
    return conversations.find((c) => c.id === activeConvId) || conversations[0] || null;
  }, [conversations, activeConvId]);

  // Mark incoming peer messages as read when opening a thread (real peer read receipt)
  useEffect(() => {
    if (!isAuthenticated || !activeThread) return;
    if ((activeThread.unreadCount || 0) > 0) {
      void p2pMessagingClient.markThreadRead(activeThread.id);
    }
  }, [isAuthenticated, activeThread?.id, activeThread?.unreadCount]);

  // Auto scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.id, activeThread?.messages.length]);

  // Detect unmasked phone numbers typed manually into in-app chat
  const handleInputChange = (val: string) => {
    setInputText(val);
    const phoneRegex = /(?:\+?254|0)?(?:7\d{8}|1\d{8}|[71]\d{2}[-\s]?\d{3}[-\s]?\d{3})/;
    if (phoneRegex.test(val)) {
      setPhoneWarning(
        'Phone number detected in text. For Escrow protection, keep payments on Roomee or use the verified WhatsApp button above.'
      );
    } else {
      setPhoneWarning(null);
    }
  };

  // Resolve WhatsApp destination digits for a thread peer
  const getPeerWhatsAppTarget = (thread: ConversationThread | null): string | null => {
    if (!thread) return targetPhone || null;
    const other =
      thread.participants.find((p) => !isSameParticipant(p.id, activeUserId)) ||
      thread.participants[1] ||
      thread.participants[0];
    if (!other) return targetPhone || null;

    const fromThread = thread.peerWhatsAppTargets?.[other.id];
    if (fromThread) return fromThread;

    const fromDir = storeSnap.directory.find((d) => isSameParticipant(d.id, other.id));
    if (fromDir?.whatsappDigits) return fromDir.whatsappDigits;

    return targetPhone || null;
  };

  const handleOpenWhatsApp = (customMessage?: string, overridePeer?: P2PPeerContact) => {
    const peerName = overridePeer
      ? overridePeer.name
      : activeThread
      ? (
          activeThread.participants.find((p) => !isSameParticipant(p.id, activeUserId)) ||
          activeThread.participants[1] ||
          activeThread.participants[0]
        )?.name
      : targetName;

    const phone = overridePeer
      ? overridePeer.whatsappDigits
      : getPeerWhatsAppTarget(activeThread);

    const propCtx = activeThread?.connectedContext?.property || targetProperty;
    const url = buildWhatsAppUrl({
      phone,
      recipientName: peerName,
      propertyTitle: propCtx?.title,
      propertyLocation: propCtx?.neighborhood || propCtx?.address,
      messageText: customMessage,
    });
    launchWhatsAppUrl(url);
  };

  // Filter conversations
  const filteredThreads = conversations.filter((t) => {
    if (filterContext === 'safety_hold') {
      if (t.retentionPolicy !== 'INVESTIGATION_HOLD_7_YEARS' && !t.isReported) return false;
    } else if (filterContext !== 'all' && t.connectedContext.type !== filterContext) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = t.title.toLowerCase().includes(q);
      const matchParticipant = t.participants.some((p) => p.name.toLowerCase().includes(q));
      const matchProp = t.connectedContext.property?.title.toLowerCase().includes(q);
      return matchTitle || matchParticipant || matchProp;
    }
    return true;
  });

  const filteredDirectory = storeSnap.directory.filter((peer) => {
    if (!peerSearchQuery.trim()) return true;
    const q = peerSearchQuery.toLowerCase();
    return (
      peer.name.toLowerCase().includes(q) ||
      peer.roleLabel.toLowerCase().includes(q)
    );
  });

  // Non-blocking background Firestore sync
  const syncSentToCloud = (
    thread: ConversationThread,
    text: string,
    messageType: 'text' | 'property_card' | 'viewing_info' | 'attachment' = 'text'
  ) => {
    if (!firebaseUser) return;
    void syncConversationMessageToFirestore({
      uid: firebaseUser.uid,
      conversationId: thread.id,
      conversationTitle: thread.title,
      contextType: thread.connectedContext.type,
      propertyId: thread.connectedContext.property?.id,
      participantIds: thread.participants.map((p) => p.id),
      messageId: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      senderName: activeUserName,
      senderRole: activeSenderRole === 'host' ? 'host' : 'hunter',
      messageType,
      text,
    }).catch(() => {});
  };

  // Send real P2P text message (NO simulated bot replies)
  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setActionError(null);

    if (activeThread?.isBlocked) {
      setActionError('This conversation is blocked. Unblock it to message.');
      return;
    }

    if (isAuthenticated && activeThread) {
      setIsSending(true);
      try {
        await p2pMessagingClient.sendMessage(activeThread.id, {
          text: trimmed,
          type: 'text',
        });
        syncSentToCloud(activeThread, trimmed, 'text');
        setInputText('');
        setPhoneWarning(null);
      } catch (err: any) {
        setActionError(err?.message || 'Unable to send message.');
      } finally {
        setIsSending(false);
      }
      return;
    }

    setActionError('Sign in to send live P2P messages, or click WhatsApp at the top.');
  };

  const handleQuickSend = async (text: string) => {
    if (!activeThread || activeThread.isBlocked) return;
    setActionError(null);
    if (!isAuthenticated) {
      setActionError('Sign in to chat P2P in-app, or click WhatsApp at the top.');
      return;
    }
    try {
      await p2pMessagingClient.sendMessage(activeThread.id, { text, type: 'text' });
      syncSentToCloud(activeThread, text, 'text');
    } catch (err: any) {
      setActionError(err?.message || 'Unable to send quick message.');
    }
  };

  const handleSendPropertyCard = async () => {
    if (!activeThread || activeThread.isBlocked || !isAuthenticated) return;
    const prop: PropertyContextData = activeThread.connectedContext.property ||
      targetProperty || {
        id: 'prop_18k',
        title: '1 Bedroom Apartment',
        rentMonthly: 18000,
        priceFormatted: 'KSh 18,000/month',
        address: '14 Parklands Avenue, Westlands',
        neighborhood: 'Westlands',
        image:
          'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
        bedrooms: 1,
        bathrooms: 1,
        unitNumber: 'Unit 3B',
      };
    await p2pMessagingClient.sendMessage(activeThread.id, {
      text: `Shared property: ${prop.title} (${prop.priceFormatted})`,
      type: 'property_card',
      propertyCard: prop,
    });
    syncSentToCloud(activeThread, `Shared property: ${prop.title}`, 'property_card');
    setShowAttachMenu(false);
  };

  const handleSendViewingInfo = async () => {
    if (!activeThread || activeThread.isBlocked || !isAuthenticated) return;
    const viewing: ViewingContextData = activeThread.connectedContext.viewing || {
      id: 'vw_sn_18k',
      scheduledDate: 'Today',
      scheduledTime: '3:00 PM',
      hostName: `${activeUserName}`,
      hostRole: activeUserRoleLabel,
      status: 'confirmed',
      viewingAddress:
        activeThread.connectedContext.property?.address || '14 Parklands Avenue, Westlands',
    };
    await p2pMessagingClient.sendMessage(activeThread.id, {
      text: `Viewing schedule: ${viewing.scheduledDate} at ${viewing.scheduledTime}`,
      type: 'viewing_info',
      viewingInfo: viewing,
    });
    syncSentToCloud(activeThread, `Viewing schedule shared`, 'viewing_info');
    setShowAttachMenu(false);
  };

  const handleSendAttachment = async (type: 'image' | 'document') => {
    if (!activeThread || activeThread.isBlocked || !isAuthenticated) return;
    if (type === 'image') {
      await p2pMessagingClient.sendMessage(activeThread.id, {
        text: 'Shared property photo: Apartment_Balcony_View.jpg',
        type: 'image',
        attachment: {
          type: 'image',
          name: 'Apartment_Balcony_View.jpg',
          url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
          size: '1.8 MB',
        },
      });
    } else {
      await p2pMessagingClient.sendMessage(activeThread.id, {
        text: 'Shared document: Tenancy_Agreement_Draft_Parklands.pdf',
        type: 'document',
        attachment: {
          type: 'document',
          name: 'Tenancy_Agreement_Draft_Parklands.pdf',
          url: '#',
          size: '342 KB',
          mimeType: 'application/pdf',
        },
      });
    }
    setShowAttachMenu(false);
  };

  const handleStartDirectChatWithPeer = async (peer: P2PPeerContact) => {
    setActionError(null);
    const thread = await p2pMessagingClient.openDirectThread({
      targetUserId: peer.id,
      targetName: peer.name,
      targetRole: peer.role,
      property: targetProperty,
    });
    if (thread) {
      setActiveConvId(thread.id);
      setShowDirectoryModal(false);
      setShowMobileList(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!activeThread) return;
    const other =
      activeThread.participants.find((p) => !isSameParticipant(p.id, activeUserId)) ||
      activeThread.participants[1] ||
      activeThread.participants[0];

    if (isAuthenticated) {
      await p2pMessagingClient.reportThread({
        conversationId: activeThread.id,
        reportedUserId: other.id,
        reportedUserName: other.name,
        reason: reportReason,
        customNotes: reportNotes,
        triggerAuditRetention: reportTriggerHold,
      });
    }
    setShowReportModal(false);
    setReportNotes('');
  };

  const handleToggleBlock = async () => {
    if (!activeThread || !isAuthenticated) return;
    await p2pMessagingClient.toggleBlock(activeThread.id);
    setShowBlockModal(false);
  };

  const handleRefreshSync = async () => {
    if (isAuthenticated) {
      await Promise.all([
        p2pMessagingClient.refreshThreads(),
        p2pMessagingClient.fetchDirectory(),
      ]);
    }
  };

  const renderDeliveryStatus = (status: MessageDeliveryStatus, isCurrentUser: boolean) => {
    if (!isCurrentUser) return null;

    if (status === 'sent') {
      return (
        <span
          className="flex items-center gap-0.5 text-[10px] text-slate-400 font-medium"
          title="Sent to server — waiting for peer delivery"
        >
          <Check className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
          <span>Sent</span>
        </span>
      );
    }

    if (status === 'delivered') {
      return (
        <span
          className="flex items-center gap-0.5 text-[10px] text-slate-400 font-medium"
          title="Delivered to peer session"
        >
          <CheckCheck className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
          <span>Delivered</span>
        </span>
      );
    }

    return (
      <span
        className="flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold"
        title="Read by peer"
      >
        <CheckCheck className="w-3.5 h-3.5 text-emerald-500 stroke-[2.5]" />
        <span>Read</span>
      </span>
    );
  };

  const otherParticipant = activeThread
    ? activeThread.participants.find((p) => !isSameParticipant(p.id, activeUserId)) ||
      activeThread.participants[1] ||
      activeThread.participants[0]
    : null;

  const isLiveConnected = storeSnap.connectionStatus === 'CONNECTED';

  return (
    <div
      className={`w-full bg-slate-100 dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 flex flex-col transition-colors ${
        isEmbedded
          ? 'flex-1 min-h-0 h-full sm:max-h-[760px]'
          : 'min-h-[85dvh] p-2 sm:p-4'
      }`}
    >
      {/* Top P2P Identity & Action Bar */}
      <div className="bg-white dark:bg-[#172033] border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 rounded-none sm:rounded-t-2xl shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
            <Lock className="w-4 h-4 text-emerald-200" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                Roomee P2P Messaging
              </span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap flex items-center gap-1 ${
                  isAuthenticated
                    ? isLiveConnected
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                      : 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300'
                    : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                }`}
              >
                <Wifi className="w-2.5 h-2.5" />
                {isAuthenticated
                  ? isLiveConnected
                    ? 'Live P2P'
                    : 'Direct P2P'
                  : 'Sign In for Live P2P'}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {isAuthenticated
                ? `Signed in as ${activeUserName} (${activeUserRoleLabel}) · Real peer-to-peer chat`
                : 'Sign in to message other Roomee members directly, or use WhatsApp Direct'}
            </p>
          </div>
        </div>

        {/* People Directory, WhatsApp Auto-Open, Retention Policy, Sync & Close */}
        <div className="flex items-center justify-end gap-1.5 shrink-0 flex-wrap">
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => {
                void p2pMessagingClient.fetchDirectory();
                setShowDirectoryModal(true);
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold bg-teal-700 hover:bg-teal-600 text-white flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New P2P Chat</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAuditModal(true)}
            className="min-h-[36px] min-w-[36px] px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1 cursor-pointer transition-colors"
            title="View Safety & Audit Retention Policy"
          >
            <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Retention</span>
          </button>

          <button
            type="button"
            onClick={handleRefreshSync}
            className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            title="Sync peer conversations"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${storeSnap.isSyncing ? 'animate-spin' : ''}`} />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="flex-1 min-h-0 flex bg-white dark:bg-[#131d31] overflow-hidden rounded-none sm:rounded-b-2xl border-y sm:border-x sm:border-b border-slate-200 dark:border-slate-800 relative">
        {/* LEFT COLUMN: Conversation Threads List */}
        <div
          className={`w-full md:w-80 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/70 dark:bg-[#11192b] shrink-0 min-h-0 ${
            showMobileList ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Search & Filter Header */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172033] space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search peer conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 sm:h-9 pl-8 pr-3 text-base sm:text-xs text-slate-900 dark:text-white placeholder:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-hidden focus:border-teal-600 bg-slate-50 dark:bg-[#0B1220]"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px] font-bold no-scrollbar">
              <button
                onClick={() => setFilterContext('all')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  filterContext === 'all'
                    ? 'bg-slate-900 dark:bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                All ({conversations.length})
              </button>
              <button
                onClick={() => setFilterContext('property')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  filterContext === 'property'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                Property
              </button>
              <button
                onClick={() => setFilterContext('viewing')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  filterContext === 'viewing'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                Viewing
              </button>
              <button
                onClick={() => setFilterContext('reservation')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  filterContext === 'reservation'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                Reservation
              </button>
              <button
                onClick={() => setFilterContext('safety_hold')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1 ${
                  filterContext === 'safety_hold'
                    ? 'bg-amber-600 text-white'
                    : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 border border-amber-200 dark:border-amber-800'
                }`}
              >
                <ShieldAlert className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>Safety Hold</span>
              </button>
            </div>
          </div>

          {/* Threads Scroll List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredThreads.map((thread) => {
              const isSelected = thread.id === activeThread?.id;
              const displayOther =
                thread.participants.find((p) => !isSameParticipant(p.id, activeUserId)) ||
                thread.participants[1] ||
                thread.participants[0];
              const isAuditHold = thread.retentionPolicy === 'INVESTIGATION_HOLD_7_YEARS';
              const lastMsg = thread.messages[thread.messages.length - 1];
              const lastSentByMe = lastMsg
                ? isSameParticipant(lastMsg.senderId, activeUserId)
                : false;

              return (
                <div
                  key={thread.id}
                  onClick={() => {
                    setActiveConvId(thread.id);
                    setShowMobileList(false);
                  }}
                  className={`p-3 transition-colors cursor-pointer flex items-start gap-3 relative ${
                    isSelected
                      ? 'bg-white dark:bg-[#172033] shadow-xs ring-1 ring-inset ring-slate-900/15 dark:ring-teal-500/30'
                      : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={displayOther.avatar}
                      alt={displayOther.name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                    />
                    {displayOther.isVerified && (
                      <div
                        className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5 border-2 border-white dark:border-[#172033]"
                        title="Verified ID"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {displayOther.name}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {thread.lastMessageTimestamp}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-sm uppercase tracking-wide ${
                          thread.connectedContext.type === 'property'
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                            : thread.connectedContext.type === 'viewing'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                        }`}
                      >
                        {thread.connectedContext.type}
                      </span>

                      <span className="text-[10px] text-slate-400 capitalize truncate">
                        {displayOther.role}
                      </span>

                      {thread.unreadCount > 0 && (
                        <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {thread.unreadCount}
                        </span>
                      )}

                      {isAuditHold && thread.unreadCount === 0 && (
                        <span
                          className="text-[9px] bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold px-1 rounded-sm flex items-center gap-0.5 ml-auto"
                          title="Statutory 7-Year Investigation Hold"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>Hold</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate flex-1 pr-2">
                        {thread.isBlocked ? (
                          <span className="italic text-rose-500 font-medium">
                            Blocked conversation
                          </span>
                        ) : (
                          thread.lastMessage
                        )}
                      </p>
                      {renderDeliveryStatus(thread.lastMessageStatus, lastSentByMe)}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredThreads.length === 0 && (
              <div className="p-8 text-center text-slate-400 space-y-3">
                <MessageSquare className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-medium">No conversations yet</p>
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => setShowDirectoryModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Start a P2P Chat
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Active Conversation Window */}
        <div
          className={`flex-1 flex flex-col bg-white dark:bg-[#0B1220] min-w-0 min-h-0 ${
            showMobileList ? 'hidden md:flex' : 'flex'
          }`}
        >
          {activeThread && otherParticipant ? (
            <>
              {/* Active Conversation Header */}
              <div className="px-2.5 py-2 sm:p-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-white dark:bg-[#172033] z-10 shrink-0">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setShowMobileList(true)}
                    aria-label="Back to conversations"
                    className="md:hidden min-w-[40px] min-h-[40px] rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="relative shrink-0">
                    <img
                      src={otherParticipant.avatar}
                      alt={otherParticipant.name}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white dark:border-[#172033]" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                        {otherParticipant.name}
                      </h3>
                      <span className="hidden sm:inline-flex text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 items-center gap-0.5 shrink-0">
                        <UserCheck className="w-3 h-3" />
                        <span>Verified</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{otherParticipant.maskedPhone}</span>
                      <span>•</span>
                      <span className="capitalize">{otherParticipant.role}</span>
                    </div>
                  </div>
                </div>

                {/* Actions: WhatsApp Direct, Masked Call, Block, Report */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenWhatsApp(inputText.trim() || undefined)}
                    className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shadow-xs shrink-0"
                    title="Open WhatsApp conversation with this contact"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCallModal(true)}
                    className="min-w-[38px] min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    title="Call via In-App Encrypted Proxy"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="hidden lg:inline">Call</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBlockModal(true)}
                    className={`min-w-[38px] min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      activeThread.isBlocked
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                    title={activeThread.isBlocked ? 'Unblock conversation' : 'Block contact'}
                  >
                    <Ban className="w-3.5 h-3.5 text-rose-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="min-w-[38px] min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-700 dark:text-slate-200 hover:text-rose-700 text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    title="Report Abuse / Off-platform fraud attempt"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                </div>
              </div>

              {/* Context Card */}
              {activeThread.connectedContext && (
                <div className="bg-slate-50 dark:bg-[#131d31] border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2 shrink-0">
                  {activeThread.connectedContext.type === 'property' &&
                    activeThread.connectedContext.property && (
                      <div className="flex items-center justify-between gap-2.5 sm:gap-3 bg-white dark:bg-[#172033] p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <img
                            src={activeThread.connectedContext.property.image}
                            alt={activeThread.connectedContext.property.title}
                            className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg object-cover border border-slate-100 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded-sm uppercase tracking-wide">
                                Connected Listing
                              </span>
                              {activeThread.connectedContext.property.unitNumber && (
                                <span className="text-[10px] text-slate-400 font-mono truncate">
                                  {activeThread.connectedContext.property.unitNumber}
                                </span>
                              )}
                            </div>
                            <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {activeThread.connectedContext.property.title}
                            </h4>
                            <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                              {activeThread.connectedContext.property.priceFormatted}
                            </p>
                          </div>
                        </div>

                        {onViewPropertyDetails && (
                          <button
                            onClick={() =>
                              onViewPropertyDetails(
                                activeThread.connectedContext.property?.id || ''
                              )
                            }
                            className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 dark:hover:bg-teal-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                          >
                            <span>View</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}

                  {activeThread.connectedContext.type === 'viewing' &&
                    activeThread.connectedContext.viewing && (
                      <div className="flex items-center justify-between gap-2.5 sm:gap-3 bg-emerald-50/70 dark:bg-emerald-950/40 p-2 sm:p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 shadow-xs">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Calendar className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide truncate">
                                Scheduled Tour
                              </span>
                              <span className="text-[10px] bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200 px-1.5 rounded-sm font-bold capitalize shrink-0">
                                {activeThread.connectedContext.viewing.status}
                              </span>
                            </div>
                            <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {activeThread.connectedContext.viewing.scheduledDate} at{' '}
                              {activeThread.connectedContext.viewing.scheduledTime}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                              Host: {activeThread.connectedContext.viewing.hostName} •{' '}
                              {activeThread.connectedContext.viewing.viewingAddress}
                            </p>
                          </div>
                        </div>

                        {onManageViewing && (
                          <button
                            onClick={() =>
                              onManageViewing(activeThread.connectedContext.viewing?.id || '')
                            }
                            className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <span>Manage</span>
                          </button>
                        )}
                      </div>
                    )}

                  {activeThread.connectedContext.type === 'reservation' &&
                    activeThread.connectedContext.reservation && (
                      <div className="flex items-center justify-between gap-2.5 sm:gap-3 bg-purple-50 dark:bg-purple-950/40 p-2 sm:p-2.5 rounded-xl border border-purple-200 dark:border-purple-800/70 shadow-xs">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                            <KeyRound className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
                                Active Escrow Hold #{activeThread.connectedContext.reservation.holdId}
                              </span>
                              <span className="text-[10px] bg-purple-200 dark:bg-purple-900 text-purple-900 dark:text-purple-200 px-1.5 rounded-sm font-bold">
                                KSh{' '}
                                {activeThread.connectedContext.reservation.depositAmount.toLocaleString()}
                              </span>
                            </div>
                            <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {activeThread.connectedContext.reservation.unitTitle}
                            </h4>
                          </div>
                        </div>

                        {onManageReservation && (
                          <button
                            onClick={() =>
                              onManageReservation(
                                activeThread.connectedContext.reservation?.id || ''
                              )
                            }
                            className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <span>Escrow</span>
                          </button>
                        )}
                      </div>
                    )}
                </div>
              )}

              {/* Retention Hold Alert Banner */}
              {activeThread.retentionPolicy === 'INVESTIGATION_HOLD_7_YEARS' && (
                <div className="bg-amber-500/10 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                    <span className="truncate sm:whitespace-normal">
                      <strong>Statutory Evidence Hold:</strong> Case{' '}
                      {activeThread.investigationCaseId || 'CASE-SAFETY-2026'}. Retained 7 years.
                    </span>
                  </div>
                  <button
                    onClick={() => setShowAuditModal(true)}
                    className="text-[11px] font-bold text-amber-800 dark:text-amber-300 underline cursor-pointer shrink-0"
                  >
                    Inspect Ledger
                  </button>
                </div>
              )}

              {/* Message Stream */}
              <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-y-auto space-y-3 bg-slate-50/70 dark:bg-[#0B1220]">
                {activeThread.messages
                  .filter(
                    (msg) =>
                      !(
                        msg.type === 'system' &&
                        msg.isSafetyWarning &&
                        !msg.id.startsWith('m_sys_rep_')
                      )
                  )
                  .map((msg) => {
                  const isCurrentUser = isSameParticipant(msg.senderId, activeUserId);
                  const isSystem = msg.type === 'system';

                  if (isSystem) {
                    return (
                      <div key={msg.id} className="flex justify-center my-2">
                        <div
                          className={`max-w-md p-3 rounded-xl text-xs text-center border shadow-xs ${
                            msg.isSafetyWarning
                              ? 'bg-amber-50/90 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                              : 'bg-white dark:bg-[#172033] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <p className="font-medium leading-relaxed">{msg.text}</p>
                          <span className="text-[10px] text-slate-400 font-mono mt-1 block">
                            {msg.timeFormatted} • {msg.senderName}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'property_card' && msg.propertyCard) {
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCurrentUser ? 'items-end' : 'items-start'}`}
                      >
                        <div className="max-w-sm bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
                          <img
                            src={msg.propertyCard.image}
                            alt={msg.propertyCard.title}
                            className="w-full h-32 object-cover"
                          />
                          <div className="p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded-sm uppercase">
                                Property Card
                              </span>
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                                {msg.propertyCard.priceFormatted}
                              </span>
                            </div>
                            <h4 className="font-bold text-xs text-slate-900 dark:text-white mt-1">
                              {msg.propertyCard.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {msg.propertyCard.address}
                            </p>
                            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                              <span className="text-[10px] text-slate-400">
                                {msg.propertyCard.bedrooms} Bed • {msg.propertyCard.bathrooms} Bath
                              </span>
                              <button
                                onClick={() => onViewPropertyDetails?.(msg.propertyCard?.id || '')}
                                className="text-[11px] font-bold text-slate-900 dark:text-teal-400 hover:text-blue-600 flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>View Property</span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 px-1">
                          <span className="text-[10px] text-slate-400 font-mono">
                            {msg.timeFormatted}
                          </span>
                          {renderDeliveryStatus(msg.status, isCurrentUser)}
                        </div>
                      </div>
                    );
                  }

                  if (msg.type === 'viewing_info' && msg.viewingInfo) {
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCurrentUser ? 'items-end' : 'items-start'}`}
                      >
                        <div className="max-w-sm bg-emerald-50 dark:bg-emerald-950/50 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 p-3 shadow-xs">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <Calendar className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide">
                                Viewing Schedule
                              </span>
                              <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                                {msg.viewingInfo.scheduledDate} at {msg.viewingInfo.scheduledTime}
                              </h4>
                            </div>
                          </div>
                          <div className="mt-2 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                            <p>
                              <strong>Host:</strong> {msg.viewingInfo.hostName}
                            </p>
                            <p>
                              <strong>Location:</strong> {msg.viewingInfo.viewingAddress}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 px-1">
                          <span className="text-[10px] text-slate-400 font-mono">
                            {msg.timeFormatted}
                          </span>
                          {renderDeliveryStatus(msg.status, isCurrentUser)}
                        </div>
                      </div>
                    );
                  }

                  if (msg.attachment) {
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCurrentUser ? 'items-end' : 'items-start'}`}
                      >
                        <div className="max-w-xs sm:max-w-sm bg-white dark:bg-[#172033] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs p-2.5">
                          {msg.attachment.type === 'image' ? (
                            <div>
                              <img
                                src={msg.attachment.url}
                                alt={msg.attachment.name}
                                className="w-full h-36 object-cover rounded-xl"
                              />
                              <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mt-1.5 truncate">
                                {msg.attachment.name}
                              </p>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2.5 p-1">
                              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-200 dark:border-rose-800">
                                <FileText className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {msg.attachment.name}
                                </p>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {msg.attachment.size || 'PDF Document'}
                                </span>
                              </div>
                              <Download className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 px-1">
                          <span className="text-[10px] text-slate-400 font-mono">
                            {msg.timeFormatted}
                          </span>
                          {renderDeliveryStatus(msg.status, isCurrentUser)}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCurrentUser ? 'items-end' : 'items-start'}`}
                    >
                      {!isCurrentUser && (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5 px-1">
                          {msg.senderName}
                        </span>
                      )}
                      <div
                        className={`max-w-[82%] sm:max-w-md p-3.5 rounded-2xl text-xs leading-relaxed ${
                          isCurrentUser
                            ? 'bg-slate-900 dark:bg-teal-700 text-white rounded-br-xs shadow-xs'
                            : 'bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-xs shadow-xs'
                        }`}
                      >
                        <p>{msg.text}</p>
                      </div>

                      <div className="flex items-center gap-1.5 mt-1 px-1">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {msg.timeFormatted}
                        </span>
                        {renderDeliveryStatus(msg.status, isCurrentUser)}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Prompts Bar (WhatsApp action lives in top header only) */}
              {showQuickChips && !activeThread.isBlocked && (
                <div className="px-2.5 sm:px-3 py-2 bg-white dark:bg-[#172033] border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleQuickSend('Is the property still available?')}
                    className="px-3 py-1.5 min-h-[34px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer transition-colors"
                  >
                    Still available?
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSend('Can we schedule a viewing today?')}
                    className="px-3 py-1.5 min-h-[34px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer transition-colors"
                  >
                    Viewing today?
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuickChips(false)}
                    aria-label="Hide quick prompts"
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer ml-auto"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {actionError && (
                <div className="bg-rose-50 dark:bg-rose-950/60 border-t border-rose-200 dark:border-rose-800 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200 shrink-0">
                  <span>{actionError}</span>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    className="text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {phoneWarning && (
                <div className="bg-amber-50 dark:bg-amber-950/60 border-t border-amber-200 dark:border-amber-800 px-3 sm:px-4 py-2 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 shrink-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <p className="flex-1 text-[11px]">{phoneWarning}</p>
                  <button
                    type="button"
                    onClick={() => setPhoneWarning(null)}
                    className="text-amber-700 dark:text-amber-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Blocked State Notice OR Active Composer */}
              {activeThread.isBlocked ? (
                <div className="p-4 bg-slate-100 dark:bg-[#172033] border-t border-slate-200 dark:border-slate-800 text-center space-y-2 shrink-0">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400">
                    <Ban className="w-4 h-4" />
                    <span>This conversation is blocked</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Neither participant can send messages. Phone numbers remain protected.
                  </p>
                  <button
                    type="button"
                    onClick={handleToggleBlock}
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-teal-700 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Unblock Conversation
                  </button>
                </div>
              ) : (
                <div className="p-2.5 sm:p-3 bg-white dark:bg-[#172033] border-t border-slate-200 dark:border-slate-800 relative shrink-0">
                  {showAttachMenu && (
                    <div className="absolute bottom-16 left-3 sm:left-4 bg-white dark:bg-[#172033] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 w-64 space-y-1 z-20">
                      <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase font-mono">
                        Share Context / Attachment
                      </div>
                      <button
                        type="button"
                        onClick={handleSendPropertyCard}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <HomeIcon className="w-4 h-4 text-blue-600" />
                        <span>Share Property Listing</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSendViewingInfo}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Calendar className="w-4 h-4 text-emerald-600" />
                        <span>Share Viewing Schedule</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendAttachment('image')}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4 text-purple-600" />
                        <span>Attach Photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendAttachment('document')}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-amber-600" />
                        <span>Attach Document (PDF)</span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSend} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAttachMenu(!showAttachMenu)}
                      aria-label="Attach Property, Viewing, Photo or Document"
                      className={`min-w-[44px] h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        showAttachMenu
                          ? 'bg-slate-900 dark:bg-teal-700 text-white border-slate-900'
                          : 'bg-slate-100 dark:bg-[#0B1220] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <input
                      type="text"
                      placeholder={`Message ${otherParticipant.name}...`}
                      value={inputText}
                      onChange={(e) => handleInputChange(e.target.value)}
                      className="flex-1 min-w-0 h-11 px-3.5 sm:px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-hidden focus:border-teal-600 bg-slate-50 dark:bg-[#0B1220]"
                    />

                    <button
                      type="submit"
                      disabled={!inputText.trim() || isSending}
                      aria-label="Send message"
                      className={`min-w-[44px] h-11 px-3.5 sm:px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                        inputText.trim() && !isSending
                          ? 'bg-teal-700 hover:bg-teal-600 text-white shadow-xs'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Select a Conversation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick any conversation on the left or start a new direct chat with a host, landlord, hunter, or agent.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => setShowDirectoryModal(true)}
                    className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>New P2P Chat</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenWhatsApp()}
                  className="px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Open WhatsApp</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* NEW P2P CHAT DIRECTORY MODAL */}
      {showDirectoryModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#172033] rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Message Anyone on Roomee
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Real peer-to-peer chat or direct WhatsApp handoff
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectoryModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search by name or role..."
                value={peerSearchQuery}
                onChange={(e) => setPeerSearchQuery(e.target.value)}
                className="w-full h-10 pl-8 pr-3 text-xs text-slate-900 dark:text-white rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] focus:outline-hidden focus:border-teal-600"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDirectory.map((peer) => (
                <div key={peer.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={peer.avatar}
                        alt={peer.name}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                      {peer.isOnline && (
                        <span
                          className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white dark:border-[#172033]"
                          title="Online now"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {peer.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {peer.roleLabel} · {peer.maskedPhone}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenWhatsApp(undefined, peer)}
                      className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#15803d] dark:text-[#4ade80] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title={`Message ${peer.name} on WhatsApp`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartDirectChatWithPeer(peer)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Chat
                    </button>
                  </div>
                </div>
              ))}
              {filteredDirectory.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-400">
                  No matching members found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MASKED CALL MODAL */}
      {showCallModal && otherParticipant && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#172033] rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto animate-pulse">
              <Phone className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center justify-center gap-1.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Masked In-App Call
                </h3>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Connecting with <strong>{otherParticipant.name}</strong>
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-[#0B1220] rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 text-left space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Virtual Proxy Relay:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  +254 700 000 000
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Participant Mask:</span>
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  {otherParticipant.maskedPhone}
                </span>
              </div>
            </div>
            <button
              onClick={() => setShowCallModal(false)}
              className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer"
            >
              End Call
            </button>
          </div>
        </div>
      )}

      {/* BLOCK CONVERSATION MODAL */}
      {showBlockModal && activeThread && otherParticipant && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#172033] rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
              <Ban className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {activeThread.isBlocked ? 'Unblock Contact?' : 'Block This Contact?'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {activeThread.isBlocked
                  ? `Allow ${otherParticipant.name} to message you again.`
                  : `Blocking prevents ${otherParticipant.name} from sending new messages.`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowBlockModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleToggleBlock}
                className={`flex-1 py-2.5 rounded-xl font-bold text-xs text-white cursor-pointer ${
                  activeThread.isBlocked ? 'bg-slate-900' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {activeThread.isBlocked ? 'Confirm Unblock' : 'Confirm Block'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPORT ABUSE / FRAUD MODAL */}
      {showReportModal && activeThread && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#172033] rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Report Safety or Fraud Issue
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    Confidential Roomee Trust & Safety Review
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                {[
                  {
                    key: 'off_platform_payment',
                    label: 'Off-platform payment request (Personal M-Pesa / Cash)',
                  },
                  {
                    key: 'suspicious_deposit_request',
                    label: 'Suspicious advance deposit before viewing',
                  },
                  {
                    key: 'false_listing_information',
                    label: 'Inaccurate photos, pricing, or ghost unit',
                  },
                  { key: 'harassment', label: 'Harassment or abusive language' },
                  {
                    key: 'unresponsive_host',
                    label: 'Host no-show or unresponsive after confirmation',
                  },
                  { key: 'other', label: 'Other suspicious activity' },
                ].map((cat) => (
                  <label
                    key={cat.key}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                      reportReason === cat.key
                        ? 'border-rose-400 bg-rose-50/50 dark:bg-rose-950/30 font-bold text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportCategory"
                      checked={reportReason === cat.key}
                      onChange={() => setReportReason(cat.key as any)}
                      className="text-rose-600"
                    />
                    <span>{cat.label}</span>
                  </label>
                ))}
              </div>

              <textarea
                rows={3}
                placeholder="Describe what occurred..."
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                className="w-full p-2.5 text-xs text-slate-900 dark:text-white rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220]"
              />

              <label className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border border-amber-200 dark:border-amber-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reportTriggerHold}
                  onChange={(e) => setReportTriggerHold(e.target.checked)}
                  className="mt-0.5 rounded text-amber-600"
                />
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <span className="font-bold">Statutory 7-Year Investigation Hold</span>
                  <p className="text-[10px] opacity-80 mt-0.5">
                    Preserves conversation logs and context data for fraud compliance audits.
                  </p>
                </div>
              </label>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setShowReportModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitReport}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
              >
                Submit Report & Lock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RETENTION POLICY & AUDIT RECORD MODAL */}
      {showAuditModal && activeThread && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#172033] rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Messaging Retention & Privacy Policy
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Roomee Platform Safety Framework v2.4
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowAuditModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="bg-slate-50 dark:bg-[#0B1220] p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Tier 1: Standard Conversations
                  </span>
                  <span className="text-[10px] font-mono bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded-full font-bold">
                    STANDARD_90_DAYS
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Regular peer-to-peer chat transcripts without safety flags are automatically purged 90 days after lease completion.
                </p>
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/40 p-3.5 rounded-2xl border border-amber-200 dark:border-amber-800 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Tier 2: Safety & Fraud Investigation Hold
                  </span>
                  <span className="text-[10px] font-mono bg-amber-200 dark:bg-amber-900 px-2 py-0.5 rounded-full font-bold">
                    INVESTIGATION_HOLD_7_YEARS
                  </span>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Threads flagged for fraud or harassment are preserved under statutory 7-year evidentiary retention.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowAuditModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-teal-700 text-white font-bold text-xs cursor-pointer"
            >
              Close Policy Overview
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
