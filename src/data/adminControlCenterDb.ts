/**
 * Roomee Admin Control Center Data Engine & State Store
 * Centralized observable store powering the desktop-first Admin Control Center.
 */

import { MOCK_PROPERTIES, CARETAKERS } from './mockData.ts';
import { LandlordDb } from './landlordDb.ts';
import { SafetyIncidentsDb } from './safetyIncidentsDb.ts';
import { RiskSignalsEngine } from './riskSignalsDb.ts';
import { ReviewsDb } from './reviewsDb.ts';
import { SEED_TRUST_PROFILES } from './trustProfilesDb.ts';
import { INITIAL_AGENT_PROFILE, INITIAL_AGENT_METRICS } from './agentDb.ts';

// -------------------------------------------------------------
// Type Definitions
// -------------------------------------------------------------

export type AdminSidebarSection =
  | 'overview'
  | 'marketplace'
  | 'kyc_verification'
  | 'kyc_policy'
  | 'finance'
  | 'payment_gateways'
  | 'users'
  | 'properties'
  | 'viewings'
  | 'reservations'
  | 'payments'
  | 'safety'
  | 'reviews'
  | 'promotions'
  | 'subscriptions'
  | 'notifications'
  | 'analytics'
  | 'cms'
  | 'support'
  | 'audit_logs'
  | 'system_settings'
  | 'email_templates'
  | 'rbac_audit'
  | 'database_audit';

export type UserSubcategory = 'hunters' | 'landlords' | 'hosts' | 'agents' | 'agencies';
export type PropertySubcategory = 'units' | 'vacancies' | 'verification' | 'duplicates' | 'ranking';
export type ViewingSubcategory = 'instant_requests' | 'scheduled_viewings' | 'disputes' | 'host_coverage';
export type PaymentSubcategory = 'transactions' | 'refunds' | 'payouts';
export type SafetySubcategory = 'fraud_reports' | 'user_reports' | 'risk_signals';

export interface AdminKPIs {
  totalUsers: number;
  activeProperties: number;
  vacantUnits: number;
  hostsOnline: number;
  viewNowRequestsToday: number;
  completedViewings: number;
  reservations: number;
  grossTransactionValue: number; // in KSh
  platformRevenue: number; // in KSh
  openSafetyCases: number;
  pendingVerification: number;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  role: 'HUNTER' | 'LANDLORD' | 'HOST' | 'AGENT' | 'AGENCY';
  email: string;
  phone: string; // phone with redaction preview
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'VERIFIED';
  joinedDate: string;
  location: string;
  details: {
    nationalIdRedacted: string;
    viewingsCount?: number;
    propertiesCount?: number;
    agencyName?: string;
    licenseNumber?: string;
    rating?: number;
    balanceHeldKsh?: number;
    isOnline?: boolean;
    verificationBadge?: boolean;
  };
}

export interface AdminPropertyUnit {
  id: string;
  propertyId: string;
  propertyTitle: string;
  unitNumber: string;
  unitType: string;
  monthlyRent: number;
  status: 'VACANT' | 'OCCUPIED' | 'RESERVED' | 'MAINTENANCE';
  floor: number;
  featuredAmenities: string[];
  lastInspected: string;
}

export interface AdminInstantRequest {
  id: string;
  hunterName: string;
  hostName: string;
  propertyTitle: string;
  neighborhood: string;
  status: 'DISPATCHING' | 'ACCEPTED' | 'HOST_EN_ROUTE' | 'IN_VIEWING' | 'COMPLETED' | 'CANCELLED';
  eta: string;
  requestedAt: string;
  escrowFee: number;
  lockOverrideAvailable: boolean;
}

export interface AdminViewingDispute {
  id: string;
  viewingId: string;
  hunterName: string;
  hostName: string;
  propertyTitle: string;
  disputeReason: string;
  claimedAmount: number;
  status: 'OPEN' | 'INVESTIGATING' | 'REFUNDED_TO_HUNTER' | 'RELEASED_TO_HOST' | 'DISMISSED';
  filedAt: string;
  notes?: string;
}

export interface AdminTransaction {
  id: string;
  type: 'VIEWING_FEE' | 'HOLDING_DEPOSIT' | 'RENT_DEPOSIT' | 'HOST_PAYOUT' | 'SUBSCRIPTION';
  user: string;
  recipient: string;
  amount: number;
  fee: number;
  method: 'M-PESA' | 'CARD' | 'BANK_TRANSFER';
  reference: string;
  timestamp: string;
  status: 'COMPLETED' | 'ESCROW_HELD' | 'REFUNDED' | 'FAILED';
}

export interface AdminRefundRequest {
  id: string;
  transactionId: string;
  user: string;
  amount: number;
  reason: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminDecisionBy?: string;
}

export interface AdminPayoutBatch {
  id: string;
  recipientType: 'HOST' | 'LANDLORD' | 'AGENT';
  recipientName: string;
  amount: number;
  unitsCount: number;
  scheduledDate: string;
  status: 'SCHEDULED' | 'PROCESSING' | 'PAID' | 'FAILED';
  channel: string;
}

