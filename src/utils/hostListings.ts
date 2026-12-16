import { Property } from '../types/index.ts';
import { MOCK_PROPERTIES, CARETAKERS } from '../data/mockData.ts';
import { LandlordDb } from '../data/landlordDb.ts';

function normalizeHostName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function doesHostMatchProperty(
  profileId: string,
  hostName: string,
  prop: Property
): boolean {
  const cId = prop.caretaker?.id?.toLowerCase().trim() || '';
  const cName = prop.caretaker?.name || '';
  const targetId = profileId.toLowerCase().trim();

  if (targetId && cId && cId === targetId) {
    return true;
  }

  const normHost = normalizeHostName(hostName);
  const normPropHost = normalizeHostName(cName);
  if (normHost && normPropHost) {
    if (normHost === normPropHost) return true;
    // Handle short forms like "James K." vs "James"
    const firstWordHost = hostName.toLowerCase().split(/\s+/)[0] || '';
    const firstWordProp = cName.toLowerCase().split(/\s+/)[0] || '';
    if (firstWordHost.length >= 4 && firstWordHost === firstWordProp) {
      return true;
    }
  }

  return false;
}

/**
 * Resolves the combined published property catalog (curated + newly published LandlordDb units)
 * when a caller doesn't already hold the merged list in state.
 */
export function getCombinedPublicProperties(): Property[] {
  const dbProps = LandlordDb.getProperties();

  const baseList: Property[] = MOCK_PROPERTIES.filter((p) => {
    const match = dbProps.find(
      (dp) =>
        dp.id === p.id ||
        dp.unitNumber.toLowerCase() === p.unitNumber.toLowerCase()
    );
    if (match) {
      if (
        match.status === 'PENDING_REVIEW' ||
        match.status === 'DRAFT' ||
        match.status === 'REJECTED'
      ) {
        return false;
      }
      if (match.publicationStatus && match.publicationStatus !== 'PUBLISHED') {
        return false;
      }
    }
    return true;
  }).map((p) => {
    const match = dbProps.find(
      (dp) =>
        dp.id === p.id ||
        dp.unitNumber.toLowerCase() === p.unitNumber.toLowerCase()
    );
    if (match) {
      return {
        ...p,
        status:
          match.status === 'vacant' || match.status === 'PUBLISHED'
            ? match.isLockedByReservation
              ? 'reserved'
              : 'vacant_now'
            : 'reserved',
        availability_status: match.availability_status || match.vacancyStatus,
      };
    }
    return p;
  });

  const newlyPublished = dbProps.filter(
    (dp) =>
      (dp.status === 'PUBLISHED' || dp.publicationStatus === 'PUBLISHED') &&
      !baseList.some((p) => p.id === dp.id)
  );

  const convertedNewProps: Property[] = newlyPublished.map((dp, idx) => ({
    id: dp.id,
    title: dp.title,
    unitNumber: dp.unitNumber || 'Unit 1',
    address: dp.address,
    neighborhood: dp.estateNeighborhood || dp.estateName || 'Westlands',
    city: dp.townCity || dp.county || 'Nairobi',
    distanceMins: 5 + ((idx * 3) % 20),
    distanceMiles: 0.8 + ((idx * 0.4) % 3),
    distanceKm: 1.2 + ((idx * 0.6) % 5),
    lat: dp.latitude || -1.2635,
    lng: dp.longitude || 36.8028,
    xPercent: 40 + ((idx * 7) % 45),
    yPercent: 35 + ((idx * 9) % 50),
    rentMonthly:
      dp.listingPurpose === 'BNB'
        ? dp.nightlyRate || dp.rentMonthly
        : dp.rentMonthly,
    nightlyRate:
      dp.listingPurpose === 'BNB'
        ? dp.nightlyRate || dp.rentMonthly
        : undefined,
    cleaningFee: dp.cleaningFee,
    minNights: dp.minNights,
    maxGuests: dp.maxGuests,
    checkInTime: dp.checkInTime,
    checkOutTime: dp.checkOutTime,
    instantBook: dp.instantBook,
    deposit: dp.deposit,
    utilityEst: dp.serviceCharge || 1500,
    bedrooms: dp.bedrooms || 1,
    bathrooms: dp.bathrooms || 1,
    sqft: parseInt(dp.floorArea || '650', 10) || 650,
    floor: parseInt(dp.floor || '2', 10) || 2,
    status: 'vacant_now',
    instantTourAvailable: dp.smartlockEnabled ?? true,
    caretaker: CARETAKERS[idx % CARETAKERS.length] || CARETAKERS[0],
    images: dp.images && dp.images.length > 0 ? dp.images : [dp.image],
    amenities: dp.amenities || ['Water Backup', 'Security Guard', 'Wi-Fi'],
    smartLockId: 'LK-NEW-01',
    lockPasscode: '2849',
    description: dp.description || 'Verified active Roomee listing.',
    highlights: ['Newly Approved & Published', 'Verified Inspection'],
    availableDate:
      dp.listingPurpose === 'BNB'
        ? 'Available Tonight'
        : dp.listingPurpose === 'COMMERCIAL'
        ? 'Immediate Handover'
        : 'Immediately',
    propertyType: dp.propertyType,
    isVerified: dp.verificationStatus === 'VERIFIED',
    availability_status: 'VACANT_NOW',
    mode:
      dp.listingPurpose === 'BNB'
        ? 'bnb'
        : dp.listingPurpose === 'FOR SALE'
        ? 'buy'
        : dp.listingPurpose === 'COMMERCIAL' ||
          ['Shop', 'Kiosk', 'Office', 'Shelves', 'Warehouse'].includes(dp.propertyType)
        ? 'commercial'
        : 'rent',
  }));

  return [...baseList, ...convertedNewProps];
}

export function getActiveBnbListingsForHost(
  profileId: string,
  hostName: string,
  allProperties?: Property[]
): Property[] {
  const source =
    allProperties && allProperties.length > 0
      ? allProperties
      : getCombinedPublicProperties();

  return source.filter((p) => {
    if (p.mode !== 'bnb') return false;
    const isActive =
      p.status !== 'reserved' &&
      p.status !== 'occupied' &&
      p.availability_status !== 'RESERVED' &&
      p.availability_status !== 'OCCUPIED';
    if (!isActive) return false;
    return doesHostMatchProperty(profileId, hostName, p);
  });
}
