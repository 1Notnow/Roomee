import { DatabaseSync } from 'node:sqlite';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';
import { viewingStateMachine, ViewingStatuses } from './viewingStateMachine.ts';
import { smsServiceManager } from './smsServiceManager.ts';

/**
 * ROOmee HOST DISPATCH ENGINE
 * 
 * Pipeline:
 * STEP 1: Identify hosts authorized to conduct a viewing for that property.
 * STEP 2: Remove hosts who are: Offline, Suspended, Busy, Unverified, Already assigned to another incompatible viewing.
 * STEP 3: Calculate candidate scores considering:
 *   - Property authorization
 *   - Estimated travel time
 *   - Distance
 *   - Host availability
 *   - Acceptance rate
 *   - Cancellation rate
 *   - Host rating
 *   - Current workload
 * STEP 4: Create dispatch candidates.
 * STEP 5: Send requests in controlled batches.
 * STEP 6: First valid atomic acceptance wins (mutex/atomic lock).
 * STEP 7: Cancel outstanding candidate requests.
 * 
 * Guarantees:
 * - Never assign multiple hosts to the same viewing.
 * - If no candidate accepts: Expand appropriately if other authorized hosts exist.
 * - Otherwise return: NO_HOST_AVAILABLE and offer scheduled viewing.
 */

export interface DispatchHost {
  id: string;
  name: string;
  phone: string;
  avatar: string;
  role: 'Caretaker' | 'Landlord' | 'Property Manager' | 'Agent';
  rating: number; // 1.0 to 5.0
  completedViewings: number;
  acceptanceRate: number; // 0 - 100%
  cancellationRate: number; // 0 - 100%
  isOnline: boolean;
  isSuspended: boolean;
  isBusy: boolean;
  isVerified: boolean;
  activeViewingId: string | null; // Incompatible viewing constraint
  currentWorkloadToday: number; // Viewings handled today
  distanceKm: number;
  etaMins: number;
  authorizedPropertyIds: string[]; // ['*'] or specific property IDs
}

export interface CandidateScoreBreakdown {
  propertyAuthScore: number;     // 20%
  travelTimeScore: number;       // 15%
  distanceScore: number;         // 15%
  availabilityScore: number;     // 10%
  acceptanceRateScore: number;   // 10%
  cancellationRateScore: number; // 10%
  hostRatingScore: number;       // 10%
  workloadScore: number;         // 10%
  totalScore: number;            // 0 - 100
}

export interface DispatchCandidate {
  candidateId: string;
  host: DispatchHost;
  rank: number;
  batchNumber: number;
  scores: CandidateScoreBreakdown;
  dispatchStatus: 'PENDING' | 'NOTIFIED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED_WON_BY_OTHER';
  dispatchedAt?: string;
  respondedAt?: string;
}

export interface DisqualificationRecord {
  hostId: string;
  hostName: string;
  step: 'STEP_1_AUTHORIZATION' | 'STEP_2_ELIGIBILITY';
  reasons: string[];
}

export interface DispatchBatch {
  batchNumber: number;
  candidates: DispatchCandidate[];
  status: 'QUEUED' | 'ACTIVE' | 'ACCEPTED' | 'EXPIRED' | 'DECLINED_ALL' | 'SUPERSEDED';
  dispatchedAt: string;
  expiresAt: string;
}

export interface ScheduledViewingSlot {
  slotId: string;
  date: string;
  time: string;
  displayTime: string;
  hostId: string;
  hostName: string;
  hostRole: string;
}

export interface DispatchSession {
  viewingId: string;
  propertyId: string;
  propertyTitle: string;
  customerId: string;
  customerName: string;
  status: 'SEARCHING' | 'ACCEPTED' | 'NO_HOST_AVAILABLE' | 'CANCELLED';
  currentBatchNumber: number;
  totalBatches: number;
  batches: DispatchBatch[];
  allCandidates: DispatchCandidate[];
  disqualifiedHosts: DisqualificationRecord[];
  assignedHost?: DispatchHost;
  acceptedAt?: string;
  expandedTiersUsed: number;
  scheduledViewingOffer?: {
    availableSlots: ScheduledViewingSlot[];
    message: string;
  };
  createdAt: string;
  updatedAt: string;
}

