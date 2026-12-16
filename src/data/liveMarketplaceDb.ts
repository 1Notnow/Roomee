/**
 * Roomee Live Marketplace Operations Database & Engine
 * Powers the real-time operational map, live status sidebar, case inspector,
 * privacy uncloaking with audit trail, and failure investigation.
 */

import { AdminControlCenterStore } from './adminControlCenterDb.ts';

export type LiveMarketplaceStatus =
  | 'SEARCHING'
  | 'MATCHED'
  | 'EN_ROUTE'
  | 'IN_VIEWING'
  | 'ISSUES';

export interface OperationalTimelineItem {
  time: string;
  event: string;
  actor: string;
  details?: string;
  statusTag?: string;
}

export interface LiveMarketplaceCase {
  id: string; // e.g. 'VIEW-9041'
  status: LiveMarketplaceStatus;
  property: {
    id: string;
    title: string;
    neighborhood: string;
    address: string;
    unitNumber: string;
    image: string;
    landlordName: string;
    coordinates: { x: number; y: number }; // % on map (0-100)
    lockStatus: 'ONLINE' | 'ACTIVE' | 'OFFLINE_ATTENTION';
  };
  host: {
    id: string;
    name: string;
    phone: string;
    avatar: string;
    rating: number;
    completedTours: number;
    currentCoordinates: { x: number; y: number };
    status: 'ONLINE' | 'EN_ROUTE' | 'IN_VIEWING' | 'UNRESPONSIVE';
  } | null;
  customer: {
    accountRef: string; // e.g. 'CUST-8491'
    nameMasked: string; // e.g. 'Maya W.'
    fullNameSensitive: string; // 'Maya Wanjiku' (revealed on audit unlock)
    phoneMasked: string; // '+254 712 ••• 441'
    phoneSensitive: string; // '+254 712 884 441'
    approxLocation: string; // Generalized privacy zone
    preciseCoordinates: { x: number; y: number; lat: number; lng: number };
    isPreciseLocationRevealed: boolean;
    unlockedReason?: string;
    unlockedBy?: string;
    unlockedAt?: string;
  };
  currentStateDescription: string;
  eta: string;
  elapsedMinutes: number;
  timeline: OperationalTimelineItem[];
  issueDetails?: {
    type: 'FAILED_MATCHING' | 'GATE_ACCESS_DENIED' | 'HOST_DELAY' | 'COMMUNICATION_LOST';
    severity: 'HIGH' | 'CRITICAL';
    diagnosis: string;
    investigationNotes?: string;
    resolutionStatus: 'OPEN' | 'INVESTIGATING' | 'RESOLVED';
  };
}

export interface LiveOnlineHost {
  id: string;
  name: string;
  phone: string;
  avatar: string;
  rating: number;
  completedTours: number;
  batteryPct: number;
  signalStrength: 'EXCELLENT' | 'GOOD' | 'FAIR';
  status: 'AVAILABLE' | 'EN_ROUTE' | 'IN_VIEWING';
  assignedViewingId?: string;
  coordinates: { x: number; y: number };
  sector: string;
  lastPing: string;
}

// ----------------------------------------------------------------------------
// Seed 55 Live Cases matching exact prompt requirements:
// SEARCHING: 12
// MATCHED: 18
// EN ROUTE: 9
// IN VIEWING: 14
// ISSUES: 2
// Total: 55 cases
// ----------------------------------------------------------------------------

