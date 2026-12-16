import {
  AgentProfile,
  AgentMetrics,
  AgentScheduleItem,
  AgentLead,
  AgentPropertyItem,
  AgentReservation,
  LeadPipelineStage,
  PrivateInternalNote,
  LeadActivityItem,
  PortfolioBuilding,
  PortfolioUnit,
  PortfolioUnitStatus
} from '../types/agent.ts';
import { INITIAL_PORTFOLIO_BUILDINGS } from './portfolioData.ts';
import { authClient, AuthSessionUser } from '../services/authClient.ts';

const AGENT_DB_STORAGE_KEY = 'roomee_agent_db_v2';

export const PIPELINE_STAGES: { stage: LeadPipelineStage; label: string; color: string; desc: string }[] = [
  { stage: 'NEW', label: 'NEW', color: 'bg-blue-500 text-white', desc: 'Fresh inquiries & saved search matches' },
  { stage: 'CONTACTED', label: 'CONTACTED', color: 'bg-indigo-500 text-white', desc: 'Agent engaged via secure chat/call' },
  { stage: 'VIEWING REQUESTED', label: 'VIEWING REQUESTED', color: 'bg-amber-500 text-white', desc: 'Tour date/time selected by client' },
  { stage: 'VIEWING COMPLETED', label: 'VIEWING COMPLETED', color: 'bg-teal-500 text-white', desc: 'On-site physical tour completed' },
  { stage: 'INTERESTED', label: 'INTERESTED', color: 'bg-emerald-500 text-white', desc: 'High intent, reviewing lease terms' },
  { stage: 'RESERVATION', label: 'RESERVATION', color: 'bg-purple-600 text-white', desc: 'Holding deposit in M-Pesa escrow' },
  { stage: 'CONVERTED', label: 'CONVERTED', color: 'bg-emerald-700 text-white', desc: 'Lease signed, keys handed over' },
  { stage: 'LOST', label: 'LOST', color: 'bg-slate-400 text-white', desc: 'Budget mismatch or opted out' },
];

export const INITIAL_AGENT_PROFILE: AgentProfile = {
  id: 'agt_sarah_prime',
  name: 'Sarah M. Wambui',
  firstName: 'Sarah',
  title: 'Senior Property Consultant',
  agencyName: 'Prime Homes Kenya',
  isVerified: true,
  licenseNumber: 'EARB/2026/0891',
  avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=350&q=80',
  phoneMasked: '+254 7•• ••• 512',
  email: 'sarah.wambui@primehomes.co.ke',
  rating: 4.9,
  reviewCount: 42,
  memberSince: 'March 2024',
};

// Exact metric values specified by prompt:
export const INITIAL_AGENT_METRICS: AgentMetrics = {
  activeListings: 84,
  vacantUnits: 27,
  newLeads: 19,
  todaysViewings: 8,
  reservations: 6,
  conversionRate: 18,
  commission: 84500,
  commissionFormatted: 'KSh 84,500',
};

// 8 scheduled viewings/appointments for today
export const INITIAL_SCHEDULE: AgentScheduleItem[] = [
  {
    id: 'sch_1',
    time: '09:00 AM',
    title: 'Instant Physical Viewing',
    clientName: 'Mohammed Ali',
    clientPhoneMasked: '+254 7•• ••• 419',
    clientAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'The Obsidian Loft — Unit 4B',
    unitNumber: '4B',
    address: 'Rhapta Road, Westlands',
    type: 'viewing',
    status: 'completed',
    durationMins: 30,
  },
  {
    id: 'sch_2',
    time: '10:30 AM',
    title: 'Pre-Move-In Key Handover',
    clientName: 'Faith Muthoni',
    clientPhoneMasked: '+254 7•• ••• 994',
    clientAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'Sunrise Apartments — Unit A3',
    unitNumber: 'A3',
    address: 'Riverside Drive, Kileleshwa',
    type: 'handover',
    status: 'completed',
    durationMins: 45,
  },
  {
    id: 'sch_3',
    time: '11:45 AM',
    title: 'Instant Physical Viewing',
    clientName: 'Maya Wanjiku',
    clientPhoneMasked: '+254 7•• ••• 702',
    clientAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'Al-Noor Residency — Unit A4',
    unitNumber: 'A4',
    address: 'Rhapta Road, Westlands',
    type: 'viewing',
    status: 'in_progress',
    durationMins: 30,
  },
  {
    id: 'sch_4',
    time: '01:15 PM',
    title: 'Tenant Walkthrough & Inspection',
    clientName: 'David K. Ochieng',
    clientPhoneMasked: '+254 7•• ••• 311',
    clientAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'Parklands Executive Suite — Unit 2C',
    unitNumber: '2C',
    address: '14 Parklands Avenue, Westlands',
    type: 'inspection',
    status: 'upcoming',
    durationMins: 30,
  },
  {
    id: 'sch_5',
    time: '02:30 PM',
    title: 'Instant Physical Viewing',
    clientName: 'James Kariuki',
    clientPhoneMasked: '+254 7•• ••• 882',
    clientAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
    propertyTitle: '1 Bedroom Apartment — Unit 3B',
    unitNumber: '3B',
    address: '14 Parklands Avenue, Westlands',
    type: 'viewing',
    status: 'upcoming',
    durationMins: 30,
  },
  {
    id: 'sch_6',
    time: '03:45 PM',
    title: 'Tenancy Lease Execution',
    clientName: 'Amina Nur',
    clientPhoneMasked: '+254 7•• ••• 654',
    clientAvatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'Riverside Heights — Penthouse B',
    unitNumber: 'PH-B',
    address: 'Riverside Drive, Nairobi',
    type: 'lease_signing',
    status: 'upcoming',
    durationMins: 45,
  },
  {
    id: 'sch_7',
    time: '05:00 PM',
    title: 'Instant Physical Viewing',
    clientName: 'Brian Kiprono',
    clientPhoneMasked: '+254 7•• ••• 190',
    clientAvatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'Scandi Studio — Unit 102',
    unitNumber: '102',
    address: 'Woodvale Grove, Westlands',
    type: 'viewing',
    status: 'upcoming',
    durationMins: 30,
  },
  {
    id: 'sch_8',
    time: '06:15 PM',
    title: 'Evening Sunset Tour',
    clientName: 'Cynthia Wambui',
    clientPhoneMasked: '+254 7•• ••• 775',
    clientAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
    propertyTitle: 'Sunrise Apartments — Unit A1',
    unitNumber: 'A1',
    address: 'Riverside Drive, Kileleshwa',
    type: 'viewing',
    status: 'upcoming',
    durationMins: 30,
  },
];

