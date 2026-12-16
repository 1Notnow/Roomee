import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  History,
  Clock,
  User,
  Hash,
  Laptop,
  CheckCircle2,
  FileCheck2,
  ExternalLink,
  X,
  FileText
} from 'lucide-react';
import { authClient } from '../../services/authClient.ts';

interface LeaseAuditTrailModalProps {
  leaseId: string;
  leaseTitle: string;
  signatureHash?: string | null;
  onClose: () => void;
}

export const LeaseAuditTrailModal: React.FC<LeaseAuditTrailModalProps> = ({
  leaseId,
  leaseTitle,
  signatureHash,
  onClose,
}) => {
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    authClient
      .authFetch(`/api/leases/${encodeURIComponent(leaseId)}/audit-trail`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.events)) {
          setAuditEvents(data.events);
        } else {
          setError(data.error || 'Failed to retrieve audit events.');
        }
      })
      .catch((err) => {
        console.error('Audit trail error:', err);
        setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [leaseId]);

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'SIGNED':
      case 'LANDLORD_SIGNED':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';
      case 'ACTIVATED':
        return 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-300 dark:border-teal-800';
      case 'SENT':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-800';
      case 'VIEWED':
        return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800';
      case 'REJECTED':
      case 'TERMINATED':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-[#172033] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Digital Agreement Audit History & Proof of Execution
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {leaseTitle} · #{leaseId}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
          <div className="p-3.5 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-teal-900 dark:text-teal-200 font-bold text-xs">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                <span>Cryptographic SHA-256 Document Integrity Seal</span>
              </div>
              <p className="text-[10px] text-teal-800 dark:text-teal-300 break-all select-all">
                {signatureHash || 'PENDING_FINAL_EXECUTION_SEAL'}
              </p>
            </div>
            <span className="shrink-0 px-2 py-1 rounded-lg bg-teal-100 dark:bg-teal-900 text-teal-900 dark:text-teal-200 text-[10px] font-bold">
              KICA Sec 83B Audited
            </span>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-slate-400 animate-pulse font-mono text-xs">
              Loading immutable audit log records...
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 text-rose-700 rounded-2xl border border-rose-200 text-xs">
              {error}
            </div>
          ) : auditEvents.length === 0 ? (
            <div className="py-8 text-center text-slate-400 font-mono text-xs">
              No audit events found for this tenancy record.
            </div>
          ) : (
            <div className="relative pl-6 space-y-5 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
              {auditEvents.map((event, idx) => (
                <div key={event.id || idx} className="relative group">
                  <div className="absolute -left-6 top-1 w-3 h-3 rounded-full border-2 border-white dark:border-[#172033] bg-teal-600 group-hover:scale-125 transition-transform" />

                  <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${getActionBadgeColor(
                            event.action
                          )}`}
                        >
                          {event.action}
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {event.details || event.description}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(event.timestamp).toLocaleString('en-KE', {
                          dateStyle: 'medium',
                          timeStyle: 'medium',
                        })}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-mono pt-1 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-1">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>Actor: {event.actor_role} ({event.actor_name})</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Laptop className="w-3 h-3 text-slate-400" />
                        <span>IP: {event.ip_address}</span>
                      </div>
                      <div className="flex items-center gap-1 truncate" title={event.user_agent}>
                        <span>Client: {event.user_agent?.slice(0, 24)}...</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Audit trail entries are immutable and timestamped upon each lifecycle event.</span>
            <button
              onClick={() => window.print()}
              className="text-teal-700 dark:text-teal-400 hover:underline font-bold cursor-pointer"
            >
              Export Audit Certificate
            </button>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs cursor-pointer shadow-xs"
          >
            Close Audit Trail
          </button>
        </div>
      </div>
    </div>
  );
};
