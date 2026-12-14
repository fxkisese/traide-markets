import { useState } from 'react';
import { Cpu, Power, ScanLine, ListOrdered, Briefcase, SlidersHorizontal, ScrollText, Layers, Check, X, Play, Square, AlertOctagon } from 'lucide-react';
import { Card, CardHeader, PageHeader, Badge, Button, Switch, Input, Empty, Stat } from '../components/ui';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useLivePrices } from '../components/market/useLivePrice';
import { base44 } from '../api/base44Client';
import { generateSignals } from '../api/aiEngine';
import { useToast } from '../components/ui/toast';
import { cn, fmtKES, timeAgo } from '../lib/utils';

export default function StrategyEngine() {
  const toast = useToast();
  const quotes = useLivePrices();
  const { data: configs = [] } = useEntityList('StrategyConfig');
  const { data: signals = [] } = useEntityList('StrategySignal');
  const { data: orders = [] } = useEntityList('BotOrder');
  const { data: positions = [] } = useEntityList('BotPosition');
  const { data: runs = [] } = useEntityList('BotRun', { sort: '-started_at' });
  const { data: logs = [] } = useEntityList('BotAuditLog', { sort: '-timestamp' });
  const { data: zones = [] } = useEntityList('SupplyDemandZone');
  const cfgM = useEntityMutations('StrategyConfig', { successMsg: { update: 'Strategy updated' } });
  const sigM = useEntityMutations('StrategySignal');
  const runM = useEntityMutations('BotRun');
  const [scanning, setScanning] = useState(false);
  const running = runs.find((r) => r.status === 'running');

  const log = (action, message, level = 'info') => base44.entities.BotAuditLog.create({ run_id: running?.id, action, level, payload: { message }, timestamp: new Date().toISOString() });

  const scan = async () => {
    setScanning(true);
    await log('scan', 'Manual scan triggered');
    const enabled = configs.filter((c) => c.enabled);
    const universe = new Set(enabled.flatMap((c) => c.symbols));
    const found = generateSignals().filter((s) => universe.has(s.ticker) && s.direction !== 'hold');
    for (const s of found.slice(0, 4)) {
      await base44.entities.StrategySignal.create({ symbol: s.ticker, direction: s.direction, strategy: enabled.find((c) => c.symbols.includes(s.ticker))?.name, confidence: s.confidence, price: s.entry_kes, timeframe: 'D1', status: 'pending', reason: s.rationale.join('; ') });
      await log('signal', `${s.ticker} ${s.direction.toUpperCase()} · confidence ${s.confidence}%`);
    }
    setScanning(false);
    toast({ title: `Scan complete · ${Math.min(4, found.length)} signals`, tone: 'blue' });
  };

  const approve = async (s) => {
    const cfg = configs.find((c) => c.name === s.strategy);
    const qty = Math.max(100, Math.round((250000 * (cfg?.risk_percent ?? 1)) / 100 / (s.price * 0.04) / 100) * 100);
    await base44.entities.BotOrder.create({ run_id: running?.id, symbol: s.symbol, side: s.direction, quantity: qty, price: s.price, status: 'filled', filled_at: new Date().toISOString() });
    await base44.entities.BotPosition.create({ symbol: s.symbol, side: s.direction === 'buy' ? 'long' : 'short', quantity: qty, entry_price: s.price, current_price: s.price, unrealized_pnl: 0, status: 'open' });
    sigM.update.mutate({ id: s.id, data: { status: 'approved' } });
    await log('order_filled', `PAPER ${s.direction.toUpperCase()} ${qty} ${s.symbol} @ ${s.price.toFixed(2)}`);
    toast({ title: `Paper order filled: ${s.symbol}`, tone: 'emerald' });
  };

  const toggleRun = async () => {
    if (running) { runM.update.mutate({ id: running.id, data: { status: 'completed', ended_at: new Date().toISOString(), summary: 'Stopped by admin' } }); await log('run_stopped', 'Session stopped by admin', 'warn'); }
    else { await base44.entities.BotRun.create({ status: 'running', started_at: new Date().toISOString(), mode: 'paper', summary: 'Session started' }); await log('run_started', 'Paper session started'); }
  };

  const killSwitch = async () => {
    if (!confirm('KILL SWITCH: disable all strategies and stop the engine?')) return;
    for (const c of configs) cfgM.update.mutate({ id: c.id, data: { enabled: false } });
    if (running) runM.update.mutate({ id: running.id, data: { status: 'killed', ended_at: new Date().toISOString(), summary: 'Kill switch activated' } });
    await log('kill_switch', 'All strategies disabled', 'error');
    toast({ title: 'Kill switch engaged', tone: 'rose' });
  };

  const openPos = positions.filter((p) => p.status === 'open').map((p) => { const px = quotes[p.symbol]?.price ?? p.current_price; return { ...p, px, upnl: (px - p.entry_price) * p.quantity * (p.side === 'long' ? 1 : -1) }; });
  const totalU = openPos.reduce((a, p) => a + p.upnl, 0);

  return (
    <div className="space-y-4">
      <PageHeader icon={Cpu} eyebrow="Admin" title="Strategy Engine" subtitle="Rule-based automation with human approval, a full audit trail and risk controls" tone="amber"
        actions={<><Badge tone="amber">PAPER MODE · no broker connected</Badge><Button variant="danger" icon={AlertOctagon} onClick={killSwitch}>Kill switch</Button></>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className={cn('p-4', running && 'shadow-glow-emerald')}>
          <div className="flex items-center justify-between"><p className="label">Engine</p><Power className={cn('h-4 w-4', running ? 'text-emerald-400' : 'text-slate-600')} /></div>
          <p className={cn('mt-2 text-lg font-semibold', running ? 'text-emerald-400' : 'text-slate-400')}>{running ? 'Running' : 'Idle'}</p>
          <Button size="xs" className="mt-2" variant={running ? 'secondary' : 'success'} icon={running ? Square : Play} onClick={toggleRun}>{running ? 'Stop' : 'Start session'}</Button>
        </Card>
        <Stat label="Strategies live" value={`${configs.filter((c) => c.enabled).length}/${configs.length}`} icon={SlidersHorizontal} tone="blue" />
        <Stat label="Open positions" value={openPos.length} sub={`KES ${fmtKES(totalU, { sign: true, dp: 0 })} unrl.`} icon={Briefcase} tone="amber" />
        <Stat label="Pending signals" value={signals.filter((s) => s.status === 'pending').length} icon={ScanLine} tone="purple" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader label="Human-in-the-loop" title="Signal queue" icon={ScanLine} iconTone="text-purple-400" actions={<Button size="sm" variant="subtle" loading={scanning} icon={ScanLine} onClick={scan}>Scan now</Button>} />
            {signals.filter((s) => s.status === 'pending').length === 0 ? <Empty icon={ScanLine} title="No pending signals" body="Run a scan across enabled strategies." /> : (
              <div className="divide-y divide-slate-800/50">
                {signals.filter((s) => s.status === 'pending').map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Badge tone={s.direction === 'buy' ? 'emerald' : 'rose'}>{s.direction}</Badge>
                    <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold text-slate-50">{s.symbol} <span className="num text-xs font-normal text-slate-400">@ {s.price.toFixed(2)}</span></p><p className="truncate text-2xs text-slate-500">{s.strategy} · {s.reason}</p></div>
                    <span className="num text-xs text-slate-300">{s.confidence}%</span>
                    <Button size="xs" variant="success" icon={Check} onClick={() => approve(s)}>Approve</Button>
                    <Button size="xs" variant="ghost" icon={X} onClick={() => { sigM.update.mutate({ id: s.id, data: { status: 'rejected' } }); log('signal_rejected', `${s.symbol} rejected by admin`); }}>Reject</Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader label="Execution" title="Positions" icon={Briefcase} iconTone="text-amber-400" />
              <div className="divide-y divide-slate-800/50">
                {openPos.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                    <Badge tone={p.side === 'long' ? 'emerald' : 'rose'}>{p.side}</Badge>
                    <span className="font-semibold text-slate-200">{p.symbol}</span>
                    <span className="num text-slate-500">{p.quantity}×{p.entry_price.toFixed(2)}</span>
                    <span className={cn('num ml-auto font-semibold', p.upnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtKES(p.upnl, { sign: true, dp: 0 })}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <CardHeader label="Execution" title="Orders" icon={ListOrdered} />
              <div className="max-h-[260px] divide-y divide-slate-800/50 overflow-y-auto">
                {orders.map((o) => (
                  <div key={o.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                    <span className={cn('font-bold uppercase', o.side === 'buy' ? 'text-emerald-400' : 'text-rose-400')}>{o.side}</span>
                    <span className="text-slate-200">{o.quantity} {o.symbol}</span>
                    <span className="num text-slate-500">@ {o.price}</span>
                    <Badge tone={o.status === 'filled' ? 'emerald' : 'amber'} className="ml-auto">{o.status}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
          <Card>
            <CardHeader label="Immutable" title="Audit log" icon={ScrollText} />
            <div className="max-h-[300px] overflow-y-auto font-mono text-2xs">
              {logs.map((l) => (
                <div key={l.id} className="flex gap-3 border-b border-slate-800/40 px-4 py-1.5">
                  <span className="text-slate-600">{new Date(l.timestamp).toLocaleTimeString('en-GB')}</span>
                  <span className={cn('w-12 uppercase', l.level === 'error' ? 'text-rose-400' : l.level === 'warn' ? 'text-amber-400' : 'text-blue-400')}>{l.level}</span>
                  <span className="w-28 shrink-0 text-slate-400">{l.action}</span>
                  <span className="text-slate-300">{l.payload?.message}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader label="Risk controls" title="Strategies" icon={SlidersHorizontal} iconTone="text-blue-400" />
            <div className="divide-y divide-slate-800/50">
              {configs.map((c) => (
                <div key={c.id} className="space-y-3 p-4">
                  <div className="flex items-center gap-2"><p className="flex-1 text-[13px] font-semibold text-slate-100">{c.name}</p><Switch checked={c.enabled} onChange={(v) => { cfgM.update.mutate({ id: c.id, data: { enabled: v } }); log('config', `${c.name} ${v ? 'enabled' : 'disabled'}`); }} /></div>
                  <div className="flex flex-wrap gap-1">{c.symbols.map((s) => <span key={s} className="rounded bg-slate-800 px-1.5 py-0.5 text-2xs text-slate-400">{s}</span>)}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-2xs text-slate-500">Risk %<Input className="mt-1 h-8 text-xs" type="number" step="0.25" defaultValue={c.risk_percent} onBlur={(e) => cfgM.update.mutate({ id: c.id, data: { risk_percent: Number(e.target.value) } })} /></label>
                    <label className="text-2xs text-slate-500">Max positions<Input className="mt-1 h-8 text-xs" type="number" defaultValue={c.max_positions} onBlur={(e) => cfgM.update.mutate({ id: c.id, data: { max_positions: Number(e.target.value) } })} /></label>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader label="Structure" title="Detected zones" icon={Layers} />
            <div className="divide-y divide-slate-800/50">
              {zones.map((z) => (
                <div key={z.id} className="flex items-center gap-2 px-4 py-2 text-xs">
                  <Badge tone={z.type === 'demand' ? 'emerald' : 'rose'}>{z.type}</Badge>
                  <span className="font-semibold text-slate-200">{z.symbol}</span>
                  <span className="num text-slate-400">{z.price_low?.toFixed(2)}–{z.price_high?.toFixed(2)}</span>
                  <span className="ml-auto text-2xs text-slate-600">{z.timeframe}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader label="History" title="Runs" icon={Play} />
            <div className="divide-y divide-slate-800/50">
              {runs.slice(0, 6).map((r) => (
                <div key={r.id} className="px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2"><Badge tone={r.status === 'running' ? 'emerald' : r.status === 'killed' ? 'rose' : 'slate'} dot={r.status === 'running' ? 'pulse' : undefined}>{r.status}</Badge><span className="text-slate-500">{timeAgo(r.started_at)} ago · {r.mode}</span></div>
                  <p className="mt-1 text-slate-400">{r.summary}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