// Exact Lead required by prompt:
// Mohammed Ali
// Looking for: 1 Bedroom
// Budget: KSh 15K–20K
// Area: Preferred location (Westlands / Parklands)
// Last Activity: Viewed Sunrise Apartments
export const INITIAL_LEADS: AgentLead[] = [
  {
    id: 'lead_mohammed_ali',
    clientName: 'Mohammed Ali',
    lookingFor: '1 Bedroom',
    budgetFormatted: 'KSh 15K–20K',
    preferredArea: 'Preferred location (Westlands / Parklands)',
    lastActivity: 'Viewed Sunrise Apartments',
    stage: 'NEW',
    status: 'NEW',
    clientPhoneMasked: '+254 7•• ••• 419',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    timeAgo: '12m ago',
    source: 'Roomee Instant Search',
    unread: true,
    privateNotes: [
      {
        id: 'note_m1',
        author: 'Sarah (Agent)',
        text: 'Client works in Westlands near Sankara. Prioritizes units with borehole backup and high-speed fiber. Flexible on move-in between 25th and 1st of next month.',
        timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        timeFormatted: '30m ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_1',
        timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
        timeAgo: '12m ago',
        type: 'viewed_property',
        title: 'Viewed Sunrise Apartments',
        description: 'Viewed listing photos and amenities for 1 Bedroom (Unit A3).',
        actor: 'Mohammed Ali (Client)',
      },
      {
        id: 'act_2',
        timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
        timeAgo: '45m ago',
        type: 'search_match',
        title: 'Saved Search Triggered',
        description: 'Filtered for "1 Bedroom • KSh 15K-20K • Westlands".',
        actor: 'System',
      },
      {
        id: 'act_3',
        timestamp: new Date(Date.now() - 1000 * 60 * 70).toISOString(),
        timeAgo: '1h ago',
        type: 'message_sent',
        title: 'Sent inquiry via Roomee Secure Chat',
        description: '"Hello, is the property still available?"',
        actor: 'Mohammed Ali (Client)',
      },
    ],
    recommendedPropertyIds: ['prop_p1', 'prop_p2'],
  },
  {
    id: 'lead_sylvia_njeri',
    clientName: 'Sylvia Njeri',
    lookingFor: 'Bedsitter',
    budgetFormatted: 'KSh 12K–15K',
    preferredArea: 'Rhapta Road, Westlands',
    lastActivity: 'Inquired about Al-Noor Residency A4',
    stage: 'CONTACTED',
    status: 'CONTACTED',
    clientPhoneMasked: '+254 7•• ••• 338',
    avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=250&q=80',
    timeAgo: '25m ago',
    source: 'Saved Search Match',
    unread: false,
    privateNotes: [
      {
        id: 'note_s1',
        author: 'Sarah (Agent)',
        text: 'Spoke via in-app relay call. She wants low floor unit because of elderly parent visit.',
        timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        timeFormatted: '1h ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_s1',
        timestamp: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
        timeAgo: '25m ago',
        type: 'message_sent',
        title: 'Agent Sarah contacted via Masked Audio Relay',
        description: 'Discussed Al-Noor Residency Unit A4.',
        actor: 'Sarah (Agent)',
      },
    ],
  },
  {
    id: 'lead_brenda_chebet',
    clientName: 'Brenda Chebet',
    lookingFor: '2 Bedroom',
    budgetFormatted: 'KSh 30K–35K',
    preferredArea: 'Riverside Drive, Kileleshwa',
    lastActivity: 'Requested viewing for Tomorrow 11:00 AM',
    stage: 'VIEWING REQUESTED',
    status: 'VIEWING REQUESTED',
    clientPhoneMasked: '+254 7•• ••• 912',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    timeAgo: '42m ago',
    source: 'Roomee Instant Search',
    privateNotes: [
      {
        id: 'note_b1',
        author: 'Sarah (Agent)',
        text: 'Pre-qualified with proof of funds. Verified ID on Roomee Shield.',
        timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
        timeFormatted: '1.5h ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_b1',
        timestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
        timeAgo: '42m ago',
        type: 'viewing_requested',
        title: 'Viewing Requested for Riverside Heights',
        description: 'Requested instant physical tour with licensed caretaker.',
        actor: 'Brenda Chebet (Client)',
      },
    ],
  },
  {
    id: 'lead_david_ochieng',
    clientName: 'David K. Ochieng',
    lookingFor: 'Executive 1 Bedroom',
    budgetFormatted: 'KSh 22K–26K',
    preferredArea: 'Parklands Avenue',
    lastActivity: 'Completed walkthrough with Host James',
    stage: 'VIEWING COMPLETED',
    status: 'VIEWING COMPLETED',
    clientPhoneMasked: '+254 7•• ••• 311',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    timeAgo: '1h ago',
    source: 'Property Inquiry',
    privateNotes: [
      {
        id: 'note_d1',
        author: 'Sarah (Agent)',
        text: 'Loved the balcony view and smart lock. Reviewing tenancy rules regarding pets (has small dog).',
        timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        timeFormatted: '2h ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_d1',
        timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        timeAgo: '1h ago',
        type: 'viewing_completed',
        title: 'Tour Completed: Parklands Exec Suite Unit 2C',
        description: 'Checklist completed with 5-star caretaker rating.',
        actor: 'Host James (Caretaker)',
      },
    ],
  },
  {
    id: 'lead_faith_muthoni',
    clientName: 'Faith Muthoni',
    lookingFor: 'Bedsitter Studio',
    budgetFormatted: 'KSh 10K–12K',
    preferredArea: 'Kileleshwa',
    lastActivity: 'Reviewing tenancy agreement draft',
    stage: 'INTERESTED',
    status: 'INTERESTED',
    clientPhoneMasked: '+254 7•• ••• 994',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=250&q=80',
    timeAgo: '2h ago',
    source: 'Direct Referral',
    privateNotes: [
      {
        id: 'note_f1',
        author: 'Sarah (Agent)',
        text: 'Ready to submit M-Pesa holding deposit for Unit A3 as soon as lease is finalized.',
        timestamp: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
        timeFormatted: '2.3h ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_f1',
        timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        timeAgo: '2h ago',
        type: 'stage_changed',
        title: 'Moved to INTERESTED Stage',
        description: 'Client expressed intent to secure Sunrise Apartments #A3.',
        actor: 'Sarah (Agent)',
      },
    ],
  },
  {
    id: 'lead_amina_nur',
    clientName: 'Amina Nur',
    lookingFor: 'Penthouse Loft',
    budgetFormatted: 'KSh 45K–55K',
    preferredArea: 'Riverside Drive',
    lastActivity: 'KSh 18,000 Holding Deposit locked in Escrow',
    stage: 'RESERVATION',
    status: 'RESERVATION',
    clientPhoneMasked: '+254 7•• ••• 654',
    avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=250&q=80',
    timeAgo: '3h ago',
    source: 'Roomee Instant Search',
    privateNotes: [
      {
        id: 'note_a1',
        author: 'Sarah (Agent)',
        text: 'Escrow hold verified under RM-RES-8835. Landlord Ahmed approved tenant profile.',
        timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
        timeFormatted: '3h ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_a1',
        timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
        timeAgo: '3h ago',
        type: 'reservation_created',
        title: 'Holding Deposit Confirmed in Escrow',
        description: 'M-Pesa payment of KSh 18,000 held under CBK escrow guidelines.',
        actor: 'Roomee Escrow Vault',
      },
    ],
  },
  {
    id: 'lead_felix_barasa',
    clientName: 'Felix Barasa',
    lookingFor: 'Scandi Studio',
    budgetFormatted: 'KSh 16K–18K',
    preferredArea: 'Woodvale Grove',
    lastActivity: 'Lease signed & move-in pass unlocked',
    stage: 'CONVERTED',
    status: 'CONVERTED',
    clientPhoneMasked: '+254 7•• ••• 276',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=250&q=80',
    timeAgo: '1d ago',
    source: 'Saved Search Match',
    privateNotes: [
      {
        id: 'note_fb1',
        author: 'Sarah (Agent)',
        text: 'Successfully moved into Unit 102. Commission of KSh 10,000 accrued to agency ledger.',
        timestamp: new Date(Date.now() - 1000 * 60 * 1400).toISOString(),
        timeFormatted: '1d ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_fb1',
        timestamp: new Date(Date.now() - 1000 * 60 * 1400).toISOString(),
        timeAgo: '1d ago',
        type: 'stage_changed',
        title: 'Lease Executed • Move-In Complete',
        description: 'Smart key access code dispatched to tenant.',
        actor: 'System',
      },
    ],
  },
  {
    id: 'lead_evans_rotich',
    clientName: 'Evans Rotich',
    lookingFor: '3 Bedroom',
    budgetFormatted: 'KSh 20K–25K',
    preferredArea: 'Westlands',
    lastActivity: 'Declined due to budget constraint',
    stage: 'LOST',
    status: 'LOST',
    clientPhoneMasked: '+254 7•• ••• 482',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80',
    timeAgo: '2d ago',
    source: 'Property Inquiry',
    privateNotes: [
      {
        id: 'note_er1',
        author: 'Sarah (Agent)',
        text: 'Looking for 3BR under 25K in Westlands, which is below market rate (avg 45K). Keep on standby for price drops in peripheral areas (Kikuyu/Uthiru).',
        timestamp: new Date(Date.now() - 1000 * 60 * 2800).toISOString(),
        timeFormatted: '2d ago',
        isConfidential: true,
      },
    ],
    activityHistory: [
      {
        id: 'act_er1',
        timestamp: new Date(Date.now() - 1000 * 60 * 2800).toISOString(),
        timeAgo: '2d ago',
        type: 'stage_changed',
        title: 'Marked as LOST: Budget Mismatch',
        description: 'No 3-bedroom inventory matching KSh 20K budget in prime Westlands.',
        actor: 'Sarah (Agent)',
      },
    ],
  },
  // Additional leads to maintain 19 total leads as requested
  {
    id: 'lead_9',
    clientName: 'Victor Mutua',
    lookingFor: '1 Bedroom',
    budgetFormatted: 'KSh 16K–19K',
    preferredArea: 'Westlands',
    lastActivity: 'Viewed The Obsidian Loft',
    stage: 'CONTACTED',
    status: 'CONTACTED',
    clientPhoneMasked: '+254 7•• ••• 620',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    timeAgo: '3h ago',
    source: 'Property Inquiry',
    privateNotes: [],
    activityHistory: [
      {
        id: 'act_vm1',
        timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
        timeAgo: '3h ago',
        type: 'viewed_property',
        title: 'Viewed The Obsidian Loft 4B',
        actor: 'Victor Mutua',
      },
    ],
  },
  {
    id: 'lead_10',
    clientName: 'Kennedy Mwangi',
    lookingFor: '1 Bedroom Furnished',
    budgetFormatted: 'KSh 22K–25K',
    preferredArea: 'Riverside Drive',
    lastActivity: 'Saved search notification opened',
    stage: 'NEW',
    status: 'NEW',
    clientPhoneMasked: '+254 7•• ••• 501',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
    timeAgo: '4h ago',
    source: 'Direct Referral',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_11',
    clientName: 'Mercy Achieng',
    lookingFor: 'Bedsitter',
    budgetFormatted: 'KSh 10K–12K',
    preferredArea: 'Kileleshwa',
    lastActivity: 'Viewed Sunrise Apartments A1',
    stage: 'NEW',
    status: 'NEW',
    clientPhoneMasked: '+254 7•• ••• 844',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    timeAgo: '5h ago',
    source: 'Saved Search Match',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_12',
    clientName: 'Dennis Rotich',
    lookingFor: 'Studio',
    budgetFormatted: 'KSh 18K',
    preferredArea: 'Westlands',
    lastActivity: 'Inquired about parking spot',
    stage: 'CONTACTED',
    status: 'CONTACTED',
    clientPhoneMasked: '+254 7•• ••• 219',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
    timeAgo: '6h ago',
    source: 'Property Inquiry',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_13',
    clientName: 'Grace Wangari',
    lookingFor: '2 Bedroom',
    budgetFormatted: 'KSh 28K–34K',
    preferredArea: 'Parklands',
    lastActivity: 'Viewing requested for Friday',
    stage: 'VIEWING REQUESTED',
    status: 'VIEWING REQUESTED',
    clientPhoneMasked: '+254 7•• ••• 735',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
    timeAgo: '7h ago',
    source: 'Roomee Instant Search',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_14',
    clientName: 'Esther Moraa',
    lookingFor: 'Studio',
    budgetFormatted: 'KSh 14K–16K',
    preferredArea: 'Rhapta Road',
    lastActivity: 'Viewed Al-Noor Residency',
    stage: 'VIEWING COMPLETED',
    status: 'VIEWING COMPLETED',
    clientPhoneMasked: '+254 7•• ••• 193',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
    timeAgo: '8h ago',
    source: 'Direct Referral',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_15',
    clientName: 'Samuel Gitau',
    lookingFor: 'Penthouse',
    budgetFormatted: 'KSh 50K–60K',
    preferredArea: 'Westlands',
    lastActivity: 'Requested tenancy rules PDF',
    stage: 'INTERESTED',
    status: 'INTERESTED',
    clientPhoneMasked: '+254 7•• ••• 990',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    timeAgo: '9h ago',
    source: 'Property Inquiry',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_16',
    clientName: 'Faith Wanza',
    lookingFor: 'Bedsitter',
    budgetFormatted: 'KSh 10K',
    preferredArea: 'Kileleshwa',
    lastActivity: 'New lead from saved search',
    stage: 'NEW',
    status: 'NEW',
    clientPhoneMasked: '+254 7•• ••• 814',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    timeAgo: '10h ago',
    source: 'Saved Search Match',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_17',
    clientName: 'Patrick Omondi',
    lookingFor: '2 Bedroom',
    budgetFormatted: 'KSh 30K',
    preferredArea: 'Parklands',
    lastActivity: 'Inquired about service charge',
    stage: 'CONTACTED',
    status: 'CONTACTED',
    clientPhoneMasked: '+254 7•• ••• 667',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    timeAgo: '11h ago',
    source: 'Roomee Instant Search',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_18',
    clientName: 'Leila Hassan',
    lookingFor: '1 Bedroom',
    budgetFormatted: 'KSh 18K',
    preferredArea: 'Westlands',
    lastActivity: 'Viewed Parklands 1 Bedroom',
    stage: 'NEW',
    status: 'NEW',
    clientPhoneMasked: '+254 7•• ••• 115',
    avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=200&q=80',
    timeAgo: '12h ago',
    source: 'Roomee Instant Search',
    privateNotes: [],
    activityHistory: [],
  },
  {
    id: 'lead_19',
    clientName: 'Titus Musyoka',
    lookingFor: 'Studio',
    budgetFormatted: 'KSh 15K',
    preferredArea: 'Rhapta Road',
    lastActivity: 'Tour completed yesterday',
    stage: 'VIEWING COMPLETED',
    status: 'VIEWING COMPLETED',
    clientPhoneMasked: '+254 7•• ••• 808',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
    timeAgo: '1d ago',
    source: 'Direct Referral',
    privateNotes: [],
    activityHistory: [],
  },
];

