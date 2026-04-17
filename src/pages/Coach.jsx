import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { useQuery } from '@tanstack/react-query';
import SessionSidebar from '../components/coach/SessionSidebar';
import CoachChatPanel from '../components/coach/CoachChatPanel';
import LiveCoachTools from '../components/coach/LiveCoachTools';
import { buildCoachContext } from '../components/coach/CoachDataContext';

export default function CoachPage() {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const { user: currentUser } = useAuth();
  const [showTools, setShowTools] = useState(true);

  // base44.agents API is not available — conversations are managed locally
  const loadConversations = async () => {
    // TODO: implement with Supabase table if conversation persistence is needed
    setLoading(false);
  };

  const createNewConversation = async () => {
    const newConvo = {
      id: crypto.randomUUID(),
      metadata: {
        name: `Session ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        created_at: new Date().toISOString(),
        reviewed: false,
      }
    };
    setConversations(p => [newConvo, ...p]);
    setSelectedId(newConvo.id);
  };

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser.id }),
    enabled: !!currentUser, initialData: []
  });

  const { data: emotionLogs = [] } = useQuery({
    queryKey: ['emotionLogs', currentUser?.email],
    queryFn: () => entities.EmotionLog.filter({ user_id: currentUser.id }, '-created_at', 100),
    enabled: !!currentUser, initialData: []
  });

  const { data: allTrades = [] } = useQuery({
    queryKey: ['trades', currentUser?.email, accounts.map(a => a.id).join(',')],
    queryFn: async () => {
      const t = await entities.Trade.list('-created_at');
      return t.filter(tr => accounts.some(a => a.id === tr.account_id));
    },
    enabled: !!currentUser && accounts.length > 0, initialData: []
  });

  const contextString = buildCoachContext({ trades: allTrades, emotionLogs, accounts });

  const handlePromptFromTools = async (prompt) => {
    if (!selectedId) {
      await createNewConversation();
    }
    // TODO: wire up to real LLM conversation
    console.log('[Coach] Prompt submitted:', prompt);
  };

  return (
    <div style={{ height: 'calc(100vh - 4rem)' }} className="flex overflow-hidden -mx-6 -mt-4 border-t border-slate-800/60">
      {/* Left sidebar */}
      <SessionSidebar
        conversations={conversations}
        selected={selectedId}
        onSelect={setSelectedId}
        onCreate={createNewConversation}
        loading={loading}
      />

      {/* Center chat */}
      <CoachChatPanel
        conversationId={selectedId}
        trades={allTrades}
        emotionLogs={emotionLogs}
        contextString={contextString}
      />

      {/* Right tools panel */}
      <LiveCoachTools
        trades={allTrades}
        emotionLogs={emotionLogs}
        onSendPrompt={handlePromptFromTools}
      />
    </div>
  );
}