export interface AdminSubscription {
  id: string;
  subscriberName: string;
  type: 'LANDLORD_PRO' | 'AGENCY_ENTERPRISE' | 'HOST_PREMIER';
  monthlyFee: number;
  status: 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'CANCELLED';
  renewalDate: string;
  listingsIncluded: number;
}

export interface AdminSupportTicket {
  id: string;
  userName: string;
  userRole: string;
  subject: string;
  category: 'VIEWING_ACCESS' | 'PAYMENT_ESCROW' | 'ACCOUNT_VERIFY' | 'DISPUTE';
  priority: 'URGENT' | 'HIGH' | 'NORMAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
  lastReply: string;
  messages: { sender: string; text: string; time: string }[];
}

export interface AdminAuditLog {
  id: string;
  timestamp: string;
  adminName: string;
  action: string;
  target: string;
  outcome: 'SUCCESS' | 'WARNING' | 'FAILED';
  ipAddress: string;
  details: string;
}

export interface AdminCmsNotice {
  id: string;
  title: string;
  audience: 'ALL' | 'HUNTERS' | 'HOSTS' | 'LANDLORDS';
  content: string;
  isActive: boolean;
  priority: 'BANNER' | 'MODAL' | 'FEED';
  updatedAt: string;
}

export interface AdminSystemSettings {
  instantViewingFee: number;
  holdingDepositDefault: number;
  reservationGraceHours: number;
  hostDispatchRadiusKm: number;
  platformTakeRatePercent: number;
  emergencySmartLockBypass: boolean;
  maintenanceMode: boolean;
  smsGatewayStatus: 'ONLINE' | 'DEGRADED';
  mpesaSandboxMode: boolean;
}

// -------------------------------------------------------------
// Seed Store Initial State
// -------------------------------------------------------------

