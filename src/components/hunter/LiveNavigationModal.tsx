import React, { useState, useEffect } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { 
  Navigation, 
  MapPin, 
  Phone, 
  MessageSquare, 
  CheckCircle2, 
  ChevronRight, 
  Send, 
  ArrowLeft 
} from 'lucide-react';

interface LiveNavigationModalProps {
  property: Property;
  caretaker: Caretaker;
  onArrived: () => void;
  onCancel: () => void;
}

export const LiveNavigationModal: React.FC<LiveNavigationModalProps> = ({
  property,
  caretaker,
  onArrived,
  onCancel,
}) => {
  const [etaRemaining, setEtaRemaining] = useState(property.distanceMins * 60); // in seconds
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<Array<{ sender: 'hunter' | 'host'; text: string; time: string }>>([
    {
      sender: 'host',
      text: `Hi! I'm Elena, at the main lobby of ${property.title}. Door code is pre-authorized when you arrive.`,
      time: 'Just now',
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [simulatedCall, setSimulatedCall] = useState(false);

  // Countdown timer for walking
  useEffect(() => {
    const timer = setInterval(() => {
      setEtaRemaining((prev) => (prev > 10 ? prev - 5 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatMins = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s < 10 ? '0' : ''}${s}s`;
  };

  const handleSendMessage = (textToSend?: string) => {
    const text = textToSend || inputMessage;
    if (!text.trim()) return;

    const newMsg = { sender: 'hunter' as const, text, time: 'Just now' };
    setMessages((prev) => [...prev, newMsg]);
    setInputMessage('');

    // Host automated response
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'host',
          text: 'Got it! I see you approaching the block. The lobby lights are on.',
          time: 'Just now',
        },
      ]);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex flex-col justify-between">
      {/* Top Navigation Bar with Step Header */}
      <div className="bg-white/95 backdrop-blur-md px-4 py-3 border-b border-slate-200 flex items-center justify-between shadow-xs">
        <button
          onClick={onCancel}
          className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Exit Navigation</span>
        </button>

        <div className="text-center">
          <div className="text-[10px] uppercase font-bold text-slate-400">
            En Route to Viewing
          </div>
          <div className="text-xs font-bold text-slate-900">
            {property.title} · {property.unitNumber}
          </div>
        </div>

        <button
          onClick={() => setSimulatedCall(true)}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
          title="Call Host"
        >
          <Phone className="w-4 h-4" />
        </button>
      </div>

      {/* Main Vector Turn-by-Turn Map Simulation */}
      <div className="relative flex-1 bg-slate-200 flex flex-col items-center justify-center overflow-hidden">
        {/* Visual Map SVG with animated walking trajectory */}
        <svg className="w-full h-full absolute inset-0 object-cover" viewBox="0 0 400 400">
          <rect width="100%" height="100%" fill="#e2e8f0" />
          {/* Roads */}
          <path d="M 50 0 L 50 400" stroke="#cbd5e1" strokeWidth="24" />
          <path d="M 0 200 L 400 200" stroke="#cbd5e1" strokeWidth="24" />
          <path d="M 320 0 L 320 400" stroke="#cbd5e1" strokeWidth="24" />
          
          {/* Walking Path */}
          <path
            d="M 50 320 L 50 200 L 320 200 L 320 120"
            fill="none"
            stroke="#0284c7"
            strokeWidth="6"
            strokeDasharray="8,6"
            className="animate-pulse"
          />

          {/* User Starting Point */}
          <circle cx="50" cy="320" r="10" fill="#0284c7" stroke="#ffffff" strokeWidth="3" />

          {/* Property Destination */}
          <circle cx="320" cy="120" r="14" fill="#0f172a" stroke="#ffffff" strokeWidth="3" />
        </svg>

        {/* Turn Direction HUD Floating Card */}
        <div className="absolute top-4 inset-x-4 max-w-sm mx-auto bg-slate-900 text-white rounded-2xl p-4 shadow-xl border border-slate-800 flex items-center gap-3.5 z-10">
          <div className="w-10 h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
            <Navigation className="w-6 h-6 rotate-45" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider">
              {etaRemaining > 0 ? `In 150 ft · Turn Right` : 'Arrived at Destination'}
            </div>
            <div className="text-sm font-bold text-white truncate">
              {property.address} · Main Entrance
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-base font-bold text-white font-mono tabular-nums">
              {formatMins(etaRemaining)}
            </div>
            <div className="text-[10px] text-slate-400">Walking ETA</div>
          </div>
        </div>
      </div>

      {/* Bottom Host Info & Action Sheet */}
      <div className="bg-white rounded-t-3xl shadow-2xl p-5 border-t border-slate-200 space-y-4">
        {/* Host card */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-emerald-500">
              <img
                src={caretaker.avatar}
                alt={caretaker.name}
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900">{caretaker.name}</span>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                  Host On-Site
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Holding doors for {property.unitNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowChat(!showChat)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
              <span>Chat</span>
            </button>
            <button
              onClick={() => setSimulatedCall(true)}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
            >
              <Phone className="w-4 h-4 text-emerald-600" />
            </button>
          </div>
        </div>

        {/* Quick Chat Drawer (if open) */}
        {showChat && (
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 max-h-48 overflow-y-auto no-scrollbar">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  m.sender === 'hunter' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] text-xs px-3 py-2 rounded-2xl ${
                    m.sender === 'hunter'
                      ? 'bg-slate-900 text-white rounded-br-xs'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                  }`}
                >
                  {m.text}
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 px-1">{m.time}</span>
              </div>
            ))}

            {/* Quick chips */}
            <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
              <button
                onClick={() => handleSendMessage("I'm at the front door!")}
                className="text-[10px] font-medium bg-white hover:bg-slate-100 border border-slate-200 px-2 py-1 rounded-full text-slate-700 whitespace-nowrap"
              >
                I'm at the front door!
              </button>
              <button
                onClick={() => handleSendMessage('Can you buzz unit 4B?')}
                className="text-[10px] font-medium bg-white hover:bg-slate-100 border border-slate-200 px-2 py-1 rounded-full text-slate-700 whitespace-nowrap"
              >
                Can you buzz unit 4B?
              </button>
            </div>

            {/* Input row */}
            <div className="flex items-center gap-1.5 pt-1">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Message Elena..."
                className="flex-1 text-xs px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-hidden focus:border-slate-900"
              />
              <button
                onClick={() => handleSendMessage()}
                className="p-2 bg-slate-900 text-white rounded-xl hover:bg-slate-800"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Primary Arrival CTA */}
        <button
          onClick={onArrived}
          className="w-full h-13 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>I've Arrived · Start Unit Viewing</span>
        </button>
      </div>

      {/* Simulated Call Modal */}
      {simulatedCall && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 text-white rounded-3xl p-6 w-full max-w-xs text-center flex flex-col items-center">
            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-emerald-500 mb-3 animate-pulse">
              <img src={caretaker.avatar} alt={caretaker.name} className="w-full h-full object-cover" />
            </div>
            <h4 className="text-base font-bold">{caretaker.name}</h4>
            <p className="text-xs text-slate-400">Calling via Roomee Secure VoIP...</p>
            <div className="my-6 text-sm font-mono text-emerald-400">00:08 · Connected</div>
            <button
              onClick={() => setSimulatedCall(false)}
              className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg active:scale-95"
            >
              <Phone className="w-6 h-6 rotate-135" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
