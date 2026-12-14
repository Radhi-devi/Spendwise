import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { financeService } from '../../services/financeService';
import { extractErrorMessage } from '../../utils/formatters';

const QUICK_PROMPTS = [
  'What is my health score?',
  'Safe to spend today?',
  'Top expenses this month',
  'How are my budgets?',
  'How are my savings goals?',
];

export function NilaChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        "Hi! I'm Nila, your SpendWise AI assistant. Ask me about your Health Score, safe-to-spend allowance, top expenses, budgets, or savings goals.",
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = async (textToSend) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;

    const userMsg = { role: 'user', content: text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const res = await financeService.askNila({
        message: text,
        history: nextHistory.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply, disclaimer: res.disclaimer },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: extractErrorMessage(err, "Sorry, I couldn't reach your financial data right now."),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="fixed bottom-20 right-4 md:bottom-16 md:right-5 z-50">
      {open ? (
        <div className="w-[92vw] max-w-sm bg-white rounded-3xl border border-cream-200 shadow-card-hover overflow-hidden flex flex-col h-[500px] max-h-[70vh]">
          {/* Header */}
          <div className="bg-navy-900 text-white px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-coral-500 flex items-center justify-center shadow-soft">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold">Nila</h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    AI Assistant
                  </span>
                </div>
                <p className="text-[11px] text-navy-100/70">Connected to your live ledger</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-xl text-navy-100/70 hover:text-white hover:bg-navy-800"
              aria-label="Close Nila chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream-50/50">
            {messages.map((m, idx) => {
              const isUser = m.role === 'user';
              return (
                <div key={idx} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-navy-900 text-white rounded-br-sm'
                        : 'bg-white border border-cream-200 text-slate-700 rounded-bl-sm shadow-xs'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-white border border-cream-200 rounded-2xl px-3.5 py-2 text-xs text-slate-400">
                  Nila is checking your ledger...
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-2 border-t border-cream-200 bg-white flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                disabled={sending}
                className="px-2.5 py-1 rounded-full bg-cream-100 hover:bg-coral-50 hover:text-coral-600 text-[11px] font-semibold text-navy-900 whitespace-nowrap transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-cream-200 bg-white flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Nila about your finances..."
              className="input-field py-2 text-xs"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="p-2.5 rounded-xl bg-coral-500 text-white hover:bg-coral-600 disabled:opacity-40 transition-colors shrink-0"
              aria-label="Send message to Nila"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-navy-900 text-white shadow-card-hover hover:bg-navy-800 border border-navy-700 transition-all hover:scale-[1.03]"
          aria-label="Open Nila AI Assistant"
        >
          <div className="w-7 h-7 rounded-full bg-coral-500 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-bold tracking-tight">Ask Nila</span>
        </button>
      )}
    </div>
  );
}