const SEED_USERS: AdminUserRecord[] = [
  {
    id: 'usr_h_01',
    name: 'Maya Wanjiku',
    role: 'HUNTER',
    email: 'maya.wanjiku@gmail.com',
    phone: '+254 712 ••• 441',
    status: 'ACTIVE',
    joinedDate: 'Jan 2026',
    location: 'Westlands, Nairobi',
    details: {
      nationalIdRedacted: '32••••18',
      viewingsCount: 8,
      rating: 5.0,
      balanceHeldKsh: 145000,
    },
  },
  {
    id: 'usr_h_02',
    name: 'Jordan Kariuki',
    role: 'HUNTER',
    email: 'jordan.k@outlook.com',
    phone: '+254 722 ••• 882',
    status: 'ACTIVE',
    joinedDate: 'Feb 2026',
    location: 'Kilimani, Nairobi',
    details: {
      nationalIdRedacted: '28••••90',
      viewingsCount: 5,
      rating: 4.9,
    },
  },
  {
    id: 'usr_h_03',
    name: 'Liam Kiprono',
    role: 'HUNTER',
    email: 'liam.kiprono@techke.co',
    phone: '+254 733 ••• 190',
    status: 'ACTIVE',
    joinedDate: 'Jan 2026',
    location: 'Parklands, Nairobi',
    details: {
      nationalIdRedacted: '31••••45',
      viewingsCount: 12,
      rating: 4.8,
      balanceHeldKsh: 191000,
    },
  },
  {
    id: 'usr_l_01',
    name: 'Samuel Gathii',
    role: 'LANDLORD',
    email: 'samuel.gathii@zenithrealty.co.ke',
    phone: '+254 711 ••• 320',
    status: 'VERIFIED',
    joinedDate: 'Nov 2025',
    location: 'Kileleshwa, Nairobi',
    details: {
      nationalIdRedacted: '11••••76',
      propertiesCount: 3,
      verificationBadge: true,
      balanceHeldKsh: 480000,
    },
  },
  {
    id: 'usr_l_02',
    name: 'Ahmed Properties Ltd',
    role: 'LANDLORD',
    email: 'mgmt@ahmedproperties.co.ke',
    phone: '+254 720 ••• 110',
    status: 'VERIFIED',
    joinedDate: 'Dec 2025',
    location: 'Parklands, Nairobi',
    details: {
      nationalIdRedacted: 'CPR/2018/••••',
      propertiesCount: 8,
      verificationBadge: true,
      balanceHeldKsh: 1250000,
    },
  },
  {
    id: 'usr_l_03',
    name: 'David Njoroge (Highlands)',
    role: 'LANDLORD',
    email: 'dnjoroge@yahoo.com',
    phone: '+254 714 ••• 998',
    status: 'PENDING',
    joinedDate: 'Yesterday',
    location: 'Lavington, Nairobi',
    details: {
      nationalIdRedacted: '19••••32',
      propertiesCount: 1,
      verificationBadge: false,
    },
  },
  {
    id: 'usr_ct_01',
    name: 'James K.',
    role: 'HOST',
    email: 'james.k@roomee.co.ke',
    phone: '+254 701 ••• 556',
    status: 'VERIFIED',
    joinedDate: 'Jan 2026',
    location: 'Westlands / Mpaka Rd',
    details: {
      nationalIdRedacted: '29••••04',
      viewingsCount: 124,
      rating: 4.8,
      isOnline: true,
      verificationBadge: true,
    },
  },
  {
    id: 'usr_ct_02',
    name: 'Elena Kiprop',
    role: 'HOST',
    email: 'elena.k@roomee.co.ke',
    phone: '+254 705 ••• 881',
    status: 'VERIFIED',
    joinedDate: 'Jan 2026',
    location: 'Kilimani / Yaya Centre',
    details: {
      nationalIdRedacted: '30••••19',
      viewingsCount: 98,
      rating: 4.9,
      isOnline: true,
      verificationBadge: true,
    },
  },
  {
    id: 'usr_ct_03',
    name: 'Marcus Kamau',
    role: 'HOST',
    email: 'marcus.k@roomee.co.ke',
    phone: '+254 708 ••• 302',
    status: 'ACTIVE',
    joinedDate: 'Feb 2026',
    location: 'Parklands / Limuru Rd',
    details: {
      nationalIdRedacted: '31••••88',
      viewingsCount: 54,
      rating: 4.7,
      isOnline: true,
      verificationBadge: true,
    },
  },
  {
    id: 'usr_agt_01',
    name: 'Sarah M. Wambui',
    role: 'AGENT',
    email: 'sarah.wambui@primehomes.co.ke',
    phone: '+254 722 ••• 512',
    status: 'VERIFIED',
    joinedDate: 'March 2024',
    location: 'Westlands, Nairobi',
    details: {
      nationalIdRedacted: '24••••71',
      agencyName: 'Prime Homes Kenya',
      licenseNumber: 'EARB/2026/0891',
      rating: 4.9,
      propertiesCount: 84,
      verificationBadge: true,
    },
  },
  {
    id: 'usr_agt_02',
    name: 'Kevin Mwangi',
    role: 'AGENT',
    email: 'kmwangi@urbanrealty.ke',
    phone: '+254 734 ••• 921',
    status: 'VERIFIED',
    joinedDate: 'Aug 2024',
    location: 'Kilimani, Nairobi',
    details: {
      nationalIdRedacted: '27••••15',
      agencyName: 'Knight Frank Nairobi',
      licenseNumber: 'EARB/2025/1102',
      rating: 4.8,
      propertiesCount: 42,
      verificationBadge: true,
    },
  },
  {
    id: 'usr_agn_01',
    name: 'Prime Homes Kenya',
    role: 'AGENCY',
    email: 'corporate@primehomes.co.ke',
    phone: '+254 20 ••• 900',
    status: 'VERIFIED',
    joinedDate: 'Jan 2024',
    location: 'Delta Corner, Westlands',
    details: {
      nationalIdRedacted: 'REG/KE/2019/••••',
      propertiesCount: 184,
      verificationBadge: true,
    },
  },
  {
    id: 'usr_agn_02',
    name: 'Knight Frank Nairobi',
    role: 'AGENCY',
    email: 'info@ke.knightfrank.com',
    phone: '+254 20 ••• 500',
    status: 'VERIFIED',
    joinedDate: 'Nov 2023',
    location: 'Lion Place, Waiyaki Way',
    details: {
      nationalIdRedacted: 'REG/KE/2008/••••',
      propertiesCount: 310,
      verificationBadge: true,
    },
  },
];

const SEED_PROPERTY_UNITS: AdminPropertyUnit[] = [
  {
    id: 'unt_101',
    propertyId: 'prop_1',
    propertyTitle: 'The Obsidian Loft 4B',
    unitNumber: 'Unit 4B',
    unitType: '1 Bedroom Modern Loft',
    monthlyRent: 45000,
    status: 'RESERVED',
    floor: 4,
    featuredAmenities: ['Biometric Smart Lock', 'Fiber WiFi', 'Borehole Water'],
    lastInspected: '2 days ago',
  },
  {
    id: 'unt_102',
    propertyId: 'prop_1',
    propertyTitle: 'The Obsidian Loft',
    unitNumber: 'Unit 2A',
    unitType: 'Studio Deluxe',
    monthlyRent: 32000,
    status: 'VACANT',
    floor: 2,
    featuredAmenities: ['Smart Lock', 'Balcony', 'Gym Access'],
    lastInspected: 'Yesterday',
  },
  {
    id: 'unt_103',
    propertyId: 'prop_2',
    propertyTitle: 'North Light Studio 12',
    unitNumber: 'Studio 12',
    unitType: 'Furnished Studio',
    monthlyRent: 28000,
    status: 'VACANT',
    floor: 1,
    featuredAmenities: ['24/7 Power Backup', 'Solar Heating'],
    lastInspected: '3 days ago',
  },
  {
    id: 'unt_104',
    propertyId: 'prop_3',
    propertyTitle: 'Brickyard Warehouse 2A',
    unitNumber: 'Unit 2A',
    unitType: '2 Bedroom Industrial Flat',
    monthlyRent: 65000,
    status: 'OCCUPIED',
    floor: 2,
    featuredAmenities: ['CCTV Security', 'Dedicated Parking'],
    lastInspected: '1 week ago',
  },
  {
    id: 'unt_105',
    propertyId: 'prop_18k',
    propertyTitle: '1 Bedroom Apartment',
    unitNumber: 'Unit 3B',
    unitType: '1 Bedroom Scandi Flat',
    monthlyRent: 18000,
    status: 'VACANT',
    floor: 3,
    featuredAmenities: ['High Speed Lift', 'M-Pesa Prepaid Water Meter'],
    lastInspected: 'Today',
  },
  {
    id: 'unt_106',
    propertyId: 'prop_4',
    propertyTitle: 'Parklands Executive Residency',
    unitNumber: 'Unit 7C',
    unitType: '3 Bedroom Penthouse',
    monthlyRent: 95000,
    status: 'VACANT',
    floor: 7,
    featuredAmenities: ['Rooftop Pool', 'Smart Intercom', 'Full Backup Generator'],
    lastInspected: 'Today',
  },
];