// Default in-memory host pool representing verified Nairobi network
const DEFAULT_HOST_POOL: DispatchHost[] = [
  {
    id: 'host_james',
    name: 'James K.',
    phone: '+254 720 112 334',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    rating: 4.88,
    completedViewings: 124,
    acceptanceRate: 98,
    cancellationRate: 1.5,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 1,
    distanceKm: 0.6,
    etaMins: 4,
    authorizedPropertyIds: ['prop_18k', 'prop_01', 'prop_west_32k', '*'],
  },
  {
    id: 'host_elena',
    name: 'Elena Kiprop',
    phone: '+254 722 890 123',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    rating: 4.98,
    completedViewings: 142,
    acceptanceRate: 99,
    cancellationRate: 0.8,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 0,
    distanceKm: 0.8,
    etaMins: 6,
    authorizedPropertyIds: ['prop_18k', 'prop_25k', 'prop_01', 'prop_riv_55k', '*'],
  },
  {
    id: 'host_marcus',
    name: 'Marcus Kamau',
    phone: '+254 733 432 908',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    role: 'Property Manager',
    rating: 4.92,
    completedViewings: 88,
    acceptanceRate: 95,
    cancellationRate: 2.1,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 1,
    distanceKm: 1.1,
    etaMins: 8,
    authorizedPropertyIds: ['prop_8k', 'prop_18k', 'prop_12k', '*'],
  },
  {
    id: 'host_faith',
    name: 'Faith Ndegwa',
    phone: '+254 711 678 223',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    role: 'Agent',
    rating: 4.95,
    completedViewings: 204,
    acceptanceRate: 96,
    cancellationRate: 1.8,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 2,
    distanceKm: 1.4,
    etaMins: 10,
    authorizedPropertyIds: ['prop_12k', 'prop_kili_35k', 'prop_18k', '*'],
  },
  {
    id: 'host_sarah',
    name: 'Sarah Mutua',
    phone: '+254 725 334 556',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=250&q=80',
    role: 'Landlord',
    rating: 4.90,
    completedViewings: 35,
    acceptanceRate: 92,
    cancellationRate: 3.0,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 0,
    distanceKm: 2.1,
    etaMins: 14,
    authorizedPropertyIds: ['prop_18k'],
  },

  // Ineligible Hosts (Demonstrates Step 1 & Step 2 Filtering Guarantees)
  {
    id: 'host_brian_offline',
    name: 'Brian Ochieng (Offline)',
    phone: '+254 701 223 344',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    rating: 4.70,
    completedViewings: 45,
    acceptanceRate: 90,
    cancellationRate: 4.0,
    isOnline: false, // Disqualified: Offline
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 0,
    distanceKm: 0.3, // physically close, but offline!
    etaMins: 2,
    authorizedPropertyIds: ['prop_18k'],
  },
  {
    id: 'host_kevin_suspended',
    name: 'Kevin Munene (Suspended)',
    phone: '+254 722 556 778',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    role: 'Agent',
    rating: 3.90,
    completedViewings: 18,
    acceptanceRate: 75,
    cancellationRate: 15.0,
    isOnline: true,
    isSuspended: true, // Disqualified: Suspended
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 0,
    distanceKm: 0.5,
    etaMins: 3,
    authorizedPropertyIds: ['prop_18k'],
  },
  {
    id: 'host_mercy_busy',
    name: 'Mercy Wanjiku (Busy with Active Viewing)',
    phone: '+254 734 889 001',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    role: 'Agent',
    rating: 4.85,
    completedViewings: 92,
    acceptanceRate: 94,
    cancellationRate: 2.0,
    isOnline: true,
    isSuspended: false,
    isBusy: true, // Disqualified: Busy
    isVerified: true,
    activeViewingId: 'vr_competing_active', // Disqualified: Incompatible active viewing
    currentWorkloadToday: 3,
    distanceKm: 0.7,
    etaMins: 5,
    authorizedPropertyIds: ['prop_18k'],
  },
  {
    id: 'host_dan_unverified',
    name: 'Dan Otieno (Unverified)',
    phone: '+254 799 112 233',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    rating: 4.5,
    completedViewings: 4,
    acceptanceRate: 80,
    cancellationRate: 5.0,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: false, // Disqualified: Unverified
    activeViewingId: null,
    currentWorkloadToday: 0,
    distanceKm: 0.9,
    etaMins: 6,
    authorizedPropertyIds: ['prop_18k'],
  },
  {
    id: 'host_unauthorized_sam',
    name: 'Sam Kibet (Unauthorized for this property)',
    phone: '+254 712 998 877',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=250&q=80',
    role: 'Caretaker',
    rating: 4.90,
    completedViewings: 60,
    acceptanceRate: 95,
    cancellationRate: 1.0,
    isOnline: true,
    isSuspended: false,
    isBusy: false,
    isVerified: true,
    activeViewingId: null,
    currentWorkloadToday: 0,
    distanceKm: 0.4,
    etaMins: 3,
    authorizedPropertyIds: ['prop_karen_exclusive'], // Disqualified at STEP 1
  },
];

export class HostDispatchEngine {
  private hosts: Map<string, DispatchHost> = new Map();
  private sessions: Map<string, DispatchSession> = new Map();
  private batchTimers: Map<string, NodeJS.Timeout> = new Map();

  // Atomic acceptance lock table
  private atomicLocks: Map<string, { lockedHostId: string; lockedAt: number }> = new Map();

  constructor() {
    DEFAULT_HOST_POOL.forEach((h) => this.hosts.set(h.id, { ...h }));
  }

  public getAllHosts(): DispatchHost[] {
    return Array.from(this.hosts.values());
  }