const NEIGHBORHOODS = [
  { name: 'Westlands', baseCoords: { x: 34, y: 28 }, lat: -1.2618, lng: 36.8045 },
  { name: 'Kilimani', baseCoords: { x: 42, y: 56 }, lat: -1.2921, lng: 36.7856 },
  { name: 'Kileleshwa', baseCoords: { x: 30, y: 45 }, lat: -1.2789, lng: 36.7882 },
  { name: 'Parklands', baseCoords: { x: 50, y: 22 }, lat: -1.2601, lng: 36.8189 },
  { name: 'Nairobi CBD', baseCoords: { x: 62, y: 48 }, lat: -1.2864, lng: 36.8172 },
  { name: 'Lavington', baseCoords: { x: 22, y: 50 }, lat: -1.2815, lng: 36.7688 },
  { name: 'Upper Hill', baseCoords: { x: 56, y: 64 }, lat: -1.2989, lng: 36.8155 },
  { name: 'South C', baseCoords: { x: 66, y: 76 }, lat: -1.3175, lng: 36.8290 },
];

const SEED_ONLINE_HOSTS: LiveOnlineHost[] = [
  {
    id: 'host_james',
    name: 'James K.',
    phone: '+254 701 ••• 556',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
    rating: 4.8,
    completedTours: 124,
    batteryPct: 88,
    signalStrength: 'EXCELLENT',
    status: 'EN_ROUTE',
    assignedViewingId: 'VIEW-9041',
    coordinates: { x: 36, y: 32 },
    sector: 'Westlands / Mpaka Rd',
    lastPing: '4s ago',
  },
  {
    id: 'host_elena',
    name: 'Elena Kiprop',
    phone: '+254 705 ••• 881',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    rating: 4.9,
    completedTours: 98,
    batteryPct: 94,
    signalStrength: 'EXCELLENT',
    status: 'IN_VIEWING',
    assignedViewingId: 'VIEW-9052',
    coordinates: { x: 44, y: 58 },
    sector: 'Kilimani / Yaya Centre',
    lastPing: '2s ago',
  },
  {
    id: 'host_marcus',
    name: 'Marcus Kamau',
    phone: '+254 708 ••• 302',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    rating: 4.7,
    completedTours: 54,
    batteryPct: 76,
    signalStrength: 'GOOD',
    status: 'AVAILABLE',
    coordinates: { x: 52, y: 24 },
    sector: 'Parklands / Limuru Rd',
    lastPing: '8s ago',
  },
  {
    id: 'host_sarah_m',
    name: 'Sarah Mutua',
    phone: '+254 722 ••• 914',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    rating: 4.9,
    completedTours: 112,
    batteryPct: 91,
    signalStrength: 'EXCELLENT',
    status: 'EN_ROUTE',
    assignedViewingId: 'VIEW-9042',
    coordinates: { x: 32, y: 46 },
    sector: 'Kileleshwa North',
    lastPing: '3s ago',
  },
  {
    id: 'host_david_o',
    name: 'David Ochieng',
    phone: '+254 715 ••• 203',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    rating: 4.8,
    completedTours: 78,
    batteryPct: 82,
    signalStrength: 'EXCELLENT',
    status: 'AVAILABLE',
    coordinates: { x: 64, y: 50 },
    sector: 'Nairobi CBD / University Way',
    lastPing: '6s ago',
  },
  {
    id: 'host_faith_k',
    name: 'Faith Kimani',
    phone: '+254 719 ••• 442',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80',
    rating: 4.85,
    completedTours: 64,
    batteryPct: 69,
    signalStrength: 'GOOD',
    status: 'IN_VIEWING',
    assignedViewingId: 'VIEW-9055',
    coordinates: { x: 24, y: 52 },
    sector: 'Lavington Green',
    lastPing: '1s ago',
  },
  {
    id: 'host_kevin_m',
    name: 'Kevin Macharia',
    phone: '+254 721 ••• 776',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80',
    rating: 4.75,
    completedTours: 49,
    batteryPct: 85,
    signalStrength: 'EXCELLENT',
    status: 'AVAILABLE',
    coordinates: { x: 58, y: 66 },
    sector: 'Upper Hill Medical Zone',
    lastPing: '5s ago',
  },
  {
    id: 'host_joyce_n',
    name: 'Joyce Njeri',
    phone: '+254 728 ••• 110',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
    rating: 4.9,
    completedTours: 88,
    batteryPct: 96,
    signalStrength: 'EXCELLENT',
    status: 'AVAILABLE',
    coordinates: { x: 68, y: 78 },
    sector: 'South C / Bellevue',
    lastPing: '3s ago',
  },
];