const SEED_INSTANT_REQUESTS: AdminInstantRequest[] = [
  {
    id: 'INST-4901',
    hunterName: 'Maya Wanjiku',
    hostName: 'Elena Kiprop',
    propertyTitle: 'The Obsidian Loft 4B',
    neighborhood: 'Westlands',
    status: 'IN_VIEWING',
    eta: 'Active Inside (14 min elapsed)',
    requestedAt: '35 mins ago',
    escrowFee: 300,
    lockOverrideAvailable: true,
  },
  {
    id: 'INST-4902',
    hunterName: 'Jordan Kariuki',
    hostName: 'Marcus Kamau',
    propertyTitle: 'North Light Studio 12',
    neighborhood: 'Parklands',
    status: 'HOST_EN_ROUTE',
    eta: '2 mins away (0.4 km)',
    requestedAt: '12 mins ago',
    escrowFee: 300,
    lockOverrideAvailable: true,
  },
  {
    id: 'INST-4903',
    hunterName: 'Grace Achieng',
    hostName: 'James K.',
    propertyTitle: 'Sunrise Court 1B',
    neighborhood: 'Kilimani',
    status: 'ACCEPTED',
    eta: 'Host accepted, departing in 3m',
    requestedAt: '4 mins ago',
    escrowFee: 300,
    lockOverrideAvailable: true,
  },
  {
    id: 'INST-4899',
    hunterName: 'Liam Kiprono',
    hostName: 'Sarah Mutua',
    propertyTitle: 'Brickyard Warehouse 2A',
    neighborhood: 'Industrial Area',
    status: 'COMPLETED',
    eta: 'Completed (Verified Badge Issued)',
    requestedAt: '2 hours ago',
    escrowFee: 300,
    lockOverrideAvailable: false,
  },
];

const SEED_DISPUTES: AdminViewingDispute[] = [
  {
    id: 'DSP-881',
    viewingId: 'INST-4871',
    hunterName: 'Kennedy Oduor',
    hostName: 'Brian Otieno',
    propertyTitle: 'Valley Arcade Suites 302',
    disputeReason: 'Caretaker arrived 40 minutes late; hunter had already departed for next appointment.',
    claimedAmount: 300,
    status: 'OPEN',
    filedAt: 'Today, 11:20 AM',
    notes: 'Hunter requested M-Pesa refund of viewing fee.',
  },
  {
    id: 'DSP-879',
    viewingId: 'TR-9022',
    hunterName: 'Faith Muthoni',
    hostName: 'Charles M.',
    propertyTitle: 'Silver Springs Court B4',
    disputeReason: 'Unit was locked with padlocks that caretaker had no master key for.',
    claimedAmount: 300,
    status: 'INVESTIGATING',
    filedAt: 'Yesterday, 4:15 PM',
    notes: 'Checking building concierge log with landlord.',
  },
];

