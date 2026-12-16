import { authService } from './authService.ts';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';
import type {
  ConversationThread,
  ConversationContext,
  MessageItem,
  MessageParticipant,
  MessageDeliveryStatus,
  PropertyContextData,
  ViewingContextData,
  AbuseReportSubmission,
  UserRoleType,
} from '../types/messaging.ts';

export interface P2PPeerContact {
  id: string;
  name: string;
  role: UserRoleType;
  roleLabel: string;
  avatar: string;
  maskedPhone: string;
  whatsappDigits: string | null;
  isVerified: boolean;
  isOnline: boolean;
}

const DEFAULT_AVATARS: Record<string, string> = {
  user_mohammed:
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
  user_mohammed_tenant:
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
  host_james:
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
  landlord_peter:
    'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=250&q=80',
  agt_sarah_prime:
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
  ct_elena:
    'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
  usr_faith:
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=250&q=80',
  usr_maya:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
};

const USER_ID_ALIASES: Record<string, string> = {
  usr_mohammed: 'user_mohammed',
  ct_james: 'host_james',
};

export function normalizeCanonicalUserId(rawId?: string | null): string {
  const clean = String(rawId || '').trim();
  if (!clean) return 'user_mohammed';
  return USER_ID_ALIASES[clean] || clean;
}

export function isEquivalentParticipantId(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const na = normalizeCanonicalUserId(a);
  const nb = normalizeCanonicalUserId(b);
  if (na === nb) return true;
  return (
    (na === 'user_mohammed' && nb === 'user_mohammed_tenant') ||
    (na === 'user_mohammed_tenant' && nb === 'user_mohammed')
  );
}

function mapPlatformRoleToChatRole(rawRole?: string): UserRoleType {
  const upper = String(rawRole || '').toUpperCase();
  if (upper === 'CARETAKER' || upper === 'HOST' || upper === 'PROPERTY_MANAGER') return 'host';
  if (upper === 'LANDLORD' || upper === 'AGENT') return 'landlord';
  if (upper.includes('ADMIN')) return 'admin';
  if (upper === 'SYSTEM') return 'system';
  return 'hunter';
}

function formatRoleDisplayLabel(rawRole?: string): string {
  const upper = String(rawRole || '').toUpperCase();
  switch (upper) {
    case 'HUNTER':
      return 'Hunter';
    case 'TENANT':
      return 'Resident Tenant';
    case 'CARETAKER':
    case 'HOST':
      return 'Viewing Host';
    case 'PROPERTY_MANAGER':
      return 'Property Manager';
    case 'LANDLORD':
      return 'Landlord';
    case 'AGENT':
      return 'Licensed Agent';
    case 'FINANCE_ADMIN':
      return 'Finance Desk';
    case 'SUPER_ADMIN':
      return 'Platform Admin';
    default:
      return rawRole || 'Member';
  }
}

export function maskPhoneForDisplay(phoneE164?: string): string {
  const digits = String(phoneE164 || '').replace(/\D/g, '');
  if (digits.length >= 6) {
    const tail = digits.slice(-3);
    const prefix = digits.startsWith('254') ? '+254 7•• ••• ' : `+${digits.slice(0, 3)} ••• `;
    return `${prefix}${tail}`;
  }
  return '+254 7•• ••• 000';
}

