import React from 'react';
import { entities } from '@/api/entities';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookOpen, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../../utils';

export default function KeywordLinker({ text, tradeId }) {
  const { data: notes = [] } = useQuery({
    queryKey: ['notes'],
    queryFn: () => entities.Note.list('-created_date'),
    initialData: []
  });

  const { data: linkedNotes, isLoading } = useQuery({
    queryKey: ['linked-notes', text, notes.length],
    queryFn: async () => {
      if (!text || text.length < 20) return [];

      const result = await InvokeLLM({
        prompt: `Analyze this trade note and identify which knowledge base materials are most relevant:

TRADE NOTE:
${text}

AVAILABLE KNOWLEDGE BASE:
${notes.map(n => `ID: ${n.id}, Title: ${n.title}, Tags: ${n.tags?.join(', ')}, Keywords: ${n.keywords?.join(', ')}`).join('\n')}

Return the top 3-5 most relevant notes with relevance scores.`,
        response_json_schema: {
          type: "object",
          properties: {
            linked_notes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  note_id: { type: "string" },
                  relevance_score: { type: "number" },
                  matching_concepts: { type: "array", items: { type: "string" } },
                  why_relevant: { type: "string" }
                }
              }
            }
          }
        }
      });

      // Update reference counts
      for (const link of result.linked_notes) {
        const note = notes.find(n => n.id === link.note_id);
        if (note) {
          const currentLinked = note.linked_trades || [];
          if (!currentLinked.includes(tradeId)) {
            await entities.Note.update(note.id, {
              reference_count: (note.reference_count || 0) + 1,
              linked_trades: [...currentLinked, tradeId]
            });
          }
        }
      }

      return result.linked_notes.map(link => ({
        ...link,
        note: notes.find(n => n.id === link.note_id)
      })).filter(l => l.note);
    },
    enabled: !!text && text.length >= 20 && notes.length > 0,
    staleTime: 5 * 60 * 1000
  });

  if (!text || isLoading || !linkedNotes || linkedNotes.length === 0) {
    return null;
  }

  return (
    <Card className="bg-gradient-to-br from-purple-900/20 to-slate-900 border-purple-800/50">
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2 text-white">
          <BookOpen className="w-4 h-4 text-purple-400" />
          Related Study Notes
          <Badge className="bg-purple-500/20 text-purple-400 text-xs ml-auto">
            {linkedNotes.length} found
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {linkedNotes.map((link, idx) => (
          <div key={idx} className="p-3 bg-purple-500/5 rounded-lg border border-purple-500/20 hover:bg-purple-500/10 transition-colors">
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-sm font-bold text-purple-400">{link.note.title}</h4>
                  <Badge className="bg-purple-500/20 text-purple-400 text-xs">
                    {(link.relevance_score * 100).toFixed(0)}% match
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 mb-2">{link.why_relevant}</p>
                <div className="flex flex-wrap gap-1">
                  {link.matching_concepts.map((concept, i) => (
                    <Badge key={i} variant="outline" className="text-xs">
                      {concept}
                    </Badge>
                  ))}
                </div>
              </div>
              <Link to={createPageUrl('KnowledgeBase')} className="ml-2">
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <ExternalLink className="w-3 h-3" />
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}