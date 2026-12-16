import React, { useState } from 'react';
import { 
  X, 
  UserPlus, 
  ShieldCheck, 
  Building2, 
  Phone, 
  Mail, 
  User, 
  CheckCircle2, 
  Send,
  Info,
  Clock,
  Layers
} from 'lucide-react';
import { 
  ViewingHostRole, 
  ViewingHostInvitePayload, 
  LandlordPropertyUnit,
  LandlordBuilding 
} from '../../types/landlord.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';

interface AddViewingHostModalProps {
  isOpen: boolean;
  onClose: () => void;
  properties: LandlordPropertyUnit[];
  buildings: LandlordBuilding[];
  onInviteSubmitted: (payload: ViewingHostInvitePayload) => void;
}

const ROLES: { role: ViewingHostRole; description: string; defaultPermissions: { instant: boolean; units: boolean; edit: boolean; viewings: boolean } }[] = [
  {
    role: 'Caretaker',
    description: 'On-site resident staff. Keys custody, instant walk-throughs & unit vacancy reconfirmation.',
    defaultPermissions: { instant: true, units: true, edit: false, viewings: true },
  },
  {
    role: 'Agent',
    description: 'Licensed real estate agent handling client tours and scheduled walkthroughs.',
    defaultPermissions: { instant: false, units: false, edit: false, viewings: true },
  },
  {
    role: 'Property Manager',
    description: 'Professional firm/manager with operational custody across multiple units.',
    defaultPermissions: { instant: true, units: true, edit: false, viewings: true },
  },
  {
    role: 'Building Manager',
    description: 'Full on-site facility administrator for the entire building structure.',
    defaultPermissions: { instant: true, units: true, edit: true, viewings: true },
  },
  {
    role: 'Landlord',
    description: 'Property owner or co-title deed holder with complete estate control.',
    defaultPermissions: { instant: true, units: true, edit: true, viewings: true },
  },
];