  public getHost(id: string): DispatchHost | undefined {
    return this.hosts.get(id);
  }

  public toggleHostStatus(hostId: string, updates: Partial<DispatchHost>): DispatchHost | undefined {
    const h = this.hosts.get(hostId);
    if (!h) return undefined;
    const updated = { ...h, ...updates };
    this.hosts.set(hostId, updated);
    return updated;
  }

  /**
   * STEP 1: Identify hosts authorized to conduct a viewing for that property.
   */
  public identifyAuthorizedHosts(propertyId: string): { authorized: DispatchHost[]; unauthorized: DisqualificationRecord[] } {
    const authorized: DispatchHost[] = [];
    const unauthorized: DisqualificationRecord[] = [];

    this.hosts.forEach((h) => {
      const isAuth = h.authorizedPropertyIds.includes('*') || h.authorizedPropertyIds.includes(propertyId);
      if (isAuth) {
        authorized.push(h);
      } else {
        unauthorized.push({
          hostId: h.id,
          hostName: h.name,
          step: 'STEP_1_AUTHORIZATION',
          reasons: [`Host has no legal authorization for property ID '${propertyId}'. Authorized only for: [${h.authorizedPropertyIds.join(', ')}]`],
        });
      }
    });

    return { authorized, unauthorized };
  }

  /**
   * STEP 2: Remove hosts who are:
   * - Offline
   * - Suspended
   * - Busy
   * - Unverified
   * - Already assigned to another incompatible viewing
   */
  public filterEligibleHosts(authorizedHosts: DispatchHost[]): { eligible: DispatchHost[]; disqualified: DisqualificationRecord[] } {
    const eligible: DispatchHost[] = [];
    const disqualified: DisqualificationRecord[] = [];

    authorizedHosts.forEach((h) => {
      const reasons: string[] = [];

      if (!h.isOnline) {
        reasons.push('Host is currently Offline');
      }
      if (h.isSuspended) {
        reasons.push('Host account is Suspended pending safety review');
      }
      if (h.isBusy) {
        reasons.push('Host status is currently Busy');
      }
      if (!h.isVerified) {
        reasons.push('Host identity & caretaker credentials are Unverified');
      }
      if (h.activeViewingId) {
        reasons.push(`Host is already assigned to active viewing '${h.activeViewingId}' (incompatible concurrent viewing constraint)`);
      }

      if (reasons.length === 0) {
        eligible.push(h);
      } else {
        disqualified.push({
          hostId: h.id,
          hostName: h.name,
          step: 'STEP_2_ELIGIBILITY',
          reasons,
        });
      }
    });

    return { eligible, disqualified };
  }

  /**
   * STEP 3: Calculate candidate scores.
   * Consider:
   * - Property authorization
   * - Estimated travel time
   * - Distance
   * - Host availability
   * - Acceptance rate
   * - Cancellation rate
   * - Host rating
   * - Current workload
   */
  public calculateCandidateScore(host: DispatchHost): CandidateScoreBreakdown {
    // 1. Property authorization score (max 100)
    let propertyAuthScore = 85;
    if (host.role === 'Caretaker') propertyAuthScore = 100;
    else if (host.role === 'Landlord') propertyAuthScore = 95;
    else if (host.role === 'Property Manager') propertyAuthScore = 90;
    else if (host.role === 'Agent') propertyAuthScore = 85;

    // 2. Estimated travel time score (max 100, decays over 20 minutes)
    const travelTimeScore = Math.max(0, Math.min(100, Math.round((20 - host.etaMins) * 5)));

    // 3. Distance score (max 100, decays over 6km)
    const distanceScore = Math.max(0, Math.min(100, Math.round((6 - host.distanceKm) * 16.66)));

    // 4. Host availability score (immediate online standby = 100)
    const availabilityScore = host.isOnline && !host.isBusy ? 100 : 50;

    // 5. Acceptance rate score (direct percentage, e.g. 98% = 98)
    const acceptanceRateScore = Math.min(100, Math.max(0, host.acceptanceRate));

    // 6. Cancellation rate score (lower cancellation = higher score)
    const cancellationRateScore = Math.max(0, Math.min(100, Math.round(100 - host.cancellationRate * 4)));

    // 7. Host rating score (scaled 3.5 - 5.0 to 0 - 100)
    const hostRatingScore = Math.max(0, Math.min(100, Math.round(((host.rating - 3.5) / 1.5) * 100)));

    // 8. Current workload score (lower workload today = higher score to avoid fatigue)
    let workloadScore = 100;
    if (host.currentWorkloadToday === 1) workloadScore = 85;
    else if (host.currentWorkloadToday === 2) workloadScore = 70;
    else if (host.currentWorkloadToday === 3) workloadScore = 50;
    else if (host.currentWorkloadToday >= 4) workloadScore = 30;

    // Weighted composite score (sum = 100%)
    const totalScore = Math.round(
      propertyAuthScore * 0.20 +
      travelTimeScore * 0.15 +
      distanceScore * 0.15 +
      availabilityScore * 0.10 +
      acceptanceRateScore * 0.10 +
      cancellationRateScore * 0.10 +
      hostRatingScore * 0.10 +
      workloadScore * 0.10
    );

    return {
      propertyAuthScore,
      travelTimeScore,
      distanceScore,
      availabilityScore,
      acceptanceRateScore,
      cancellationRateScore,
      hostRatingScore,
      workloadScore,
      totalScore,
    };
  }