function generateSeedCases(): LiveMarketplaceCase[] {
  const cases: LiveMarketplaceCase[] = [];

  // 1. ISSUES: EXACTLY 2 CASES (as requested by prompt)
  cases.push({
    id: 'VIEW-9088',
    status: 'ISSUES',
    property: {
      id: 'prop_lav_3',
      title: 'Valley Arcade Executive 2B',
      neighborhood: 'Lavington',
      address: 'Gitanga Road, Lavington, Nairobi',
      unitNumber: 'Unit 2B',
      image: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=500&q=80',
      landlordName: 'David Njoroge',
      coordinates: { x: 21, y: 49 },
      lockStatus: 'ONLINE',
    },
    host: null,
    customer: {
      accountRef: 'CUST-8491',
      nameMasked: 'Maya W.',
      fullNameSensitive: 'Maya Wanjiku',
      phoneMasked: '+254 712 ••• 441',
      phoneSensitive: '+254 712 884 441',
      approxLocation: 'Lavington Sector 2 (Fuzzed ~800m privacy ring)',
      preciseCoordinates: { x: 21.4, y: 49.3, lat: -1.2819, lng: 36.7694 },
      isPreciseLocationRevealed: false,
    },
    currentStateDescription: 'Matching Timeout: 3 nearby hosts rejected dispatch. SLA expired (4m elapsed).',
    eta: 'Timed Out (>3m)',
    elapsedMinutes: 4,
    timeline: [
      { time: '12:40 PM', event: 'Instant View Now Requested', actor: 'Customer (Maya W.)', details: 'Paid KSh 300 Escrow via M-Pesa' },
      { time: '12:41 PM', event: 'Host Dispatch Broadcast #1', actor: 'Automated Dispatcher', details: 'Candidate Host Brian Otieno rejected (Busy)' },
      { time: '12:42 PM', event: 'Host Dispatch Broadcast #2', actor: 'Automated Dispatcher', details: 'Candidate Host Charles M. rejected (Out of sector)' },
      { time: '12:44 PM', event: 'SLA Breach Flagged', actor: 'City Ops Engine', statusTag: 'CRITICAL', details: 'No host accepted within 180s SLA ceiling' },
    ],
    issueDetails: {
      type: 'FAILED_MATCHING',
      severity: 'CRITICAL',
      diagnosis: 'Host capacity deficit in Lavington sector during peak afternoon window. 2 candidate hosts offline.',
      resolutionStatus: 'OPEN',
    },
  });

  cases.push({
    id: 'VIEW-9074',
    status: 'ISSUES',
    property: {
      id: 'prop_west_8',
      title: 'Sunrise Court Gate B',
      neighborhood: 'Westlands',
      address: 'Mpaka Road, Westlands, Nairobi',
      unitNumber: 'Unit 4C',
      image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=500&q=80',
      landlordName: 'Ahmed Properties Ltd',
      coordinates: { x: 35, y: 29 },
      lockStatus: 'OFFLINE_ATTENTION',
    },
    host: {
      id: 'host_james',
      name: 'James K.',
      phone: '+254 701 ••• 556',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
      rating: 4.8,
      completedTours: 124,
      currentCoordinates: { x: 35.1, y: 29.2 },
      status: 'EN_ROUTE',
    },
    customer: {
      accountRef: 'CUST-8390',
      nameMasked: 'Kennedy O.',
      fullNameSensitive: 'Kennedy Oduor',
      phoneMasked: '+254 722 ••• 882',
      phoneSensitive: '+254 722 998 882',
      approxLocation: 'Westlands Sector 4 (Fuzzed ~800m privacy ring)',
      preciseCoordinates: { x: 34.9, y: 28.8, lat: -1.2622, lng: 36.8049 },
      isPreciseLocationRevealed: false,
    },
    currentStateDescription: 'Concierge Gate Access Failure: Smart lock hub dropped offline; host waiting at gate.',
    eta: 'Host at gate (Waiting 6m)',
    elapsedMinutes: 8,
    timeline: [
      { time: '12:35 PM', event: 'Viewing Matched with Host', actor: 'Automated Dispatcher', details: 'Assigned to James K.' },
      { time: '12:40 PM', event: 'Host Arrived at Gate', actor: 'Host (James K.)', details: 'Check-in ping verified' },
      { time: '12:42 PM', event: 'Smart Lock Unlock Attempt', actor: 'Host App', details: 'Hub handshake timed out - 0% battery ping' },
      { time: '12:43 PM', event: 'Issue Escalated to Ops Desk', actor: 'Host (James K.)', statusTag: 'HIGH', details: 'Caretaker physical key holder not at post' },
    ],
    issueDetails: {
      type: 'GATE_ACCESS_DENIED',
      severity: 'HIGH',
      diagnosis: 'Smart lock low voltage hardware fault; caretaker physical master key missing from building security desk.',
      resolutionStatus: 'INVESTIGATING',
    },
  });

  // 2. SEARCHING: EXACTLY 12 CASES (as requested by prompt)
  const searchingTitles = [
    'The Obsidian Loft 3A',
    'Parklands Serene Heights 12',
    'Kilimani Sunbird Suites 402',
    'Kileleshwa Garden Flat 5',
    'Westlands Sky Studio 8',
    'Upper Hill Pinnacle View 1B',
    'Riverside Green Flat 2',
    'South C Bellevue Court 7',
    'Lavington Palms Flat 14',
    'Parklands Avenue 18K Apt',
    'Kilimani Yaya Square Studio',
    'CBD University Way Penthouse',
  ];

  for (let i = 0; i < 12; i++) {
    const n = NEIGHBORHOODS[i % NEIGHBORHOODS.length];
    const jitterX = (Math.random() - 0.5) * 6;
    const jitterY = (Math.random() - 0.5) * 6;
    cases.push({
      id: `VIEW-89${10 + i}`,
      status: 'SEARCHING',
      property: {
        id: `prop_search_${i}`,
        title: searchingTitles[i],
        neighborhood: n.name,
        address: `${n.name} Main Road, Nairobi`,
        unitNumber: `Unit ${(i % 4) + 1}${String.fromCharCode(65 + (i % 3))}`,
        image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=500&q=80',
        landlordName: 'Ahmed Properties / Zenith Realty',
        coordinates: { x: n.baseCoords.x + jitterX, y: n.baseCoords.y + jitterY },
        lockStatus: 'ONLINE',
      },
      host: null,
      customer: {
        accountRef: `CUST-${8200 + i}`,
        nameMasked: `Hunter ${String.fromCharCode(65 + i)}.`,
        fullNameSensitive: `Hunter Registered Fullname ${i + 1}`,
        phoneMasked: `+254 712 ••• ${100 + i}`,
        phoneSensitive: `+254 712 884 ${100 + i}`,
        approxLocation: `${n.name} Sector ${(i % 4) + 1} (Fuzzed ~800m privacy ring)`,
        preciseCoordinates: {
          x: n.baseCoords.x + jitterX + 0.3,
          y: n.baseCoords.y + jitterY - 0.2,
          lat: n.lat + (jitterY * 0.001),
          lng: n.lng + (jitterX * 0.001),
        },
        isPreciseLocationRevealed: false,
      },
      currentStateDescription: 'Auto-dispatching candidate hosts within 5.0km radius (Ping attempt #1)...',
      eta: 'Searching nearby hosts...',
      elapsedMinutes: 1 + (i % 2),
      timeline: [
        { time: 'Just now', event: 'Instant Tour Requested', actor: 'Hunter App', details: 'KSh 300 Escrow held' },
        { time: '30s ago', event: 'Geofence Candidate Ping', actor: 'Dispatch Engine', details: 'Scanning 4 online hosts nearby' },
      ],
    });
  }

  // 3. MATCHED: EXACTLY 18 CASES (as requested by prompt)
  for (let i = 0; i < 18; i++) {
    const n = NEIGHBORHOODS[(i + 2) % NEIGHBORHOODS.length];
    const hostSample = SEED_ONLINE_HOSTS[i % SEED_ONLINE_HOSTS.length];
    const jitterX = (Math.random() - 0.5) * 7;
    const jitterY = (Math.random() - 0.5) * 7;
    cases.push({
      id: `VIEW-88${20 + i}`,
      status: 'MATCHED',
      property: {
        id: `prop_matched_${i}`,
        title: `${n.name} Verified Residency ${i + 1}`,
        neighborhood: n.name,
        address: `${n.name} Court, Nairobi`,
        unitNumber: `Unit ${i + 1}B`,
        image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=500&q=80',
        landlordName: 'Prime Properties Kenya',
        coordinates: { x: n.baseCoords.x + jitterX, y: n.baseCoords.y + jitterY },
        lockStatus: 'ONLINE',
      },
      host: {
        id: hostSample.id,
        name: hostSample.name,
        phone: hostSample.phone,
        avatar: hostSample.avatar,
        rating: hostSample.rating,
        completedTours: hostSample.completedTours,
        currentCoordinates: { x: n.baseCoords.x + jitterX - 2, y: n.baseCoords.y + jitterY + 2 },
        status: 'ONLINE',
      },
      customer: {
        accountRef: `CUST-${8100 + i}`,
        nameMasked: `Client ${String.fromCharCode(70 + (i % 15))}.`,
        fullNameSensitive: `Customer Official Record ${i + 1}`,
        phoneMasked: `+254 722 ••• ${200 + i}`,
        phoneSensitive: `+254 722 551 ${200 + i}`,
        approxLocation: `${n.name} Sector ${(i % 3) + 1} (Fuzzed ~800m privacy ring)`,
        preciseCoordinates: {
          x: n.baseCoords.x + jitterX + 0.2,
          y: n.baseCoords.y + jitterY + 0.1,
          lat: n.lat + (jitterY * 0.001),
          lng: n.lng + (jitterX * 0.001),
        },
        isPreciseLocationRevealed: false,
      },
      currentStateDescription: 'Matched with host; awaiting host departure confirmation.',
      eta: 'Host matched (Departing in ~2m)',
      elapsedMinutes: 2,
      timeline: [
        { time: '2m ago', event: 'Tour Requested', actor: 'Hunter App' },
        { time: '1m ago', event: 'Host Accepted Dispatch', actor: `Host (${hostSample.name})` },
      ],
    });
  }

  // 4. EN ROUTE: EXACTLY 9 CASES (as requested by prompt)
  for (let i = 0; i < 9; i++) {
    const n = NEIGHBORHOODS[(i + 4) % NEIGHBORHOODS.length];
    const hostSample = SEED_ONLINE_HOSTS[i % SEED_ONLINE_HOSTS.length];
    const jitterX = (Math.random() - 0.5) * 5;
    const jitterY = (Math.random() - 0.5) * 5;
    const etaMins = (i % 4) + 2;
    cases.push({
      id: `VIEW-87${40 + i}`,
      status: 'EN_ROUTE',
      property: {
        id: `prop_enroute_${i}`,
        title: `${n.name} Panorama Suites ${i + 3}`,
        neighborhood: n.name,
        address: `${n.name} Avenue, Nairobi`,
        unitNumber: `Unit ${(i % 5) + 1}A`,
        image: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=500&q=80',
        landlordName: 'HassConsult Managed Property',
        coordinates: { x: n.baseCoords.x + jitterX, y: n.baseCoords.y + jitterY },
        lockStatus: 'ONLINE',
      },
      host: {
        id: hostSample.id,
        name: hostSample.name,
        phone: hostSample.phone,
        avatar: hostSample.avatar,
        rating: hostSample.rating,
        completedTours: hostSample.completedTours,
        currentCoordinates: { x: n.baseCoords.x + jitterX - 1.5, y: n.baseCoords.y + jitterY + 1.8 },
        status: 'EN_ROUTE',
      },
      customer: {
        accountRef: `CUST-${8000 + i}`,
        nameMasked: `Hunter ${String.fromCharCode(75 + i)}.`,
        fullNameSensitive: `Hunter Legal Name ${i + 1}`,
        phoneMasked: `+254 733 ••• ${300 + i}`,
        phoneSensitive: `+254 733 910 ${300 + i}`,
        approxLocation: `${n.name} Sector ${(i % 4) + 1} (Fuzzed ~800m privacy ring)`,
        preciseCoordinates: {
          x: n.baseCoords.x + jitterX + 0.1,
          y: n.baseCoords.y + jitterY - 0.1,
          lat: n.lat + (jitterY * 0.001),
          lng: n.lng + (jitterX * 0.001),
        },
        isPreciseLocationRevealed: false,
      },
      currentStateDescription: `Host in transit. Distance: 0.${(i % 5) + 3} km. Live speed: 28 km/h.`,
      eta: `${etaMins} mins away`,
      elapsedMinutes: 5,
      timeline: [
        { time: '6m ago', event: 'Tour Requested', actor: 'Hunter App' },
        { time: '5m ago', event: 'Host Dispatched', actor: 'System' },
        { time: '4m ago', event: 'Host Departed En Route', actor: `Host (${hostSample.name})`, details: 'GPS telemetry active' },
      ],
    });
  }

  // 5. IN VIEWING: EXACTLY 14 CASES (as requested by prompt)
  for (let i = 0; i < 14; i++) {
    const n = NEIGHBORHOODS[(i + 1) % NEIGHBORHOODS.length];
    const hostSample = SEED_ONLINE_HOSTS[i % SEED_ONLINE_HOSTS.length];
    const jitterX = (Math.random() - 0.5) * 6;
    const jitterY = (Math.random() - 0.5) * 6;
    const elapsed = (i * 2) + 6;
    cases.push({
      id: `VIEW-86${50 + i}`,
      status: 'IN_VIEWING',
      property: {
        id: `prop_inviewing_${i}`,
        title: `${n.name} Executive Court ${i + 2}`,
        neighborhood: n.name,
        address: `${n.name} Boulevard, Nairobi`,
        unitNumber: `Unit ${(i % 6) + 1}C`,
        image: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=500&q=80',
        landlordName: 'Ahmed Properties Ltd',
        coordinates: { x: n.baseCoords.x + jitterX, y: n.baseCoords.y + jitterY },
        lockStatus: 'ACTIVE',
      },
      host: {
        id: hostSample.id,
        name: hostSample.name,
        phone: hostSample.phone,
        avatar: hostSample.avatar,
        rating: hostSample.rating,
        completedTours: hostSample.completedTours,
        currentCoordinates: { x: n.baseCoords.x + jitterX, y: n.baseCoords.y + jitterY },
        status: 'IN_VIEWING',
      },
      customer: {
        accountRef: `CUST-${7900 + i}`,
        nameMasked: `Hunter ${String.fromCharCode(65 + (i % 20))}.`,
        fullNameSensitive: `Hunter Full Record ${i + 1}`,
        phoneMasked: `+254 701 ••• ${400 + i}`,
        phoneSensitive: `+254 701 445 ${400 + i}`,
        approxLocation: `${n.name} Sector ${(i % 3) + 1} (Fuzzed ~800m privacy ring)`,
        preciseCoordinates: {
          x: n.baseCoords.x + jitterX,
          y: n.baseCoords.y + jitterY,
          lat: n.lat + (jitterY * 0.001),
          lng: n.lng + (jitterX * 0.001),
        },
        isPreciseLocationRevealed: false,
      },
      currentStateDescription: `Physical tour inside unit. Smart lock unlocked. Checklist item 3/5 verified.`,
      eta: `Active Inside (${elapsed}m elapsed)`,
      elapsedMinutes: elapsed,
      timeline: [
        { time: `${elapsed + 12}m ago`, event: 'Instant Tour Requested', actor: 'Hunter App' },
        { time: `${elapsed + 10}m ago`, event: 'Host Dispatched', actor: 'System' },
        { time: `${elapsed + 2}m ago`, event: 'Host & Hunter Met at Gate', actor: 'Check-in Geofence' },
        { time: `${elapsed}m ago`, event: 'Smart Lock Unlocked', actor: 'Host Biometrics', details: 'Unit access granted' },
      ],
    });
  }

  return cases;
}

