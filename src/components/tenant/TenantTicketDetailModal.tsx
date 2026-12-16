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
  Image as ImageIcon,
  Check,
  ChevronRight,
  ShieldCheck,
  Calendar,
  MessageSquare,
  History,
  FileCheck
} from 'lucide-react';

interface TenantTicketDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: string;
  onTicketUpdated: () => void;
  onToast?: (msg: string) => void;
}

const STATUS_STEPS = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

export const TenantTicketDetailModal: React.FC<TenantTicketDetailModalProps> = ({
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

  // Active view tab in modal
  const [activeTab, setActiveTab] = useState<'details' | 'chat' | 'history'>('details');

  // In-app messaging state
  const [chatInput, setChatInput] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Completion confirmation state
  const [rating, setRating] = useState<number>(5);
  const [feedback, setFeedback] = useState('');
  const [isSubmittingConfirm, setIsSubmittingConfirm] = useState(false);

  // Selected photo for full view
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !ticketId) return;

    setIsSendingMsg(true);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_role: 'TENANT',
          sender_name: ticket?.tenant_name || 'Mohammed Kamau',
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

  const handleConfirmCompletion = async () => {
    if (!ticketId) return;
    setIsSubmittingConfirm(true);
    try {
      const res = await fetch(`/api/maintenance/${ticketId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          feedback: feedback.trim() || undefined,
          tenantName: ticket?.tenant_name || 'Mohammed Kamau',
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast?.('Thank you! Repair completion confirmed and signed off.');
        loadTicketDetails();
        onTicketUpdated();
      } else {
        onToast?.(`Failed: ${data.error}`);
      }
    } catch (err: any) {
      onToast?.(`Error: ${err.message}`);
    } finally {
      setIsSubmittingConfirm(false);
    }
  };

  const currentStepIdx = ticket ? STATUS_STEPS.indexOf(ticket.status) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl roomee-glass-modal rounded-3xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-teal-700 dark:text-teal-400 font-bold">
                  {ticket?.id} · {ticket?.category}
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
              <p className="text-xs text-slate-500">
                {ticket?.property_title} · {ticket?.unit_id}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stepper */}
          <div className="mt-4 pt-4 border-t border-slate-200/60 dark:border-white/10">
            <div className="flex items-center justify-between text-[11px] relative">
              {STATUS_STEPS.map((step, idx) => {
                const isPassed = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                return (
                  <div key={step} className="flex flex-col items-center flex-1 relative z-10">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all mb-1 ${
                        isPassed
                          ? 'bg-teal-700 text-white shadow-xs'
                          : 'bg-slate-200/80 dark:bg-white/10 text-slate-400'
                      }`}
                    >
                      {isPassed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <span
                      className={`text-[9px] uppercase tracking-wider font-bold text-center ${
                        isCurrent
                          ? 'text-teal-700 dark:text-teal-400'
                          : isPassed
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {step.replace('_', ' ')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 mt-4 p-1 bg-slate-200/60 dark:bg-[#0B1220]/65 border border-slate-200/70 dark:border-white/10 rounded-xl">
            <button
              onClick={() => setActiveTab('details')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'details'
                  ? 'bg-white dark:bg-[#14233A] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Details & Photos</span>
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-[#14233A] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>In-App Chat ({messages.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-white dark:bg-[#14233A] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History ({history.length})</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400">
              <div className="w-6 h-6 border-2 border-teal-600/30 border-t-teal-600 rounded-full animate-spin mb-2" />
              <span>Loading ticket details...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: DETAILS */}
              {activeTab === 'details' && (
                <div className="space-y-4">
                  {/* Assigned Assignee Card */}
                  {ticket?.assigned_to_name ? (
                    <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center font-bold text-sm">
                          {ticket.assigned_role === 'Caretaker' ? 'C' : ticket.assigned_role === 'Technician' ? 'T' : 'PM'}
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-teal-800 dark:text-teal-400 tracking-wider">
                            Assigned {ticket.assigned_role || 'Technician'}
                          </span>
                          <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                            {ticket.assigned_to_name}
                          </h4>
                          {ticket.scheduled_date && (
                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3 text-teal-600" />
                              <span>Visit: {ticket.scheduled_date}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {ticket.assigned_to_phone && (
                        <a
                          href={`tel:${ticket.assigned_to_phone}`}
                          className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{ticket.assigned_to_phone}</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-white/65 dark:bg-[#0B1220]/55 border border-slate-200/80 dark:border-white/10 flex items-center gap-2 text-slate-500">
                      <Clock className="w-4 h-4 text-amber-500" />
                      <span>Pending assignment by landlord Peter Mwangi.</span>
                    </div>
                  )}

                  {/* Description Box */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <h4 className="font-bold text-slate-800 dark:text-slate-200">Issue Description</h4>
                      {(ticket?.room_or_area || ticket?.broken_item) && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {[ticket.room_or_area, ticket.broken_item].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 bg-white/65 dark:bg-[#0B1220]/55 rounded-2xl border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {ticket?.description}
                    </div>
                    {ticket?.caretaker_notified && (
                      <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-1.5 font-medium">
                        Assigned caretaker {ticket.assigned_caretaker?.name || 'James K.'} notified
                        {ticket.caretaker_notified_at
                          ? ` at ${new Date(ticket.caretaker_notified_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : ''}
                        .
                      </p>
                    )}
                  </div>

                  {/* Resolution Notes */}
                  {ticket?.resolution_notes && (
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">Diagnostic / Resolution Notes</h4>
                      <div className="p-3.5 bg-blue-50/60 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-900/50 text-slate-700 dark:text-slate-300 leading-relaxed">
                        {ticket.resolution_notes}
                      </div>
                    </div>
                  )}

                  {/* Photos */}
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center justify-between">
                      <span>Photo Attachments ({ticket?.photos?.length || 0})</span>
                      <span className="text-[10px] text-slate-400 font-normal">Click photo to expand</span>
                    </h4>
                    {ticket?.photos && ticket.photos.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {ticket.photos.map((url: string, idx: number) => (
                          <div
                            key={idx}
                            onClick={() => setSelectedPhoto(url)}
                            className="aspect-video rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 group relative cursor-pointer bg-slate-100 dark:bg-slate-800"
                          >
                            <img src={url} alt={`Issue ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold text-[10px]">
                              View Full Image
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 italic">No photos attached to this ticket.</p>
                    )}
                  </div>

                  {/* Completion Confirmation Action (when RESOLVED) */}
                  {ticket?.status === 'RESOLVED' && !ticket?.completion_confirmed_by_tenant && (
                    <div className="p-4 rounded-3xl bg-amber-500/10 border border-amber-500/30 dark:bg-amber-950/20 dark:border-amber-900/50 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                            Repair Completed — Please Confirm & Sign Off
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            The technician has marked this issue as resolved. Please inspect the work and confirm your satisfaction.
                          </p>
                        </div>
                      </div>

                      {/* Rating */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                          Service Satisfaction Rating
                        </label>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              className="p-1 hover:scale-110 transition-transform cursor-pointer"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= rating
                                    ? 'text-amber-500 fill-amber-500'
                                    : 'text-slate-300 dark:text-slate-700'
                                }`}
                              />
                            </button>
                          ))}
                          <span className="text-[11px] font-bold ml-2 text-slate-600 dark:text-slate-400">
                            {rating} / 5 stars
                          </span>
                        </div>
                      </div>

                      {/* Feedback */}
                      <div>
                        <input
                          type="text"
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="Optional feedback: Was the technician punctual and clean?"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <button
                        onClick={handleConfirmCompletion}
                        disabled={isSubmittingConfirm}
                        className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        {isSubmittingConfirm ? 'Confirming...' : 'Confirm Completion & Close Ticket'}
                      </button>
                    </div>
                  )}

                  {/* Completion Verified Badge (when CLOSED) */}
                  {ticket?.status === 'CLOSED' && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                        <FileCheck className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-emerald-900 dark:text-emerald-200 text-xs">
                            Closed & Formally Signed Off
                          </span>
                          {ticket.tenant_rating && (
                            <span className="text-amber-500 font-bold text-[11px] flex items-center gap-0.5">
                              ★ {ticket.tenant_rating}/5
                            </span>
                          )}
                        </div>
                        {ticket.tenant_feedback && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 italic">
                            "{ticket.tenant_feedback}"
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: IN-APP CHAT */}
              {activeTab === 'chat' && (
                <div className="flex flex-col h-[380px]">
                  {/* Messages list */}
                  <div className="flex-1 overflow-y-auto space-y-3 p-2">
                    {messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-slate-400">
                        <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                        <p>No messages yet. Send a message to landlord or technician.</p>
                      </div>
                    ) : (
                      messages.map((m, idx) => {
                        const isMe = m.sender_role === 'TENANT';
                        return (
                          <div
                            key={m.id || idx}
                            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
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
                                isMe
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

                  {/* Input Form */}
                  <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Type message regarding this repair..."
                      className="flex-1 px-3.5 py-2.5 roomee-glass-input rounded-xl text-xs"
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

              {/* TAB 3: LIFECYCLE HISTORY */}
              {activeTab === 'history' && (
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-800 dark:text-slate-200">Audit History & Timeline</h4>
                  <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-white/10">
                    {history.map((ev, idx) => (
                      <div key={ev.id || idx} className="relative">
                        <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-teal-600 border-2 border-white dark:border-[#101B2D]" />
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
        <div className="p-4 border-t border-slate-200/75 dark:border-white/10 bg-white/55 dark:bg-[#0B1220]/55 backdrop-blur-sm flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-400 truncate">
            Tenant: {ticket?.tenant_name} · Roomee Fiduciary Tenancy Protection
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors shrink-0 cursor-pointer"
          >
            Close Window
          </button>
        </div>
      </div>

      {/* Lightbox Modal for Photo */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setSelectedPhoto(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh]">
            <img src={selectedPhoto} alt="Enlarged issue" className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl" />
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
