import { useEffect, useRef, useState } from 'react';
import { Bell, Plus, Trash2, BellRing } from 'lucide-react';
import { Card, CardHeader, Button, Select, Input, Switch, Badge, Empty } from '../ui';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { useLivePrices } from './useLivePrice';
import { useToast } from '../ui/toast';
import { NSE_STOCKS, GLOBAL_SYMBOLS } from '../nse/nseData';
import { cn, fmtNum } from '../../lib/utils';

const SYMBOLS = [...NSE_STOCKS.map((s) => s.ticker), ...GLOBAL_SYMBOLS.map((g) => g.ticker)];

export default function AlertManager() {
  const { user } = useAuth();
  const toast = useToast();
  const { data: alerts = [] } = useEntityList('Alert');
  const { create, update, remove } = useEntityMutations('Alert', { successMsg: { create: 'Alert armed' } });
  const quotes = useLivePrices();
  const [f, setF] = useState({ symbol: 'SCOM', condition: 'above', threshold: '' });
  const fired = useRef(new Set());

  useEffect(() => {
    for (const a of alerts) {
      if (!a.is_active || a.alert_type === 'ai_prediction' || fired.current.has(a.id)) continue;
      const q = quotes[a.symbol];
      if (!q || a.threshold == null) continue;
      const hit = a.condition === 'above' ? q.price >= a.threshold : a.condition === 'below' ? q.price <= a.threshold : false;
      if (hit) {
        fired.current.add(a.id);
        toast({ title: `🔔 ${a.symbol} ${a.condition} ${a.threshold}`, description: `Now ${fmtNum(q.price, q.dp)}`, tone: 'amber', duration: 6000 });
        update.mutate({ id: a.id, data: { last_triggered: new Date().toISOString(), is_active: false } });
      }
    }
  }, [quotes, alerts]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card data-tour="mi-alerts">
      <CardHeader label="Monitoring" title="Price alerts" icon={Bell} iconTone="text-amber-400" actions={<Badge tone="amber">{alerts.filter((a) => a.is_active).length} armed</Badge>} />
      <form data-tour="mi-alert-form" className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 border-b border-slate-800/70 p-3" onSubmit={(e) => { e.preventDefault(); if (!f.threshold) return; create.mutate({ user_email: user.email, alert_type: f.symbol === 'VIX' ? 'vix_level' : 'price_change', symbol: f.symbol, condition: f.condition, threshold: Number(f.threshold), is_active: true, notification_type: 'in_app' }); setF({ ...f, threshold: '' }); }}>
        <Select className="h-8 py-0 text-xs" value={f.symbol} onChange={(e) => setF({ ...f, symbol: e.target.value, threshold: quotes[e.target.value]?.price.toFixed(2) })} options={SYMBOLS} />
        <Select className="h-8 py-0 text-xs" value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })} options={['above', 'below']} />
        <Input data-tour="mi-alert-level" aria-label="Alert price" className="h-8 text-xs" type="number" step="any" placeholder={quotes[f.symbol]?.price.toFixed(2)} value={f.threshold} onChange={(e) => setF({ ...f, threshold: e.target.value })} />
        <Button data-tour="mi-alert-add" size="icon" variant="primary" type="submit" aria-label="Add alert"><Plus className="h-3.5 w-3.5" /></Button>
      </form>
      {alerts.length === 0 ? <Empty icon={Bell} title="No alerts" /> : (
        <div className="divide-y divide-slate-800/50">
          {alerts.map((a) => {
            const q = quotes[a.symbol];
            const dist = q && a.threshold ? ((a.threshold - q.price) / q.price) * 100 : null;
            return (
              <div key={a.id} className="flex items-center gap-3 px-4 py-2.5">
                {a.last_triggered ? <BellRing className="h-4 w-4 text-amber-400" /> : <Bell className={cn('h-4 w-4', a.is_active ? 'text-slate-300' : 'text-slate-600')} />}
                <div className="flex-1 text-xs">
                  <p className="text-slate-200"><span className="font-semibold">{a.symbol}</span> {a.condition} <span className="num">{a.threshold ?? `${a.confidence_min}% conf.`}</span></p>
                  <p className="text-2xs text-slate-500">{a.alert_type.replace('_', ' ')}{dist != null && ` · ${dist >= 0 ? '+' : ''}${dist.toFixed(2)}% away`}{a.last_triggered && ' · triggered'}</p>
                </div>
                <Switch checked={a.is_active} onChange={(v) => { fired.current.delete(a.id); update.mutate({ id: a.id, data: { is_active: v, last_triggered: v ? null : a.last_triggered } }); }} />
                <button onClick={() => remove.mutate(a.id)} className="text-slate-600 hover:text-rose-400" aria-label="Delete alert"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
