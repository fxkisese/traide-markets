import { useEffect, useRef, useState } from 'react';
import { Send, Bot, Sparkles, Trash2, User } from 'lucide-react';
import { base44 } from '../../api/base44Client';
import { useEntityList } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { Avatar, Button, Markdown } from '../ui';
import { cn } from '../../lib/utils';

const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };

/** ask: a question to send as soon as the chat opens (e.g. typed on the Home briefing). */
export default function ChatInterface({ ask, channel = 'coach', starter = ['How am I doing?', "What's happening in the market today?", 'Any buy signals today?', 'I keep FOMO buying'], className, compact }) {
  const key = `traide:chat:${channel}`;
  const { user } = useAuth();
  const { data: trades = [] } = useEntityList('NSETrade');
  const { data: generic = [] } = useEntityList('Trade');
  const [msgs, setMsgs] = useState(() => load(key) || []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState(starter);
  const endRef = useRef(null);
  const asked = useRef(null);

  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(msgs.slice(-60))); } catch { /* ignore */ } endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, key]);

  const send = async (text) => {
    const t = (text ?? input).trim();
    if (!t || busy) return;
    setInput('');
    setMsgs((m) => [...m, { role: 'user', content: t, at: Date.now() }]);
    setBusy(true);
    try {
      const res = await base44.integrations.Core.InvokeLLM({ task: 'coach', prompt: t, context: { prompt: t, trades, genericTrades: generic, user } });
      setMsgs((m) => [...m, { role: 'assistant', content: res.response, at: Date.now() }]);
      if (res.suggestions) setSuggestions(res.suggestions);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', content: `Something went wrong: ${e.message}`, at: Date.now() }]);
    } finally { setBusy(false); }
  };

  // Sent once per question, even when React runs effects twice in development.
  useEffect(() => {
    if (!ask || asked.current === ask) return;
    asked.current = ask;
    send(ask);
  }, [ask]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={cn('flex h-full min-h-0 flex-col', className)}>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {msgs.length === 0 && (
          <div className="flex flex-col items-center py-8 text-center">
            <span className="relative grid h-14 w-14 place-items-center rounded-full bg-slate-900">
              <Bot className="h-6 w-6 text-purple-300" />
              <span className="absolute -right-1 -top-1 h-3 w-3 animate-pulseDot rounded-full bg-emerald-400 ring-2 ring-ink" />
            </span>
            <p className="mt-4 text-sm font-semibold text-slate-50">Your trading coach</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">I read your journal, live global markets and your rules. Ask about today's market, setups, your performance, sizing or your mindset.</p>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cn('flex animate-fadeUp gap-3', m.role === 'user' && 'flex-row-reverse')}>
            {m.role === 'user'
              ? <Avatar name={user?.full_name} size={28} gradient="from-emerald-500 to-blue-600" />
              : <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-purple-500/30 bg-purple-500/15"><Sparkles className="h-3.5 w-3.5 text-purple-300" /></span>}
            <div className={cn('max-w-[85%] rounded-2xl px-4 py-3', m.role === 'user' ? 'rounded-tr-sm bg-primary text-[13px] text-primary-fg' : 'rounded-tl-sm border border-slate-800 bg-slate-900/70')}>
              {m.role === 'user' ? m.content : <Markdown text={m.content} />}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex gap-3">
            <span className="grid h-7 w-7 place-items-center rounded-full border border-purple-500/30 bg-purple-500/15"><Sparkles className="h-3.5 w-3.5 animate-pulse text-purple-300" /></span>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-slate-800 bg-slate-900/70 px-4 py-3">
              {[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-purple-300" style={{ animationDelay: `${d * 120}ms` }} />)}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="border-t border-slate-800/80 p-3">
        <div data-tour="coach-suggestions" className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} disabled={busy} className="shrink-0 rounded-full border border-slate-700/80 bg-slate-900/60 px-3 py-1 text-2xs text-slate-300 transition hover:border-purple-500/50 hover:text-slate-50">{s}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2">
          {!compact && msgs.length > 0 && <Button type="button" size="icon" variant="ghost" onClick={() => setMsgs([])} title="Clear conversation"><Trash2 className="h-3.5 w-3.5" /></Button>}
          <textarea data-tour="coach-input" value={input} onChange={(e) => setInput(e.target.value)} rows={1}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Ask your coach… (Enter to send)" className="input max-h-32 min-h-[38px] flex-1 resize-none py-2" />
          <Button data-tour="coach-send" type="submit" variant="primary" size="icon" className="h-[38px] w-[38px]" disabled={!input.trim() || busy} aria-label="Send"><Send className="h-4 w-4" /></Button>
        </form>
      </div>
    </div>
  );
}

export { User };
