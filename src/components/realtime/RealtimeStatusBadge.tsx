import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, Radio } from 'lucide-react';
import { realtimeService, ConnectionStatus } from '../../services/realtimeService.ts';
import { RealtimeControlCenter } from './RealtimeControlCenter.tsx';

interface RealtimeStatusBadgeProps {
  className?: string;
  activeViewingId?: string;
}

export const RealtimeStatusBadge: React.FC<RealtimeStatusBadgeProps> = ({
  className = '',
  activeViewingId = 'vr_seed_01',
}) => {
  const [status, setStatus] = useState<ConnectionStatus>(realtimeService.getStatus());
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    // Ensure connection is established
    if (!realtimeService.isConnected()) {
      realtimeService.connect();
    }

    const unsub = realtimeService.onStatusChange((newStatus) => {
      setStatus(newStatus);
    });

    return () => unsub();
  }, []);

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition border shadow-xs hover:opacity-90 ${
          status === 'CONNECTED'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
            : status === 'RECONNECTING' || status === 'RECOVERING_STATE'
            ? 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse'
            : 'bg-rose-50 text-rose-800 border-rose-300'
        } ${className}`}
        title="Roomee Real-Time Infrastructure (Click to open Real-Time Hub Inspector)"
      >
        {status === 'CONNECTED' ? (
          <>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <Radio className="w-3.5 h-3.5 text-emerald-600 ml-0.5" />
            <span className="hidden sm:inline">Real-Time:</span>
            <span>Live</span>
          </>
        ) : status === 'RECONNECTING' || status === 'RECOVERING_STATE' ? (
          <>
            <RefreshCw className="w-3 h-3 text-amber-600 animate-spin" />
            <span>Reconnecting...</span>
          </>
        ) : (
          <>
            <WifiOff className="w-3 h-3 text-rose-600" />
            <span>Offline</span>
          </>
        )}
      </button>

      <RealtimeControlCenter
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        activeViewingId={activeViewingId}
      />
    </>
  );
};