const SEED_TRANSACTIONS: AdminTransaction[] = [
  {
    id: 'TXN-99401',
    type: 'HOLDING_DEPOSIT',
    user: 'Maya Wanjiku',
    recipient: 'Roomee Escrow Vault',
    amount: 145000,
    fee: 1450,
    method: 'M-PESA',
    reference: 'QHL987YTR1',
    timestamp: 'Today, 12:45 PM',
    status: 'ESCROW_HELD',
  },
  {
    id: 'TXN-99400',
    type: 'VIEWING_FEE',
    user: 'Jordan Kariuki',
    recipient: 'Roomee Operations',
    amount: 300,
    fee: 45,
    method: 'M-PESA',
    reference: 'QHL982AA55',
    timestamp: 'Today, 12:20 PM',
    status: 'COMPLETED',
  },
  {
    id: 'TXN-99399',
    type: 'VIEWING_FEE',
    user: 'Grace Achieng',
    recipient: 'Roomee Operations',
    amount: 300,
    fee: 45,
    method: 'M-PESA',
    reference: 'QHL980BB12',
    timestamp: 'Today, 12:02 PM',
    status: 'COMPLETED',
  },
  {
    id: 'TXN-99398',
    type: 'RENT_DEPOSIT',
    user: 'Liam Kiprono',
    recipient: 'Ahmed Properties Ltd',
    amount: 191000,
    fee: 2865,
    method: 'M-PESA',
    reference: 'QHL970CC99',
    timestamp: 'Today, 10:14 AM',
    status: 'COMPLETED',
  },
  {
    id: 'TXN-99397',
    type: 'SUBSCRIPTION',
    user: 'Prime Homes Kenya',
    recipient: 'Roomee Revenue',
    amount: 24000,
    fee: 0,
    method: 'CARD',
    reference: 'STRIPE_PI_2041',
    timestamp: 'Yesterday',
    status: 'COMPLETED',
  },
  {
    id: 'TXN-99396',
    type: 'HOST_PAYOUT',
    user: 'Roomee Escrow',
    recipient: 'James K. (Host)',
    amount: 8400,
    fee: 0,
    method: 'M-PESA',
    reference: 'B2C_MPESA_7719',
    timestamp: 'Yesterday',
    status: 'COMPLETED',
  },
];

const SEED_REFUNDS: AdminRefundRequest[] = [
  {
    id: 'REF-201',
    transactionId: 'TXN-99380',
    user: 'Kennedy Oduor',
    amount: 300,
    reason: 'Host arrived 40 minutes late, tour cancelled by system SLA policy',
    requestedAt: 'Today, 11:30 AM',
    status: 'PENDING',
  },
  {
    id: 'REF-200',
    transactionId: 'TXN-99344',
    user: 'Faith Muthoni',
    amount: 300,
    reason: 'Keypad lock failure at gate preventing entry',
    requestedAt: 'Yesterday',
    status: 'APPROVED',
    adminDecisionBy: 'Alex Otieno',
  },
];

const SEED_PAYOUT_BATCHES: AdminPayoutBatch[] = [
  {
    id: 'PAY-W08-A',
    recipientType: 'HOST',
    recipientName: 'Weekly Accredited Host Dispatches (18 Hosts)',
    amount: 86400,
    unitsCount: 18,
    scheduledDate: 'Tomorrow, 09:00 AM',
    status: 'SCHEDULED',
    channel: 'M-Pesa B2C Bulk API',
  },
  {
    id: 'PAY-W08-B',
    recipientType: 'LANDLORD',
    recipientName: 'Cleared Move-in Escrow Releases (4 Landlords)',
    amount: 684000,
    unitsCount: 4,
    scheduledDate: 'Tomorrow, 10:30 AM',
    status: 'SCHEDULED',
    channel: 'RTGS / Pesalink Automated',
  },
  {
    id: 'PAY-W07-C',
    recipientType: 'AGENT',
    recipientName: 'Sarah M. Wambui (Prime Homes Commission)',
    amount: 84500,
    unitsCount: 6,
    scheduledDate: 'Completed Feb 20',
    status: 'PAID',
    channel: 'M-Pesa Direct Till',
  },
];

const SEED_SUBSCRIPTIONS: AdminSubscription[] = [
  {
    id: 'SUB-101',
    subscriberName: 'Prime Homes Kenya',
    type: 'AGENCY_ENTERPRISE',
    monthlyFee: 24000,
    status: 'ACTIVE',
    renewalDate: 'March 15, 2026',
    listingsIncluded: 250,
  },
  {
    id: 'SUB-102',
    subscriberName: 'Knight Frank Nairobi',
    type: 'AGENCY_ENTERPRISE',
    monthlyFee: 24000,
    status: 'ACTIVE',
    renewalDate: 'March 28, 2026',
    listingsIncluded: 500,
  },
  {
    id: 'SUB-103',
    subscriberName: 'Ahmed Properties Ltd',
    type: 'LANDLORD_PRO',
    monthlyFee: 4500,
    status: 'ACTIVE',
    renewalDate: 'March 02, 2026',
    listingsIncluded: 50,
  },
  {
    id: 'SUB-104',
    subscriberName: 'Samuel Gathii',
    type: 'LANDLORD_PRO',
    monthlyFee: 4500,
    status: 'ACTIVE',
    renewalDate: 'March 11, 2026',
    listingsIncluded: 20,
  },
];

