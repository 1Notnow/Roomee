import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { ReportPaymentRequestModal } from '../safety/ReportPaymentRequestModal.tsx';
import { ViewingP2PChatModal } from '../messaging/ViewingP2PChatModal.tsx';

interface ViewingChatModalProps {
  viewing: ViewingRequestRecord;
  onClose: () => void;
}

export const ViewingChatModal: React.FC<ViewingChatModalProps> = ({ viewing, onClose }) => {
  const hostName = viewing.hostName || 'James Kariuki';
  const hostRole = viewing.hostType || 'Verified Host';
  const hostAvatar =
    viewing.hostAvatar ||
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80';

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportInitialSnippet, setReportInitialSnippet] = useState<string>('');

  const handleOpenReportModal = (snippet?: string) => {
    setReportInitialSnippet(snippet || '');
    setShowReportModal(true);
  };

  return (
    <>
      <ViewingP2PChatModal
        peerUserId={viewing.hostId || 'host_james'}
        peerName={hostName}
        peerRole="host"
        peerRoleLabel={hostRole}
        peerAvatar={hostAvatar}
        peerPhone={viewing.hostPhone || '+254712987654'}
        statusSubline={`Confirmed Tour · ${viewing.scheduledTime || 'Today'}`}
        propertyId={viewing.propertyId}
        propertyTitle={viewing.propertyTitle}
        propertyAddress={viewing.propertyAddress}
        rentMonthly={viewing.rentMonthly}
        quickReplies={[
          "I'm on my way now",
          'Where is the main gate?',
          'Running 5 mins late',
          'Which floor is the unit?',
        ]}
        enablePaymentSafetyBanner={true}
        onReportPayment={handleOpenReportModal}
        headerExtra={
          <button
            type="button"
            onClick={() => handleOpenReportModal()}
            className="w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl bg-white/10 hover:bg-amber-500/20 border border-white/10 text-amber-300 hover:text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
            title="Report suspicious off-platform payment request"
            aria-label="Report suspicious payment request"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">Report</span>
          </button>
        }
        onClose={onClose}
      />

      {showReportModal && (
        <ReportPaymentRequestModal
          propertyTitle={viewing.propertyTitle}
          propertyId={viewing.propertyId}
          hostName={hostName}
          hostId={viewing.hostId}
          initialMessageSnippet={reportInitialSnippet}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </>
  );
};
