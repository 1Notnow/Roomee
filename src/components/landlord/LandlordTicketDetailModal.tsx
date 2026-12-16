import React, { useState, useEffect } from 'react';
import {
  X,
  Wrench,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  Send,
  Star,
  Check,
  ChevronRight,
  ShieldCheck,
  Calendar,
  MessageSquare,
  History,
  DollarSign,
  Receipt,
  Camera,
  ExternalLink,
  ArrowRight,
  Sparkles,
  FileCheck,
  UserCheck
} from 'lucide-react';

interface LandlordTicketDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: string;
  onTicketUpdated: () => void;
  onToast?: (msg: string) => void;
}

const STATUS_ORDER = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

const PRESET_ASSIGNEES = [
  {
    role: 'Caretaker',
    name: 'James K. (Building Caretaker)',
    phone: '+254 722 000 111',
    description: 'On-site facilities & immediate plumbing diagnostics',
  },
  {
    role: 'Technician',
    name: 'Erick O. (Certified EPRA Electrician & Plumber)',
    phone: '+254 733 444 555',
    description: 'Heavy power, circuitry, breaker repairs & piping',
  },
  {
    role: 'Property Manager',
    name: 'Grace Mwangi (Senior Property Manager)',
    phone: '+254 711 222 333',
    description: 'Escalations, warranty claims & structural issues',
  },
];

