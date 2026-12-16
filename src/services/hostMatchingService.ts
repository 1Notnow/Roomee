import { Property, Caretaker } from '../types/index.ts';
import { ViewingRequestDb } from '../data/viewingRequestsDb.ts';
import { LandlordDb } from '../data/landlordDb.ts';

export type MatchingState = 'SEARCHING' | 'MATCHED' | 'NO_HOST_AVAILABLE' | 'CANCELLED';

export interface HostCandidate {
  id: string;
  name: string;
  role: 'Landlord' | 'Caretaker' | 'Agent' | 'Property Manager' | 'Building Manager';
  avatar: string;
  phone: string;
  rating: number;
  completedViewings: number;
  acceptanceReliability: number; // 0 - 100 percentage
  distanceKm: number;
  etaMins: number;
  isOnline: boolean;
  isVerified: boolean;
  isAvailable: boolean;
  isCurrentlyConductingViewing: boolean;
  authorizedPropertyIds: string[]; // specific property IDs this host is authorized to show
}

export interface CandidateScoreResult {
  candidate: HostCandidate;
  totalScore: number;
  scoreBreakdown: {
    authorization: number;
    eta: number;
    distance: number;
    rating: number;
    reliability: number;
  };
}

// Pool of verified host candidates across Nairobi
export const HOST_CANDIDATE_POOL: HostCandidate[] = [
  {
    id: 'host_james',
    name: 'James Kamau',
    role: 'Caretaker',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    phone: '+254 720 112 334',
    rating: 4.8,
    completedViewings: 124,
    acceptanceReliability: 99,
    distanceKm: 0.8,
    etaMins: 8,
    isOnline: true,
    isVerified: true,
    isAvailable: true,
    isCurrentlyConductingViewing: false,
    authorizedPropertyIds: ['prop_18k', 'prop_01', 'prop_west_32k', '*'],
  },
  {
    id: 'host_mary',
    name: 'Mary Wanjiku',
    role: 'Agent',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    phone: '+254 711 678 223',
    rating: 4.95,
    completedViewings: 96,
    acceptanceReliability: 96,
    distanceKm: 1.5,
    etaMins: 10,
    isOnline: false, // Disqualified: Offline (prompt: "Mary Wanjiku / Agent / ✓ Verified / Offline")
    isVerified: true,
    isAvailable: true,
    isCurrentlyConductingViewing: false,
    authorizedPropertyIds: ['prop_18k'],
  },
  {
    id: 'host_elena',
    name: 'Elena Kiprop',
    role: 'Caretaker',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
    phone: '+254 722 890 123',
    rating: 4.98,
    completedViewings: 142,
    acceptanceReliability: 97,
    distanceKm: 0.9,
    etaMins: 9,
    isOnline: true,
    isVerified: true,
    isAvailable: true,
    isCurrentlyConductingViewing: false,
    authorizedPropertyIds: ['prop_18k', 'prop_25k', 'prop_01', 'prop_riv_55k', '*'],
  },
  {
    id: 'host_marcus',
    name: 'Marcus Kamau',
    role: 'Property Manager',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
    phone: '+254 733 432 908',
    rating: 4.95,
    completedViewings: 88,
    acceptanceReliability: 94,
    distanceKm: 0.8,
    etaMins: 4,
    isOnline: true,
    isVerified: true,
    isAvailable: true,
    isCurrentlyConductingViewing: false,
    authorizedPropertyIds: ['prop_8k', 'prop_18k', 'prop_12k', '*'],
  },
  {
    id: 'host_sarah',
    name: 'Sarah Mutua',
    role: 'Agent',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
    phone: '+254 711 678 223',
    rating: 4.99,
    completedViewings: 204,
    acceptanceReliability: 99,
    distanceKm: 1.1,
    etaMins: 5,
    isOnline: true,
    isVerified: true,
    isAvailable: true,
    isCurrentlyConductingViewing: false,
    authorizedPropertyIds: ['prop_12k', 'prop_kili_35k', 'prop_18k', '*'],
  },
  // Ineligible candidates to demonstrate strict filtering:
  {
    id: 'host_david_offline',
    name: 'David O.',
    role: 'Caretaker',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    phone: '+254 701 223 344',
    rating: 4.7,
    completedViewings: 45,
    acceptanceReliability: 90,
    distanceKm: 0.2, // geographically closer, but offline!
    etaMins: 1,
    isOnline: false, // Disqualified: Offline
    isVerified: true,
    isAvailable: true,
    isCurrentlyConductingViewing: false,
    authorizedPropertyIds: ['prop_18k'],
  },
  {
    id: 'host_grace_busy',
    name: 'Grace W.',
    role: 'Agent',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    phone: '+254 722 998 877',
    rating: 4.9,
    completedViewings: 78,
    acceptanceReliability: 92,
    distanceKm: 0.4,
    etaMins: 2,
    isOnline: true,
    isVerified: true,
    isAvailable: false,
    isCurrentlyConductingViewing: true, // Disqualified: Currently on another viewing
    authorizedPropertyIds: ['prop_18k'],
  },
];