// Top performing properties from the 84 active listings
export const INITIAL_PROPERTIES: AgentPropertyItem[] = [
  {
    id: 'prop_p1',
    title: 'Sunrise Apartments',
    unitNumber: 'Unit A3',
    neighborhood: 'Kileleshwa',
    address: 'Riverside Drive, Nairobi',
    rentMonthly: 11000,
    rentFormatted: 'KSh 11,000/mo',
    bedrooms: 0,
    bathrooms: 1,
    image: 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=600&q=80',
    status: 'RESERVED',
    viewsCount: 1248,
    viewingRequestsCount: 31,
    inquiriesCount: 93,
    daysOnMarket: 4,
    performanceTag: 'Top Performer',
  },
  {
    id: 'prop_p2',
    title: '1 Bedroom Apartment',
    unitNumber: 'Unit 3B',
    neighborhood: 'Westlands',
    address: '14 Parklands Avenue, Nairobi',
    rentMonthly: 18000,
    rentFormatted: 'KSh 18,000/mo',
    bedrooms: 1,
    bathrooms: 1,
    image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
    status: 'VACANT',
    viewsCount: 940,
    viewingRequestsCount: 24,
    inquiriesCount: 68,
    daysOnMarket: 2,
    performanceTag: 'High Demand',
  },
  {
    id: 'prop_p3',
    title: 'The Obsidian Loft',
    unitNumber: 'Unit 4B',
    neighborhood: 'Westlands',
    address: 'Rhapta Road, Nairobi',
    rentMonthly: 18000,
    rentFormatted: 'KSh 18,000/mo',
    bedrooms: 1,
    bathrooms: 1,
    image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80',
    status: 'VACANT',
    viewsCount: 812,
    viewingRequestsCount: 19,
    inquiriesCount: 54,
    daysOnMarket: 3,
    performanceTag: 'Fast Mover',
  },
  {
    id: 'prop_p4',
    title: 'Al-Noor Residency',
    unitNumber: 'Unit A4',
    neighborhood: 'Westlands',
    address: 'Rhapta Road, Nairobi',
    rentMonthly: 14000,
    rentFormatted: 'KSh 14,000/mo',
    bedrooms: 0,
    bathrooms: 1,
    image: 'https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=600&q=80',
    status: 'VACANT',
    viewsCount: 650,
    viewingRequestsCount: 16,
    inquiriesCount: 42,
    daysOnMarket: 5,
  },
  {
    id: 'prop_p5',
    title: 'Riverside Executive Studios',
    unitNumber: 'Unit 2C',
    neighborhood: 'Riverside',
    address: 'Riverside Drive, Nairobi',
    rentMonthly: 22000,
    rentFormatted: 'KSh 22,000/mo',
    bedrooms: 1,
    bathrooms: 1,
    image: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80',
    status: 'OCCUPIED',
    viewsCount: 512,
    viewingRequestsCount: 11,
    inquiriesCount: 30,
    daysOnMarket: 14,
  },
];

