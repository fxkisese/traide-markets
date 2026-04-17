import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Lightbulb, Edit2, Save, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';

export default function KeyInsights({ currentUser, onUpdate }) {
  const [editing, setEditing] = useState(false);
  const [insights, setInsights] = useState(currentUser?.trading_insights || '');

  const updateInsightsMutation = useMutation({
    mutationFn: async () => {
      await { /* TODO: use updateProfile from useAuth */ };
    },
    onSuccess: () => {
      setEditing(false);
      onUpdate?.();
    }
  });

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader className="border-b border-slate-800">
        <div className="flex items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-400" />
            Key Insights & Learnings
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => editing ? setEditing(false) : setEditing(true)}
          >
            {editing ? (
              <>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </>
            ) : (
              <>
                <Edit2 className="w-4 h-4 mr-2" />
                Edit
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {editing ? (
          <div className="space-y-4">
            <Textarea
              value={insights}
              onChange={(e) => setInsights(e.target.value)}
              placeholder="Share your key trading insights, lessons learned, and important trading rules..."
              className="bg-slate-800 border-slate-700 text-white min-h-[150px]"
            />
            <Button
              onClick={() => updateInsightsMutation.mutate()}
              disabled={updateInsightsMutation.isPending}
              className="w-full"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Insights
            </Button>
          </div>
        ) : (
          <div className="text-slate-300 whitespace-pre-wrap leading-relaxed">
            {insights || (
              <span className="text-slate-500 italic">No insights yet. Click Edit to share your trading wisdom.</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}