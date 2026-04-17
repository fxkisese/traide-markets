import React, { useState, useEffect, useRef } from 'react';
import { InvokeLLM } from '@/api/llm';
import { UploadFile } from '@/api/upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Loader2, Sparkles, Upload, X } from 'lucide-react';
import MessageBubble from './MessageBubble';

export default function ChatInterface({ conversationId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    try {
      const uploadPromises = files.map(async (file) => {
        const result = await UploadFile({ file });
        return { name: file.name, url: result.file_url };
      });

      const uploaded = await Promise.all(uploadPromises);
      setUploadingFiles(prev => [...prev, ...uploaded]);
    } catch (err) {
      console.error('[ChatInterface] File upload failed:', err);
    }
  };

  const handleSend = async () => {
    if (!input.trim() && uploadingFiles.length === 0) return;

    const userMsg = {
      role: 'user',
      content: input.trim()
    };

    if (uploadingFiles.length > 0) {
      userMsg.file_urls = uploadingFiles.map(f => f.url);
    }

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setUploadingFiles([]);
    setIsLoading(true);

    try {
      const response = await InvokeLLM({
        instructions: 'You are an expert AI trading coach. Provide personalized, actionable trading advice based on the user\'s questions.',
        prompt: input.trim(),
      });

      const assistantMsg = {
        role: 'assistant',
        content: typeof response === 'string' ? response : JSON.stringify(response),
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err) {
      console.error('[ChatInterface] AI response failed:', err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '⚠️ Coach AI is currently unavailable. Please try again later.',
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Your AI Trading Coach</h3>
            <p className="text-slate-400 max-w-md">
              Ask me anything about your trades, get performance insights, or request specific analysis
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-6 max-w-2xl">
              <button
                onClick={() => setInput("Analyze my recent trading performance")}
                className="p-3 bg-slate-800 hover:bg-slate-750 rounded-lg text-left transition-colors"
              >
                <div className="text-sm font-medium text-white">Analyze Performance</div>
                <div className="text-xs text-slate-400">Review my recent trades</div>
              </button>
              <button
                onClick={() => setInput("What are my biggest trading mistakes?")}
                className="p-3 bg-slate-800 hover:bg-slate-750 rounded-lg text-left transition-colors"
              >
                <div className="text-sm font-medium text-white">Identify Mistakes</div>
                <div className="text-xs text-slate-400">Find patterns in my losses</div>
              </button>
              <button
                onClick={() => setInput("How's my risk management?")}
                className="p-3 bg-slate-800 hover:bg-slate-750 rounded-lg text-left transition-colors"
              >
                <div className="text-sm font-medium text-white">Risk Analysis</div>
                <div className="text-xs text-slate-400">Check my risk management</div>
              </button>
              <button
                onClick={() => setInput("Give me actionable advice to improve")}
                className="p-3 bg-slate-800 hover:bg-slate-750 rounded-lg text-left transition-colors"
              >
                <div className="text-sm font-medium text-white">Get Advice</div>
                <div className="text-xs text-slate-400">Specific tips to improve</div>
              </button>
            </div>
          </div>
        ) : (
          <>
            {messages.map((message, index) => (
              <MessageBubble key={index} message={message} />
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Coach is thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-800 p-4 bg-slate-900/50">
        {uploadingFiles.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {uploadingFiles.map((file, idx) => (
              <div key={idx} className="flex items-center gap-2 px-3 py-1 bg-slate-800 rounded-lg text-sm">
                <span className="text-slate-300">{file.name}</span>
                <button
                  onClick={() => setUploadingFiles(prev => prev.filter((_, i) => i !== idx))}
                  className="text-slate-500 hover:text-slate-300"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="file"
            multiple
            onChange={handleFileUpload}
            className="hidden"
            id="chat-file-upload"
            accept="image/*,.pdf"
          />
          <label htmlFor="chat-file-upload">
            <Button type="button" variant="outline" size="icon" asChild>
              <div className="cursor-pointer">
                <Upload className="w-4 h-4" />
              </div>
            </Button>
          </label>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask your AI coach anything..."
            className="bg-slate-800 border-slate-700 text-white"
            disabled={isLoading}
          />
          <Button onClick={handleSend} disabled={isLoading || (!input.trim() && uploadingFiles.length === 0)}>
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}