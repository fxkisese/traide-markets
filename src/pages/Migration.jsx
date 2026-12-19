import { useMemo, useState } from 'react';
import { Import, Upload, FileSpreadsheet, FileJson, CheckCircle2, ArrowRight, Table2, HardDrive } from 'lucide-react';
import { Card, CardHeader, PageHeader, Button, Select, Badge, Empty } from '../components/ui';
import { base44, importAll, browserData, countImportable } from '../api/base44Client';
import { useToast } from '../components/ui/toast';
import { STOCK_MAP, estimateFees } from '../components/nse/nseData';
import { cn } from '../lib/utils';

const TARGETS = {
  NSETrade: ['ticker', 'action', 'quantity', 'price_kes', 'trade_date', 'exit_price_kes', 'pnl_kes', 'status', 'emotion_tag', 'reasoning'],
  Trade: ['symbol', 'direction', 'entry_price', 'exit_price', 'quantity', 'stop_loss', 'take_profit', 'pnl', 'entry_date', 'exit_date', 'setup_type', 'session', 'notes'],
};

function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const guess = (h, fields) => {
  const n = h.toLowerCase().replace(/[^a-z]/g, '');
  const alias = { symbol: ['symbol', 'ticker', 'instrument', 'pair', 'stock'], ticker: ['ticker', 'symbol', 'stock', 'code'], price_kes: ['price', 'priceKES', 'entryprice', 'buyprice'], entry_price: ['entry', 'entryprice', 'openprice', 'price'], exit_price: ['exit', 'exitprice', 'closeprice'], exit_price_kes: ['exit', 'exitprice', 'sellprice'], quantity: ['qty', 'quantity', 'shares', 'size', 'lots', 'volume'], pnl: ['pnl', 'profit', 'netpnl', 'pl'], pnl_kes: ['pnl', 'profit', 'pl'], trade_date: ['date', 'tradedate'], entry_date: ['date', 'entrydate', 'opentime', 'opendate'], exit_date: ['exitdate', 'closetime', 'closedate'], direction: ['direction', 'side', 'type'], action: ['action', 'side', 'type'], stop_loss: ['sl', 'stop', 'stoploss'], take_profit: ['tp', 'target', 'takeprofit'], setup_type: ['setup', 'strategy'], notes: ['notes', 'comment'], reasoning: ['notes', 'reason', 'comment'] };
  return fields.find((f) => (alias[f] || [f]).some((a) => n === a.toLowerCase())) || '';
};