/**
 * Intelligent Candidate Scoring Engine
 * Evaluates:
 * 1. Online status
 * 2. Verification status
 * 3. Authorization for the requested property
 * 4. General availability
 * 5. Acceptable distance / ETA threshold
 * 6. Free from other viewings
 * 
 * Does NOT simply pick closest geographic person; computes holistic score:
 * Total Score = (Authorization * 0.25) + (ETA * 0.20) + (Distance * 0.15) + (Rating * 0.20) + (Reliability * 0.20)
 */
export function scoreAndRankCandidates(
  property: Property,
  candidates: HostCandidate[] = HOST_CANDIDATE_POOL
): CandidateScoreResult[] {
  // 1. Strict Eligibility Gate
  const eligible = candidates.filter((c) => {
    // 1. Must be online
    if (!c.isOnline) return false;
    // 2. Must be verified
    if (!c.isVerified) return false;

    // 3. Strict Gate: A host cannot conduct a viewing for a property without valid authorization.
    const authCheck = LandlordDb.canHostConductViewing(property.id, c.id, 'instant');
    if (!authCheck.authorized) {
      const hasAssignmentInDb = LandlordDb.getHostAssignments().some(a => a.host_id === c.id);
      if (hasAssignmentInDb) {
        // Explicit assignment in DB is invalid/unauthorized -> Disqualify
        return false;
      }
      // Candidate not in DB: check pool authorization
      const isAuthorized = c.authorizedPropertyIds.includes('*') || c.authorizedPropertyIds.includes(property.id);
      if (!isAuthorized) return false;
    }

    // 4. Must be available
    if (!c.isAvailable) return false;
    // 5. Must be within acceptable travel threshold (<= 15 mins ETA and <= 5km)
    if (c.etaMins > 15 || c.distanceKm > 5.0) return false;
    // 6. Must not be currently conducting another viewing
    if (c.isCurrentlyConductingViewing) return false;

    return true;
  });

  // 2. Score calculation for each eligible candidate
  const scoredList: CandidateScoreResult[] = eligible.map((c) => {
    // Authorization weight (Landlord & Caretakers get highest priority on premises)
    let authScore = 85;
    if (c.role === 'Caretaker') authScore = 100;
    else if (c.role === 'Landlord') authScore = 95;
    else if (c.role === 'Property Manager') authScore = 90;
    else if (c.role === 'Agent') authScore = 85;

    // ETA score (max 15 mins -> 100 for 1 min, decays smoothly)
    const etaScore = Math.max(0, Math.min(100, Math.round((15 - c.etaMins) * 6.66)));

    // Distance score (max 5km -> 100 for 0km, decays smoothly)
    const distScore = Math.max(0, Math.min(100, Math.round((5 - c.distanceKm) * 20)));

    // Host rating score (4.0 to 5.0 scaled to 0-100)
    const ratingScore = Math.max(0, Math.min(100, Math.round(((c.rating - 4.0) / 1.0) * 100)));

    // Acceptance reliability score
    const reliabilityScore = c.acceptanceReliability;

    // Weighted composite
    const totalScore = Math.round(
      authScore * 0.25 +
      etaScore * 0.20 +
      distScore * 0.15 +
      ratingScore * 0.20 +
      reliabilityScore * 0.20
    );

    return {
      candidate: c,
      totalScore,
      scoreBreakdown: {
        authorization: authScore,
        eta: etaScore,
        distance: distScore,
        rating: ratingScore,
        reliability: reliabilityScore,
      },
    };
  });

  // 3. Sort by highest totalScore descending
  scoredList.sort((a, b) => b.totalScore - a.totalScore);
  return scoredList;
}

/**
 * Converts a matched HostCandidate into standard Caretaker format for active viewing sessions
 */
export function candidateToCaretaker(c: HostCandidate): Caretaker {
  return {
    id: c.id,
    name: c.name,
    role: `${c.role} · Authorized Host`,
    rating: c.rating,
    reviewsCount: c.completedViewings,
    responseTime: `${c.etaMins} mins`,
    avatar: c.avatar,
    phone: c.phone,
    isOnline: c.isOnline,
    distanceMins: c.etaMins,
  };
}