// 6 Recent Reservations (accumulating the KSh 84,500 commission)
export const INITIAL_RESERVATIONS: AgentReservation[] = [
  {
    id: 'res_1',
    reservationCode: 'RM-RES-8841',
    unitTitle: 'Sunrise Apartments — Unit A3',
    unitNumber: 'A3',
    propertyAddress: 'Riverside Drive, Kileleshwa',
    tenantName: 'Faith Muthoni',
    tenantAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    depositAmount: 11000,
    depositFormatted: 'KSh 11,000',
    commissionEarned: 16500,
    commissionFormatted: 'KSh 16,500',
    date: 'Today • 08:30 AM',
    status: 'LOCKED_IN_ESCROW',
  },
  {
    id: 'res_2',
    reservationCode: 'RM-RES-8835',
    unitTitle: '1 Bedroom Apartment — Unit 3B',
    unitNumber: '3B',
    propertyAddress: '14 Parklands Avenue, Westlands',
    tenantName: 'Mohammed Ali',
    tenantAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    depositAmount: 18000,
    depositFormatted: 'KSh 18,000',
    commissionEarned: 18000,
    commissionFormatted: 'KSh 18,000',
    date: 'Yesterday',
    status: 'LOCKED_IN_ESCROW',
  },
  {
    id: 'res_3',
    reservationCode: 'RM-RES-8820',
    unitTitle: 'The Obsidian Loft — Unit 4B',
    unitNumber: '4B',
    propertyAddress: 'Rhapta Road, Westlands',
    tenantName: 'Maya Wanjiku',
    tenantAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    depositAmount: 18000,
    depositFormatted: 'KSh 18,000',
    commissionEarned: 18000,
    commissionFormatted: 'KSh 18,000',
    date: '2 days ago',
    status: 'LEASE_PENDING',
  },
  {
    id: 'res_4',
    reservationCode: 'RM-RES-8812',
    unitTitle: 'Al-Noor Residency — Unit A4',
    unitNumber: 'A4',
    propertyAddress: 'Rhapta Road, Westlands',
    tenantName: 'Hellen Kwamboka',
    tenantAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
    depositAmount: 14000,
    depositFormatted: 'KSh 14,000',
    commissionEarned: 14000,
    commissionFormatted: 'KSh 14,000',
    date: '3 days ago',
    status: 'MOVE_IN_READY',
  },
  {
    id: 'res_5',
    reservationCode: 'RM-RES-8798',
    unitTitle: 'Scandi Studio — Unit 102',
    unitNumber: '102',
    propertyAddress: 'Woodvale Grove, Westlands',
    tenantName: 'Felix Barasa',
    tenantAvatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=200&q=80',
    depositAmount: 10000,
    depositFormatted: 'KSh 10,000',
    commissionEarned: 10000,
    commissionFormatted: 'KSh 10,000',
    date: '4 days ago',
    status: 'COMPLETED',
  },
  {
    id: 'res_6',
    reservationCode: 'RM-RES-8784',
    unitTitle: 'Riverside Studio — Unit 3C',
    unitNumber: '3C',
    propertyAddress: 'Riverside Drive, Nairobi',
    tenantName: 'Evans Kipkoech',
    tenantAvatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
    depositAmount: 8000,
    depositFormatted: 'KSh 8,000',
    commissionEarned: 8000,
    commissionFormatted: 'KSh 8,000',
    date: '5 days ago',
    status: 'COMPLETED',
  },
];

