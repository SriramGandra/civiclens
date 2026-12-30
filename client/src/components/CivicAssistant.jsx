import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  X,
  Send,
  Loader2,
  MapPin,
  AlertTriangle,
  ArrowUpRight,
  MessageSquareText,
} from 'lucide-react';
import api from '../api';

const QUICK_PROMPTS = [
  'Which areas are civic blind spots?',
  'What unresolved issues are near me?',
  'Check status of CL-2026-1001',
  'Which areas have escalated complaints?',
];

const renderFormattedText = (text) => {
  if (!text) return null;
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
};

export default function CivicAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [userLocation, setUserLocation] = useState({ lat: 17.4486, lng: 78.3908 });
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Hi! I'm **TriNethra** — your all-seeing civic eye for Hyderabad, connected live to the GHMC issue database. Ask me about nearby hazards, escalated complaints, silent blind spots, or any tracking ID like **CL-2026-1001**.",
      matchedIssues: [],
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (open && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          // Keep default Hyderabad (Madhapur) coordinates so demo always finds realistic local issues
        },
        { timeout: 3000 }
      );
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const sendMessage = async (textToSend) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || sending) return;

    const historyPayload = messages
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setInput('');
    setSending(true);

    try {
      const { data } = await api.post(
        '/ai/chat',
        {
          message: clean,
          userLocation,
          history: historyPayload,
        },
        { timeout: 45000 }
      );
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          matchedIssues: data.matchedIssues || [],
          source: data.source,
          model: data.model,
        },
      ]);
    } catch (_err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Sorry, TriNethra could not reach the CivicLens server right now. Please try again in a moment.',
          matchedIssues: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[900] flex flex-col items-end">
      {/* Expandable Chat Window */}
      {open && (
        <div className="mb-3 w-[340px] sm:w-[390px] h-[500px] max-h-[75vh] bg-white rounded-2xl shadow-elevated border border-slate-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-sky-300" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">TriNethra</h3>
                <p className="text-[10px] text-sky-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  CivicLens Third Eye · Live DB
                </p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Close TriNethra"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/70">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-700 border border-slate-200/90 shadow-sm rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'user' ? msg.text : renderFormattedText(msg.text)}
                </div>

                {msg.role === 'assistant' && msg.source && msg.source !== 'system' && (
                  <span className="mt-1 px-1.5 text-[9px] font-semibold text-slate-400">
                    {msg.source === 'gemini'
                      ? `✦ Gemini Flash${msg.model ? ` (${msg.model})` : ''}`
                      : '⚡ Quick DB Mode'}
                  </span>
                )}

                {/* Live matched issue quick cards */}
                {msg.matchedIssues && msg.matchedIssues.length > 0 && (
                  <div className="mt-2 w-[92%] space-y-1.5">
                    {msg.matchedIssues.map((mi) => (
                      <Link
                        key={mi._id}
                        to={`/issues/${mi._id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-sm transition-all text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900">{mi.trackingId}</span>
                            {mi.isEscalated && mi.status !== 'Resolved' && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[9px]">
                                <AlertTriangle className="w-2.5 h-2.5" /> Escalated
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 truncate">{mi.title}</p>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-200 px-3 py-2 rounded-2xl w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                Querying live civic database...
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 pt-2 pb-1.5 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessage(chip)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-semibold hover:bg-indigo-100 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 bg-white flex items-center gap-2 border-t border-slate-100"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask TriNethra about issues, CL-2026-1001..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:bg-white border border-transparent focus:border-blue-400"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="p-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-700 text-white shadow-elevated hover:scale-105 transition-transform border border-white/15"
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <MessageSquareText className="w-5 h-5 text-sky-300" />
        )}
        <span className="text-xs font-bold tracking-wide">
          {open ? 'Close TriNethra' : 'Ask TriNethra'}
        </span>
      </button>
    </div>
  );
}

