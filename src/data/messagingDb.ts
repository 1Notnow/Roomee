import { 
  ConversationThread, 
  MessageItem, 
  AbuseReportSubmission, 
  MessageDeliveryStatus,
  PropertyContextData,
  ViewingContextData,
  ReservationContextData
} from '../types/messaging.ts';

const MESSAGING_STORAGE_KEY = 'roomee_secure_conversations_v3';
const ABUSE_REPORTS_STORAGE_KEY = 'roomee_abuse_reports_v1';

// Exact user specification:
// Customer example: Mohammed ↔ James
// Context card: 1 Bedroom Apartment, KSh 18,000/month
// Messages:
// "Hello, is the property still available?"
// "Yes. You can request a viewing."
const INITIAL_CONVERSATIONS: ConversationThread[] = [
  {
    id: 'conv_mohammed_james',
    title: 'Mohammed ↔ James',
    currentUserId: 'usr_mohammed',
    participants: [
      {
        id: 'usr_mohammed',
        name: 'Mohammed',
        role: 'hunter',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
        maskedPhone: '+254 7•• ••• 419',
        isVerified: true,
      },
      {
        id: 'ct_james',
        name: 'James',
        role: 'host',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
        maskedPhone: '+254 7•• ••• 882',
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
        image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
        bedrooms: 1,
        bathrooms: 1,
        unitNumber: 'Unit 3B',
      },
      viewing: {
        id: 'vw_sn_18k',
        scheduledDate: 'Today',
        scheduledTime: '2:30 PM',
        hostName: 'James (Verified Host)',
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
        senderId: 'usr_mohammed',
        senderName: 'Mohammed',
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
          image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
          bedrooms: 1,
          bathrooms: 1,
          unitNumber: 'Unit 3B',
        },
        status: 'read',
        timestamp: '10:05 AM',
        timeFormatted: '10:05 AM',
      },
      {
        id: 'm_msg_1',
        conversationId: 'conv_mohammed_james',
        senderId: 'usr_mohammed',
        senderName: 'Mohammed',
        senderRole: 'hunter',
        type: 'text',
        text: 'Hello, is the property still available?',
        status: 'read',
        timestamp: '10:06 AM',
        timeFormatted: '10:06 AM',
        readAt: '10:10 AM',
      },
      {
        id: 'm_msg_2',
        conversationId: 'conv_mohammed_james',
        senderId: 'ct_james',
        senderName: 'James',
        senderRole: 'host',
        type: 'text',
        text: 'Yes. You can request a viewing.',
        status: 'read',
        timestamp: '10:14 AM',
        timeFormatted: '10:14 AM',
        readAt: '10:15 AM',
      },
      {
        id: 'm_view_info_3',
        conversationId: 'conv_mohammed_james',
        senderId: 'ct_james',
        senderName: 'James',
        senderRole: 'host',
        type: 'viewing_info',
        text: 'Viewing Schedule Invitation',
        viewingInfo: {
          id: 'vw_sn_18k',
          scheduledDate: 'Today',
          scheduledTime: '2:30 PM',
          hostName: 'James K. (Licensed Host)',
          hostRole: 'Caretaker',
          status: 'confirmed',
          viewingAddress: '14 Parklands Avenue, Near Westlands Gate',
        },
        status: 'read',
        timestamp: '10:15 AM',
        timeFormatted: '10:15 AM',
      },
    ],
  },
  // Conversation 2: Connected to Viewing (Maya ↔ Elena)
  {
    id: 'conv_maya_elena',
    title: 'Maya ↔ Elena',
    currentUserId: 'usr_maya',
    participants: [
      {
        id: 'usr_maya',
        name: 'Maya Wanjiku',
        role: 'hunter',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
        maskedPhone: '+254 7•• ••• 702',
        isVerified: true,
      },
      {
        id: 'ct_elena',
        name: 'Elena Kiprop',
        role: 'host',
        avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
        maskedPhone: '+254 7•• ••• 123',
        isVerified: true,
      },
    ],
    connectedContext: {
      type: 'viewing',
      property: {
        id: 'prop_u_a4',
        title: 'Bedsitter — Unit A4',
        rentMonthly: 14000,
        priceFormatted: 'KSh 14,000/month',
        address: 'Rhapta Road, Westlands, Nairobi',
        neighborhood: 'Westlands',
        image: 'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=800&q=80',
        bedrooms: 0,
        bathrooms: 1,
        unitNumber: 'Unit A4',
      },
      viewing: {
        id: 'vw_live_1030',
        scheduledDate: 'Today',
        scheduledTime: '10:30 AM',
        hostName: 'Elena Kiprop (Licensed Host)',
        status: 'in_progress',
        viewingAddress: 'Rhapta Road, Al-Noor Residency',
      },
    },
    lastMessage: 'I am at the gate lobby with keys. Smart lock ready!',
    lastMessageTimestamp: '10:28 AM',
    lastMessageStatus: 'delivered',
    unreadCount: 1,
    isBlocked: false,
    isReported: false,
    retentionPolicy: 'STANDARD_90_DAYS',
    messages: [
      {
        id: 'm_sys_m1',
        conversationId: 'conv_maya_elena',
        senderId: 'system',
        senderName: 'Roomee Dispatch',
        senderRole: 'system',
        type: 'system',
        text: '📍 Host Elena has arrived at Al-Noor Residency for your 10:30 AM viewing.',
        status: 'read',
        timestamp: '10:20 AM',
        timeFormatted: '10:20 AM',
      },
      {
        id: 'm_m1',
        conversationId: 'conv_maya_elena',
        senderId: 'usr_maya',
        senderName: 'Maya Wanjiku',
        senderRole: 'hunter',
        type: 'text',
        text: 'Hi Elena, getting off the matatu at Rhapta Road junction now! Will be there in 3 minutes.',
        status: 'read',
        timestamp: '10:22 AM',
        timeFormatted: '10:22 AM',
      },
      {
        id: 'm_m2',
        conversationId: 'conv_maya_elena',
        senderId: 'ct_elena',
        senderName: 'Elena Kiprop',
        senderRole: 'host',
        type: 'text',
        text: 'I am at the gate lobby with keys. Smart lock ready!',
        status: 'delivered',
        timestamp: '10:28 AM',
        timeFormatted: '10:28 AM',
      },
    ],
  },
  // Conversation 3: Connected to Reservation (Faith ↔ Ahmed Al-Mansoor)
  {
    id: 'conv_faith_ahmed',
    title: 'Faith ↔ Ahmed Al-Mansoor',
    currentUserId: 'usr_faith',
    participants: [
      {
        id: 'usr_faith',
        name: 'Faith Muthoni',
        role: 'hunter',
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=250&q=80',
        maskedPhone: '+254 7•• ••• 994',
        isVerified: true,
      },
      {
        id: 'usr_landlord_ahmed',
        name: 'Ahmed Al-Mansoor',
        role: 'landlord',
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=250&q=80',
        maskedPhone: '+254 7•• ••• 550',
        isVerified: true,
      },
    ],
    connectedContext: {
      type: 'reservation',
      property: {
        id: 'prop_sn_a3',
        title: 'Bedsitter — Unit A3',
        rentMonthly: 11000,
        priceFormatted: 'KSh 11,000/month',
        address: 'Riverside Drive, Kileleshwa, Nairobi',
        neighborhood: 'Kileleshwa',
        image: 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=800&q=80',
        bedrooms: 0,
        bathrooms: 1,
        unitNumber: 'A3',
      },
      reservation: {
        id: 'res_sn_a3',
        holdId: 'RM-HOLD-SN3',
        depositAmount: 11000,
        status: 'locked_in_escrow',
        unitTitle: 'Sunrise Apartments — Unit A3',
        expiresInHours: 20,
      },
    },
    lastMessage: 'Escrow lock active. Tenancy agreement generated in your dashboard.',
    lastMessageTimestamp: 'Yesterday',
    lastMessageStatus: 'read',
    unreadCount: 0,
    isBlocked: false,
    isReported: false,
    retentionPolicy: 'INVESTIGATION_HOLD_7_YEARS', // Safety/fraud investigation retention policy example
    investigationCaseId: 'CASE-SAFETY-2026-041',
    auditLogCount: 6,
    messages: [
      {
        id: 'm_sys_res_0',
        conversationId: 'conv_faith_ahmed',
        senderId: 'system',
        senderName: 'Roomee Escrow Vault',
        senderRole: 'system',
        type: 'system',
        text: '🔒 UNIT EXCLUSIVITY LOCK CONFIRMED: Unit A3 at Sunrise Apartments is locked for Faith Muthoni. All other units (A1, A2, B1) remain available.',
        status: 'read',
        timestamp: 'Yesterday 3:15 PM',
        timeFormatted: '3:15 PM',
      },
      {
        id: 'm_faith_1',
        conversationId: 'conv_faith_ahmed',
        senderId: 'usr_faith',
        senderName: 'Faith Muthoni',
        senderRole: 'hunter',
        type: 'text',
        text: 'Hello Mr. Ahmed, I have submitted the KSh 11,000 holding deposit via M-Pesa escrow.',
        status: 'read',
        timestamp: 'Yesterday 3:20 PM',
        timeFormatted: '3:20 PM',
      },
      {
        id: 'm_ahmed_2',
        conversationId: 'conv_faith_ahmed',
        senderId: 'usr_landlord_ahmed',
        senderName: 'Ahmed Al-Mansoor',
        senderRole: 'landlord',
        type: 'text',
        text: 'Escrow lock active. Tenancy agreement generated in your dashboard.',
        status: 'read',
        timestamp: 'Yesterday 3:25 PM',
        timeFormatted: '3:25 PM',
      },
    ],
  },
];

