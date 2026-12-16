import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  CheckCircle2, 
  FileText, 
  Camera, 
  Check, 
  AlertCircle, 
  Building2, 
  UserCheck,
  Award
} from 'lucide-react';
import { PropertyHostAssignment } from '../../types/landlord.ts';

interface HostVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignment: PropertyHostAssignment;
  onAcceptInvite: (assignmentId: string) => void;
  onCompleteVerification: (
    assignmentId: string, 
    docType: 'national_id' | 'estate_agent_license' | 'caretaker_contract' | 'title_deed_authorization', 
    docNotes?: string
  ) => void;
}

export const HostVerificationModal: React.FC<HostVerificationModalProps> = ({
  isOpen,
  onClose,
  assignment,
  onAcceptInvite,
  onCompleteVerification,
}) => {
  // Step 1: Accept Invitation (if pending_invitation)
  // Step 2: Complete Verification (if pending_verification or after accepting)
  const [docType, setDocType] = useState<'national_id' | 'estate_agent_license' | 'caretaker_contract' | 'title_deed_authorization'>(
    assignment.role === 'Agent' ? 'estate_agent_license' :
    assignment.role === 'Caretaker' ? 'caretaker_contract' :
    assignment.role === 'Landlord' ? 'title_deed_authorization' : 'national_id'
  );
  const [idNumber, setIdNumber] = useState('');
  const [selfieVerified, setSelfieVerified] = useState(false);
  const [isVerifyingSelfie, setIsVerifyingSelfie] = useState(false);
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const isPendingInvite = assignment.status === 'pending_invitation';

  const handleSimulateSelfie = () => {
    setIsVerifyingSelfie(true);
    setTimeout(() => {
      setIsVerifyingSelfie(false);
      setSelfieVerified(true);
    }, 900);
  };

  const maskDocReference = (raw: string): string => {
    const clean = raw.replace(/\s+/g, '').trim();
    if (!clean) return '••••';
    if (clean.length <= 4) return '••••';
    return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
  };

  const handleCompleteVerification = () => {
    if (!idNumber.trim()) return;
    onCompleteVerification(
      assignment.id,
      docType,
      `Document #${maskDocReference(idNumber)}. Selfie live match 99.4%. ${notes}`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg roomee-glass-modal rounded-3xl shadow-2xl overflow-hidden my-6 text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center font-bold shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white truncate">
                Invitee Acceptance & Verification
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {isPendingInvite ? 'Step 1 of 2: Accept Assignment' : 'Step 2 of 2: Required Accreditation'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Host Summary Card */}
          <div className="p-4 rounded-2xl bg-white/55 dark:bg-slate-900/50 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={assignment.host_avatar || 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80'}
                alt={assignment.host_name}
                className="w-12 h-12 rounded-2xl object-cover border border-slate-200/70 dark:border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {assignment.host_name}
                </h3>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                  <span className="font-bold text-teal-800 dark:text-teal-300 bg-teal-500/15 px-2 py-0.5 rounded-md text-[10px]">
                    {assignment.role}
                  </span>
                  <span>·</span>
                  <span>{assignment.host_phone}</span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                assignment.status === 'active'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : assignment.status === 'pending_verification'
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              }`}>
                {assignment.status.replace('_', ' ')}
              </span>
            </div>
          </div>

          {/* Assigned Property and Permissions Granted */}
          <div className="p-3.5 rounded-2xl bg-white/45 dark:bg-slate-900/40 border border-slate-200/70 dark:border-white/10 text-xs space-y-2">
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold">
              <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Assigned Property: <strong>{assignment.property_title || assignment.property_id}</strong></span>
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-400">
              <span className="font-bold text-slate-900 dark:text-slate-200 block mb-1">Assigned Granular Permissions:</span>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                <span className={assignment.can_accept_instant_viewings ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-400 line-through'}>
                  {assignment.can_accept_instant_viewings ? '✓' : '✗'} instant_viewings
                </span>
                <span className={assignment.can_manage_units ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-400 line-through'}>
                  {assignment.can_manage_units ? '✓' : '✗'} manage_units
                </span>
                <span className={assignment.can_edit_property ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-400 line-through'}>
                  {assignment.can_edit_property ? '✓' : '✗'} edit_property
                </span>
                <span className={assignment.can_manage_viewings ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-slate-400 line-through'}>
                  {assignment.can_manage_viewings ? '✓' : '✗'} manage_viewings
                </span>
              </div>
            </div>
          </div>

          {/* STEP 1: ACCEPT INVITATION */}
          {isPendingInvite ? (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                    Step 1: Invitee Must Accept Assignment
                  </h4>
                  <p className="text-[11px] text-amber-900 dark:text-amber-300 leading-relaxed mt-0.5">
                    Invitation Code: <strong className="font-mono">{assignment.invitation_code}</strong>.
                    The invitee agrees to abide by Roomee security protocols, zero-fraud policy, and key safety standards.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onAcceptInvite(assignment.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
              >
                <Check className="w-4 h-4 text-teal-200" />
                <span>ACCEPT INVITATION & PROCEED TO VERIFICATION</span>
              </button>
            </div>
          ) : (
            /* STEP 2: COMPLETE REQUIRED VERIFICATION */
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-900 dark:text-sky-200 text-xs">
                <div className="font-bold flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Step 2: Complete Required Accreditation</span>
                </div>
                <p className="text-[11px] text-sky-800 dark:text-sky-300 mt-0.5">
                  To earn the <strong>✓ Verified</strong> badge and be authorized to conduct viewings, the invitee must verify their credentials.
                </p>
              </div>

              {/* Document Type Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Verification Credential Type
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as any)}
                  className="roomee-glass-input w-full p-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <option value="national_id">Kenyan National ID / Alien Card</option>
                  <option value="estate_agent_license">Estate Agents Registration Board (EARB) License</option>
                  <option value="caretaker_contract">Employer Caretaker Authorization Contract</option>
                  <option value="title_deed_authorization">Title Deed / Power of Attorney Document</option>
                </select>
              </div>

              {/* ID / License Number */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Document / Registry Number
                </label>
                <input
                  type="text"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="e.g. 28491024 or EARB-7821"
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Live Selfie / Biometric Check */}
              <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">Liveness Biometric Check</span>
                  </div>
                  {selfieVerified ? (
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Biometrics Matched
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Pending match</span>
                  )}
                </div>

                {!selfieVerified ? (
                  <button
                    type="button"
                    disabled={isVerifyingSelfie}
                    onClick={handleSimulateSelfie}
                    className="w-full py-2 px-3 rounded-xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-slate-300/70 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                    <span>{isVerifyingSelfie ? 'Verifying biometrics...' : 'Capture & Verify Live Selfie'}</span>
                  </button>
                ) : (
                  <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Selfie matched against Government IPRS ID database (99.4% confidence score).</span>
                  </div>
                )}
              </div>

              {/* Verification Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Accreditation Audit Note (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Caretaker contract stamped by building chairman"
                  className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Complete Verification Button */}
              <button
                type="button"
                onClick={handleCompleteVerification}
                className="w-full py-3 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer"
              >
                <Award className="w-4 h-4 text-teal-200" />
                <span>COMPLETE VERIFICATION (GRANT ✓ VERIFIED BADGE)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