export default function Migration() {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [map, setMap] = useState({});
  const [target, setTarget] = useState('Trade');
  const [done, setDone] = useState(null);
  // Data the old browser-only version saved in this browser (server mode only).
  const saved = useMemo(() => browserData(), []);
  const [movingSaved, setMovingSaved] = useState(false);
  const moveSaved = async () => {
    setMovingSaved(true);
    try { const n = await importAll(saved); setDone(n); toast({ title: `Imported ${n} records from this browser`, tone: 'emerald' }); }
    catch (e) { toast({ title: 'Import failed', description: e.message, tone: 'rose' }); }
    finally { setMovingSaved(false); }
  };

  const onFile = async (file) => {
    const text = await file.text();
    setDone(null);
    if (file.name.endsWith('.json')) {
      try { const n = await importAll(JSON.parse(text)); setDone(n); toast({ title: `Imported ${n} records`, tone: 'emerald' }); } catch (e) { toast({ title: 'Invalid JSON export', description: e.message, tone: 'rose' }); }
      return;
    }
    const parsed = parseCSV(text);
    setRows(parsed);
    setMap(Object.fromEntries(parsed[0].map((h, i) => [i, guess(h, TARGETS[target])])));
  };

  const run = async () => {
    const [, ...data] = rows;
    const items = data.map((r) => {
      const o = {};
      Object.entries(map).forEach(([i, f]) => { if (f) o[f] = r[i]; });
      ['quantity', 'price_kes', 'exit_price_kes', 'pnl_kes', 'entry_price', 'exit_price', 'stop_loss', 'take_profit', 'pnl'].forEach((k) => { if (o[k] != null && o[k] !== '') o[k] = Number(String(o[k]).replace(/[^0-9.-]/g, '')); else delete o[k]; });
      if (target === 'NSETrade') {
        o.ticker = o.ticker?.toUpperCase();
        o.action = /sell/i.test(o.action) ? 'sell' : 'buy';
        o.company_name = STOCK_MAP[o.ticker]?.name;
        o.total_value_kes = (o.quantity || 0) * (o.price_kes || 0);
        o.brokerage_fee_kes = estimateFees(o.total_value_kes);
        o.status = o.status || (o.exit_price_kes ? 'closed' : 'open');
      } else {
        o.direction = /short|sell/i.test(o.direction) ? 'Short' : 'Long';
        o.status = o.exit_price || o.pnl != null ? 'closed' : 'open';
        if (o.entry_date) o.entry_date = new Date(o.entry_date).toISOString();
        if (o.exit_date) o.exit_date = new Date(o.exit_date).toISOString();
        else if (o.status === 'closed') o.exit_date = o.entry_date;
      }
      return o;
    }).filter((o) => (target === 'NSETrade' ? o.ticker && o.quantity : o.symbol));
    await base44.entities[target].bulkCreate(items);
    setDone(items.length);
    setRows(null);
    toast({ title: `Imported ${items.length} trades`, tone: 'emerald' });
  };

  return (
    <div className="space-y-4">
      <PageHeader icon={Import} eyebrow="Account" title="Migration" subtitle="Bring your history from another journal, broker statement or spreadsheet" tone="emerald" />
      <div data-tour="import-formats" className="grid gap-4 lg:grid-cols-3">
        {[[FileSpreadsheet, 'CSV from any journal', 'Columns are auto-detected and mapped. Review before importing.'], [FileJson, 'TRAIDE JSON export', 'Restores a full backup from Profile → Export, including all entities.'], [Table2, 'Broker statements', 'Export your statement to CSV, then map the columns here.']].map(([I, t, d]) => (
          <Card key={t} className="p-4"><I className="h-5 w-5 text-emerald-400" /><p className="mt-2 text-[13px] font-semibold text-slate-50">{t}</p><p className="mt-1 text-xs text-slate-500">{d}</p></Card>
        ))}
      </div>
      {saved && (
        <Card>
          <CardHeader label="Found in this browser" title={`${countImportable(saved)} records from the browser-only version`} icon={HardDrive}
            actions={<Button data-tour="import-saved" variant="success" icon={ArrowRight} disabled={movingSaved} onClick={moveSaved}>{movingSaved ? 'Importing…' : 'Import into my account'}</Button>} />
          <p className="px-4 pb-4 text-xs text-slate-500">Your trades, notes and settings saved by the old version stay in this browser until you import them. Only your own records are copied; demo community posts are left out. Importing twice does not create duplicates.</p>
        </Card>
      )}
      <Card>
        <CardHeader label="Step 1" title="Choose file" icon={Upload} actions={<Select data-tour="import-target" aria-label="Import into" className="h-8 w-48 py-0 text-xs" value={target} onChange={(e) => setTarget(e.target.value)} options={[{ value: 'Trade', label: 'Into: Global journal' }, { value: 'NSETrade', label: 'Into: NSE journal' }]} />} />
        <label data-tour="import-drop" className="m-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 py-10 text-xs text-slate-500 transition hover:border-emerald-500/50 hover:text-slate-300">
          <Upload className="h-6 w-6" /><span className="text-sm text-slate-300">Drop a .csv or .json file, or click to browse</span>
          <input type="file" accept=".csv,.json" hidden onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
        </label>
        {done != null && <div className="mx-4 mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"><CheckCircle2 className="h-4 w-4" />Imported {done} records successfully.</div>}
      </Card>
      {rows && (
        <Card>
          <CardHeader label="Step 2" title={`Map columns · ${rows.length - 1} rows detected`} icon={Table2} actions={<Button data-tour="import-run" variant="success" icon={ArrowRight} onClick={run}>Import {rows.length - 1} rows</Button>} />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800/70">
                  {rows[0].map((h, i) => (
                    <th key={i} className="min-w-[140px] px-3 py-2 text-left">
                      <p className="mb-1 truncate font-semibold text-slate-300">{h}</p>
                      <Select className={cn('h-7 py-0 text-2xs', map[i] ? 'border-emerald-500/40' : '')} value={map[i] || ''} onChange={(e) => setMap({ ...map, [i]: e.target.value })} options={[{ value: '', label: '— skip —' }, ...TARGETS[target]]} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{rows.slice(1, 8).map((r, i) => <tr key={i} className="border-b border-slate-800/40">{r.map((c, j) => <td key={j} className="num truncate px-3 py-1.5 text-slate-400">{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="px-4 py-2 text-2xs text-slate-500">Preview shows the first 7 rows. <Badge tone="emerald">{Object.values(map).filter(Boolean).length} mapped</Badge></p>
        </Card>
      )}
      {!rows && done == null && <Card><Empty icon={FileSpreadsheet} title="Waiting for a file" body="Tip: most journals (and spreadsheets) can export to CSV." /></Card>}
    </div>
  );
}
