import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Key,
  Lock,
  MessageSquare,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  Video,
  X,
  Box,
} from 'lucide-react';
import type { Property } from '../../types/index.ts';
import {
  CaretakerAvailabilityDb,
  DAILY_VIEWING_TIME_SLOTS,
  addDays,
  formatReadableDate,
  toDateIso,
  type CalendarSlotBooking,
} from '../../data/caretakerAvailabilityDb.ts';
import type { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { authClient } from '../../services/authClient.ts';
import { CURRENT_HUNTER } from '../../data/mockData.ts';
import { PhoneInput } from '../common/PhoneInput.tsx';
import { normalizePhoneToE164 } from '../../utils/phoneUtils.ts';
import { copyTextToClipboard } from '../../utils/propertyShare.ts';

export type VirtualTourPlatform = 'roomee_video' | 'whatsapp_video' | 'google_meet' | 'zoom';

interface VirtualTourBookingModalProps {
  property: Property;
  hostName: string;
  hostPhone?: string;
  onClose: () => void;
  onConfirmed?: (booking: CalendarSlotBooking, record: ViewingRequestRecord) => void;
  onOpenFloorPlan3D?: () => void;
}

const VIRTUAL_PLATFORMS: Array<{
  id: VirtualTourPlatform;
  label: string;
  sublabel: string;
}> = [
  { id: 'roomee_video', label: 'Roomee Live HD', sublabel: 'Instant browser room' },
  { id: 'whatsapp_video', label: 'WhatsApp Video', sublabel: 'Direct mobile call' },
  { id: 'google_meet', label: 'Google Meet', sublabel: 'Shareable meet link' },
  { id: 'zoom', label: 'Zoom Video', sublabel: 'Group tour ready' },
];

const FOCUS_TOPICS = [
  'Water Pressure & Borehole',
  'Daylight & Street Noise',
  'Kitchen & Wardrobe Space',
  'Security & Smart Lock',
  'Fibre & Power Backup',
];

function downloadCalendarInvite(
  property: Property,
  booking: CalendarSlotBooking,
  caretakerName: string
) {
  const [y, m, d] = booking.dateIso.split('-').map(Number);
  const timeMatch = booking.timeSlot.match(/(\d+):(\d+)\s*(AM|PM)/i);
  let hours = timeMatch ? parseInt(timeMatch[1], 10) : 10;
  const mins = timeMatch ? parseInt(timeMatch[2], 10) : 0;
  const meridiem = timeMatch ? timeMatch[3].toUpperCase() : 'AM';
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  const start = new Date(y, (m || 1) - 1, d || 1, hours, mins, 0);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const fmt = (dt: Date) => dt.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Roomee//Virtual Tour//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@roomee.ke`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:Live Virtual Tour · ${property.title} (${property.unitNumber})`,
    `DESCRIPTION:Host: ${caretakerName}\\nCheck-in PIN: ${booking.viewingPin}\\nJoin Link: ${booking.virtualJoinUrl || 'Provided in Roomee Viewings'}`,
    `LOCATION:${booking.virtualJoinUrl || `${property.neighborhood}, ${property.city}`}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `roomee-virtual-tour-${booking.dateIso}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const VirtualTourBookingModal: React.FC<VirtualTourBookingModalProps> = ({
  property,
  hostName,
  hostPhone,
  onClose,
  onConfirmed,
  onOpenFloorPlan3D,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const upcomingDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dt = addDays(today, i);
      const iso = toDateIso(dt);
      const label =
        i === 0
          ? 'Today'
          : i === 1
          ? 'Tomorrow'
          : dt.toLocaleDateString('en-KE', { weekday: 'short' });
      const dateShort = dt.toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
      return { iso, label, dateShort };
    });
  }, [today]);

  const [bookings, setBookings] = useState<CalendarSlotBooking[]>(() =>
    CaretakerAvailabilityDb.getBookings()
  );
  const [blockedSlots, setBlockedSlots] = useState<string[]>(() =>
    CaretakerAvailabilityDb.getBlockedSlots()
  );

  useEffect(() => {
    const unsub = CaretakerAvailabilityDb.subscribe((snap) => {
      setBookings(snap.bookings);
      setBlockedSlots(snap.blockedSlots);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const [selectedDateIso, setSelectedDateIso] = useState<string>(upcomingDays[0].iso);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [platform, setPlatform] = useState<VirtualTourPlatform>('roomee_video');
  const [focusTopics, setFocusTopics] = useState<string[]>([
    'Water Pressure & Borehole',
    'Daylight & Street Noise',
  ]);

  const storedUser = authClient.getStoredUser();
  const [hunterName, setHunterName] = useState<string>(
    storedUser?.fullName || CURRENT_HUNTER.name
  );
  const [hunterPhone, setHunterPhone] = useState<string>(
    storedUser?.phoneE164 || CURRENT_HUNTER.phone || '+254 712 345 678'
  );
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<CalendarSlotBooking | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const daySlotCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const day of upcomingDays) {
      map[day.iso] = CaretakerAvailabilityDb.getOpenSlotCountForDay(
        day.iso,
        property.id,
        hostName
      );
    }
    return map;
  }, [upcomingDays, property.id, hostName, bookings, blockedSlots]);

  const slotStates = useMemo(() => {
    return DAILY_VIEWING_TIME_SLOTS.map((slot) => ({
      slot,
      state: CaretakerAvailabilityDb.getSlotState(
        selectedDateIso,
        slot,
        property.id,
        hostName
      ),
    }));
  }, [selectedDateIso, property.id, hostName, bookings, blockedSlots]);

  // Pre-pick first available slot when changing date
  useEffect(() => {
    if (confirmedBooking) return;
    const stillOpen = slotStates.find(
      (s) => s.slot === selectedSlot && s.state.status === 'AVAILABLE'
    );
    if (!stillOpen) {
      const firstAvailable = slotStates.find((s) => s.state.status === 'AVAILABLE');
      setSelectedSlot(firstAvailable?.slot ?? null);
    }
  }, [slotStates, selectedSlot, confirmedBooking]);

  const toggleTopic = (topic: string) => {
    setFocusTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedSlot) {
      setErrorMsg('Please select an available live tour time window.');
      return;
    }
    if (!hunterName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    const normalizedPhone = normalizePhoneToE164(hunterPhone, 'KE');
    if (!normalizedPhone) {
      setErrorMsg('Please enter a valid mobile number (e.g. 712 345 678).');
      return;
    }

    const res = CaretakerAvailabilityDb.bookViewingSlot({
      property,
      dateIso: selectedDateIso,
      timeSlot: selectedSlot,
      hunterName: hunterName.trim(),
      hunterPhone: hunterPhone.trim(),
      hostName,
      hostPhone: hostPhone || property.caretaker?.phone,
      hostType: 'Caretaker',
      viewingMode: 'virtual_tour',
      virtualPlatform: platform,
      virtualFocusTopics: focusTopics,
      notes: notes.trim() || undefined,
    });

    if (!res.success || !res.booking || !res.record) {
      setErrorMsg(res.error || 'Selected time slot is no longer available.');
      return;
    }

    setConfirmedBooking(res.booking);
    onConfirmed?.(res.booking, res.record);
  };

  const handleCopyJoinLink = async () => {
    if (!confirmedBooking?.virtualJoinUrl) return;
    const ok = await copyTextToClipboard(confirmedBooking.virtualJoinUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const activePlatformMeta =
    VIRTUAL_PLATFORMS.find((p) => p.id === (confirmedBooking?.virtualPlatform || platform)) ||
    VIRTUAL_PLATFORMS[0];

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Book live virtual tour for ${property.title}`}
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 animate-slide-up flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-400 flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  Book Live Virtual Tour
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                  FREE · KSh 0
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Live guided video walkthrough with {hostName} · {property.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            aria-label="Close virtual tour booking"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 no-scrollbar">
          {confirmedBooking ? (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/70 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-emerald-950 dark:text-emerald-100">
                  Live Virtual Tour Confirmed!
                </h4>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  {formatReadableDate(confirmedBooking.dateIso)} at {confirmedBooking.timeSlot} via{' '}
                  <strong>{activePlatformMeta.label}</strong>
                </p>
              </div>

              {/* Meeting Join Link + Check-in PIN */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Tour Verification PIN
                  </span>
                  <span className="font-mono text-sm font-bold tracking-widest text-[#0F766E] dark:text-teal-300 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5" />
                    {confirmedBooking.viewingPin}
                  </span>
                </div>

                {confirmedBooking.virtualJoinUrl && (
                  <div className="space-y-1.5">
                    <span className="text-slate-500 dark:text-slate-400 font-medium block">
                      Live Stream / Call Link
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                        {confirmedBooking.virtualJoinUrl}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyJoinLink()}
                        className="px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {confirmedBooking.virtualFocusTopics &&
                  confirmedBooking.virtualFocusTopics.length > 0 && (
                    <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1.5">
                        Caretaker Live Inspection Checklist
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {confirmedBooking.virtualFocusTopics.map((topic) => (
                          <span
                            key={topic}
                            className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-300 text-[11px] font-medium"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadCalendarInvite(property, confirmedBooking, hostName)}
                  className="min-h-[42px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
                  <span>Add to Calendar (.ics)</span>
                </button>

                {onOpenFloorPlan3D ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFloorPlan3D();
                    }}
                    className="min-h-[42px] px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Box className="w-4 h-4" />
                    <span>Explore 3D Floor Plan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[42px] px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* 1. Video Call Channel */}
              <div className="space-y-2">
                <span className="font-bold text-slate-900 dark:text-white block">
                  1. Choose Live Video Platform
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {VIRTUAL_PLATFORMS.map((p) => {
                    const active = platform === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPlatform(p.id)}
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-teal-50 dark:bg-teal-950/50 border-[#0F766E] text-[#0F766E] dark:text-teal-200'
                            : 'bg-slate-50 dark:bg-[#0B1220]/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-teal-500/60'
                        }`}
                      >
                        <span className="font-bold block">{p.label}</span>
                        <span className="text-[11px] opacity-75 block mt-0.5">{p.sublabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Date Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                    <span>2. Select Tour Day</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Synced with {hostName}
                  </span>
                </div>
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {upcomingDays.map((day) => {
                    const isSel = selectedDateIso === day.iso;
                    const openCount = daySlotCounts[day.iso] || 0;
                    return (
                      <button
                        key={day.iso}
                        type="button"
                        onClick={() => {
                          setSelectedDateIso(day.iso);
                          setErrorMsg(null);
                        }}
                        className={`px-3 py-2 rounded-xl border text-center shrink-0 min-w-[82px] cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'bg-slate-50 dark:bg-[#0B1220]/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#0F766E]'
                        }`}
                      >
                        <span className="text-[10px] block opacity-85">{day.label}</span>
                        <span className="font-bold block tabular-nums">{day.dateShort}</span>
                        <span
                          className={`text-[10px] block mt-0.5 tabular-nums ${
                            isSel
                              ? 'text-teal-100'
                              : openCount > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {openCount} open
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Time Slot Picker */}
              <div className="space-y-2">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                  <span>3. Select 30-Min Live Window</span>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {slotStates.map(({ slot, state }) => {
                    const isAvail = state.status === 'AVAILABLE';
                    const isSel = selectedSlot === slot && isAvail;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={!isAvail}
                        onClick={() => {
                          setSelectedSlot(slot);
                          setErrorMsg(null);
                        }}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors ${
                          isSel
                            ? 'bg-[#0F766E] border-[#0F766E] text-white font-semibold'
                            : isAvail
                            ? 'bg-white dark:bg-[#0B1220]/70 border-slate-200 dark:border-slate-700 hover:border-[#0F766E] text-slate-900 dark:text-slate-100'
                            : 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 opacity-70'
                        }`}
                      >
                        <span className="tabular-nums">{slot}</span>
                        {isSel ? (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        ) : !isAvail ? (
                          <Lock className="w-3 h-3 shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Focus Checklist */}
              <div className="space-y-2">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                  <span>4. What should {hostName} test live on camera?</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {FOCUS_TOPICS.map((topic) => {
                    const active = focusTopics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => toggleTopic(topic)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-teal-50 dark:bg-teal-950/60 border-[#0F766E] text-[#0F766E] dark:text-teal-300'
                            : 'bg-slate-50 dark:bg-[#0B1220]/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 shrink-0" />}
                        <span>{topic}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Contact Info */}
              <div className="space-y-2.5 pt-1">
                <span className="font-bold text-slate-900 dark:text-white block">
                  5. Your Tour Confirmation Contact
                </span>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={hunterName}
                    onChange={(e) => setHunterName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:outline-hidden focus:border-[#0F766E]"
                  />
                </div>

                <PhoneInput
                  id="virtual-tour-phone"
                  label=""
                  compact
                  showE164Preview={false}
                  defaultCountryIso="KE"
                  value={hunterPhone}
                  onChange={(val) => setHunterPhone(val)}
                />

                <div className="relative">
                  <MessageSquare className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any specific room measurement or utility question..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:outline-hidden focus:border-[#0F766E] resize-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-teal-600/20 cursor-pointer transition-colors"
                >
                  <Video className="w-4 h-4" />
                  <span>
                    Confirm Virtual Tour
                    {selectedSlot
                      ? ` · ${formatReadableDate(selectedDateIso)} at ${selectedSlot}`
                      : ''}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Instant video link · KSh 0 booking fee · Free reschedule</span>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