class AgentDatabase {
  private profile: AgentProfile;
  private metrics: AgentMetrics;
  private schedule: AgentScheduleItem[];
  private leads: AgentLead[];
  private properties: AgentPropertyItem[];
  private reservations: AgentReservation[];
  private portfolioBuildings: PortfolioBuilding[];
  private activeSessionUserId: string | null = null;
  private listeners: (() => void)[] = [];

  constructor() {
    this.profile = INITIAL_AGENT_PROFILE;
    this.metrics = INITIAL_AGENT_METRICS;
    this.schedule = INITIAL_SCHEDULE;
    this.leads = INITIAL_LEADS;
    this.properties = INITIAL_PROPERTIES;
    this.reservations = INITIAL_RESERVATIONS;
    this.portfolioBuildings = INITIAL_PORTFOLIO_BUILDINGS;
    this.loadState();
  }

  private getScopedKey(): string {
    if (this.activeSessionUserId && this.activeSessionUserId.startsWith('usr_')) {
      return `${AGENT_DB_STORAGE_KEY}_${this.activeSessionUserId}`;
    }
    return AGENT_DB_STORAGE_KEY;
  }

  private createFreshStateForUser(user: AuthSessionUser) {
    const firstName = (user.fullName || 'Agent').trim().split(/\s+/)[0] || 'Agent';
    const isVerified = user.verificationStatus === 'verified';
    return {
      profile: {
        id: user.id,
        name: user.fullName || 'New Agent',
        firstName,
        title: 'Property Agent',
        agencyName: 'Independent Agency',
        isVerified,
        licenseNumber: isVerified ? 'EARB/VERIFIED' : 'PENDING-VERIFICATION',
        avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=350&q=80',
        phoneMasked: user.phoneE164 || '+254 7•• ••• •••',
        email: user.email || '',
        rating: 5.0,
        reviewCount: 0,
        memberSince: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      } as AgentProfile,
      metrics: {
        activeListings: 0,
        vacantUnits: 0,
        newLeads: 0,
        todaysViewings: 0,
        reservations: 0,
        conversionRate: 0,
        commission: 0,
        commissionFormatted: 'KSh 0',
      } as AgentMetrics,
      schedule: [] as AgentScheduleItem[],
      leads: [] as AgentLead[],
      properties: [] as AgentPropertyItem[],
      reservations: [] as AgentReservation[],
      portfolioBuildings: [] as PortfolioBuilding[],
    };
  }

