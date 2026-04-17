import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Edit, CheckCircle, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function AlertManager({ user }) {
  const [showForm, setShowForm] = useState(false);
  const [editingAlert, setEditingAlert] = useState(null);
  const [formData, setFormData] = useState({
    alert_type: 'ai_prediction',
    symbol: '',
    condition: 'bullish',
    threshold: 80,
    confidence_min: 80,
    notification_type: 'in_app'
  });

  const queryClient = useQueryClient();

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts', user?.email],
    queryFn: () => entities.Alert.filter({ user_email: user.email }),
    enabled: !!user?.email,
    initialData: []
  });

  const createMutation = useMutation({
    mutationFn: (data) => entities.Alert.create({ ...data, user_email: user.email }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      setShowForm(false);
      setFormData({
        alert_type: 'ai_prediction',
        symbol: '',
        condition: 'bullish',
        threshold: 80,
        confidence_min: 80,
        notification_type: 'in_app'
      });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => entities.Alert.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      setEditingAlert(null);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Alert.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingAlert) {
      updateMutation.mutate({ id: editingAlert.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEdit = (alert) => {
    setEditingAlert(alert);
    setFormData({
      alert_type: alert.alert_type,
      symbol: alert.symbol || '',
      condition: alert.condition,
      threshold: alert.threshold || 80,
      confidence_min: alert.confidence_min || 80,
      notification_type: alert.notification_type
    });
    setShowForm(true);
  };

  const toggleActive = (alert) => {
    updateMutation.mutate({
      id: alert.id,
      data: { ...alert, is_active: !alert.is_active }
    });
  };

  const getAlertTypeLabel = (type) => {
    const labels = {
      ai_prediction: 'AI Prediction',
      price_change: 'Price Change',
      vix_level: 'VIX Level',
      sentiment_shift: 'Sentiment Shift'
    };
    return labels[type] || type;
  };

  const getConditionLabel = (condition) => {
    const labels = {
      above: 'Above',
      below: 'Below',
      equals: 'Equals',
      bullish: 'Bullish',
      bearish: 'Bearish'
    };
    return labels[condition] || condition;
  };

  return (
    <Card className="bg-black border-amber-500/20">
      <CardHeader className="border-b border-amber-500/20">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base text-amber-400 font-mono uppercase">Smart Alerts</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowForm(!showForm)}
            className="text-amber-400 hover:bg-amber-500/10"
          >
            {showForm ? <XCircle className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-3">
        <AnimatePresence>
          {showForm && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleSubmit}
              className="space-y-3 overflow-hidden"
            >
              <div className="p-3 bg-slate-950/50 rounded-lg border border-amber-500/20">
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-amber-400 font-mono mb-1 block">Alert Type</label>
                    <select
                      value={formData.alert_type}
                      onChange={(e) => setFormData({ ...formData, alert_type: e.target.value })}
                      className="w-full bg-black border border-amber-500/30 rounded px-3 py-2 text-sm text-white font-mono"
                    >
                      <option value="ai_prediction">AI Prediction</option>
                      <option value="price_change">Price Change</option>
                      <option value="vix_level">VIX Level</option>
                      <option value="sentiment_shift">Sentiment Shift</option>
                    </select>
                  </div>

                  {(formData.alert_type === 'ai_prediction' || formData.alert_type === 'price_change') && (
                    <div>
                      <label className="text-xs text-amber-400 font-mono mb-1 block">Symbol</label>
                      <Input
                        value={formData.symbol}
                        onChange={(e) => setFormData({ ...formData, symbol: e.target.value.toUpperCase() })}
                        placeholder="AAPL, EURUSD, BTC..."
                        className="bg-black border-amber-500/30 text-white font-mono"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs text-amber-400 font-mono mb-1 block">Condition</label>
                    <select
                      value={formData.condition}
                      onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                      className="w-full bg-black border border-amber-500/30 rounded px-3 py-2 text-sm text-white font-mono"
                    >
                      {formData.alert_type === 'ai_prediction' ? (
                        <>
                          <option value="bullish">Bullish</option>
                          <option value="bearish">Bearish</option>
                        </>
                      ) : (
                        <>
                          <option value="above">Above</option>
                          <option value="below">Below</option>
                        </>
                      )}
                    </select>
                  </div>

                  {formData.alert_type !== 'ai_prediction' && (
                    <div>
                      <label className="text-xs text-amber-400 font-mono mb-1 block">
                        Threshold {formData.alert_type === 'price_change' && '(%)'}
                      </label>
                      <Input
                        type="number"
                        value={formData.threshold}
                        onChange={(e) => setFormData({ ...formData, threshold: parseFloat(e.target.value) })}
                        className="bg-black border-amber-500/30 text-white font-mono"
                      />
                    </div>
                  )}

                  {formData.alert_type === 'ai_prediction' && (
                    <div>
                      <label className="text-xs text-amber-400 font-mono mb-1 block">Min Confidence (%)</label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={formData.confidence_min}
                        onChange={(e) => setFormData({ ...formData, confidence_min: parseFloat(e.target.value) })}
                        className="bg-black border-amber-500/30 text-white font-mono"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs text-amber-400 font-mono mb-1 block">Notification Type</label>
                    <select
                      value={formData.notification_type}
                      onChange={(e) => setFormData({ ...formData, notification_type: e.target.value })}
                      className="w-full bg-black border border-amber-500/30 rounded px-3 py-2 text-sm text-white font-mono"
                    >
                      <option value="in_app">In-App</option>
                      <option value="push">Push (Coming Soon)</option>
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1 bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border border-amber-500/50">
                      {editingAlert ? 'Update' : 'Create'} Alert
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setShowForm(false);
                        setEditingAlert(null);
                      }}
                      className="text-slate-400"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {alerts.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs font-mono">
            No alerts configured
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map((alert) => (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`p-3 rounded-lg border-2 transition-all ${
                  alert.is_active
                    ? 'bg-slate-950/50 border-amber-500/30'
                    : 'bg-slate-950/20 border-slate-700/30 opacity-50'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="text-xs font-mono bg-amber-500/20 text-amber-400 border-amber-500/50">
                        {getAlertTypeLabel(alert.alert_type)}
                      </Badge>
                      {alert.symbol && (
                        <span className="text-sm font-bold text-white font-mono">{alert.symbol}</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      {alert.alert_type === 'ai_prediction' ? (
                        <>AI {getConditionLabel(alert.condition)} prediction ≥{alert.confidence_min}% confidence</>
                      ) : (
                        <>{getConditionLabel(alert.condition)} {alert.threshold}{alert.alert_type === 'price_change' && '%'}</>
                      )}
                    </div>
                    {alert.last_triggered && (
                      <div className="text-xs text-emerald-400 font-mono mt-1">
                        Last triggered: {new Date(alert.last_triggered).toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleActive(alert)}
                      className={alert.is_active ? 'text-emerald-400' : 'text-slate-500'}
                    >
                      {alert.is_active ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(alert)}
                      className="text-blue-400"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(alert.id)}
                      className="text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}