class MessagingDatabase {
  private conversations: ConversationThread[];
  private abuseReports: AbuseReportSubmission[];
  private listeners: (() => void)[] = [];

  constructor() {
    this.conversations = this.loadConversations();
    this.abuseReports = this.loadAbuseReports();
  }

  private loadConversations(): ConversationThread[] {
    try {
      const stored = localStorage.getItem(MESSAGING_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load conversations from storage', e);
    }
    return INITIAL_CONVERSATIONS;
  }

  private saveConversations(convs: ConversationThread[]) {
    this.conversations = convs;
    try {
      localStorage.setItem(MESSAGING_STORAGE_KEY, JSON.stringify(convs));
    } catch (e) {
      console.warn('Failed to save conversations to storage', e);
    }
    this.notify();
  }

  private loadAbuseReports(): AbuseReportSubmission[] {
    try {
      const stored = localStorage.getItem(ABUSE_REPORTS_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Failed to load abuse reports', e);
    }
    return [];
  }

  private saveAbuseReports(reports: AbuseReportSubmission[]) {
    this.abuseReports = reports;
    try {
      localStorage.setItem(ABUSE_REPORTS_STORAGE_KEY, JSON.stringify(reports));
    } catch (e) {
      console.warn('Failed to save abuse reports', e);
    }
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  public getConversations(): ConversationThread[] {
    return [...this.conversations];
  }

  public getConversationById(id: string): ConversationThread | undefined {
    return this.conversations.find((c) => c.id === id);
  }

  /**
   * Send text message with progressive delivery states:
   * Sent (immediate) -> Delivered (after 400ms) -> Read (after 1200ms)
   */
  public sendMessage(
    conversationId: string,
    text: string,
    senderId: string = 'usr_mohammed',
    senderName: string = 'Mohammed',
    senderRole: 'hunter' | 'host' | 'landlord' = 'hunter'
  ): MessageItem {
    const thread = this.conversations.find((c) => c.id === conversationId);
    if (!thread) throw new Error('Conversation not found');
    if (thread.isBlocked) throw new Error('Cannot send message to a blocked conversation');

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newMsg: MessageItem = {
      id: `msg_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      conversationId,
      senderId,
      senderName,
      senderRole,
      type: 'text',
      text: text.trim(),
      status: 'sent', // Prompt display: Sent -> Delivered -> Read
      timestamp: now.toISOString(),
      timeFormatted,
    };

    const updatedMessages = [...thread.messages, newMsg];
    const updatedThread: ConversationThread = {
      ...thread,
      messages: updatedMessages,
      lastMessage: newMsg.text,
      lastMessageTimestamp: timeFormatted,
      lastMessageStatus: 'sent',
      unreadCount: 0,
    };

    const updatedList = this.conversations.map((c) => (c.id === conversationId ? updatedThread : c));
    this.saveConversations(updatedList);

    return newMsg;
  }

  /**
   * Send Property Card into conversation
   */
  public sendPropertyCard(
    conversationId: string,
    property: PropertyContextData,
    senderId: string,
    senderName: string,
    senderRole: 'hunter' | 'host' | 'landlord' = 'hunter'
  ): MessageItem {
    const thread = this.conversations.find((c) => c.id === conversationId);
    if (!thread) throw new Error('Conversation not found');

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newMsg: MessageItem = {
      id: `msg_prop_${Date.now()}`,
      conversationId,
      senderId,
      senderName,
      senderRole,
      type: 'property_card',
      text: `Inquired about ${property.title} (${property.priceFormatted})`,
      propertyCard: property,
      status: 'read',
      timestamp: now.toISOString(),
      timeFormatted,
    };

    const updatedThread: ConversationThread = {
      ...thread,
      messages: [...thread.messages, newMsg],
      lastMessage: `Property: ${property.title}`,
      lastMessageTimestamp: timeFormatted,
      lastMessageStatus: 'read',
    };

    this.saveConversations(this.conversations.map((c) => (c.id === conversationId ? updatedThread : c)));
    return newMsg;
  }

  /**
   * Send Viewing Information card into conversation
   */
  public sendViewingInfo(
    conversationId: string,
    viewing: ViewingContextData,
    senderId: string,
    senderName: string,
    senderRole: 'hunter' | 'host' | 'landlord' = 'host'
  ): MessageItem {
    const thread = this.conversations.find((c) => c.id === conversationId);
    if (!thread) throw new Error('Conversation not found');

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newMsg: MessageItem = {
      id: `msg_vw_${Date.now()}`,
      conversationId,
      senderId,
      senderName,
      senderRole,
      type: 'viewing_info',
      text: `Viewing Information: ${viewing.scheduledDate} at ${viewing.scheduledTime}`,
      viewingInfo: viewing,
      status: 'read',
      timestamp: now.toISOString(),
      timeFormatted,
    };

    const updatedThread: ConversationThread = {
      ...thread,
      messages: [...thread.messages, newMsg],
      lastMessage: `Viewing: ${viewing.scheduledDate} ${viewing.scheduledTime}`,
      lastMessageTimestamp: timeFormatted,
      lastMessageStatus: 'read',
    };

    this.saveConversations(this.conversations.map((c) => (c.id === conversationId ? updatedThread : c)));
    return newMsg;
  }

  /**
   * Send Attachment (Optional later: Images, Documents)
   */
  public sendAttachment(
    conversationId: string,
    attachment: { type: 'image' | 'document'; url: string; name: string; size?: string; mimeType?: string },
    senderId: string,
    senderName: string,
    senderRole: 'hunter' | 'host' | 'landlord' = 'hunter'
  ): MessageItem {
    const thread = this.conversations.find((c) => c.id === conversationId);
    if (!thread) throw new Error('Conversation not found');

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newMsg: MessageItem = {
      id: `msg_att_${Date.now()}`,
      conversationId,
      senderId,
      senderName,
      senderRole,
      type: attachment.type,
      text: `Sent ${attachment.type === 'image' ? 'photo' : 'document'}: ${attachment.name}`,
      attachment,
      status: 'delivered',
      timestamp: now.toISOString(),
      timeFormatted,
    };

    const updatedThread: ConversationThread = {
      ...thread,
      messages: [...thread.messages, newMsg],
      lastMessage: `📎 ${attachment.name}`,
      lastMessageTimestamp: timeFormatted,
      lastMessageStatus: 'delivered',
    };

    this.saveConversations(this.conversations.map((c) => (c.id === conversationId ? updatedThread : c)));
    return newMsg;
  }

  public updateMessageStatus(conversationId: string, messageId: string, status: MessageDeliveryStatus) {
    const thread = this.conversations.find((c) => c.id === conversationId);
    if (!thread) return;

    const updatedMessages = thread.messages.map((m) => {
      if (m.id === messageId) {
        return {
          ...m,
          status,
          deliveredAt: status === 'delivered' ? new Date().toISOString() : m.deliveredAt,
          readAt: status === 'read' ? new Date().toISOString() : m.readAt,
        };
      }
      return m;
    });

    const isLast = thread.messages[thread.messages.length - 1]?.id === messageId;
    const updatedThread: ConversationThread = {
      ...thread,
      messages: updatedMessages,
      lastMessageStatus: isLast ? status : thread.lastMessageStatus,
    };

    this.saveConversations(this.conversations.map((c) => (c.id === conversationId ? updatedThread : c)));
  }

  /**
   * Block / Unblock user in a conversation
   */
  public toggleBlockConversation(conversationId: string, blockedByUserId: string = 'usr_mohammed'): { isBlocked: boolean } {
    const thread = this.conversations.find((c) => c.id === conversationId);
    if (!thread) throw new Error('Conversation not found');

    const nextBlockedState = !thread.isBlocked;
    const updatedThread: ConversationThread = {
      ...thread,
      isBlocked: nextBlockedState,
      blockedBy: nextBlockedState ? blockedByUserId : undefined,
      blockedAt: nextBlockedState ? new Date().toISOString() : undefined,
    };

    this.saveConversations(this.conversations.map((c) => (c.id === conversationId ? updatedThread : c)));
    return { isBlocked: nextBlockedState };
  }

  /**
   * Report conversation / user for moderation & safety investigation
   * RULE: "Messages associated with safety/fraud investigations should follow appropriate retention and access rules."
   */
  public reportConversation(submission: AbuseReportSubmission): { success: boolean; thread: ConversationThread } {
    const thread = this.conversations.find((c) => c.id === submission.conversationId);
    if (!thread) throw new Error('Conversation not found');

    const caseId = `CASE-SAFETY-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const updatedThread: ConversationThread = {
      ...thread,
      isReported: true,
      reportReason: submission.reason,
      reportedAt: new Date().toISOString(),
      reportDetails: submission.customNotes,
      retentionPolicy: 'INVESTIGATION_HOLD_7_YEARS', // Statutory evidence preservation
      investigationCaseId: caseId,
      auditLogCount: (thread.auditLogCount || 0) + 1,
      messages: [
        ...thread.messages,
        {
          id: `m_sys_rep_${Date.now()}`,
          conversationId: thread.id,
          senderId: 'system',
          senderName: 'Trust & Safety Compliance Desk',
          senderRole: 'system',
          type: 'system',
          text: `🚨 SAFETY REPORT FILED (Reason: ${submission.reason.replace(/_/g, ' ')}). This thread has been locked under Statutory Audit Retention (${caseId}). Communication will be audited by the Roomee Compliance Team.`,
          status: 'read',
          timestamp: new Date().toISOString(),
          timeFormatted: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSafetyWarning: true,
        },
      ],
    };

    this.saveAbuseReports([...this.abuseReports, submission]);
    this.saveConversations(this.conversations.map((c) => (c.id === submission.conversationId ? updatedThread : c)));

    return { success: true, thread: updatedThread };
  }

  public getAbuseReports(): AbuseReportSubmission[] {
    return [...this.abuseReports];
  }

  /**
   * Reset to initial state for testing
   */
  public resetToDefaults() {
    this.conversations = [...INITIAL_CONVERSATIONS];
    this.abuseReports = [];
    localStorage.removeItem(MESSAGING_STORAGE_KEY);
    localStorage.removeItem(ABUSE_REPORTS_STORAGE_KEY);
    this.notify();
  }
}

export const MessagingDb = new MessagingDatabase();
