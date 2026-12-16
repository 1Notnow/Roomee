import React, { useState } from 'react';
import { Property } from '../../types/index.ts';
import { ReservePropertyModal } from './ReservePropertyModal.tsx';
import { RoomeeCheckoutModal, PaymentMethodType } from '../checkout/RoomeeCheckoutModal.tsx';

interface ReserveAndPayModalProps {
  property: Property;
  onBack: () => void;
  onPaymentSuccess: (paymentSummary: {
    amount: number;
    transactionId: string;
    method: 'mpesa' | 'apple_pay' | 'credit_card' | 'bank_transfer';
  }) => void;
}

export const ReserveAndPayModal: React.FC<ReserveAndPayModalProps> = ({
  property,
  onBack,
  onPaymentSuccess,
}) => {
  const [useMultiGatewayCheckout, setUseMultiGatewayCheckout] = useState(true);

  if (useMultiGatewayCheckout) {
    return (
      <RoomeeCheckoutModal
        isOpen={true}
        onClose={onBack}
        property={{
          id: property.id,
          title: property.title,
          unitNumber: property.unitNumber,
          address: property.address,
          image: property.images[0],
          rentMonthly: property.rentMonthly,
        }}
        purpose="RESERVATION"
        amount={1000}
        currency="KES"
        holdId={`hold_${property.id}_${Date.now()}`}
        onSuccess={(summary) => {
          onPaymentSuccess({
            amount: summary.amount,
            transactionId: summary.reference,
            method: summary.method === 'mpesa' ? 'mpesa' : 'credit_card',
          });
        }}
      />
    );
  }

  return (
    <div className="relative">
      <ReservePropertyModal
        property={property}
        onBack={onBack}
        onPaymentSuccess={onPaymentSuccess}
      />

      {/* Floating switcher to open Roomee 3.0 Unified Multi-Gateway Checkout */}
      <div className="fixed top-3 right-14 z-[60]">
        <button
          onClick={() => setUseMultiGatewayCheckout(true)}
          className="px-3 py-1.5 rounded-full bg-teal-600 hover:bg-teal-500 text-white font-bold text-[10px] shadow-lg border border-teal-400 flex items-center gap-1.5 cursor-pointer animate-pulse"
          title="Switch to M-Pesa / Paystack / DPO Pay Multi-Gateway Checkout"
        >
          <span>Multi-Gateway Checkout</span>
        </button>
      </div>
    </div>
  );
};