  /**
   * STEP 4: Create dispatch candidates (ranked by score).
   */
  public createRankedCandidates(eligibleHosts: DispatchHost[]): DispatchCandidate[] {
    const scored = eligibleHosts.map((host) => {
      const scores = this.calculateCandidateScore(host);
      return { host, scores };
    });

    // Sort descending by totalScore
    scored.sort((a, b) => b.scores.totalScore - a.scores.totalScore);

    // Assign ranks and batch tiers (Batch size: 2 candidates per batch)
    return scored.map((item, index) => {
      const rank = index + 1;
      const batchNumber = Math.floor(index / 2) + 1;
      return {
        candidateId: `cand_${item.host.id}_${Date.now()}`,
        host: item.host,
        rank,
        batchNumber,
        scores: item.scores,
        dispatchStatus: 'PENDING',
      };
    });
  }

  /**
   * INITIATE VIEW NOW DISPATCH PIPELINE
   * Executes Steps 1 through 5.
   */
  public initiateViewNowDispatch(params: {
    propertyId: string;
    propertyTitle: string;
    customerId: string;
    customerName: string;
    viewingId?: string;
    autoConfirmCustomerMatch?: boolean;
  }): DispatchSession {
    const viewingId = params.viewingId || `vr_disp_${Date.now()}`;
    const now = new Date().toISOString();

    // STEP 1: Identify authorized hosts
    const { authorized, unauthorized } = this.identifyAuthorizedHosts(params.propertyId);

    // STEP 2: Filter eligible hosts (online, unverified, busy, suspended, active viewing)
    const { eligible, disqualified } = this.filterEligibleHosts(authorized);
    const allDisqualified = [...unauthorized, ...disqualified];

    // STEP 3 & STEP 4: Score and create ranked candidates
    const rankedCandidates = this.createRankedCandidates(eligible);

    // If NO candidate exists at all:
    if (rankedCandidates.length === 0) {
      return this.handleNoHostAvailable({
        viewingId,
        propertyId: params.propertyId,
        propertyTitle: params.propertyTitle,
        customerId: params.customerId,
        customerName: params.customerName,
        allCandidates: [],
        disqualifiedHosts: allDisqualified,
      });
    }

    // Partition into batches (e.g. 2 per batch)
    const batchMap = new Map<number, DispatchCandidate[]>();
    rankedCandidates.forEach((c) => {
      const list = batchMap.get(c.batchNumber) || [];
      list.push(c);
      batchMap.set(c.batchNumber, list);
    });

    const totalBatches = batchMap.size;
    const batches: DispatchBatch[] = [];

    batchMap.forEach((cands, batchNum) => {
      batches.push({
        batchNumber: batchNum,
        candidates: cands,
        status: batchNum === 1 ? 'ACTIVE' : 'QUEUED',
        dispatchedAt: batchNum === 1 ? now : '',
        expiresAt: batchNum === 1 ? new Date(Date.now() + 25000).toISOString() : '',
      });
    });

    const session: DispatchSession = {
      viewingId,
      propertyId: params.propertyId,
      propertyTitle: params.propertyTitle,
      customerId: params.customerId,
      customerName: params.customerName,
      status: 'SEARCHING',
      currentBatchNumber: 1,
      totalBatches,
      batches,
      allCandidates: rankedCandidates,
      disqualifiedHosts: allDisqualified,
      expandedTiersUsed: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.sessions.set(viewingId, session);

    // Ensure viewing is initialized in authoritative SQLite state machine
    try {
      const existing = viewingStateMachine.getViewing(viewingId);
      if (!existing) {
        viewingStateMachine.createViewing({
          id: viewingId,
          property_id: params.propertyId,
          property_title: params.propertyTitle,
          customer_id: params.customerId,
          customer_name: params.customerName,
          initial_status: 'SEARCHING',
          actor: {
            id: params.customerId,
            role: 'customer',
            name: params.customerName,
          },
        });
      }
    } catch (e: any) {
      console.warn('[HostDispatchEngine] Viewing state machine create note:', e?.message);
    }

    // STEP 5: Send requests in controlled batches (Dispatch Batch 1)
    this.dispatchBatch(session, 1);

    // For live customer View Now flow, let verified standby host confirm server-side after Batch 1 ping
    if (params.autoConfirmCustomerMatch && rankedCandidates[0]?.host?.id) {
      const topHostId = rankedCandidates[0].host.id;
      const autoTimer = setTimeout(() => {
        const currentSession = this.sessions.get(viewingId);
        if (currentSession && currentSession.status === 'SEARCHING' && !this.atomicLocks.has(viewingId)) {
          this.acceptDispatchAtomic({
            viewingId,
            hostId: topHostId,
          });
        }
      }, 3200);
      autoTimer.unref?.();
    }

    return session;
  }

  /**
   * STEP 5: Send requests in controlled batches.
   */
  private dispatchBatch(session: DispatchSession, batchNumber: number) {
    const batch = session.batches.find((b) => b.batchNumber === batchNumber);
    if (!batch) return;

    batch.status = 'ACTIVE';
    batch.dispatchedAt = new Date().toISOString();
    // 25 seconds batch window
    batch.expiresAt = new Date(Date.now() + 25000).toISOString();
    session.currentBatchNumber = batchNumber;

    batch.candidates.forEach((cand) => {
      cand.dispatchStatus = 'NOTIFIED';
      cand.dispatchedAt = batch.dispatchedAt;

      // Broadcast real-time candidate notification to host private channel & hosts presence
      realtimeHub.broadcast(
        RealtimeEvents.HOST_CANDIDATE_NOTIFIED,
        `user:${cand.host.id}`,
        {
          viewingId: session.viewingId,
          candidateId: cand.candidateId,
          propertyId: session.propertyId,
          propertyTitle: session.propertyTitle,
          customerName: session.customerName,
          rank: cand.rank,
          batchNumber,
          expiresAt: batch.expiresAt,
          etaMins: cand.host.etaMins,
          score: cand.scores.totalScore,
          message: `New instant viewing request dispatched for ${session.propertyTitle}. You have 25s to accept.`,
        }
      );
    });

    // Also broadcast to public viewing channel that Batch is searching
    realtimeHub.broadcast(
      RealtimeEvents.VIEWING_REQUEST_CREATED,
      `viewing:${session.viewingId}`,
      {
        viewingId: session.viewingId,
        propertyId: session.propertyId,
        batchNumber,
        totalBatches: session.totalBatches,
        candidatesCount: batch.candidates.length,
        topCandidateName: batch.candidates[0]?.host.name,
        message: `Dispatched Batch ${batchNumber} of ${session.totalBatches} (${batch.candidates.length} hosts notified).`,
      }
    );

    // Clear existing timer if any
    const existingTimer = this.batchTimers.get(session.viewingId);
    if (existingTimer) clearTimeout(existingTimer);

    // Schedule auto-expansion / timeout if no one in this batch accepts
    const timer = setTimeout(() => {
      this.handleBatchTimeout(session.viewingId, batchNumber);
    }, 25000);

    this.batchTimers.set(session.viewingId, timer);
  }

  /**
   * EXPANSION LOGIC:
   * If a batch times out and no candidate accepted:
   * Expand appropriately if other authorized hosts exist.
   * Otherwise return: NO_HOST_AVAILABLE and offer scheduled viewing.
   */
  private handleBatchTimeout(viewingId: string, timedOutBatchNumber: number) {
    const session = this.sessions.get(viewingId);
    if (!session || session.status !== 'SEARCHING') return;

    const currentBatch = session.batches.find((b) => b.batchNumber === timedOutBatchNumber);
    if (currentBatch && currentBatch.status === 'ACTIVE') {
      currentBatch.status = 'EXPIRED';
      currentBatch.candidates.forEach((c) => {
        if (c.dispatchStatus === 'NOTIFIED') {
          c.dispatchStatus = 'EXPIRED';
        }
      });
    }

    // Check if next batch exists
    const nextBatchNumber = timedOutBatchNumber + 1;
    const nextBatch = session.batches.find((b) => b.batchNumber === nextBatchNumber);

    if (nextBatch) {
      // EXPAND TO NEXT BATCH
      session.expandedTiersUsed += 1;
      console.log(`[HostDispatchEngine] Batch ${timedOutBatchNumber} expired. Expanding to Batch ${nextBatchNumber}...`);
      this.dispatchBatch(session, nextBatchNumber);
    } else {
      // ALL BATCHES EXHAUSTED: RETURN NO_HOST_AVAILABLE
      console.log(`[HostDispatchEngine] All ${session.totalBatches} batches exhausted for viewing ${viewingId}. Returning NO_HOST_AVAILABLE.`);
      this.handleNoHostAvailable(session);
    }
  }

  /**
   * STEP 6: First valid atomic acceptance wins.
   * STEP 7: Cancel outstanding candidate requests.
   * "Never assign multiple hosts to the same viewing."
   */
  public acceptDispatchAtomic(params: {
    viewingId: string;
    hostId: string;
    candidateId?: string;
  }): { success: boolean; session?: DispatchSession; winningHost?: DispatchHost; error?: string; conflict?: boolean } {
    const { viewingId, hostId } = params;
    const session = this.sessions.get(viewingId);

    if (!session) {
      return { success: false, error: `Viewing session '${viewingId}' not found.` };
    }

    // ATOMIC MUTEX CHECK
    const existingLock = this.atomicLocks.get(viewingId);
    if (existingLock) {
      const winningHost = this.hosts.get(existingLock.lockedHostId);
      return {
        success: false,
        conflict: true,
        error: `Viewing request was already atomically accepted by ${winningHost?.name || 'another host'}. First valid acceptance wins.`,
      };
    }

    if (session.status !== 'SEARCHING') {
      return {
        success: false,
        conflict: true,
        error: `Viewing is no longer in SEARCHING state (Current status: ${session.status}).`,
      };
    }

    const host = this.hosts.get(hostId);
    if (!host) {
      return { success: false, error: `Host '${hostId}' not recognized in dispatch engine.` };
    }

    // 1. ATOMIC LOCK ACQUIRED (First acceptance wins!)
    this.atomicLocks.set(viewingId, {
      lockedHostId: hostId,
      lockedAt: Date.now(),
    });

    // Clear batch expansion timers
    const timer = this.batchTimers.get(viewingId);
    if (timer) {
      clearTimeout(timer);
      this.batchTimers.delete(viewingId);
    }

    const now = new Date().toISOString();
    session.status = 'ACCEPTED';
    session.assignedHost = host;
    session.acceptedAt = now;
    session.updatedAt = now;

    // Mark host as busy with this viewing
    host.isBusy = true;
    host.activeViewingId = viewingId;
    host.currentWorkloadToday += 1;

    // STEP 7: Cancel outstanding candidate requests
    session.batches.forEach((b) => {
      if (b.status === 'ACTIVE' || b.status === 'QUEUED') {
        b.status = b.batchNumber === session.currentBatchNumber ? 'ACCEPTED' : 'SUPERSEDED';
      }
      b.candidates.forEach((cand) => {
        if (cand.host.id === hostId) {
          cand.dispatchStatus = 'ACCEPTED';
          cand.respondedAt = now;
        } else if (cand.dispatchStatus === 'NOTIFIED' || cand.dispatchStatus === 'PENDING') {
          cand.dispatchStatus = 'CANCELLED_WON_BY_OTHER';
          cand.respondedAt = now;

          // Notify superseded candidate that another host claimed it first
          realtimeHub.broadcast(
            RealtimeEvents.VIEWING_CANCELLED,
            `user:${cand.host.id}`,
            {
              viewingId,
              message: `Viewing request for ${session.propertyTitle} was claimed by another host.`,
              winnerName: host.name,
              reason: 'CLAIMED_BY_COMPETING_HOST',
            }
          );
        }
      });
    });

    // Authoritative transition in backend viewing state machine: SEARCHING -> ACCEPTED
    try {
      const existing = viewingStateMachine.getViewing(viewingId);
      if (!existing) {
        viewingStateMachine.createViewing({
          id: viewingId,
          property_id: session.propertyId,
          property_title: session.propertyTitle,
          customer_id: session.customerId,
          customer_name: session.customerName,
          initial_status: 'SEARCHING',
          actor: {
            id: session.customerId,
            role: 'customer',
            name: session.customerName,
          },
        });
      }

      viewingStateMachine.transition({
        viewingId,
        targetStatus: 'ACCEPTED',
        actor: {
          id: host.id,
          role: 'host',
          name: host.name,
        },
        metadata: {
          action: 'ATOMIC_DISPATCH_ACCEPTANCE',
          acceptanceTimeMs: Date.now(),
          winnerHostId: host.id,
          winnerHostName: host.name,
        },
        hostAssignment: {
          hostId: host.id,
          hostName: host.name,
          hostPhone: host.phone,
        },
      });
    } catch (e: any) {
      console.warn('[HostDispatchEngine] State machine transition note:', e?.message);
    }

    // Broadcast HOST_ACCEPTED to customer & viewing channel
    realtimeHub.broadcast(
      RealtimeEvents.HOST_ACCEPTED,
      `viewing:${viewingId}`,
      {
        viewingId,
        status: 'ACCEPTED',
        assignedHost: {
          id: host.id,
          name: host.name,
          role: host.role,
          phone: host.phone,
          avatar: host.avatar,
          rating: host.rating,
          etaMins: host.etaMins,
          distanceKm: host.distanceKm,
        },
        acceptedAt: now,
        message: `${host.name} (${host.role}) accepted the viewing request. ETA: ${host.etaMins} mins.`,
      }
    );

    void smsServiceManager
      .notifyViewingReminder({
        viewingId,
        propertyTitle: session.propertyTitle,
        hostName: host.name,
        viewingTime: `ETA ${host.etaMins} mins`,
      })
      .catch(() => {});

    return {
      success: true,
      session,
      winningHost: host,
    };
  }

  /**
   * Host declines a candidate request
   */
  public declineCandidate(params: {
    viewingId: string;
    hostId: string;
    reason?: string;
  }): { success: boolean; session?: DispatchSession } {
    const { viewingId, hostId, reason } = params;
    const session = this.sessions.get(viewingId);
    if (!session || session.status !== 'SEARCHING') {
      return { success: false };
    }

    const currentBatch = session.batches.find((b) => b.batchNumber === session.currentBatchNumber);
    if (!currentBatch) return { success: false };

    const cand = currentBatch.candidates.find((c) => c.host.id === hostId);
    if (cand) {
      cand.dispatchStatus = 'DECLINED';
      cand.respondedAt = new Date().toISOString();
    }

    // Real-time broadcast: HOST_DECLINED
    realtimeHub.broadcast(
      RealtimeEvents.HOST_DECLINED,
      `viewing:${viewingId}`,
      {
        viewingId,
        hostId,
        reason: reason || 'Host unavailable for instant tour',
      }
    );

    // Check if all candidates in current batch have declined:
    const allDeclined = currentBatch.candidates.every((c) => c.dispatchStatus === 'DECLINED' || c.dispatchStatus === 'EXPIRED');
    if (allDeclined) {
      currentBatch.status = 'DECLINED_ALL';
      // Trigger immediate expansion to next batch without waiting for timer
      this.handleBatchTimeout(viewingId, session.currentBatchNumber);
    }

    return { success: true, session };
  }

  /**
   * FALLBACK: When no candidate accepts or no hosts available.
   * Returns NO_HOST_AVAILABLE and offers scheduled viewing.
   */
  private handleNoHostAvailable(params: {
    viewingId: string;
    propertyId: string;
    propertyTitle: string;
    customerId: string;
    customerName: string;
    allCandidates?: DispatchCandidate[];
    disqualifiedHosts?: DisqualificationRecord[];
  } | DispatchSession): DispatchSession {
    const viewingId = params.viewingId;
    let session = this.sessions.get(viewingId);

    const now = new Date().toISOString();

    // Generate upcoming scheduled viewing slots
    const availableSlots: ScheduledViewingSlot[] = [
      {
        slotId: `slot_${Date.now()}_1`,
        date: 'Tomorrow',
        time: '10:00 AM',
        displayTime: 'Tomorrow at 10:00 AM',
        hostId: 'host_james',
        hostName: 'James K.',
        hostRole: 'Caretaker',
      },
      {
        slotId: `slot_${Date.now()}_2`,
        date: 'Tomorrow',
        time: '02:30 PM',
        displayTime: 'Tomorrow at 2:30 PM',
        hostId: 'host_elena',
        hostName: 'Elena Kiprop',
        hostRole: 'Caretaker',
      },
      {
        slotId: `slot_${Date.now()}_3`,
        date: 'Day after Tomorrow',
        time: '11:00 AM',
        displayTime: 'Day after Tomorrow at 11:00 AM',
        hostId: 'host_marcus',
        hostName: 'Marcus Kamau',
        hostRole: 'Property Manager',
      },
      {
        slotId: `slot_${Date.now()}_4`,
        date: 'Day after Tomorrow',
        time: '04:00 PM',
        displayTime: 'Day after Tomorrow at 4:00 PM',
        hostId: 'host_faith',
        hostName: 'Faith Ndegwa',
        hostRole: 'Verified Agent',
      },
    ];

    if (!session) {
      session = {
        viewingId,
        propertyId: params.propertyId,
        propertyTitle: params.propertyTitle,
        customerId: params.customerId,
        customerName: params.customerName,
        status: 'NO_HOST_AVAILABLE',
        currentBatchNumber: 0,
        totalBatches: 0,
        batches: [],
        allCandidates: params.allCandidates || [],
        disqualifiedHosts: params.disqualifiedHosts || [],
        expandedTiersUsed: 0,
        scheduledViewingOffer: {
          availableSlots,
          message: 'All verified hosts for this property are currently unavailable for instant tour. We have scheduled priority viewing slots ready for you.',
        },
        createdAt: now,
        updatedAt: now,
      };
      this.sessions.set(viewingId, session);
    } else {
      session.status = 'NO_HOST_AVAILABLE';
      session.updatedAt = now;
      session.scheduledViewingOffer = {
        availableSlots,
        message: 'All verified hosts for this property are currently unavailable for instant tour. We have scheduled priority viewing slots ready for you.',
      };
    }

    // Transition backend state machine to NO_HOST_AVAILABLE
    try {
      viewingStateMachine.transition({
        viewingId,
        targetStatus: 'NO_HOST_AVAILABLE',
        actor: { id: 'system', role: 'system', name: 'Roomee Dispatch Engine' },
        metadata: {
          action: 'DISPATCH_EXHAUSTED_NO_HOST',
          scheduledSlotsOffered: availableSlots.length,
        },
      });
    } catch (e: any) {
      console.warn('[HostDispatchEngine] State machine transition note:', e?.message);
    }

    // Broadcast real-time fallback
    realtimeHub.broadcast(
      'NO_HOST_AVAILABLE' as any,
      `viewing:${viewingId}`,
      {
        viewingId,
        status: 'NO_HOST_AVAILABLE',
        offerScheduledViewing: true,
        availableSlots,
        message: 'No host available for instant viewing. Please select a scheduled viewing slot.',
      }
    );

    return session;
  }

  public getSession(viewingId: string): DispatchSession | undefined {
    return this.sessions.get(viewingId);
  }

  /**
   * Free host when viewing is completed, cancelled, or rematched
   */
  public freeHost(hostId: string) {
    const host = this.hosts.get(hostId);
    if (host) {
      host.isBusy = false;
      host.activeViewingId = null;
    }
  }

  /**
   * Update host cancellation rate and suspension tier for scoring down-ranking
   */
  public updateHostCancellationMetrics(hostId: string, cancellationRate: number, isSuspended?: boolean) {
    const host = this.hosts.get(hostId);
    if (host) {
      host.cancellationRate = cancellationRate;
      if (typeof isSuspended === 'boolean') {
        host.isSuspended = isSuspended;
      }
    }
  }

  /**
   * AUTOMATIC REMATCHING PIPELINE
   * When host cancels before viewing begins:
   * 1. Release previous cancelling host
   * 2. Mark previous host as disqualified for this rematch pass
   * 3. Run candidate ranking pipeline (Step 1, Step 2, Step 3, Step 4) with remaining authorized hosts
   * 4. Send requests in controlled batches (Step 5)
   * 5. If no other host exists, fallback to NO_HOST_AVAILABLE with scheduled viewing slots
   */
  public rematchViewing(params: {
    viewingId: string;
    propertyId: string;
    propertyTitle: string;
    customerId: string;
    customerName: string;
    excludedHostId: string;
    reason: string;
  }): DispatchSession {
    const { viewingId, propertyId, propertyTitle, customerId, customerName, excludedHostId, reason } = params;
    const now = new Date().toISOString();

    // 1. Release cancelling host
    this.freeHost(excludedHostId);

    // 2. Clear any active batch timers
    const activeTimer = this.batchTimers.get(viewingId);
    if (activeTimer) {
      clearTimeout(activeTimer);
      this.batchTimers.delete(viewingId);
    }

    // 3. STEP 1: Identify authorized hosts
    const { authorized, unauthorized } = this.identifyAuthorizedHosts(propertyId);

    // Exclude cancelling host
    const remainingAuthorized = authorized.filter((h) => h.id !== excludedHostId);
    const cancellingHostObj = this.hosts.get(excludedHostId);

    const cancellationDisqualification: DisqualificationRecord = {
      hostId: excludedHostId,
      hostName: cancellingHostObj?.name || excludedHostId,
      step: 'STEP_2_ELIGIBILITY',
      reasons: [`Host cancelled accepted assignment: ${reason}`],
    };

    // 4. STEP 2: Filter eligible hosts (online, unverified, busy, suspended, active viewing)
    const { eligible, disqualified } = this.filterEligibleHosts(remainingAuthorized);
    const allDisqualified = [...unauthorized, cancellationDisqualification, ...disqualified];

    // 5. STEP 3 & STEP 4: Score and create ranked candidates
    const rankedCandidates = this.createRankedCandidates(eligible);

    // If NO other candidate exists at all:
    if (rankedCandidates.length === 0) {
      return this.handleNoHostAvailable({
        viewingId,
        propertyId,
        propertyTitle,
        customerId,
        customerName,
        allCandidates: [],
        disqualifiedHosts: allDisqualified,
      });
    }

    // Partition into batches (2 per batch)
    const batchMap = new Map<number, DispatchCandidate[]>();
    rankedCandidates.forEach((c) => {
      const list = batchMap.get(c.batchNumber) || [];
      list.push(c);
      batchMap.set(c.batchNumber, list);
    });

    const totalBatches = batchMap.size;
    const batches: DispatchBatch[] = [];

    batchMap.forEach((cands, batchNum) => {
      batches.push({
        batchNumber: batchNum,
        candidates: cands,
        status: batchNum === 1 ? 'ACTIVE' : 'QUEUED',
        dispatchedAt: batchNum === 1 ? now : '',
        expiresAt: batchNum === 1 ? new Date(Date.now() + 25000).toISOString() : '',
      });
    });

    const session: DispatchSession = {
      viewingId,
      propertyId,
      propertyTitle,
      customerId,
      customerName,
      status: 'SEARCHING',
      currentBatchNumber: 1,
      totalBatches,
      batches,
      allCandidates: rankedCandidates,
      disqualifiedHosts: allDisqualified,
      expandedTiersUsed: 1,
      createdAt: now,
      updatedAt: now,
    };

    this.sessions.set(viewingId, session);

    // STEP 5: Send requests in controlled batches (Dispatch Batch 1 for Rematch)
    this.dispatchBatch(session, 1);

    return session;
  }
}

export const hostDispatchEngine = new HostDispatchEngine();

