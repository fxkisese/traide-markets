import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { ExternalLink, Bookmark, Clock, Tag } from 'lucide-react';
import IntegrationGate from '../IntegrationGate';

export default function ResearchSection() {
  const [selectedTopic, setSelectedTopic] = useState('all');

  const { data: sources = [], isLoading, error } = useQuery({
    queryKey: ['research-sources', selectedTopic],
    queryFn: async () => {
      const res = await InvokeLLM({
        prompt: `You are a trading education curator. Find 6 high-quality educational resources on ${selectedTopic === 'all' ? 'general trading education' : selectedTopic}.

For each resource provide:
- title
- summary (2-3 sentences)
- url (realistic educational site)
- topic (category)
- difficulty (beginner/intermediate/advanced)
- key_takeaways (array of 3 main points)

Focus on reputable sources: Investopedia, Babypips, TradingView education, broker education centers, etc.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            resources: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  summary: { type: 'string' },
                  url: { type: 'string' },
                  topic: { type: 'string' },
                  difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
                  key_takeaways: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        }
      });
      return res.resources || [];
    },
    staleTime: 30 * 60 * 1000,
  });

  const TOPICS = [
    { id: 'all', label: 'All Topics' },
    { id: 'risk_management', label: 'Risk Management' },
    { id: 'technical_analysis', label: 'Technical Analysis' },
    { id: 'fundamental_analysis', label: 'Fundamentals' },
    { id: 'trading_psychology', label: 'Psychology' },
    { id: 'market_structure', label: 'Market Structure' },
  ];

  return (
    <IntegrationGate error={error}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          {TOPICS.map(t => (
            <button key={t.id} onClick={() => setSelectedTopic(t.id)}
              className={`px-3 py-1.5 text-[10px] border rounded-sm transition-all ${
                selectedTopic === t.id
                  ? 'border-blue-500/60 bg-blue-500/10 text-blue-400'
                  : 'border-slate-800 text-slate-500 hover:border-slate-700'
              }`}>
              {t.label}
            </button>
          ))}
        </div>
        {isLoading ? (
          <div className="text-center py-12 text-xs text-slate-700">Loading educational resources...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sources.map((source, i) => (
              <div key={i} className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm group hover:border-slate-700 transition-all">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold text-white mb-1">{source.title}</h3>
                    <p className="text-[10px] text-slate-600 leading-relaxed">{source.summary}</p>
                  </div>
                  <Bookmark className="w-3.5 h-3.5 text-slate-700 hover:text-blue-400 cursor-pointer flex-shrink-0 ml-2" />
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`text-[8px] px-2 py-1 border rounded-sm ${
                    source.difficulty === 'beginner' ? 'border-emerald-800/40 bg-emerald-950/30 text-emerald-400' :
                    source.difficulty === 'intermediate' ? 'border-amber-800/40 bg-amber-950/30 text-amber-400' :
                    'border-rose-800/40 bg-rose-950/30 text-rose-400'
                  }`}>
                    {source.difficulty}
                  </span>
                  <span className="text-[9px] text-slate-700 flex items-center gap-1">
                    <Tag className="w-3 h-3" /> {source.topic}
                  </span>
                </div>
                {source.key_takeaways && (
                  <div className="mb-3">
                    <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Key Takeaways</div>
                    <ul className="space-y-1">
                      {source.key_takeaways.slice(0, 3).map((takeaway, j) => (
                        <li key={j} className="text-[9px] text-slate-500 flex items-start gap-2">
                          <span className="text-blue-400 flex-shrink-0">•</span>
                          <span>{takeaway}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <a href={source.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-[10px] text-blue-400 hover:text-blue-300 transition-colors">
                  <ExternalLink className="w-3 h-3" />
                  Read Full Article
                </a>
                <div className="mt-3 pt-3 border-t border-slate-800/60 flex items-center gap-2 text-[8px] text-slate-700">
                  <Clock className="w-3 h-3" />
                  Updated: {new Date().toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </IntegrationGate>
  );
}