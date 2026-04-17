import React, { useState } from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Zap, Send, Brain, Sparkles, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';

export default function GrokAssistant({ symbol, recentPosts = [], recentTrades = [] }) {
  const [query, setQuery] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [conversation, setConversation] = useState([]);

  const getGrokResponse = async (userQuery) => {
    setIsAsking(true);
    
    try {
      const contextPosts = recentPosts
        .filter(p => !symbol || p.content?.toLowerCase().includes(symbol.toLowerCase()))
        .slice(0, 5);
      
      const contextTrades = recentTrades
        .filter(t => !symbol || t.symbol === symbol)
        .slice(0, 10);

      const response = await InvokeLLM({
        prompt: `You are Grok, the witty and sarcastic AI assistant from X. You're analyzing trading activity and market discussions.

**Context:**
${symbol ? `Current Symbol: ${symbol}` : 'General Market Discussion'}

**Recent Community Posts:**
${contextPosts.map(p => `- ${p.content}`).join('\n') || 'No recent posts'}

**Recent Trades:**
${contextTrades.map(t => `- ${t.symbol}: ${t.direction} ${t.status} | P&L: $${t.pnl || 0} | Entry: $${t.entry_price}`).join('\n') || 'No recent trades'}

**User Question:** ${userQuery}

Respond in Grok's signature style:
- Be witty, sarcastic, but helpful
- Use emojis sparingly but effectively
- Provide actual trading insights mixed with humor
- Reference the data when relevant
- Keep it concise (2-3 paragraphs max)
- End with a cheeky remark or prediction

Remember: You're Grok. Be entertaining but informative.`,
        add_context_from_internet: true
      });

      return response;
    } finally {
      setIsAsking(false);
    }
  };

  const handleAsk = async () => {
    if (!query.trim()) return;

    const userMessage = { role: 'user', content: query };
    setConversation(prev => [...prev, userMessage]);
    setQuery('');

    const response = await getGrokResponse(query);
    const aiMessage = { role: 'assistant', content: response };
    setConversation(prev => [...prev, aiMessage]);
  };

  // Auto-generate insights on symbol
  const { data: autoInsight, isLoading: insightLoading } = useQuery({
    queryKey: ['grok-insight', symbol],
    queryFn: async () => {
      if (!symbol) return null;
      
      const contextTrades = recentTrades.filter(t => t.symbol === symbol).slice(0, 10);
      const winRate = contextTrades.length > 0
        ? (contextTrades.filter(t => t.win).length / contextTrades.length * 100).toFixed(0)
        : 0;

      const response = await InvokeLLM({
        prompt: `You are Grok. Give a quick, witty analysis of ${symbol} based on this trading data:

**Recent Performance:**
- Total Trades: ${contextTrades.length}
- Win Rate: ${winRate}%
- Total P&L: $${contextTrades.reduce((sum, t) => sum + (t.pnl || 0), 0).toFixed(2)}

**Trade Direction Split:**
- Long: ${contextTrades.filter(t => t.direction === 'Long').length}
- Short: ${contextTrades.filter(t => t.direction === 'Short').length}

Give a 2-3 sentence roast or praise of this trading performance. Be brutally honest but funny. Use current market context from the internet.`,
        add_context_from_internet: true
      });

      return response;
    },
    enabled: !!symbol && recentTrades.length > 0,
    staleTime: 1000 * 60 * 5
  });

  return (
    <Card className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-2 border-purple-500/30 shadow-2xl">
      <CardHeader className="border-b border-purple-500/20 bg-gradient-to-r from-purple-500/10 to-blue-500/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center animate-pulse">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg text-white flex items-center gap-2">
                Grok
                <Badge className="bg-purple-500/20 text-purple-300 text-xs border-0">AI</Badge>
              </CardTitle>
              <p className="text-xs text-slate-400">Witty Market Analysis</p>
            </div>
          </div>
          <Sparkles className="w-5 h-5 text-purple-400 animate-pulse" />
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-4">
        {/* Auto Insight */}
        {symbol && (
          <div className="p-4 bg-gradient-to-r from-purple-500/10 to-blue-500/10 rounded-lg border border-purple-500/20">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-purple-400" />
              <span className="text-xs font-bold text-purple-400 uppercase">Auto-Analysis: {symbol}</span>
            </div>
            {insightLoading ? (
              <div className="flex items-center gap-2 text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Analyzing...</span>
              </div>
            ) : autoInsight ? (
              <p className="text-sm text-white/90 leading-relaxed italic">{autoInsight}</p>
            ) : null}
          </div>
        )}

        {/* Conversation */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          <AnimatePresence>
            {conversation.map((msg, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-purple-600 text-white rounded-br-sm'
                    : 'bg-slate-800 text-slate-100 border border-purple-500/20 rounded-bl-sm'
                }`}>
                  {msg.role === 'assistant' ? (
                    <ReactMarkdown className="text-sm prose prose-sm prose-invert max-w-none">
                      {msg.content}
                    </ReactMarkdown>
                  ) : (
                    <p className="text-sm">{msg.content}</p>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isAsking && (
            <div className="flex justify-start">
              <div className="bg-slate-800 rounded-2xl px-4 py-3 border border-purple-500/20">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                  <span className="text-sm text-slate-400">Grok is thinking...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="flex gap-2">
          <Input
            placeholder="Ask Grok anything about the market..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && !isAsking && handleAsk()}
            className="bg-slate-800 border-purple-500/30 text-white placeholder:text-slate-500"
          />
          <Button
            onClick={handleAsk}
            disabled={!query.trim() || isAsking}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
          >
            {isAsking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>

        {/* Suggested Questions */}
        {conversation.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {[
              symbol ? `What's the deal with ${symbol}?` : "What's hot today?",
              "Am I trading like a pro or a noob?",
              "Give me a prediction"
            ].map((q, i) => (
              <button
                key={i}
                onClick={() => {
                  setQuery(q);
                  setTimeout(() => handleAsk(), 100);
                }}
                className="text-xs px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-purple-400 rounded-full border border-purple-500/20 transition-all"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}