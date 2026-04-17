import React, { useState, useEffect, useRef } from 'react';
import { InvokeLLM } from '@/api/llm';
import { UploadFile } from '@/api/upload';
import { Send, Loader2, Upload, X, Mic, MicOff } from 'lucide-react';
import MessageBubble from './MessageBubble';
import SmartPrompts from './SmartPrompts';

export default function CoachChatPanel({ conversationId, trades, emotionLogs, contextString }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      const uploaded = await Promise.all(files.map(async f => {
        const r = await UploadFile({ file: f });
        return { name: f.name, url: r.file_url };
      }));
      setUploadingFiles(p => [...p, ...uploaded]);
    } catch (err) {
      console.error('[CoachChat] File upload failed:', err);
    }
  };

  const handleSend = async (overrideText) => {
    const text = overrideText || input;
    if (!text.trim() && !uploadingFiles.length) return;

    const fullText = contextString && messages.length === 0
      ? text + contextString
      : text;

    const userMsg = { role: 'user', content: fullText };
    if (uploadingFiles.length) userMsg.file_urls = uploadingFiles.map(f => f.url);

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setUploadingFiles([]);
    setIsLoading(true);

    try {
      // Build context from trading data for the AI
      let aiContext = 'You are an expert AI trading coach. Analyze the trader\'s data and provide actionable, personalized advice.\n\n';
      if (trades?.length > 0) {
        const closedTrades = trades.filter(t => t.status === 'closed');
        const winRate = closedTrades.length > 0
          ? (closedTrades.filter(t => (t.pnl ?? 0) > 0).length / closedTrades.length * 100).toFixed(1)
          : 0;
        const totalPnl = closedTrades.reduce((s, t) => s + (t.pnl ?? 0), 0);
        aiContext += `Trader stats: ${closedTrades.length} closed trades, ${winRate}% win rate, $${totalPnl.toFixed(2)} total P&L.\n`;
      }
      if (emotionLogs?.length > 0) {
        const recentEmotions = emotionLogs.slice(0, 5).map(e => e.emotion).join(', ');
        aiContext += `Recent emotions: ${recentEmotions}\n`;
      }

      const response = await InvokeLLM({
        instructions: aiContext,
        prompt: fullText,
      });

      const assistantMsg = {
        role: 'assistant',
        content: typeof response === 'string' ? response : JSON.stringify(response),
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      console.error('[CoachChat] AI response failed:', err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '⚠️ Coach AI is currently unavailable. Please try again later.',
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSpeech = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      alert('Speech recognition not supported in this browser.');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setInput(p => p ? p + ' ' + transcript : transcript);
    };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  if (!conversationId) return (
    <div className="flex-1 flex items-center justify-center text-[10px] text-slate-700">
      Select or create a session
    </div>
  );

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#0a0f18]">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 [scrollbar-width:thin] [scrollbar-color:#1e293b_transparent]">
        {messages.length === 0 ? (
          <SmartPrompts trades={trades} emotionLogs={emotionLogs} onSelect={(p) => handleSend(p)} />
        ) : (
          <>
            {messages.map((m, i) => <MessageBubble key={i} message={m} />)}
            {isLoading && (
              <div className="flex items-center gap-2 text-slate-600 pl-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="text-[10px]">Coach is analyzing…</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-800/60 p-3 bg-[#080c12]">
        {uploadingFiles.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {uploadingFiles.map((f, i) => (
              <div key={i} className="flex items-center gap-1.5 px-2 py-1 bg-slate-800 rounded-sm text-[9px] text-slate-300">
                {f.name}
                <button onClick={() => setUploadingFiles(p => p.filter((_, j) => j !== i))}>
                  <X className="w-2.5 h-2.5 text-slate-600" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-1.5 items-center">
          <input type="file" multiple onChange={handleFileUpload} className="hidden" id="coach-file-upload" accept="image/*,.pdf" />
          <label htmlFor="coach-file-upload"
            className="w-7 h-7 flex items-center justify-center border border-slate-800 rounded-sm text-slate-700 hover:text-slate-400 hover:border-slate-700 cursor-pointer transition-colors flex-shrink-0">
            <Upload className="w-3 h-3" />
          </label>
          <button onClick={toggleSpeech}
            className={`w-7 h-7 flex items-center justify-center border rounded-sm transition-colors flex-shrink-0 ${
              isListening ? 'border-rose-700/60 text-rose-400 bg-rose-950/20' : 'border-slate-800 text-slate-700 hover:text-slate-400 hover:border-slate-700'
            }`}>
            {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
          </button>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder={isListening ? 'Listening…' : 'Ask your coach anything…'}
            disabled={isLoading}
            className="flex-1 bg-slate-800/60 border border-slate-800 rounded-sm px-3 py-1.5 text-[11px] text-white placeholder-slate-700 focus:outline-none focus:border-slate-700 disabled:opacity-50"
          />
          <button onClick={() => handleSend()} disabled={isLoading || (!input.trim() && !uploadingFiles.length)}
            className="w-7 h-7 flex items-center justify-center bg-blue-600 hover:bg-blue-500 rounded-sm disabled:opacity-40 transition-colors flex-shrink-0">
            <Send className="w-3 h-3 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}