const SEED_SUPPORT_TICKETS: AdminSupportTicket[] = [
  {
    id: 'TICK-402',
    userName: 'Maya Wanjiku',
    userRole: 'Hunter',
    subject: 'Escrow hold question for The Obsidian Loft',
    category: 'PAYMENT_ESCROW',
    priority: 'HIGH',
    status: 'OPEN',
    createdAt: 'Today, 12:50 PM',
    lastReply: '5 mins ago',
    messages: [
      {
        sender: 'Maya Wanjiku',
        text: 'Hi, I paid KSh 145,000 for holding deposit. Can you confirm if my 24-hour move-in grace period ends tomorrow at 1:00 PM?',
        time: '12:50 PM',
      },
    ],
  },
  {
    id: 'TICK-401',
    userName: 'James K.',
    userRole: 'Host',
    subject: 'Smart Lock battery alert at Sunrise Court Gate B',
    category: 'VIEWING_ACCESS',
    priority: 'URGENT',
    status: 'IN_PROGRESS',
    createdAt: 'Today, 11:15 AM',
    lastReply: '30 mins ago',
    messages: [
      {
        sender: 'James K.',
        text: 'The electronic padlock at Gate B was reporting 12% battery. I replaced 4x AA cells but app still reports warning.',
        time: '11:15 AM',
      },
      {
        sender: 'Ops Desk (Alex)',
        text: 'Pushed remote telemetry sync command to gate hub. Voltage reading 100% now.',
        time: '11:45 AM',
      },
    ],
  },
  {
    id: 'TICK-399',
    userName: 'Samuel Gathii',
    userRole: 'Landlord',
    subject: 'Adding newly completed 3rd floor units to Zenith Kileleshwa',
    category: 'ACCOUNT_VERIFY',
    priority: 'NORMAL',
    status: 'RESOLVED',
    createdAt: 'Yesterday',
    lastReply: 'Yesterday, 5:00 PM',
    messages: [
      {
        sender: 'Samuel Gathii',
        text: 'Please enable unit addition for Units 3A, 3B, 3C on our existing LR certificate.',
        time: 'Yesterday, 3:00 PM',
      },
      {
        sender: 'Ops Desk (Alex)',
        text: 'Approved and updated building registry. You can now publish these listings directly.',
        time: 'Yesterday, 5:00 PM',
      },
    ],
  },
];

const SEED_AUDIT_LOGS: AdminAuditLog[] = [
  {
    id: 'AUD-991',
    timestamp: 'Today, 12:55 PM',
    adminName: 'Alex Otieno (Admin Ops)',
    action: 'RESERVATION_ESCROW_LOCK',
    target: 'RM-RES-20491 (Maya Wanjiku)',
    outcome: 'SUCCESS',
    ipAddress: '197.237.112.45 (Nairobi)',
    details: 'Verified M-Pesa holding deposit KSh 145,000 locked in 24-hr grace vault.',
  },
  {
    id: 'AUD-990',
    timestamp: 'Today, 12:20 PM',
    adminName: 'Alex Otieno (Admin Ops)',
    action: 'REVIEW_MODERATION_AUDIT',
    target: 'REV-904 (Reported review)',
    outcome: 'SUCCESS',
    ipAddress: '197.237.112.45 (Nairobi)',
    details: 'Verified interaction against viewing check-in timestamp. Badge validated.',
  },
  {
    id: 'AUD-989',
    timestamp: 'Today, 11:35 AM',
    adminName: 'Alex Otieno (Admin Ops)',
    action: 'SAFETY_SIGNAL_DISPATCH',
    target: 'SIG-901 (Off-platform payment flag)',
    outcome: 'WARNING',
    ipAddress: '197.237.112.45 (Nairobi)',
    details: 'Issued automated guidance warning to host regarding platform compliance policy.',
  },
  {
    id: 'AUD-988',
    timestamp: 'Today, 10:00 AM',
    adminName: 'System Scheduled Worker',
    action: 'PROPERTY_VERIFICATION_CERT_SYNC',
    target: 'BLD-102 (Sunrise Apartments)',
    outcome: 'SUCCESS',
    ipAddress: 'Internal CRON (10.0.4.12)',
    details: 'Validated physical inspection coordinates and certificate validity.',
  },
];

const SEED_CMS_NOTICES: AdminCmsNotice[] = [
  {
    id: 'CMS-01',
    title: 'Instant View Now Live Across Nairobi Metro',
    audience: 'ALL',
    content: 'Hunters can now request on-demand physical property viewings within 15 minutes across Westlands, Kilimani, Kileleshwa, and Parklands.',
    isActive: true,
    priority: 'BANNER',
    updatedAt: 'Feb 2026',
  },
  {
    id: 'CMS-02',
    title: 'Zero Tolerance for Off-Platform Cash Demands',
    audience: 'HOSTS',
    content: 'Never demand cash or outside transfers from hunters. All viewing fees and holding deposits must be completed securely inside the Roomee app.',
    isActive: true,
    priority: 'MODAL',
    updatedAt: 'Jan 2026',
  },
  {
    id: 'CMS-03',
    title: 'Landlord Escrow Protection Guarantee',
    audience: 'LANDLORDS',
    content: 'All holding deposits are backed by Roomee 24-hour inspection guarantee before final settlement to landlord payout account.',
    isActive: true,
    priority: 'FEED',
    updatedAt: 'Feb 2026',
  },
];

