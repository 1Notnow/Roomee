import React from 'react';
import { LandlordPropertyUnit } from '../../types/landlord.ts';
import {
  PromotionCheckoutModal,
  type LocalPromotableListingSeed,
} from '../promotions/PromotionCheckoutModal.tsx';
import type { PromotionCampaignRecord } from '../../types/promotion.ts';

interface PromotePropertyModalProps {
  isOpen: boolean;
  onClose: () => void;
  properties: LandlordPropertyUnit[];
  preselectedPropertyId?: string;
  onCampaignActivated?: (campaign: PromotionCampaignRecord) => void;
  onToast?: (msg: string) => void;
}

export const PromotePropertyModal: React.FC<PromotePropertyModalProps> = ({
  isOpen,
  onClose,
  properties,
  preselectedPropertyId,
  onCampaignActivated,
  onToast,
}) => {
  const localListings: LocalPromotableListingSeed[] = properties.map((p) => {
    const isPending = p.status === 'PENDING_REVIEW' || p.publicationStatus === 'PENDING_REVIEW';
    const isDraft = p.status === 'DRAFT' || p.publicationStatus === 'DRAFT';
    const isOccupied =
      p.status === 'occupied' ||
      p.vacancyStatus === 'OCCUPIED' ||
      p.vacancyStatus === 'OFF_MARKET';

    return {
      listingId: p.id,
      title: p.title,
      unitNumber: p.unitNumber,
      propertyType: p.propertyType,
      purpose: 'RENT',
      county: 'Nairobi',
      neighborhood: p.estateNeighborhood || p.estateName || 'Westlands',
      address: p.address || p.estateName || 'Westlands, Nairobi',
      priceKsh: p.rentMonthly,
      imageUrl: p.image,
      isPublished: !isDraft,
      isVerified: !isPending,
      isSuspended: false,
      availabilityStatus: isOccupied ? 'OCCUPIED' : 'VACANT_NOW',
    };
  });

  return (
    <PromotionCheckoutModal
      isOpen={isOpen}
      onClose={onClose}
      preselectedListingId={preselectedPropertyId}
      localListings={localListings}
      onCampaignUpdated={onCampaignActivated}
      onToast={onToast}
    />
  );
};
