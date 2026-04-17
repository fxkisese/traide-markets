import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { UploadFile, ExtractDataFromUploadedFile } from '@/api/upload';
import { Upload, FileText, CheckCircle, AlertTriangle, X, Loader2, ChevronRight } from 'lucide-react';
import { NORMALIZED_TRADE_SCHEMA } from './providerRegistry';

const ASSET_TYPE_MAP = {
  EURUSD: 'forex', GBPUSD: 'forex', USDJPY: 'forex', AUDUSD: 'forex', USDCAD: 'forex',
  NQ: 'indices', ES: 'indices', YM: 'indices', SPX: 'indices', NDX: 'indices',
  BTC: 'crypto', ETH: 'crypto', SOL: 'crypto',
  AAPL: 'stocks', TSLA: 'stocks', NVDA: 'stocks',
  XAUUSD: 'commodities', XAGUSD: 'commodities', OIL: 'commodities', CL: 'commodities',
};

function guessAssetType(symbol = '') {
  const s = symbol.toUpperCase();
  for (const [key, type] of Object.entries(ASSET_TYPE_MAP)) {
    if (s.includes(key)) return type;
  }
  if (s.length === 6 && /[A-Z]{6}/.test(s)) return 'forex';
  return 'stocks';
}

function normalizeDirection(raw = '') {
  const r = raw.toLowerCase();
  if (r.includes('buy') || r.includes('long')) return 'Long';
  if (r.includes('sell') || r.includes('short')) return 'Short';
  return 'Long';
}