export const AddViewingHostModal: React.FC<AddViewingHostModalProps> = ({
  isOpen,
  onClose,
  properties,
  buildings,
  onInviteSubmitted,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<ViewingHostRole>('Caretaker');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('*');
  const [invitationNote, setInvitationNote] = useState('');

  // Granular Permissions
  const [canAcceptInstantViewings, setCanAcceptInstantViewings] = useState(true);
  const [canManageUnits, setCanManageUnits] = useState(true);
  const [canEditProperty, setCanEditProperty] = useState(false);
  const [canManageViewings, setCanManageViewings] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleRoleChange = (role: ViewingHostRole) => {
    setSelectedRole(role);
    const def = ROLES.find((r) => r.role === role)?.defaultPermissions;
    if (def) {
      setCanAcceptInstantViewings(def.instant);
      setCanManageUnits(def.units);
      setCanEditProperty(def.edit);
      setCanManageViewings(def.viewings);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Please enter host full name.');
      return;
    }
    if (!normalizePhoneToE164(phone, 'KE')) {
      setFormError('Please enter a valid Kenyan mobile phone number starting with 7 or 1.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }

    onInviteSubmitted({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      role: selectedRole,
      property_id: selectedPropertyId,
      can_accept_instant_viewings: canAcceptInstantViewings,
      can_manage_units: canManageUnits,
      can_edit_property: canEditProperty,
      can_manage_viewings: canManageViewings,
      invitation_note: invitationNote.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-xl roomee-glass-modal rounded-3xl shadow-2xl overflow-hidden my-6 text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-teal-400/20 border border-teal-400/30 text-teal-300 flex items-center justify-center font-bold shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white truncate">
                Add Viewing Host
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Invite authorized personnel for viewings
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{formError}</span>
            </div>
          )}

          {/* Section 1: Invitee Profile */}
          <div className="space-y-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1. Invitee Information
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="e.g. James Kamau or Mary Wanjiku"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="roomee-glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <PhoneInput
                  id="invite-host-phone"
                  label="Mobile Phone (SMS Invite)"
                  required
                  compact
                  defaultCountryIso="KE"
                  value={phone}
                  onChange={(val) => setPhone(normalizePhoneToE164(val, 'KE') || val)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="host@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="roomee-glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Role Selection */}
          <div className="space-y-2.5 pt-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              2. Assign Host Role
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ROLES.map((r) => {
                const isSelected = selectedRole === r.role;
                return (
                  <button
                    key={r.role}
                    type="button"
                    onClick={() => handleRoleChange(r.role)}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-teal-500 bg-teal-500/10 ring-2 ring-teal-500/40 shadow-xs'
                        : 'border-slate-200/70 dark:border-white/10 bg-white/55 dark:bg-slate-900/45 hover:border-teal-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold ${isSelected ? 'text-teal-800 dark:text-teal-300' : 'text-slate-900 dark:text-slate-100'}`}>
                        {r.role}
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {r.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Property Assignment */}
          <div className="space-y-2 pt-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              3. Property
            </h3>

            <div className="relative">
              <Building2 className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <select
                value={selectedPropertyId}
                onChange={(e) => setSelectedPropertyId(e.target.value)}
                className="roomee-glass-input w-full pl-9 pr-8 py-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="*">All Estate Properties</option>
                <optgroup label="Buildings">
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.floorsCount} floors · {b.totalUnitsCount || 12} units)
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Individual Rental Units">
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} — {p.unitNumber} ({p.estateName})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Section 4: Permissions */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              4. Permissions
            </h3>

            <div className="space-y-2">
              <label className="flex items-start gap-3 p-3 rounded-xl bg-white/55 dark:bg-slate-900/45 hover:bg-white/75 dark:hover:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={canAcceptInstantViewings}
                  onChange={(e) => setCanAcceptInstantViewings(e.target.checked)}
                  className="mt-0.5 rounded-sm border-slate-300 dark:border-white/20 text-[#0F766E] focus:ring-teal-500 w-4 h-4"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-900 dark:text-slate-100">Accept Instant Viewings</div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Receive real-time tour requests and host walkthroughs.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-white/55 dark:bg-slate-900/45 hover:bg-white/75 dark:hover:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={canManageUnits}
                  onChange={(e) => setCanManageUnits(e.target.checked)}
                  className="mt-0.5 rounded-sm border-slate-300 dark:border-white/20 text-[#0F766E] focus:ring-teal-500 w-4 h-4"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-900 dark:text-slate-100">Manage Units</div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Update unit vacancy and availability statuses.
                  </p>
                </div>
              </label>

              {/* can_edit_property */}
              <label className="flex items-start gap-3 p-3 rounded-xl bg-white/55 dark:bg-slate-900/45 hover:bg-white/75 dark:hover:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={canEditProperty}
                  onChange={(e) => setCanEditProperty(e.target.checked)}
                  className="mt-0.5 rounded-sm border-slate-300 dark:border-white/20 text-[#0F766E] focus:ring-teal-500 w-4 h-4"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                    <span>can_edit_property</span>
                    <span className="text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-500/15 border border-purple-500/25 px-1.5 py-0.5 rounded-sm">
                      Listing Specs
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Allows host to modify photos, video tours, amenities catalogue, and property descriptions.
                  </p>
                </div>
              </label>

              {/* can_manage_viewings */}
              <label className="flex items-start gap-3 p-3 rounded-xl bg-white/55 dark:bg-slate-900/45 hover:bg-white/75 dark:hover:bg-slate-900/65 border border-slate-200/70 dark:border-white/10 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={canManageViewings}
                  onChange={(e) => setCanManageViewings(e.target.checked)}
                  className="mt-0.5 rounded-sm border-slate-300 dark:border-white/20 text-[#0F766E] focus:ring-teal-500 w-4 h-4"
                />
                <div className="text-xs">
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                    <span>can_manage_viewings</span>
                    <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/25 px-1.5 py-0.5 rounded-sm">
                      Calendar & Check-in
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Allows host to accept scheduled tours, reschedule, and enter hunter PIN codes for viewing check-in.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Section 5: Optional Invitation Note */}
          <div className="space-y-1.5 pt-1">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Invitation Note / Specific Instructions (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Please accept this viewing host assignment for Sunrise Apartments. Keys are held at the gate."
              value={invitationNote}
              onChange={(e) => setInvitationNote(e.target.value)}
              className="roomee-glass-input w-full p-2.5 rounded-xl text-xs text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-2 transition-colors shadow-md cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>SEND INVITATION</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