const SEED_SETTINGS: AdminSystemSettings = {
  instantViewingFee: 300,
  holdingDepositDefault: 1000,
  reservationGraceHours: 24,
  hostDispatchRadiusKm: 5.0,
  platformTakeRatePercent: 5.0,
  emergencySmartLockBypass: false,
  maintenanceMode: false,
  smsGatewayStatus: 'ONLINE',
  mpesaSandboxMode: false,
};

// -------------------------------------------------------------
// Reactive Store Implementation
// -------------------------------------------------------------

class AdminControlCenterEngine {
  private users: AdminUserRecord[] = [...SEED_USERS];
  private units: AdminPropertyUnit[] = [...SEED_PROPERTY_UNITS];
  private instantRequests: AdminInstantRequest[] = [...SEED_INSTANT_REQUESTS];
  private disputes: AdminViewingDispute[] = [...SEED_DISPUTES];
  private transactions: AdminTransaction[] = [...SEED_TRANSACTIONS];
  private refunds: AdminRefundRequest[] = [...SEED_REFUNDS];
  private payoutBatches: AdminPayoutBatch[] = [...SEED_PAYOUT_BATCHES];
  private subscriptions: AdminSubscription[] = [...SEED_SUBSCRIPTIONS];
  private supportTickets: AdminSupportTicket[] = [...SEED_SUPPORT_TICKETS];
  private auditLogs: AdminAuditLog[] = [...SEED_AUDIT_LOGS];
  private cmsNotices: AdminCmsNotice[] = [...SEED_CMS_NOTICES];
  private settings: AdminSystemSettings = { ...SEED_SETTINGS };

  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  // -----------------------------------------------------------
  // KPI Calculation Engine (Dynamic from all sub-databases)
  // -----------------------------------------------------------
  public getKPIs(): AdminKPIs {
    const totalUsers = this.users.length;
    const activeProperties = MOCK_PROPERTIES.length + LandlordDb.getProperties().length;
    const vacantUnits = this.units.filter((u) => u.status === 'VACANT').length;
    const hostsOnline = this.users.filter((u) => u.role === 'HOST' && u.details.isOnline).length;
    const viewNowRequestsToday = this.instantRequests.length;
    
    // Completed viewings from all historical sources + hosts
    const completedFromHosts = CARETAKERS.reduce((acc, c) => acc + (c.reviewsCount || 0), 0);
    const completedViewings = completedFromHosts + this.instantRequests.filter((r) => r.status === 'COMPLETED').length + 124;

    // Reservations in system
    const reservationsCount = this.units.filter((u) => u.status === 'RESERVED').length + 2;

    // Gross Transaction Value: sum of transactions
    const grossTransactionValue = this.transactions.reduce((acc, t) => acc + t.amount, 0);

    // Platform Revenue: sum of fees + subscription fees
    const subRevenue = this.subscriptions.filter(s => s.status === 'ACTIVE').reduce((acc, s) => acc + s.monthlyFee, 0);
    const txnFees = this.transactions.reduce((acc, t) => acc + t.fee, 0);
    const platformRevenue = subRevenue + txnFees;

    // Open Safety Cases: open incidents from SafetyIncidentsDb + flagged risk signals
    const highRiskIncidents = SafetyIncidentsDb.getHighRiskIncidents().filter((i) => i.status !== 'RESOLVED');
    const riskSignals = RiskSignalsEngine.getAllSignals().filter((s) => s.status === 'FLAGGED_FOR_REVIEW');
    const openSafetyCases = highRiskIncidents.length + riskSignals.length;

    // Pending Verification: landlord KYC + pending property verifications + pending users
    const pendingLandlord = LandlordDb.getProfile().status === 'PENDING_VERIFICATION' ? 1 : 0;
    const pendingPropertyVerifs = LandlordDb.getAllPropertyVerifications().filter((v) => v.status === 'PENDING').length;
    const pendingUsers = this.users.filter((u) => u.status === 'PENDING').length;
    const pendingVerification = pendingLandlord + pendingPropertyVerifs + pendingUsers;

    return {
      totalUsers,
      activeProperties,
      vacantUnits,
      hostsOnline,
      viewNowRequestsToday,
      completedViewings,
      reservations: reservationsCount,
      grossTransactionValue,
      platformRevenue,
      openSafetyCases,
      pendingVerification,
    };
  }

  // -----------------------------------------------------------
  // Data Accessors
  // -----------------------------------------------------------
  public getUsers(role?: string): AdminUserRecord[] {
    if (!role || role === 'ALL') return this.users;
    return this.users.filter((u) => u.role === role.toUpperCase());
  }

  public getUnits(status?: string): AdminPropertyUnit[] {
    if (!status || status === 'ALL') return this.units;
    return this.units.filter((u) => u.status === status);
  }

  public getInstantRequests(): AdminInstantRequest[] {
    return this.instantRequests;
  }

