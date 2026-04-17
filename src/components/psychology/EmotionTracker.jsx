import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  TrendingUp, 
  Brain,
  Activity
} from 'lucide-react';
import { format } from 'date-fns';

export default function EmotionTracker() {
  const [showModal, setShowModal] = useState(false);
  const queryClient = useQueryClient();

  const { data: emotionLogs = [] } = useQuery({
    queryKey: ['emotionLogs'],
    queryFn: () => entities.EmotionLog.list('-date'),
    initialData: []
  });

  const { data: trades = [] } = useQuery({
    queryKey: ['trades'],
    queryFn: () => entities.Trade.list('-entry_date'),
    initialData: []
  });

  const createLogMutation = useMutation({
    mutationFn: (data) => entities.EmotionLog.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emotionLogs'] });
      setShowModal(false);
    }
  });

  const emotionStats = emotionLogs.reduce((acc, log) => {
    acc[log.pre_trade_emotion] = (acc[log.pre_trade_emotion] || 0) + 1;
    return acc;
  }, {});

  const mostCommonEmotion = Object.keys(emotionStats).sort((a, b) => 
    emotionStats[b] - emotionStats[a]
  )[0];

  const avgIntensity = emotionLogs.length > 0
    ? emotionLogs.reduce((sum, log) => sum + log.intensity, 0) / emotionLogs.length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Emotion Tracking</h2>
          <p className="text-slate-400 text-sm">Monitor your emotional state during trading</p>
        </div>
        <Button onClick={() => setShowModal(true)} className="bg-gradient-to-r from-purple-600 to-pink-600">
          <Plus className="w-4 h-4 mr-2" />
          Log Emotion
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-400 text-sm">Total Logs</span>
              <Brain className="w-5 h-5 text-purple-400" />
            </div>
            <div className="text-3xl font-bold text-white">{emotionLogs.length}</div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-400 text-sm">Most Common</span>
              <Activity className="w-5 h-5 text-blue-400" />
            </div>
            <div className="text-2xl font-bold text-white capitalize">
              {mostCommonEmotion || 'N/A'}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-400 text-sm">Avg Intensity</span>
              <TrendingUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-white">{avgIntensity.toFixed(1)}/10</div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Logs */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white">Recent Emotion Logs</CardTitle>
        </CardHeader>
        <CardContent>
          {emotionLogs.length === 0 ? (
            <div className="text-center py-12">
              <Brain className="w-16 h-16 text-slate-700 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-300 mb-2">No logs yet</h3>
              <p className="text-slate-500 mb-4">Start tracking your emotions to identify patterns</p>
              <Button onClick={() => setShowModal(true)}>Create First Log</Button>
            </div>
          ) : (
            <div className="space-y-3">
              {emotionLogs.slice(0, 10).map((log) => (
                <EmotionLogItem key={log.id} log={log} trades={trades} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showModal && (
        <EmotionLogModal 
          onClose={() => setShowModal(false)} 
          onSave={(data) => createLogMutation.mutate(data)}
          trades={trades}
        />
      )}
    </div>
  );
}

function EmotionLogItem({ log, trades }) {
  const associatedTrade = trades.find(t => t.id === log.trade_id);
  
  const emotionColors = {
    calm: 'bg-blue-500/10 text-blue-400',
    confident: 'bg-emerald-500/10 text-emerald-400',
    anxious: 'bg-yellow-500/10 text-yellow-400',
    fearful: 'bg-red-500/10 text-red-400',
    excited: 'bg-purple-500/10 text-purple-400',
    frustrated: 'bg-orange-500/10 text-orange-400',
    neutral: 'bg-slate-500/10 text-slate-400',
    relieved: 'bg-cyan-500/10 text-cyan-400',
    disappointed: 'bg-rose-500/10 text-rose-400'
  };

  return (
    <div className="flex items-center justify-between p-4 bg-slate-800/50 rounded-lg hover:bg-slate-800 transition-colors">
      <div className="flex items-center gap-4 flex-1">
        <div className="text-center">
          <div className="text-xs text-slate-500 mb-1">Intensity</div>
          <div className={`text-lg font-bold ${
            log.intensity >= 7 ? 'text-red-400' : 
            log.intensity >= 4 ? 'text-yellow-400' : 
            'text-emerald-400'
          }`}>
            {log.intensity}
          </div>
        </div>
        
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <Badge className={emotionColors[log.pre_trade_emotion] || emotionColors.neutral}>
              Pre: {log.pre_trade_emotion}
            </Badge>
            {log.during_trade_emotion && (
              <Badge className={emotionColors[log.during_trade_emotion] || emotionColors.neutral}>
                During: {log.during_trade_emotion}
              </Badge>
            )}
            {log.post_trade_emotion && (
              <Badge className={emotionColors[log.post_trade_emotion] || emotionColors.neutral}>
                Post: {log.post_trade_emotion}
              </Badge>
            )}
          </div>
          
          {log.notes && (
            <p className="text-sm text-slate-400 line-clamp-1">{log.notes}</p>
          )}
          
          {associatedTrade && (
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-500">Trade:</span>
              <span className="text-xs text-slate-400">{associatedTrade.symbol}</span>
              <span className={`text-xs font-medium ${associatedTrade.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {associatedTrade.pnl >= 0 ? '+' : ''}{associatedTrade.pnl.toFixed(2)}
              </span>
            </div>
          )}
        </div>
        
        <div className="text-right">
          <div className="text-xs text-slate-500">{format(new Date(log.date), 'MMM d, yyyy')}</div>
          <div className="text-xs text-slate-600">{format(new Date(log.date), 'h:mm a')}</div>
        </div>
      </div>
    </div>
  );
}

function EmotionLogModal({ onClose, onSave, trades }) {
  const [formData, setFormData] = useState({
    pre_trade_emotion: 'calm',
    during_trade_emotion: '',
    post_trade_emotion: '',
    intensity: 5,
    trade_id: '',
    notes: '',
    triggers: '',
    physical_symptoms: ''
  });

  const emotions = ['calm', 'confident', 'anxious', 'fearful', 'excited', 'frustrated', 'neutral'];
  const postEmotions = [...emotions, 'relieved', 'disappointed'];

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const data = {
      date: new Date().toISOString(),
      pre_trade_emotion: formData.pre_trade_emotion,
      intensity: parseInt(formData.intensity),
      notes: formData.notes
    };

    if (formData.during_trade_emotion) data.during_trade_emotion = formData.during_trade_emotion;
    if (formData.post_trade_emotion) data.post_trade_emotion = formData.post_trade_emotion;
    if (formData.trade_id) data.trade_id = formData.trade_id;
    if (formData.triggers) {
      data.triggers = formData.triggers.split(',').map(t => t.trim()).filter(t => t);
    }
    if (formData.physical_symptoms) {
      data.physical_symptoms = formData.physical_symptoms.split(',').map(s => s.trim()).filter(s => s);
    }

    onSave(data);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <Card className="bg-slate-900 border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <CardTitle className="text-white">Log Emotional State</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Pre-Trade Emotion */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Pre-Trade Emotion *
              </label>
              <div className="grid grid-cols-4 gap-2">
                {emotions.map(emotion => (
                  <button
                    key={emotion}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, pre_trade_emotion: emotion }))}
                    className={`p-3 rounded-lg border-2 transition-all capitalize ${
                      formData.pre_trade_emotion === emotion
                        ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                        : 'border-slate-700 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {emotion}
                  </button>
                ))}
              </div>
            </div>

            {/* Intensity */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Intensity (1-10) *
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={formData.intensity}
                  onChange={(e) => setFormData(prev => ({ ...prev, intensity: e.target.value }))}
                  className="flex-1"
                />
                <div className={`text-2xl font-bold w-12 text-center ${
                  formData.intensity >= 7 ? 'text-red-400' : 
                  formData.intensity >= 4 ? 'text-yellow-400' : 
                  'text-emerald-400'
                }`}>
                  {formData.intensity}
                </div>
              </div>
            </div>

            {/* During Trade (Optional) */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                During Trade Emotion (Optional)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {emotions.map(emotion => (
                  <button
                    key={emotion}
                    type="button"
                    onClick={() => setFormData(prev => ({ 
                      ...prev, 
                      during_trade_emotion: prev.during_trade_emotion === emotion ? '' : emotion 
                    }))}
                    className={`p-2 rounded-lg border transition-all capitalize text-sm ${
                      formData.during_trade_emotion === emotion
                        ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                        : 'border-slate-700 text-slate-500 hover:border-slate-600'
                    }`}
                  >
                    {emotion}
                  </button>
                ))}
              </div>
            </div>

            {/* Post Trade (Optional) */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Post-Trade Emotion (Optional)
              </label>
              <div className="grid grid-cols-4 gap-2">
                {postEmotions.map(emotion => (
                  <button
                    key={emotion}
                    type="button"
                    onClick={() => setFormData(prev => ({ 
                      ...prev, 
                      post_trade_emotion: prev.post_trade_emotion === emotion ? '' : emotion 
                    }))}
                    className={`p-2 rounded-lg border transition-all capitalize text-sm ${
                      formData.post_trade_emotion === emotion
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                        : 'border-slate-700 text-slate-500 hover:border-slate-600'
                    }`}
                  >
                    {emotion}
                  </button>
                ))}
              </div>
            </div>

            {/* Associate with Trade */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Associate with Trade (Optional)
              </label>
              <select
                value={formData.trade_id}
                onChange={(e) => setFormData(prev => ({ ...prev, trade_id: e.target.value }))}
                className="w-full bg-slate-800 border-slate-700 text-white rounded-lg px-3 py-2"
              >
                <option value="">None</option>
                {trades.slice(0, 20).map(trade => (
                  <option key={trade.id} value={trade.id}>
                    {trade.symbol} - {format(new Date(trade.entry_date), 'MMM d')} ({trade.pnl >= 0 ? '+' : ''}{trade.pnl.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            {/* Notes */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="What triggered these emotions? Any insights?"
                className="w-full bg-slate-800 border-slate-700 text-white rounded-lg px-3 py-2 min-h-[80px]"
              />
            </div>

            {/* Triggers */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Triggers (comma-separated)
              </label>
              <input
                type="text"
                value={formData.triggers}
                onChange={(e) => setFormData(prev => ({ ...prev, triggers: e.target.value }))}
                placeholder="news event, losing streak, profit target..."
                className="w-full bg-slate-800 border-slate-700 text-white rounded-lg px-3 py-2"
              />
            </div>

            {/* Physical Symptoms */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Physical Symptoms (comma-separated)
              </label>
              <input
                type="text"
                value={formData.physical_symptoms}
                onChange={(e) => setFormData(prev => ({ ...prev, physical_symptoms: e.target.value }))}
                placeholder="sweating, heart racing, tense muscles..."
                className="w-full bg-slate-800 border-slate-700 text-white rounded-lg px-3 py-2"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t border-slate-800">
              <Button type="button" variant="outline" onClick={onClose} className="flex-1">
                Cancel
              </Button>
              <Button type="submit" className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600">
                Save Log
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}