function formatWhatsappDigits(phoneE164?: string): string | null {
  const digits = String(phoneE164 || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  if (digits.startsWith('0') && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  return digits;
}

const SEEDED_P2P_THREADS: ConversationThread[] = [
  {
    id: 'conv_mohammed_james',
    title: 'Mohammed Kamau ↔ James Kariuki',
    currentUserId: 'user_mohammed',
    participants: [
      {
        id: 'user_mohammed',
        name: 'Mohammed Kamau',
        role: 'hunter',
        avatar: DEFAULT_AVATARS.user_mohammed,
        maskedPhone: '+254 7•• ••• 678',
        isVerified: true,
      },
      {
        id: 'host_james',
        name: 'James Kariuki',
        role: 'host',
        avatar: DEFAULT_AVATARS.host_james,
        maskedPhone: '+254 7•• ••• 654',
        isVerified: true,
      },
    ],
    connectedContext: {
      type: 'property',
      property: {
        id: 'prop_18k',
        title: '1 Bedroom Apartment',
        rentMonthly: 18000,
        priceFormatted: 'KSh 18,000/month',
        address: '14 Parklands Avenue, Near Westlands Gate',
        neighborhood: 'Westlands',
        image:
          'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
        bedrooms: 1,
        bathrooms: 1,
        unitNumber: 'Unit 3B',
      },
      viewing: {
        id: 'vw_sn_18k',
        scheduledDate: 'Today',
        scheduledTime: '2:30 PM',
        hostName: 'James Kariuki (Verified Host)',
        status: 'confirmed',
        viewingAddress: '14 Parklands Avenue, Westlands',
      },
    },
    lastMessage: 'Yes. You can request a viewing.',
    lastMessageTimestamp: '10:14 AM',
    lastMessageStatus: 'read',
    unreadCount: 0,
    isBlocked: false,
    isReported: false,
    retentionPolicy: 'STANDARD_90_DAYS',
    messages: [
      {
        id: 'm_prop_card_0',
        conversationId: 'conv_mohammed_james',
        senderId: 'user_mohammed',
        senderName: 'Mohammed Kamau',
        senderRole: 'hunter',
        type: 'property_card',
        text: 'Shared property listing',
        propertyCard: {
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
        },
        status: 'read',
        timestamp: '2026-12-11T07:05:00.000Z',
        timeFormatted: '10:05 AM',
      },
      {
        id: 'm_msg_1',
        conversationId: 'conv_mohammed_james',
        senderId: 'user_mohammed',
        senderName: 'Mohammed Kamau',
        senderRole: 'hunter',
        type: 'text',
        text: 'Hello, is the property still available?',
        status: 'read',
        timestamp: '2026-12-11T07:06:00.000Z',
        timeFormatted: '10:06 AM',
        readAt: '2026-12-11T07:10:00.000Z',
      },
      {
        id: 'm_msg_2',
        conversationId: 'conv_mohammed_james',
        senderId: 'host_james',
        senderName: 'James Kariuki',
        senderRole: 'host',
        type: 'text',
        text: 'Yes. You can request a viewing.',
        status: 'read',
        timestamp: '2026-12-11T07:14:00.000Z',
        timeFormatted: '10:14 AM',
        readAt: '2026-12-11T07:15:00.000Z',
      },
    ],
  },
  {
    id: 'conv_mohammed_peter',
    title: 'Mohammed Kamau ↔ Peter Mwangi',
    currentUserId: 'user_mohammed',
    participants: [
      {
        id: 'user_mohammed',
        name: 'Mohammed Kamau',
        role: 'hunter',
        avatar: DEFAULT_AVATARS.user_mohammed,
        maskedPhone: '+254 7•• ••• 678',
        isVerified: true,
      },
      {
        id: 'landlord_peter',
        name: 'Peter Mwangi',
        role: 'landlord',
        avatar: DEFAULT_AVATARS.landlord_peter,
        maskedPhone: '+254 7•• ••• 233',
        isVerified: true,
      },
    ],
    connectedContext: {
      type: 'reservation',
      property: {
        id: 'prop_sunrise',
        title: 'Sunrise Apartments — Unit A4',
        rentMonthly: 18000,
        priceFormatted: 'KSh 18,000/month',
        address: 'Westlands Lane, Nairobi',
        neighborhood: 'Westlands',
        image:
          'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=800&q=80',
        bedrooms: 1,
        bathrooms: 1,
        unitNumber: 'Unit A4',
      },
      reservation: {
        id: 'res_sunrise_a4',
        holdId: 'RM-HOLD-A4',
        depositAmount: 18000,
        status: 'active',
        unitTitle: 'Sunrise Apartments — Unit A4',
      },
    },
    lastMessage: 'Feel free to message me directly for lease or maintenance questions.',
    lastMessageTimestamp: 'Yesterday',
    lastMessageStatus: 'read',
    unreadCount: 0,
    isBlocked: false,
    isReported: false,
    retentionPolicy: 'STANDARD_90_DAYS',
    messages: [
      {
        id: 'm_peter_1',
        conversationId: 'conv_mohammed_peter',
        senderId: 'landlord_peter',
        senderName: 'Peter Mwangi',
        senderRole: 'landlord',
        type: 'text',
        text: 'Feel free to message me directly for lease or maintenance questions.',
        status: 'read',
        timestamp: '2026-12-10T14:20:00.000Z',
        timeFormatted: '2:20 PM',
      },
    ],
  },
  {
    id: 'conv_mohammed_sarah',
    title: 'Mohammed Kamau ↔ Sarah M. Wambui',
    currentUserId: 'user_mohammed',
    participants: [
      {
        id: 'user_mohammed',
        name: 'Mohammed Kamau',
        role: 'hunter',
        avatar: DEFAULT_AVATARS.user_mohammed,
        maskedPhone: '+254 7•• ••• 678',
        isVerified: true,
      },
      {
        id: 'agt_sarah_prime',
        name: 'Sarah M. Wambui',
        role: 'landlord',
        avatar: DEFAULT_AVATARS.agt_sarah_prime,
        maskedPhone: '+254 7•• ••• 512',
        isVerified: true,
      },
    ],
    connectedContext: {
      type: 'property',
      property: {
        id: 'prop_parkview',
        title: 'Parkview Executive 2BR',
        rentMonthly: 42000,
        priceFormatted: 'KSh 42,000/month',
        address: 'Kilimani Road, Nairobi',
        neighborhood: 'Kilimani',
        image:
          'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=800&q=80',
        bedrooms: 2,
        bathrooms: 2,
        unitNumber: 'Unit 5A',
      },
    },
    lastMessage: 'Let me know which day suits you for a tour in Kilimani.',
    lastMessageTimestamp: 'Yesterday',
    lastMessageStatus: 'read',
    unreadCount: 0,
    isBlocked: false,
    isReported: false,
    retentionPolicy: 'STANDARD_90_DAYS',
    messages: [
      {
        id: 'm_sarah_1',
        conversationId: 'conv_mohammed_sarah',
        senderId: 'agt_sarah_prime',
        senderName: 'Sarah M. Wambui',
        senderRole: 'landlord',
        type: 'text',
        text: 'Let me know which day suits you for a tour in Kilimani.',
        status: 'read',
        timestamp: '2026-12-10T11:05:00.000Z',
        timeFormatted: '11:05 AM',
      },
    ],
  },
];

class P2PChatServiceStore {
  private threads = new Map<string, ConversationThread>();
  private abuseReports: AbuseReportSubmission[] = [];

  constructor() {
    SEEDED_P2P_THREADS.forEach((t) => {
      this.threads.set(t.id, this.cloneThread(t));
    });
  }

  private cloneThread(t: ConversationThread): ConversationThread {
    return {
      ...t,
      participants: t.participants.map((p) => ({ ...p })),
      connectedContext: { ...t.connectedContext },
      messages: t.messages.map((m) => ({ ...m })),
    };
  }

  private resolveParticipantProfile(userId: string, fallbackName?: string, fallbackRole?: UserRoleType, fallbackAvatar?: string): MessageParticipant {
    const canonical = normalizeCanonicalUserId(userId);
    const account = authService.findById(canonical);
    if (account) {
      return {
        id: account.id,
        name: account.fullName,
        role: mapPlatformRoleToChatRole(account.role),
        avatar:
          DEFAULT_AVATARS[account.id] ||
          fallbackAvatar ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=250&q=80',
        maskedPhone: maskPhoneForDisplay(account.phoneE164),
        isVerified: account.verificationStatus === 'verified' || account.emailVerified,
      };
    }

    return {
      id: canonical,
      name: fallbackName || 'Roomee Member',
      role: fallbackRole || 'hunter',
      avatar:
        DEFAULT_AVATARS[canonical] ||
        fallbackAvatar ||
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=250&q=80',
      maskedPhone: '+254 7•• ••• 000',
      isVerified: false,
    };
  }

  public getWhatsAppContactForUser(targetUserId: string): {
    userId: string;
    name: string;
    whatsappDigits: string | null;
    maskedPhone: string;
  } | null {
    const canonical = normalizeCanonicalUserId(targetUserId);
    const account = authService.findById(canonical);
    if (!account) return null;
    const isAdminAccount = [
      'SUPER_ADMIN',
      'FINANCE_ADMIN',
      'VERIFICATION_ADMIN',
      'SAFETY_ADMIN',
      'SUPPORT_ADMIN',
      'ADMIN',
    ].includes(String(account.role || '').toUpperCase());
    return {
      userId: account.id,
      name: account.fullName,
      whatsappDigits: isAdminAccount ? null : formatWhatsappDigits(account.phoneE164),
      maskedPhone: maskPhoneForDisplay(account.phoneE164),
    };
  }

  public listDirectory(viewerId: string): P2PPeerContact[] {
    const allUsers = authService.listUsers('ALL', { maskSensitiveContacts: true });
    const canonicalViewer = normalizeCanonicalUserId(viewerId);
    const peers: P2PPeerContact[] = [];

    for (const u of allUsers) {
      if (isEquivalentParticipantId(u.id, canonicalViewer)) continue;
      peers.push({
        id: u.id,
        name: u.fullName,
        role: mapPlatformRoleToChatRole(u.role),
        roleLabel: formatRoleDisplayLabel(u.role),
        avatar:
          DEFAULT_AVATARS[u.id] ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=250&q=80',
        maskedPhone: maskPhoneForDisplay(u.phoneE164),
        // Never leak unmasked user phone digits across the public peer directory
        whatsappDigits: null,
        isVerified: u.verificationStatus === 'verified' || u.emailVerified,
        isOnline: realtimeHub.getMetrics().channels.some((c) => c.channel === `user:${u.id}`),
      });
    }

    return peers;
  }

  public listThreadsForUser(viewerId: string, isAdmin: boolean = false): ConversationThread[] {
    const canonicalViewer = normalizeCanonicalUserId(viewerId);
    const result: ConversationThread[] = [];

    for (const thread of this.threads.values()) {
      const isParticipant = thread.participants.some((p) =>
        isEquivalentParticipantId(p.id, canonicalViewer)
      );
      if (!isParticipant && !isAdmin) continue;

      const copy = this.cloneThread(thread);
      copy.currentUserId = canonicalViewer;
      copy.unreadCount = copy.messages.filter(
        (m) =>
          m.type !== 'system' &&
          !isEquivalentParticipantId(m.senderId, canonicalViewer) &&
          m.status !== 'read'
      ).length;
      result.push(copy);
    }

    return result.sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1]?.timestamp || '';
      const bLast = b.messages[b.messages.length - 1]?.timestamp || '';
      return bLast.localeCompare(aLast);
    });
  }

  public getThreadForUser(threadId: string, viewerId: string, isAdmin: boolean = false): ConversationThread | null {
    const thread = this.threads.get(threadId);
    if (!thread) return null;
    const isParticipant = thread.participants.some((p) =>
      isEquivalentParticipantId(p.id, viewerId)
    );
    if (!isParticipant && !isAdmin) return null;

    const copy = this.cloneThread(thread);
    copy.currentUserId = normalizeCanonicalUserId(viewerId);
    return copy;
  }

  public openOrCreateDirectThread(params: {
    initiatorId: string;
    targetUserId: string;
    targetName?: string;
    targetRole?: UserRoleType;
    property?: PropertyContextData;
    viewing?: ViewingContextData;
    contextType?: 'property' | 'viewing' | 'reservation';
  }): ConversationThread {
    const canonicalInitiator = normalizeCanonicalUserId(params.initiatorId);
    const canonicalTarget = normalizeCanonicalUserId(params.targetUserId);

    // Search for an existing thread between these exact two users
    for (const thread of this.threads.values()) {
      const hasInitiator = thread.participants.some((p) =>
        isEquivalentParticipantId(p.id, canonicalInitiator)
      );
      const hasTarget = thread.participants.some((p) =>
        isEquivalentParticipantId(p.id, canonicalTarget)
      );
      if (hasInitiator && hasTarget) {
        if (params.viewing && thread.connectedContext.type !== 'viewing') {
          thread.connectedContext = {
            ...thread.connectedContext,
            type: params.contextType || 'viewing',
            viewing: params.viewing,
            ...(params.property ? { property: params.property } : {}),
          };
        } else if (params.property && !thread.connectedContext.property) {
          thread.connectedContext = {
            ...thread.connectedContext,
            property: params.property,
          };
        }
        const copy = this.cloneThread(thread);
        copy.currentUserId = canonicalInitiator;
        return copy;
      }
    }

    const p1 = this.resolveParticipantProfile(canonicalInitiator);
    const p2 = this.resolveParticipantProfile(
      canonicalTarget,
      params.targetName,
      params.targetRole
    );

    const sortedIds = [p1.id, p2.id].sort();
    const convId = `conv_p2p_${sortedIds[0]}_${sortedIds[1]}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const existingById = this.threads.get(convId);
    if (existingById) {
      const copy = this.cloneThread(existingById);
      copy.currentUserId = canonicalInitiator;
      return copy;
    }

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const connectedContext: ConversationContext = {
      type: params.contextType || (params.viewing ? 'viewing' : 'property'),
      ...(params.property ? { property: params.property } : {}),
      ...(params.viewing ? { viewing: params.viewing } : {}),
    };

    const newThread: ConversationThread = {
      id: convId,
      title: `${p1.name} ↔ ${p2.name}`,
      participants: [p1, p2],
      currentUserId: canonicalInitiator,
      connectedContext,
      lastMessage: 'No messages yet',
      lastMessageTimestamp: timeFormatted,
      lastMessageStatus: 'read',
      unreadCount: 0,
      isBlocked: false,
      isReported: false,
      retentionPolicy: 'STANDARD_90_DAYS',
      messages: [],
    };

    this.threads.set(convId, newThread);

    for (const participant of newThread.participants) {
      realtimeHub.broadcast(
        RealtimeEvents.CHAT_THREAD_CREATED,
        `user:${participant.id}`,
        { thread: this.cloneThread(newThread) },
        { userId: p1.id, role: p1.role }
      );
      if (participant.id === 'user_mohammed') {
        realtimeHub.broadcast(
          RealtimeEvents.CHAT_THREAD_CREATED,
          `user:user_mohammed_tenant`,
          { thread: this.cloneThread(newThread) },
          { userId: p1.id, role: p1.role }
        );
      }
    }

    return this.cloneThread(newThread);
  }

  public sendMessage(params: {
    conversationId: string;
    senderId: string;
    text: string;
    type?: 'text' | 'property_card' | 'viewing_info' | 'image' | 'document';
    propertyCard?: PropertyContextData;
    viewingInfo?: ViewingContextData;
    attachment?: MessageItem['attachment'];
  }): { thread: ConversationThread; message: MessageItem } {
    const thread = this.threads.get(params.conversationId);
    if (!thread) {
      throw new Error('Conversation not found.');
    }
    if (thread.isBlocked) {
      throw new Error('Cannot send message to a blocked conversation.');
    }

    const canonicalSender = normalizeCanonicalUserId(params.senderId);
    const senderParticipant =
      thread.participants.find((p) => isEquivalentParticipantId(p.id, canonicalSender)) ||
      this.resolveParticipantProfile(canonicalSender);

    const isMember = thread.participants.some((p) =>
      isEquivalentParticipantId(p.id, canonicalSender)
    );
    if (!isMember) {
      throw new Error('You are not a participant in this peer-to-peer conversation.');
    }

    const cleanText = String(params.text || '').trim().slice(0, 4000);
    if (!cleanText && !params.attachment && !params.propertyCard && !params.viewingInfo) {
      throw new Error('Message cannot be empty.');
    }

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const msgType = params.type || 'text';

    // Real delivery state: 'delivered' if peer currently has an active WebSocket on user:<id>, else 'sent'
    const recipient = thread.participants.find(
      (p) => !isEquivalentParticipantId(p.id, canonicalSender)
    );
    const recipientOnline = recipient
      ? realtimeHub.getMetrics().channels.some((c) => c.channel === `user:${recipient.id}`)
      : false;

    const initialStatus: MessageDeliveryStatus = recipientOnline ? 'delivered' : 'sent';

    const msg: MessageItem = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      conversationId: thread.id,
      senderId: senderParticipant.id,
      senderName: senderParticipant.name,
      senderRole: senderParticipant.role,
      type: msgType,
      text: cleanText || (params.attachment ? `Shared ${params.attachment.name}` : 'Shared update'),
      status: initialStatus,
      timestamp: now.toISOString(),
      timeFormatted,
      ...(recipientOnline ? { deliveredAt: now.toISOString() } : {}),
      ...(params.propertyCard ? { propertyCard: params.propertyCard } : {}),
      ...(params.viewingInfo ? { viewingInfo: params.viewingInfo } : {}),
      ...(params.attachment ? { attachment: params.attachment } : {}),
    };

    thread.messages.push(msg);
    thread.lastMessage =
      msgType === 'property_card' && params.propertyCard
        ? `Property: ${params.propertyCard.title}`
        : msgType === 'viewing_info' && params.viewingInfo
        ? `Viewing: ${params.viewingInfo.scheduledDate} ${params.viewingInfo.scheduledTime}`
        : params.attachment
        ? `📎 ${params.attachment.name}`
        : msg.text;
    thread.lastMessageTimestamp = timeFormatted;
    thread.lastMessageStatus = initialStatus;

    // Broadcast to both participants' WebSocket channels + thread room
    const payload = {
      conversationId: thread.id,
      message: msg,
      lastMessage: thread.lastMessage,
      lastMessageTimestamp: thread.lastMessageTimestamp,
      lastMessageStatus: thread.lastMessageStatus,
    };

    realtimeHub.broadcast(
      RealtimeEvents.CHAT_MESSAGE_CREATED,
      `chat:${thread.id}`,
      payload,
      { userId: senderParticipant.id, role: senderParticipant.role }
    );
    for (const p of thread.participants) {
      realtimeHub.broadcast(
        RealtimeEvents.CHAT_MESSAGE_CREATED,
        `user:${p.id}`,
        payload,
        { userId: senderParticipant.id, role: senderParticipant.role }
      );
      if (p.id === 'user_mohammed') {
        realtimeHub.broadcast(
          RealtimeEvents.CHAT_MESSAGE_CREATED,
          `user:user_mohammed_tenant`,
          payload,
          { userId: senderParticipant.id, role: senderParticipant.role }
        );
      }
    }

    return {
      thread: this.getThreadForUser(thread.id, canonicalSender)!,
      message: msg,
    };
  }

  public markThreadRead(conversationId: string, readerId: string): ConversationThread | null {
    const thread = this.threads.get(conversationId);
    if (!thread) return null;

    const canonicalReader = normalizeCanonicalUserId(readerId);
    const isMember = thread.participants.some((p) =>
      isEquivalentParticipantId(p.id, canonicalReader)
    );
    if (!isMember) return null;

    const nowIso = new Date().toISOString();
    const updatedIds: string[] = [];

    thread.messages = thread.messages.map((m) => {
      if (
        m.type !== 'system' &&
        !isEquivalentParticipantId(m.senderId, canonicalReader) &&
        m.status !== 'read'
      ) {
        updatedIds.push(m.id);
        return {
          ...m,
          status: 'read',
          deliveredAt: m.deliveredAt || nowIso,
          readAt: nowIso,
        };
      }
      return m;
    });

    if (updatedIds.length > 0) {
      const lastMsg = thread.messages[thread.messages.length - 1];
      if (lastMsg && updatedIds.includes(lastMsg.id)) {
        thread.lastMessageStatus = 'read';
      }

      const payload = {
        conversationId: thread.id,
        readerId: canonicalReader,
        messageIds: updatedIds,
        readAt: nowIso,
      };
      realtimeHub.broadcast(RealtimeEvents.CHAT_MESSAGES_READ, `chat:${thread.id}`, payload);
      for (const p of thread.participants) {
        realtimeHub.broadcast(RealtimeEvents.CHAT_MESSAGES_READ, `user:${p.id}`, payload);
        if (p.id === 'user_mohammed') {
          realtimeHub.broadcast(RealtimeEvents.CHAT_MESSAGES_READ, `user:user_mohammed_tenant`, payload);
        }
      }
    }

    return this.getThreadForUser(conversationId, canonicalReader);
  }

  public toggleBlock(conversationId: string, actorId: string): ConversationThread {
    const thread = this.threads.get(conversationId);
    if (!thread) throw new Error('Conversation not found.');
    const canonicalActor = normalizeCanonicalUserId(actorId);
    const isMember = thread.participants.some((p) =>
      isEquivalentParticipantId(p.id, canonicalActor)
    );
    if (!isMember) throw new Error('Only conversation participants can block/unblock.');

    thread.isBlocked = !thread.isBlocked;
    thread.blockedBy = thread.isBlocked ? canonicalActor : undefined;
    thread.blockedAt = thread.isBlocked ? new Date().toISOString() : undefined;

    return this.getThreadForUser(conversationId, canonicalActor)!;
  }

  public reportThread(submission: AbuseReportSubmission, actorId: string): ConversationThread {
    const thread = this.threads.get(submission.conversationId);
    if (!thread) throw new Error('Conversation not found.');
    const canonicalActor = normalizeCanonicalUserId(actorId);

    const caseId = `CASE-SAFETY-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date();
    const sysMsg: MessageItem = {
      id: `m_sys_rep_${Date.now()}`,
      conversationId: thread.id,
      senderId: 'system',
      senderName: 'Trust & Safety Compliance Desk',
      senderRole: 'system',
      type: 'system',
      text: `🚨 SAFETY REPORT FILED (Reason: ${submission.reason.replace(/_/g, ' ')}). Thread retained under Statutory Audit Hold (${caseId}).`,
      status: 'read',
      timestamp: now.toISOString(),
      timeFormatted: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isSafetyWarning: true,
    };

    thread.isReported = true;
    thread.reportReason = submission.reason;
    thread.reportedBy = canonicalActor;
    thread.reportedAt = now.toISOString();
    thread.reportDetails = submission.customNotes;
    thread.retentionPolicy = 'INVESTIGATION_HOLD_7_YEARS';
    thread.investigationCaseId = caseId;
    thread.auditLogCount = (thread.auditLogCount || 0) + 1;
    thread.messages.push(sysMsg);

    this.abuseReports.push(submission);
    return this.getThreadForUser(thread.id, canonicalActor)!;
  }
}

export const p2pChatService = new P2PChatServiceStore();