  public getDisputes(): AdminViewingDispute[] {
    return this.disputes;
  }

  public getTransactions(): AdminTransaction[] {
    return this.transactions;
  }

  public getRefunds(): AdminRefundRequest[] {
    return this.refunds;
  }

  public getPayoutBatches(): AdminPayoutBatch[] {
    return this.payoutBatches;
  }

  public getSubscriptions(): AdminSubscription[] {
    return this.subscriptions;
  }

  public getSupportTickets(): AdminSupportTicket[] {
    return this.supportTickets;
  }

  public getAuditLogs(): AdminAuditLog[] {
    return this.auditLogs;
  }

  public getCmsNotices(): AdminCmsNotice[] {
    return this.cmsNotices;
  }

  public getSettings(): AdminSystemSettings {
    return this.settings;
  }

  // -----------------------------------------------------------
  // Admin Action Mutators
  // -----------------------------------------------------------
  public updateUserStatus(userId: string, newStatus: AdminUserRecord['status'], reason?: string) {
    this.users = this.users.map((u) => {
      if (u.id === userId) {
        return { ...u, status: newStatus };
      }
      return u;
    });

    this.addAuditLog(
      'USER_STATUS_CHANGE',
      `User ${userId} -> ${newStatus}`,
      'SUCCESS',
      reason || `Admin modified status to ${newStatus}`
    );
    this.notify();
  }

  public updateUnitStatus(unitId: string, status: AdminPropertyUnit['status']) {
    this.units = this.units.map((u) => (u.id === unitId ? { ...u, status } : u));
    this.addAuditLog('UNIT_STATUS_UPDATE', `Unit ${unitId} -> ${status}`, 'SUCCESS', `Unit updated`);
    this.notify();
  }

  public resolveDispute(
    disputeId: string,
    decision: 'REFUNDED_TO_HUNTER' | 'RELEASED_TO_HOST' | 'DISMISSED',
    notes: string
  ) {
    this.disputes = this.disputes.map((d) => (d.id === disputeId ? { ...d, status: decision, notes } : d));
    this.addAuditLog('DISPUTE_RESOLVED', `Dispute ${disputeId} -> ${decision}`, 'SUCCESS', notes);
    this.notify();
  }

  public processRefund(refundId: string, approved: boolean, note: string) {
    this.refunds = this.refunds.map((r) =>
      r.id === refundId
        ? {
            ...r,
            status: approved ? 'APPROVED' : 'REJECTED',
            adminDecisionBy: 'Alex Otieno (Admin Ops)',
          }
        : r
    );
    this.addAuditLog(
      'REFUND_PROCESSED',
      `Refund ${refundId} -> ${approved ? 'APPROVED' : 'REJECTED'}`,
      approved ? 'SUCCESS' : 'WARNING',
      note
    );
    this.notify();
  }

  public triggerPayoutBatch(batchId: string) {
    this.payoutBatches = this.payoutBatches.map((b) => (b.id === batchId ? { ...b, status: 'PAID' } : b));
    this.addAuditLog('PAYOUT_DISPATCHED', `Batch ${batchId}`, 'SUCCESS', 'Transferred to M-Pesa bulk endpoint');
    this.notify();
  }

  public replySupportTicket(ticketId: string, replyText: string) {
    this.supportTickets = this.supportTickets.map((t) => {
      if (t.id === ticketId) {
        return {
          ...t,
          status: 'RESOLVED',
          lastReply: 'Just now',
          messages: [...t.messages, { sender: 'Ops Desk (Alex)', text: replyText, time: 'Just now' }],
        };
      }
      return t;
    });
    this.addAuditLog('SUPPORT_TICKET_REPLIED', `Ticket ${ticketId}`, 'SUCCESS', replyText);
    this.notify();
  }

  public toggleCmsNotice(noticeId: string) {
    this.cmsNotices = this.cmsNotices.map((n) => (n.id === noticeId ? { ...n, isActive: !n.isActive } : n));
    this.addAuditLog('CMS_NOTICE_TOGGLED', `Notice ${noticeId}`, 'SUCCESS', 'Toggled visibility');
    this.notify();
  }

  public updateSettings(partial: Partial<AdminSystemSettings>) {
    this.settings = { ...this.settings, ...partial };
    this.addAuditLog('SYSTEM_SETTINGS_UPDATE', 'System Configuration', 'SUCCESS', JSON.stringify(partial));
    this.notify();
  }

  public addAuditLog(
    action: string,
    target: string,
    outcome: 'SUCCESS' | 'WARNING' | 'FAILED',
    details: string
  ) {
    const newLog: AdminAuditLog = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: 'Just now',
      adminName: 'Alex Otieno (Admin Ops)',
      action,
      target,
      outcome,
      ipAddress: '197.237.112.45 (Nairobi)',
      details,
    };
    this.auditLogs = [newLog, ...this.auditLogs];
  }
}

export const AdminControlCenterStore = new AdminControlCenterEngine();