class LiveMarketplaceEngine {
  private cases: LiveMarketplaceCase[] = generateSeedCases();
  private onlineHosts: LiveOnlineHost[] = [...SEED_ONLINE_HOSTS];
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getCases(statusFilter?: LiveMarketplaceStatus | 'ALL'): LiveMarketplaceCase[] {
    if (!statusFilter || statusFilter === 'ALL') {
      return this.cases;
    }
    return this.cases.filter((c) => c.status === statusFilter);
  }

  public getCounts(): Record<LiveMarketplaceStatus, number> {
    return {
      SEARCHING: this.cases.filter((c) => c.status === 'SEARCHING').length,
      MATCHED: this.cases.filter((c) => c.status === 'MATCHED').length,
      EN_ROUTE: this.cases.filter((c) => c.status === 'EN_ROUTE').length,
      IN_VIEWING: this.cases.filter((c) => c.status === 'IN_VIEWING').length,
      ISSUES: this.cases.filter((c) => c.status === 'ISSUES').length,
    };
  }

  public getOnlineHosts(): LiveOnlineHost[] {
    return this.onlineHosts;
  }

  public getCaseById(id: string): LiveMarketplaceCase | undefined {
    return this.cases.find((c) => c.id === id);
  }

  /**
   * Sensitive privacy uncloaking
   * Mandates operational justification and logs an immutable audit event.
   */
  public unlockCustomerLocation(caseId: string, operatorName: string, reason: string): boolean {
    const targetCase = this.cases.find((c) => c.id === caseId);
    if (!targetCase) return false;

    targetCase.customer.isPreciseLocationRevealed = true;
    targetCase.customer.unlockedReason = reason;
    targetCase.customer.unlockedBy = operatorName;
    targetCase.customer.unlockedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Append to timeline
    targetCase.timeline.push({
      time: 'Just now',
      event: 'Precise Geolocation Uncloaked',
      actor: operatorName,
      statusTag: 'SECURITY_AUDIT',
      details: `Justification: "${reason}" - Logged to Audit Trail.`,
    });

    // Immutable Audit Log Entry
    AdminControlCenterStore.addAuditLog(
      'SENSITIVE_CUSTOMER_GEO_UNCLOAKED',
      `Case ${caseId} (${targetCase.customer.accountRef})`,
      'WARNING',
      `Operator: ${operatorName} uncloaked coordinates. Justification: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Rematch host for stalled or failed viewing
   */
  public rematchHost(caseId: string, newHostId: string, operatorName: string): boolean {
    const targetCase = this.cases.find((c) => c.id === caseId);
    const newHost = this.onlineHosts.find((h) => h.id === newHostId);
    if (!targetCase || !newHost) return false;

    targetCase.host = {
      id: newHost.id,
      name: newHost.name,
      phone: newHost.phone,
      avatar: newHost.avatar,
      rating: newHost.rating,
      completedTours: newHost.completedTours,
      currentCoordinates: { ...newHost.coordinates },
      status: 'EN_ROUTE',
    };
    targetCase.status = 'EN_ROUTE';
    targetCase.eta = '3 mins away (Emergency rerouted)';
    targetCase.currentStateDescription = `Emergency rematch dispatched to ${newHost.name}.`;

    targetCase.timeline.push({
      time: 'Just now',
      event: 'Emergency Host Rematch Dispatched',
      actor: operatorName,
      details: `Rerouted to ${newHost.name} (${newHost.sector})`,
    });

    AdminControlCenterStore.addAuditLog(
      'EMERGENCY_HOST_REMATCH',
      `Case ${caseId} -> Host ${newHost.name}`,
      'SUCCESS',
      `Operator ${operatorName} manually reassigned stalled dispatch.`
    );

    this.notify();
    return true;
  }

  /**
   * Cancel and issue full M-Pesa refund
   */
  public cancelAndRefund(caseId: string, reason: string, operatorName: string): boolean {
    const targetCase = this.cases.find((c) => c.id === caseId);
    if (!targetCase) return false;

    targetCase.status = 'ISSUES';
    if (targetCase.issueDetails) {
      targetCase.issueDetails.resolutionStatus = 'RESOLVED';
      targetCase.issueDetails.investigationNotes = `Cancelled & Refunded by ${operatorName}. Reason: ${reason}`;
    }
    targetCase.currentStateDescription = 'Cancelled by Ops Desk. Full M-Pesa refund KSh 300 processed.';

    targetCase.timeline.push({
      time: 'Just now',
      event: 'Tour Cancelled & Refund Dispatched',
      actor: operatorName,
      details: `Full KSh 300 reversal to ${targetCase.customer.accountRef}. Reason: ${reason}`,
    });

    AdminControlCenterStore.addAuditLog(
      'INSTANT_TOUR_REFUND_ISSUED',
      `Case ${caseId} (${targetCase.customer.accountRef})`,
      'SUCCESS',
      `Operator: ${operatorName} issued KSh 300 M-Pesa reversal. Reason: ${reason}`
    );

    this.notify();
    return true;
  }

  /**
   * Ping concierge gate smart lock
   */
  public pingGateLock(caseId: string, operatorName: string): boolean {
    const targetCase = this.cases.find((c) => c.id === caseId);
    if (!targetCase) return false;

    targetCase.property.lockStatus = 'ONLINE';
    targetCase.timeline.push({
      time: 'Just now',
      event: 'Concierge Smart Lock Telemetry Ping',
      actor: operatorName,
      details: 'Pushed remote wake signal to gate hub. Voltage reading 100%.',
    });

    AdminControlCenterStore.addAuditLog(
      'SMART_LOCK_REMOTE_OVERRIDE',
      `Property ${targetCase.property.title}`,
      'SUCCESS',
      `Operator: ${operatorName} pinged gate electronic controller.`
    );

    this.notify();
    return true;
  }

  /**
   * Investigate and resolve an operational issue
   */
  public investigateIssue(caseId: string, actionType: string, notes: string, operatorName: string): boolean {
    const targetCase = this.cases.find((c) => c.id === caseId);
    if (!targetCase) return false;

    if (targetCase.issueDetails) {
      targetCase.issueDetails.resolutionStatus = 'RESOLVED';
      targetCase.issueDetails.investigationNotes = notes;
    }

    targetCase.timeline.push({
      time: 'Just now',
      event: `Issue Resolved: ${actionType}`,
      actor: operatorName,
      details: notes,
    });

    AdminControlCenterStore.addAuditLog(
      'ISSUE_INVESTIGATION_RESOLVED',
      `Case ${caseId}`,
      'SUCCESS',
      `Operator: ${operatorName} resolved issue via ${actionType}. Notes: ${notes}`
    );

    this.notify();
    return true;
  }
}

export const LiveMarketplaceDb = new LiveMarketplaceEngine();