  public syncWithSessionUser(user: AuthSessionUser | null): void {
    const nextUserId = user?.id || null;
    if (this.activeSessionUserId === nextUserId) {
      if (user && nextUserId?.startsWith('usr_')) {
        const isVerified = user.verificationStatus === 'verified';
        if (this.profile.isVerified !== isVerified) {
          this.profile = {
            ...this.profile,
            isVerified,
            licenseNumber: isVerified ? 'EARB/VERIFIED' : 'PENDING-VERIFICATION',
          };
          this.saveState();
        }
      }
      return;
    }

    this.activeSessionUserId = nextUserId;
    if (user && user.id.startsWith('usr_')) {
      const fresh = this.createFreshStateForUser(user);
      this.profile = fresh.profile;
      this.metrics = fresh.metrics;
      this.schedule = fresh.schedule;
      this.leads = fresh.leads;
      this.properties = fresh.properties;
      this.reservations = fresh.reservations;
      this.portfolioBuildings = fresh.portfolioBuildings;
      this.loadState();
      const isVerified = user.verificationStatus === 'verified';
      this.profile = {
        ...this.profile,
        id: user.id,
        name: user.fullName || this.profile.name,
        email: user.email || this.profile.email,
        isVerified,
        licenseNumber: isVerified ? 'EARB/VERIFIED' : 'PENDING-VERIFICATION',
      };
      this.notify();
    } else {
      this.profile = INITIAL_AGENT_PROFILE;
      this.metrics = INITIAL_AGENT_METRICS;
      this.schedule = INITIAL_SCHEDULE;
      this.leads = INITIAL_LEADS;
      this.properties = INITIAL_PROPERTIES;
      this.reservations = INITIAL_RESERVATIONS;
      this.portfolioBuildings = INITIAL_PORTFOLIO_BUILDINGS;
      this.loadState();
      this.notify();
    }
  }

  public canAccountManageListings(): { allowed: boolean; reason?: string } {
    const sessionUser = authClient.getStoredUser();
    if (sessionUser?.id?.startsWith('usr_') && sessionUser.verificationStatus !== 'verified') {
      if (sessionUser.verificationStatus === 'pending') {
        return {
          allowed: false,
          reason:
            'Your agent account verification is currently pending review. You cannot list or manage properties until Super Admin approval.',
        };
      }
      return {
        allowed: false,
        reason:
          'Complete agent account & EARB verification first. Unverified accounts cannot list or manage properties.',
      };
    }
    return { allowed: true };
  }

  private assertCanManageListings(): void {
    const check = this.canAccountManageListings();
    if (!check.allowed) {
      throw new Error(`VERIFICATION_REQUIRED: ${check.reason || 'Agent account verification required.'}`);
    }
  }