export default function CsvImportModal({ accounts = [], onClose, onSuccess }) {
  const [step, setStep] = useState('upload'); // upload | mapping | preview | importing | done
  const [file, setFile] = useState(null);
  const [parsedTrades, setParsedTrades] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(accounts[0]?.id || '');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);

  const handleFile = (f) => {
    if (!f) return;
    const allowed = ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain'];
    if (!allowed.some(t => f.type.includes(t.split('/')[1])) && !f.name.match(/\.(csv|xlsx|xls|txt)$/i)) {
      setError('Please upload a CSV or Excel file.');
      return;
    }
    setFile(f);
    setError(null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files[0]);
  };

  const parseFile = async () => {
    if (!file) return;
    setStep('importing');
    setError(null);

    const { file_url } = await UploadFile({ file });

    const result = await ExtractDataFromUploadedFile({
      file_url,
      json_schema: {
        type: 'object',
        properties: {
          trades: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                symbol: { type: 'string' },
                direction: { type: 'string' },
                quantity: { type: 'number' },
                entry_price: { type: 'number' },
                exit_price: { type: 'number' },
                pnl: { type: 'number' },
                entry_date: { type: 'string' },
                exit_date: { type: 'string' },
                stop_loss: { type: 'number' },
                take_profit: { type: 'number' },
                notes: { type: 'string' },
              }
            }
          }
        }
      }
    });

    if (result.status !== 'success' || !result.output?.trades?.length) {
      setError('Could not parse trades from this file. Ensure it contains trade history columns (symbol, direction, P&L, dates).');
      setStep('upload');
      return;
    }

    // Normalize to Traide schema
    const normalized = result.output.trades.map(t => ({
      ...NORMALIZED_TRADE_SCHEMA,
      symbol: (t.symbol || '').toUpperCase(),
      asset_type: guessAssetType(t.symbol),
      direction: normalizeDirection(t.direction),
      quantity: t.quantity || 1,
      entry_price: t.entry_price || 0,
      exit_price: t.exit_price || 0,
      stop_loss: t.stop_loss || null,
      take_profit: t.take_profit || null,
      pnl: t.pnl || 0,
      entry_date: t.entry_date ? new Date(t.entry_date).toISOString() : new Date().toISOString(),
      exit_date: t.exit_date ? new Date(t.exit_date).toISOString() : null,
      status: t.exit_price ? 'closed' : 'open',
      notes: t.notes || 'Imported via CSV',
      tags: ['csv-import'],
    })).filter(t => t.symbol);

    setParsedTrades(normalized);
    setStep('preview');
  };

  const runImport = async () => {
    if (!selectedAccount || parsedTrades.length === 0) return;
    setImporting(true);

    const tradesWithAccount = parsedTrades.map(t => ({
      ...t,
      account_id: selectedAccount,
    }));

    // Batch in chunks of 20
    let created = 0;
    let failed = 0;
    for (let i = 0; i < tradesWithAccount.length; i += 20) {
      const chunk = tradesWithAccount.slice(i, i + 20);
      const results = await Promise.allSettled(
        chunk.map(t => entities.Trade.create(t))
      );
      results.forEach(r => r.status === 'fulfilled' ? created++ : failed++);
    }

    setImportResult({ created, failed, total: parsedTrades.length });
    setImporting(false);
    setStep('done');
    if (onSuccess) onSuccess({ created, failed });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[#0d1117] border border-slate-800 rounded-sm w-full max-w-2xl max-h-[85vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 flex-shrink-0">
          <div>
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-0.5">Provider Adapter · CSV</div>
            <div className="text-sm font-semibold text-white">Import Trade History</div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-700 hover:text-slate-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* Step: Upload */}
          {(step === 'upload') && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-sm p-8 text-center transition-all ${
                  dragOver ? 'border-blue-500/60 bg-blue-950/10' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <Upload className="w-6 h-6 text-slate-700 mx-auto mb-3" />
                <div className="text-sm text-slate-400 mb-1">Drop your broker export here</div>
                <div className="text-[10px] text-slate-700 mb-4">CSV, Excel, or text files — MT4/MT5, cTrader, IBKR, Tradovate, generic</div>
                <label className="cursor-pointer px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs rounded-sm transition-all">
                  Browse Files
                  <input type="file" accept=".csv,.xlsx,.xls,.txt" className="hidden" onChange={e => handleFile(e.target.files[0])} />
                </label>
              </div>

              {file && (
                <div className="flex items-center gap-3 p-3 bg-slate-900/60 border border-slate-800 rounded-sm">
                  <FileText className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-300 truncate">{file.name}</div>
                    <div className="text-[9px] text-slate-700">{(file.size / 1024).toFixed(1)} KB</div>
                  </div>
                  <button onClick={parseFile} className="px-3 py-1.5 bg-emerald-700/20 border border-emerald-700/40 text-emerald-400 text-xs rounded-sm hover:bg-emerald-700/30 transition-all">
                    Parse File <ChevronRight className="inline w-3 h-3" />
                  </button>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 bg-rose-950/20 border border-rose-900/30 rounded-sm">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
                  <span className="text-[10px] text-rose-400">{error}</span>
                </div>
              )}
            </div>
          )}

          {/* Step: Parsing */}
          {step === 'importing' && !importResult && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-6 h-6 text-slate-600 animate-spin" />
              <div className="text-[10px] text-slate-600 uppercase tracking-widest">Parsing and normalizing trades…</div>
            </div>
          )}

          {/* Step: Preview */}
          {step === 'preview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-[10px] text-slate-500">{parsedTrades.length} trades detected · preview below</div>
                <span className="text-[8px] px-2 py-0.5 bg-emerald-950/30 text-emerald-400 border border-emerald-800/30 rounded-sm">Normalized</span>
              </div>

              {/* Account selector */}
              <div>
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1.5">Import into Portfolio</div>
                <select
                  value={selectedAccount}
                  onChange={e => setSelectedAccount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-sm px-3 py-2 focus:outline-none focus:border-slate-600"
                >
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.type})</option>
                  ))}
                </select>
              </div>

              {/* Preview table */}
              <div className="border border-slate-800 rounded-sm overflow-hidden">
                <div className="grid grid-cols-5 gap-px bg-slate-800/40 border-b border-slate-800 px-3 py-1.5">
                  {['Symbol', 'Dir', 'Size', 'P&L', 'Entry Date'].map(h => (
                    <div key={h} className="text-[8px] text-slate-700 uppercase tracking-widest">{h}</div>
                  ))}
                </div>
                <div className="divide-y divide-slate-800/40 max-h-48 overflow-y-auto">
                  {parsedTrades.slice(0, 50).map((t, i) => (
                    <div key={i} className="grid grid-cols-5 gap-px px-3 py-1.5 hover:bg-slate-900/40">
                      <div className="text-[10px] font-mono text-slate-300">{t.symbol}</div>
                      <div className={`text-[10px] font-mono ${t.direction === 'Long' ? 'text-emerald-400' : 'text-rose-400'}`}>{t.direction}</div>
                      <div className="text-[10px] font-mono text-slate-500">{t.quantity}</div>
                      <div className={`text-[10px] font-mono ${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{t.pnl >= 0 ? '+' : ''}{t.pnl?.toFixed(2)}</div>
                      <div className="text-[10px] font-mono text-slate-600">{t.entry_date ? new Date(t.entry_date).toLocaleDateString() : '—'}</div>
                    </div>
                  ))}
                  {parsedTrades.length > 50 && (
                    <div className="px-3 py-1.5 text-[9px] text-slate-700 text-center">+{parsedTrades.length - 50} more trades</div>
                  )}
                </div>
              </div>

              <button
                onClick={runImport}
                disabled={importing || !selectedAccount}
                className="w-full py-2.5 bg-blue-700/20 border border-blue-700/40 text-blue-400 text-xs rounded-sm hover:bg-blue-700/30 transition-all disabled:opacity-40"
              >
                {importing ? <span className="flex items-center justify-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Importing…</span> : `Import ${parsedTrades.length} Trades`}
              </button>
            </div>
          )}

          {/* Step: Done */}
          {step === 'done' && importResult && (
            <div className="flex flex-col items-center justify-center py-10 gap-4 text-center">
              <CheckCircle className="w-8 h-8 text-emerald-500" />
              <div>
                <div className="text-sm font-semibold text-white mb-1">Import Complete</div>
                <div className="text-[10px] text-slate-500">
                  {importResult.created} trades imported · {importResult.failed} failed
                </div>
              </div>
              <div className="text-[9px] text-slate-700">Trades are now available in Journal, Analytics, and Coach AI.</div>
              <button onClick={onClose} className="px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 text-xs rounded-sm hover:bg-slate-700 transition-all">
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}