export const LandlordTicketDetailModal: React.FC<LandlordTicketDetailModalProps> = ({
  isOpen,
  onClose,
  ticketId,
  onTicketUpdated,
  onToast,
}) => {
  const [ticket, setTicket] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Tabs: details, assign, messaging, costs, history
  const [activeTab, setActiveTab] = useState<'details' | 'assign' | 'chat' | 'costs' | 'history'>('details');

  // Assign form state
  const [assignRole, setAssignRole] = useState<'Caretaker' | 'Technician' | 'Property Manager'>('Caretaker');
  const [assignName, setAssignName] = useState('James K. (Building Caretaker)');
  const [assignPhone, setAssignPhone] = useState('+254 722 000 111');
  const [scheduledDate, setScheduledDate] = useState('Tomorrow, 10:00 AM');
  const [assignNotes, setAssignNotes] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  // Status transition state
  const [statusNotes, setStatusNotes] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Cost tracking form state
  const [laborCost, setLaborCost] = useState<number>(0);
  const [partsCost, setPartsCost] = useState<number>(0);
  const [vendorName, setVendorName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [isCostPaid, setIsCostPaid] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('M-PESA');
  const [isSavingCost, setIsSavingCost] = useState(false);

  // Messaging state
  const [chatInput, setChatInput] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Lightbox
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  const loadTicketDetails = () => {
    setIsLoading(true);
    fetch(`/api/maintenance/${ticketId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setTicket(data.ticket);
          setMessages(data.messages || []);
          setHistory(data.history || []);

          if (data.ticket?.cost_tracking) {
            setLaborCost(data.ticket.cost_tracking.labor_cost || 0);
            setPartsCost(data.ticket.cost_tracking.parts_cost || 0);
            setVendorName(data.ticket.cost_tracking.vendor_name || '');
            setInvoiceNumber(data.ticket.cost_tracking.invoice_number || '');
            setIsCostPaid(Boolean(data.ticket.cost_tracking.is_paid));
            setPaymentMethod(data.ticket.cost_tracking.payment_method || 'M-PESA');
          }

          if (data.ticket?.assigned_role) {
            setAssignRole(data.ticket.assigned_role);
          }
          if (data.ticket?.assigned_to_name) {
            setAssignName(data.ticket.assigned_to_name);
          }
          if (data.ticket?.assigned_to_phone) {
            setAssignPhone(data.ticket.assigned_to_phone);
          }
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    if (isOpen && ticketId) {
      loadTicketDetails();
    }
  }, [isOpen, ticketId]);

  if (!isOpen) return null;

  const handleSelectPresetAssignee = (p: typeof PRESET_ASSIGNEES[0]) => {
    setAssignRole(p.role as any);
    setAssignName(p.name);
    setAssignPhone(p.phone);
  };

  const handleAssignTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignName.trim()) return;

    setIsAssigning(true);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assigned_role: assignRole,
          assigned_to_name: assignName.trim(),
          assigned_to_phone: assignPhone.trim(),
          scheduled_date: scheduledDate.trim() || undefined,
          notes: assignNotes.trim() || undefined,
          actor_name: 'Peter Mwangi (Landlord)',
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast?.(`Assigned to ${assignRole}: ${assignName}`);
        loadTicketDetails();
        onTicketUpdated();
        setActiveTab('details');
      } else {
        onToast?.(`Failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast?.(`Error: ${err.message}`);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUpdateStatus = async (nextStatus: string) => {
    setIsUpdatingStatus(true);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          resolutionNotes: statusNotes.trim() || undefined,
          actor: { name: 'Peter Mwangi', role: 'LANDLORD' },
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast?.(`Status moved to ${nextStatus}`);
        setStatusNotes('');
        loadTicketDetails();
        onTicketUpdated();
      } else {
        onToast?.(`Failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast?.(`Error: ${err.message}`);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleSaveCosts = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingCost(true);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/cost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          labor_cost: Number(laborCost),
          parts_cost: Number(partsCost),
          vendor_name: vendorName.trim() || undefined,
          invoice_number: invoiceNumber.trim() || undefined,
          is_paid: isCostPaid,
          payment_method: paymentMethod,
          actorName: 'Peter Mwangi',
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast?.('Maintenance costs logged and reconciled into property records.');
        loadTicketDetails();
        onTicketUpdated();
      } else {
        onToast?.(`Failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast?.(`Error: ${err.message}`);
    } finally {
      setIsSavingCost(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !ticketId) return;

    setIsSendingMsg(true);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_role: 'LANDLORD',
          sender_name: 'Peter Mwangi (Landlord)',
          content: chatInput.trim(),
        }),
      });

      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) => [...prev, data.message]);
        setChatInput('');
        loadTicketDetails();
      }
    } catch (err: any) {
      onToast?.(`Error: ${err.message}`);
    } finally {
      setIsSendingMsg(false);
    }
  };

  const totalCalculated = Number(laborCost || 0) + Number(partsCost || 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl roomee-glass-modal rounded-3xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-teal-700 dark:text-teal-400 font-bold">
                  {ticket?.id} · {ticket?.category}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-[10px] font-bold text-slate-500">
                  Unit {ticket?.unit_id} ({ticket?.tenant_name})
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className={`text-[10px] font-bold uppercase ${
                  ticket?.priority === 'Emergency' ? 'text-red-600' :
                  ticket?.priority === 'High' ? 'text-amber-600' :
                  ticket?.priority === 'Medium' ? 'text-blue-600' : 'text-slate-500'
                }`}>
                  Priority: {ticket?.priority}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {ticket?.title || 'Maintenance Request'}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Status Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status:</span>
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                ticket?.status === 'CLOSED' ? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200' :
                ticket?.status === 'RESOLVED' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                ticket?.status === 'IN_PROGRESS' ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' :
                ticket?.status === 'ASSIGNED' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300' :
                'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
              }`}>
                {ticket?.status}
              </span>
            </div>

            {/* Lifecycle Quick Switchers */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase mr-1">Move To:</span>
              {STATUS_ORDER.map((st) => (
                <button
                  key={st}
                  disabled={isUpdatingStatus || ticket?.status === st}
                  onClick={() => handleUpdateStatus(st)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                    ticket?.status === st
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 mt-4 p-1 bg-slate-100 dark:bg-slate-800/60 rounded-xl overflow-x-auto">
            <button
              onClick={() => setActiveTab('details')}
              className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                activeTab === 'details'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Details & Photos</span>
            </button>
            <button
              onClick={() => setActiveTab('assign')}
              className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                activeTab === 'assign'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Assign To ({ticket?.assigned_role || 'Unassigned'})</span>
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat ({messages.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('costs')}
              className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                activeTab === 'costs'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Cost Tracking {ticket?.cost_tracking?.total_cost ? `(KSh ${ticket.cost_tracking.total_cost.toLocaleString()})` : ''}</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit History ({history.length})</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400">
              <div className="w-6 h-6 border-2 border-teal-600/30 border-t-teal-600 rounded-full animate-spin mb-2" />
              <span>Loading maintenance ticket...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: DETAILS & PHOTOS */}
              {activeTab === 'details' && (
                <div className="space-y-4">
                  {/* Tenant and Property Card */}
                  <div className="p-4 rounded-2xl bg-slate-50/85 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Tenant</span>
                      <strong className="text-slate-900 dark:text-slate-100 text-xs block">{ticket?.tenant_name}</strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{ticket?.tenant_phone || '+254 712 345 678'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Demised Premises</span>
                      <strong className="text-slate-900 dark:text-slate-100 text-xs block">{ticket?.property_title}</strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{ticket?.unit_id}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">Reported Timestamp</span>
                      <strong className="text-slate-900 dark:text-slate-100 text-xs block font-mono">
                        {new Date(ticket?.created_at).toLocaleDateString()}
                      </strong>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {new Date(ticket?.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">Issue Description</h4>
                    <div className="p-4 bg-slate-50/85 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {ticket?.description}
                    </div>
                  </div>

                  {/* Diagnostic / Resolution Notes */}
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">Resolution / Diagnostic Notes</h4>
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={statusNotes}
                        onChange={(e) => setStatusNotes(e.target.value)}
                        placeholder="Add inspection notes, parts procured, or final resolution summary..."
                        className="roomee-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                      />
                      {ticket?.resolution_notes && (
                        <div className="p-3 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-900/40 text-slate-700 dark:text-slate-300">
                          <span className="font-bold text-blue-900 dark:text-blue-300 block mb-0.5 text-[10px] uppercase">
                            Logged Note:
                          </span>
                          {ticket.resolution_notes}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Photo Attachments */}
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center justify-between">
                      <span>Photo Attachments ({ticket?.photos?.length || 0})</span>
                      <span className="text-[10px] text-slate-400 font-normal">Click to zoom</span>
                    </h4>
                    {ticket?.photos && ticket.photos.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {ticket.photos.map((url: string, idx: number) => (
                          <div
                            key={idx}
                            onClick={() => setSelectedPhoto(url)}
                            className="aspect-square rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 group relative cursor-pointer bg-slate-100 dark:bg-slate-800 shadow-xs"
                          >
                            <img src={url} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold text-[10px]">
                              View
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 italic">No photos attached.</p>
                    )}
                  </div>

                  {/* Completion Status */}
                  {ticket?.completion_confirmed_by_tenant && (
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                        <FileCheck className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-emerald-950 dark:text-emerald-200 text-xs">
                            Tenant Completion Signed Off
                          </strong>
                          <span className="text-amber-500 font-bold text-xs flex items-center gap-0.5">
                            ★ {ticket.tenant_rating}/5
                          </span>
                        </div>
                        {ticket.tenant_feedback && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 italic">
                            "{ticket.tenant_feedback}"
                          </p>
                        )}
                        <span className="text-[9px] text-slate-400 font-mono mt-0.5 block">
                          Signed off on: {new Date(ticket.completion_confirmed_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: ASSIGN TICKET */}
              {activeTab === 'assign' && (
                <form onSubmit={handleAssignTicket} className="space-y-4">
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">
                      Choose Assignee Role
                    </h4>
                    <p className="text-slate-500 text-[11px] mb-3">
                      Assign this repair request to an on-site caretaker, specialized technician, or property manager.
                    </p>

                    {/* Preset Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-4">
                      {PRESET_ASSIGNEES.map((p) => {
                        const isSelected = assignRole === p.role && assignName === p.name;
                        return (
                          <div
                            key={p.role}
                            onClick={() => handleSelectPresetAssignee(p)}
                            className={`p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                              isSelected
                                ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 text-teal-950 dark:text-teal-200 ring-2 ring-teal-600/30'
                                : 'border-slate-200/70 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.04] hover:border-teal-500/40'
                            }`}
                          >
                            <span className="text-[10px] uppercase font-bold text-teal-700 dark:text-teal-400 tracking-wider block mb-1">
                              {p.role}
                            </span>
                            <h5 className="font-bold text-xs text-slate-900 dark:text-slate-100">{p.name.split(' (')[0]}</h5>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">{p.description}</p>
                            <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400 mt-2 block font-bold">
                              {p.phone}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Manual Inputs / Refinements */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-white/10">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Assignee Name *
                      </label>
                      <input
                        type="text"
                        value={assignName}
                        onChange={(e) => setAssignName(e.target.value)}
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Contact Phone Number
                      </label>
                      <input
                        type="text"
                        value={assignPhone}
                        onChange={(e) => setAssignPhone(e.target.value)}
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Scheduled Inspection Date & Time
                      </label>
                      <input
                        type="text"
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        placeholder="e.g. Saturday 10:00 AM"
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Instructions / Notes for Worker
                      </label>
                      <input
                        type="text"
                        value={assignNotes}
                        onChange={(e) => setAssignNotes(e.target.value)}
                        placeholder="e.g. Bring 6mm cabling and test breaker box"
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-3">
                    <button
                      type="submit"
                      disabled={isAssigning}
                      className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{isAssigning ? 'Assigning...' : 'Confirm Assignment & Notify Tenant'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 3: IN-APP CHAT */}
              {activeTab === 'chat' && (
                <div className="flex flex-col h-[380px]">
                  <div className="flex-1 overflow-y-auto space-y-3 p-2">
                    {messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-slate-400">
                        <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                        <p>No messages yet. Send an update to tenant Mohammed.</p>
                      </div>
                    ) : (
                      messages.map((m, idx) => {
                        const isLandlord = m.sender_role === 'LANDLORD';
                        return (
                          <div
                            key={m.id || idx}
                            className={`flex flex-col ${isLandlord ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[10px] font-bold text-slate-500">
                                {m.sender_name} ({m.sender_role})
                              </span>
                              <span className="text-[9px] text-slate-400 font-mono">
                                {m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                            </div>
                            <div
                              className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed ${
                                isLandlord
                                  ? 'bg-teal-700 text-white rounded-br-xs'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-xs'
                              }`}
                            >
                              <p>{m.content}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Chat Input */}
                  <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Type a message to tenant or technician regarding this issue..."
                      className="roomee-glass-input flex-1 px-3.5 py-2.5 rounded-xl text-xs"
                    />
                    <button
                      type="submit"
                      disabled={isSendingMsg || !chatInput.trim()}
                      className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 4: COST TRACKING */}
              {activeTab === 'costs' && (
                <form onSubmit={handleSaveCosts} className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                        Maintenance Expenditure & Invoice Records
                      </h4>
                      <p className="text-slate-500 text-[11px]">
                        Track labor and replacement parts expenses for Sunrise Apartments Unit A4 repairs.
                      </p>
                    </div>
                    <div className="p-3 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/60 rounded-2xl text-right">
                      <span className="text-[10px] text-teal-800 dark:text-teal-400 uppercase font-bold block">Total Incurred</span>
                      <strong className="text-base font-bold text-teal-900 dark:text-teal-200">
                        KSh {totalCalculated.toLocaleString()}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 bg-slate-50/85 dark:bg-white/[0.04] rounded-2xl border border-slate-200/70 dark:border-white/10">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Labor / Technician Fee (KSh)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={laborCost}
                        onChange={(e) => setLaborCost(Number(e.target.value))}
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Materials / Parts Cost (KSh)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={partsCost}
                        onChange={(e) => setPartsCost(Number(e.target.value))}
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Hardware Supplier / Contractor Name
                      </label>
                      <input
                        type="text"
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        placeholder="e.g. Kenya Electrical Distributors Ltd"
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Invoice / Receipt Reference No.
                      </label>
                      <input
                        type="text"
                        value={invoiceNumber}
                        onChange={(e) => setInvoiceNumber(e.target.value)}
                        placeholder="e.g. INV-KED-2026-4412"
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                        Payment Method
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="roomee-glass-input w-full px-3 py-2 rounded-xl text-xs"
                      >
                        <option value="M-PESA">M-Pesa Business Till</option>
                        <option value="BANK_TRANSFER">KCB / Equity Bank Transfer</option>
                        <option value="CASH">Petty Cash</option>
                        <option value="PENDING">Pending Settlement</option>
                      </select>
                    </div>

                    <div className="flex items-center pt-5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isCostPaid}
                          onChange={(e) => setIsCostPaid(e.target.checked)}
                          className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                        />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Disbursement Fully Settled
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={isSavingCost}
                      className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>{isSavingCost ? 'Saving...' : 'Save Cost Record'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 5: LIFECYCLE HISTORY */}
              {activeTab === 'history' && (
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-800 dark:text-slate-200">Audit History & Event Trail</h4>
                  <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                    {history.map((ev, idx) => (
                      <div key={ev.id || idx} className="relative">
                        <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-teal-600 border-2 border-white dark:border-[#121c2d]" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-[11px]">
                              {ev.action.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              by {ev.actor_name} ({ev.actor_role})
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5">
                            {ev.details}
                          </p>
                          <span className="text-[9px] text-slate-400 font-mono">
                            {new Date(ev.timestamp).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-400 font-mono">
            {ticket?.id} · Sunrise Properties Fiduciary Ledger
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {/* Lightbox Modal */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setSelectedPhoto(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh]">
            <img src={selectedPhoto} alt="Enlarged" className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl" />
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