  private loadState() {
    try {
      const stored = localStorage.getItem(this.getScopedKey());
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.profile) this.profile = parsed.profile;
        if (parsed.metrics) this.metrics = parsed.metrics;
        if (parsed.schedule) this.schedule = parsed.schedule;
        if (parsed.leads) this.leads = parsed.leads;
        if (parsed.properties) this.properties = parsed.properties;
        if (parsed.reservations) this.reservations = parsed.reservations;
        if (parsed.portfolioBuildings) this.portfolioBuildings = parsed.portfolioBuildings;
      }
    } catch (e) {
      console.warn('Failed to load agent database from storage', e);
    }
  }

  private saveState() {
    try {
      localStorage.setItem(
        this.getScopedKey(),
        JSON.stringify({
          profile: this.profile,
          metrics: this.metrics,
          schedule: this.schedule,
          leads: this.leads,
          properties: this.properties,
          reservations: this.reservations,
          portfolioBuildings: this.portfolioBuildings,
        })
      );
    } catch (e) {
      console.warn('Failed to save agent database to storage', e);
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

  public getProfile(): AgentProfile {
    return { ...this.profile };
  }

  public getMetrics(): AgentMetrics {
    return { ...this.metrics };
  }

  public getSchedule(): AgentScheduleItem[] {
    return [...this.schedule];
  }

  public getLeads(): AgentLead[] {
    return [...this.leads];
  }

  public getLeadById(id: string): AgentLead | undefined {
    return this.leads.find((l) => l.id === id);
  }

  public getProperties(): AgentPropertyItem[] {
    return [...this.properties];
  }

  public getReservations(): AgentReservation[] {
    return [...this.reservations];
  }

  // =========================================================================
  // PORTFOLIO MANAGEMENT METHODS (With Strict Authorization Boundary)
  // =========================================================================

  public getPortfolioBuildings(): PortfolioBuilding[] {
    return [...this.portfolioBuildings];
  }

  public getPortfolioBuildingById(id: string): PortfolioBuilding | undefined {
    return this.portfolioBuildings.find((b) => b.id === id);
  }

  public isAgentAuthorizedForBuilding(buildingId: string): boolean {
    const building = this.portfolioBuildings.find((b) => b.id === buildingId);
    return !!building?.isAuthorized;
  }

  /**
   * Update Unit Status (Vacant, Occupied, Reserved, Pending Verification, Needs Attention)
   * Strictly enforces: Do not allow an agent to edit properties outside their assigned portfolio.
   */
  public updateUnitStatus(buildingId: string, unitId: string, newStatus: PortfolioUnitStatus): void {
    this.assertCanManageListings();
    const building = this.portfolioBuildings.find((b) => b.id === buildingId);
    if (!building) throw new Error('Building not found');
    if (!building.isAuthorized) {
      throw new Error(`AUTHORIZATION_DENIED: Agent is not authorized to edit units in "${building.name}". Managed by ${building.landlordName}.`);
    }

    const updatedUnits = building.units.map((u) => (u.id === unitId ? { ...u, status: newStatus } : u));
    this.portfolioBuildings = this.portfolioBuildings.map((b) =>
      b.id === buildingId ? { ...b, units: updatedUnits } : b
    );

    this.recalculatePortfolioMetrics();
    this.saveState();
  }

  /**
   * Update Unit Details (rent, deposit, furnishing, etc.)
   * Strictly enforces: Do not allow an agent to edit properties outside their assigned portfolio.
   */
  public updateUnitDetails(buildingId: string, unitId: string, updates: Partial<PortfolioUnit>): void {
    this.assertCanManageListings();
    const building = this.portfolioBuildings.find((b) => b.id === buildingId);
    if (!building) throw new Error('Building not found');
    if (!building.isAuthorized) {
      throw new Error(`AUTHORIZATION_DENIED: Agent is not authorized to edit units in "${building.name}". Managed by ${building.landlordName}.`);
    }

    const updatedUnits = building.units.map((u) => {
      if (u.id === unitId) {
        const merged = { ...u, ...updates };
        if (updates.rentMonthly && !updates.rentFormatted) {
          merged.rentFormatted = `KSh ${updates.rentMonthly.toLocaleString()}`;
        }
        return merged;
      }
      return u;
    });

    this.portfolioBuildings = this.portfolioBuildings.map((b) =>
      b.id === buildingId ? { ...b, units: updatedUnits } : b
    );

    this.recalculatePortfolioMetrics();
    this.saveState();
  }

  /**
   * Add Unit to Building
   * Strictly enforces: Do not allow an agent to edit properties outside their assigned portfolio.
   */
  public addUnitToBuilding(buildingId: string, unitData: Omit<PortfolioUnit, 'id'>): PortfolioUnit {
    this.assertCanManageListings();
    const building = this.portfolioBuildings.find((b) => b.id === buildingId);
    if (!building) throw new Error('Building not found');
    if (!building.isAuthorized) {
      throw new Error(`AUTHORIZATION_DENIED: Agent is not authorized to add units to "${building.name}". Managed by ${building.landlordName}.`);
    }

    const newUnit: PortfolioUnit = {
      ...unitData,
      id: `u_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    };

    const updatedUnits = [...building.units, newUnit];
    this.portfolioBuildings = this.portfolioBuildings.map((b) =>
      b.id === buildingId ? { ...b, totalUnits: updatedUnits.length, units: updatedUnits } : b
    );

    this.recalculatePortfolioMetrics();
    this.saveState();
    return newUnit;
  }

  /**
   * Toggle Published / Paused Listing
   * Strictly enforces: Do not allow an agent to edit properties outside their assigned portfolio.
   */
  public toggleBuildingListing(buildingId: string): boolean {
    this.assertCanManageListings();
    const building = this.portfolioBuildings.find((b) => b.id === buildingId);
    if (!building) throw new Error('Building not found');
    if (!building.isAuthorized) {
      throw new Error(`AUTHORIZATION_DENIED: Agent is not authorized to change listing status of "${building.name}". Managed by ${building.landlordName}.`);
    }

    const newStatus = !building.isPublished;
    this.portfolioBuildings = this.portfolioBuildings.map((b) =>
      b.id === buildingId ? { ...b, isPublished: newStatus } : b
    );
    this.saveState();
    return newStatus;
  }

  /**
   * Update Building Information (name, location, etc.)
   * Strictly enforces: Do not allow an agent to edit properties outside their assigned portfolio.
   */
  public updateBuildingDetails(buildingId: string, updates: Partial<PortfolioBuilding>): void {
    this.assertCanManageListings();
    const building = this.portfolioBuildings.find((b) => b.id === buildingId);
    if (!building) throw new Error('Building not found');
    if (!building.isAuthorized) {
      throw new Error(`AUTHORIZATION_DENIED: Agent is not authorized to edit "${building.name}". Managed by ${building.landlordName}.`);
    }

    this.portfolioBuildings = this.portfolioBuildings.map((b) =>
      b.id === buildingId ? { ...b, ...updates } : b
    );
    this.saveState();
  }

  private recalculatePortfolioMetrics(): void {
    const authorizedBuildings = this.portfolioBuildings.filter((b) => b.isAuthorized);
    let totalUnits = 0;
    let vacantUnits = 0;
    authorizedBuildings.forEach((b) => {
      totalUnits += b.units.length;
      vacantUnits += b.units.filter((u) => u.status === 'VACANT').length;
    });

    this.metrics = {
      ...this.metrics,
      activeListings: totalUnits,
      vacantUnits: vacantUnits,
    };
  }

  /**
   * Advance or update Lead to any of the 8 Pipeline Stages
   */
  public updateLeadStage(leadId: string, stage: LeadPipelineStage, actor: string = 'Sarah (Agent)'): AgentLead | undefined {
    const lead = this.leads.find((l) => l.id === leadId);
    if (!lead) return undefined;

    const previousStage = lead.stage;
    const now = new Date();
    const timeAgo = 'Just now';

    const activityItem: LeadActivityItem = {
      id: `act_${Date.now()}`,
      timestamp: now.toISOString(),
      timeAgo,
      type: 'stage_changed',
      title: `Moved pipeline stage: ${previousStage} → ${stage}`,
      description: `Stage changed by ${actor}`,
      actor,
    };

    const updatedLead: AgentLead = {
      ...lead,
      stage,
      status: stage,
      unread: false,
      lastActivity: `Stage changed to ${stage}`,
      activityHistory: [activityItem, ...lead.activityHistory],
    };

    this.leads = this.leads.map((l) => (l.id === leadId ? updatedLead : l));
    this.saveState();
    return updatedLead;
  }

  /**
   * Add a strictly confidential private internal note
   */
  public addPrivateNote(leadId: string, noteText: string, author: string = 'Sarah (Agent)'): PrivateInternalNote {
    const lead = this.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error('Lead not found');

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newNote: PrivateInternalNote = {
      id: `note_${Date.now()}`,
      author,
      text: noteText.trim(),
      timestamp: now.toISOString(),
      timeFormatted,
      isConfidential: true,
    };

    const activityItem: LeadActivityItem = {
      id: `act_note_${Date.now()}`,
      timestamp: now.toISOString(),
      timeAgo: 'Just now',
      type: 'note_added',
      title: 'Added private internal agent note',
      description: `Confidential note added by ${author}`,
      actor: author,
    };

    const updatedLead: AgentLead = {
      ...lead,
      privateNotes: [newNote, ...lead.privateNotes],
      activityHistory: [activityItem, ...lead.activityHistory],
      lastActivity: 'Internal note added',
    };

    this.leads = this.leads.map((l) => (l.id === leadId ? updatedLead : l));
    this.saveState();
    return newNote;
  }

  /**
   * Schedule Viewing for Lead
   */
  public scheduleViewingForLead(
    leadId: string,
    propertyTitle: string,
    date: string,
    time: string,
    hostName: string = 'James Kariuki'
  ): AgentScheduleItem {
    const lead = this.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error('Lead not found');

    const now = new Date();
    const newSchedule: AgentScheduleItem = {
      id: `sch_${Date.now()}`,
      time: `${time}`,
      title: `Viewing with ${lead.clientName}`,
      clientName: lead.clientName,
      clientPhoneMasked: lead.clientPhoneMasked,
      clientAvatar: lead.avatar,
      propertyTitle,
      unitNumber: 'Assigned Unit',
      address: lead.preferredArea || 'Westlands, Nairobi',
      type: 'viewing',
      status: 'upcoming',
      durationMins: 30,
    };

    this.schedule = [newSchedule, ...this.schedule];

    const activityItem: LeadActivityItem = {
      id: `act_viewing_${Date.now()}`,
      timestamp: now.toISOString(),
      timeAgo: 'Just now',
      type: 'viewing_requested',
      title: `Scheduled viewing for ${propertyTitle}`,
      description: `Date: ${date} at ${time} with host ${hostName}`,
      actor: 'Sarah (Agent)',
    };

    const updatedLead: AgentLead = {
      ...lead,
      stage: 'VIEWING REQUESTED',
      status: 'VIEWING REQUESTED',
      lastActivity: `Scheduled tour for ${propertyTitle} on ${date}`,
      scheduledViewing: {
        date,
        time,
        propertyTitle,
        hostName,
      },
      activityHistory: [activityItem, ...lead.activityHistory],
    };

    this.leads = this.leads.map((l) => (l.id === leadId ? updatedLead : l));
    this.metrics = {
      ...this.metrics,
      todaysViewings: this.metrics.todaysViewings + 1,
    };

    this.saveState();
    return newSchedule;
  }

  /**
   * Recommend Property to Lead
   */
  public recommendPropertyToLead(leadId: string, propertyId: string, propertyTitle: string, rentFormatted: string): void {
    const lead = this.leads.find((l) => l.id === leadId);
    if (!lead) throw new Error('Lead not found');

    const now = new Date();
    const activityItem: LeadActivityItem = {
      id: `act_rec_${Date.now()}`,
      timestamp: now.toISOString(),
      timeAgo: 'Just now',
      type: 'recommendation_sent',
      title: `Recommended Property: ${propertyTitle}`,
      description: `Shared listing (${rentFormatted}) with client via in-app match`,
      actor: 'Sarah (Agent)',
    };

    const existingRecs = lead.recommendedPropertyIds || [];
    const updatedLead: AgentLead = {
      ...lead,
      recommendedPropertyIds: Array.from(new Set([...existingRecs, propertyId])),
      lastActivity: `Recommended ${propertyTitle}`,
      activityHistory: [activityItem, ...lead.activityHistory],
    };

    this.leads = this.leads.map((l) => (l.id === leadId ? updatedLead : l));
    this.saveState();
  }

  public completeScheduleItem(scheduleId: string) {
    this.schedule = this.schedule.map((s) => (s.id === scheduleId ? { ...s, status: 'completed' } : s));
    this.saveState();
  }

  public resetToDefaults() {
    this.profile = INITIAL_AGENT_PROFILE;
    this.metrics = INITIAL_AGENT_METRICS;
    this.schedule = INITIAL_SCHEDULE;
    this.leads = INITIAL_LEADS;
    this.properties = INITIAL_PROPERTIES;
    this.reservations = INITIAL_RESERVATIONS;
    this.portfolioBuildings = INITIAL_PORTFOLIO_BUILDINGS;
    localStorage.removeItem(AGENT_DB_STORAGE_KEY);
    this.notify();
  }
}

export const AgentDb = new AgentDatabase();
