import React, { useState, useEffect } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, TrendingUp, TrendingDown, Edit, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { TradeEntryModal } from '../components/TradeEntryModal';
import PriceTicker from '../components/market/PriceTicker';
import AIJournalAnalysis from '../components/journal/AIJournalAnalysis';
import { format } from 'date-fns';

const QUALITY_COLOR = {
  'A+': 'bg-emerald-950/40 text-emerald-400 border-emerald-900/40',
  'A':  'bg-emerald-950/30 text-emerald-500 border-emerald-900/30',
  'B':  'bg-blue-950/40 text-blue-400 border-blue-900/40',
  'C':  'bg-amber-950/40 text-amber-400 border-amber-900/40',
  'D':  'bg-rose-950/40 text-rose-400 border-rose-900/40',
};

function TradeCard({ trade, account, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const pnl = trade.pnl ?? 0;
  const isWin = pnl > 0;
  const pnlPct = account?.size ? (pnl / account.size * 100) : null;

  return (
    <div className={`bg-[#0d1117] border rounded-sm transition-all ${isWin ? 'border-slate-800/80 hover:border-emerald-900/40' : 'border-slate-800/80 hover:border-rose-900/40'}`}>
      {/* Main Row */}
      <div className="flex items-center gap-4 p-4">
        {/* Direction */}
        <div className={`w-8 h-8 rounded-sm flex items-center justify-center flex-shrink-0 ${isWin ? 'bg-emerald-950/40' : 'bg-rose-950/40'}`}>
          {trade.direction === 'Long'
            ? <TrendingUp className="w-4 h-4 text-emerald-400" />
            : <TrendingDown className="w-4 h-4 text-rose-400" />
          }
        </div>

        {/* Symbol + meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-white font-mono">{trade.symbol}</span>
            <span className={`text-[9px] px-1.5 py-0.5 border rounded-sm font-medium ${trade.direction === 'Long' ? 'text-emerald-400 border-emerald-900/40' : 'text-rose-400 border-rose-900/40'}`}>
              {trade.direction?.toUpperCase()}
            </span>
            {trade.status === 'open' && (
              <span className="text-[9px] px-1.5 py-0.5 border border-blue-900/40 text-blue-400 rounded-sm">OPEN</span>
            )}
            {trade.setup_type && (
              <span className="text-[9px] px-1.5 py-0.5 border border-slate-800 text-slate-500 rounded-sm">{trade.setup_type}</span>
            )}
            {trade.trade_quality && (
              <span className={`text-[9px] px-1.5 py-0.5 border rounded-sm font-semibold ${QUALITY_COLOR[trade.trade_quality] || 'bg-slate-900 text-slate-600 border-slate-800'}`}>
                {trade.trade_quality}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-700 font-mono">
            {trade.entry_date && <span>{format(new Date(trade.entry_date), 'MMM d · HH:mm')}</span>}
            {trade.session && <span>· {trade.session}</span>}
            {trade.timeframe && <span>· {trade.timeframe}</span>}
          </div>
        </div>

        {/* P&L */}
        <div className="text-right flex-shrink-0">
          <div className={`text-base font-bold font-mono ${isWin ? 'text-emerald-400' : pnl < 0 ? 'text-rose-400' : 'text-slate-500'}`}>
            {pnl !== 0 ? `${pnl > 0 ? '+' : ''}$${Math.abs(pnl).toFixed(2)}` : '—'}
          </div>
          {pnlPct !== null && pnl !== 0 && (
            <div className={`text-[10px] font-mono ${isWin ? 'text-emerald-700' : 'text-rose-700'}`}>
              {pnlPct > 0 ? '+' : ''}{pnlPct.toFixed(2)}%
            </div>
          )}
        </div>

        {/* R:R */}
        {trade.rr_ratio && (
          <div className="text-right flex-shrink-0 hidden sm:block">
            <div className="text-[9px] text-slate-700 uppercase tracking-widest">R:R</div>
            <div className={`text-xs font-mono font-semibold ${trade.rr_ratio >= 2 ? 'text-emerald-400' : trade.rr_ratio >= 1 ? 'text-amber-400' : 'text-slate-500'}`}>
              {trade.rr_ratio}:1
            </div>
          </div>
        )}

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-slate-700 hover:text-slate-500 transition-colors flex-shrink-0"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-slate-800/60 pt-4 space-y-3">
          {/* Price data */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Entry Price', value: trade.entry_price?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 5 }) },
              { label: trade.status === 'open' ? 'Current Price' : 'Exit Price', value: (trade.status === 'open' ? trade.current_price : trade.exit_price)?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 5 }) },
              { label: 'Size', value: trade.quantity?.toLocaleString('en-US', { minimumFractionDigits: 2 }) },
            ].map(f => f.value && (
              <div key={f.label}>
                <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">{f.label}</div>
                <div className="text-xs font-mono text-slate-300">{f.value}</div>
              </div>
            ))}
          </div>

          {/* Notes */}
          {trade.notes && (
            <div className="p-3 bg-slate-900/60 border border-slate-800/60 rounded-sm">
              <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1.5">Notes</div>
              <p className="text-xs text-slate-400 leading-relaxed">{trade.notes}</p>
            </div>
          )}

          {/* Mistakes */}
          {trade.mistakes && (
            <div className="p-3 bg-rose-950/10 border border-rose-900/20 rounded-sm">
              <div className="text-[9px] text-rose-800 uppercase tracking-widest mb-1.5">Execution Errors</div>
              <p className="text-xs text-rose-400/80 leading-relaxed">{trade.mistakes}</p>
            </div>
          )}

          {/* Tags + Emotions */}
          {(trade.tags?.length > 0 || trade.emotions?.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {trade.tags?.map(tag => (
                <span key={tag} className="text-[10px] px-2 py-0.5 border border-slate-800 text-slate-600 rounded-sm">{tag}</span>
              ))}
              {trade.emotions?.map(e => (
                <span key={e} className="text-[10px] px-2 py-0.5 border border-violet-900/30 text-violet-700 rounded-sm">{e}</span>
              ))}
            </div>
          )}

          {/* Chart */}
          {trade.chart_image_url && (
            <img
              src={trade.chart_image_url}
              alt="Chart"
              className="w-full max-h-48 object-cover rounded-sm border border-slate-800 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => window.open(trade.chart_image_url, '_blank')}
            />
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => onEdit(trade)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700 text-xs rounded-sm transition-all"
            >
              <Edit className="w-3 h-3" /> Edit
            </button>
            <button
              onClick={() => { if (confirm('Remove this trade record?')) onDelete(trade.id); }}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-800 text-slate-600 hover:text-rose-400 hover:border-rose-900/40 text-xs rounded-sm transition-all"
            >
              <Trash2 className="w-3 h-3" /> Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function JournalPage() {
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();
  // User is available from useAuth() hook - no useEffect needed

  useEffect(() => {
    const stored = localStorage.getItem('selectedAccountId');
    if (stored) setSelectedAccountId(stored);
  }, []);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser.id }, '-created_date'),
    enabled: !!currentUser,
    initialData: []
  });

  const { data: allTrades = [], isLoading } = useQuery({
    queryKey: ['trades', currentUser?.email],
    queryFn: async () => {
      const trades = await entities.Trade.list('-entry_date');
      return trades.filter(t => accounts.some(a => a.id === t.account_id));
    },
    enabled: !!currentUser && accounts.length > 0,
    initialData: []
  });

  const deleteTradeMutation = useMutation({
    mutationFn: (id) => entities.Trade.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trades'] })
  });

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);
  const trades = selectedAccountId ? allTrades.filter(t => t.account_id === selectedAccountId) : allTrades;

  // Deduplicated symbols for price ticker
  const uniqueSymbols = [...new Set(trades.filter(t => t.symbol).map(t => t.symbol))].slice(0, 10);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Journal */}
      <div className="lg:col-span-2 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] text-slate-600 uppercase tracking-[0.2em] mb-1">Execution Log</p>
            <h1 className="text-2xl font-bold text-white">Trade Journal</h1>
            {selectedAccount && (
              <p className="text-xs text-slate-600 mt-1 font-mono">{selectedAccount.name}</p>
            )}
          </div>
          <button
            onClick={() => { setEditingTrade(null); setIsEntryModalOpen(true); }}
            disabled={!selectedAccountId}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-700 text-white text-xs font-medium rounded-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> Log Trade
          </button>
        </div>

        {/* Account Selector */}
        {accounts.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {accounts.map(account => (
              <button
                key={account.id}
                onClick={() => { setSelectedAccountId(account.id); localStorage.setItem('selectedAccountId', account.id); }}
                className={`px-3 py-1.5 text-xs border rounded-sm transition-all font-mono ${
                  selectedAccountId === account.id
                    ? 'border-blue-500/60 bg-blue-500/10 text-blue-400'
                    : 'border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                }`}
              >
                {account.name}
              </button>
            ))}
          </div>
        )}

        {/* Deduped Price Ticker */}
        {selectedAccountId && uniqueSymbols.length > 0 && (
          <PriceTicker symbols={uniqueSymbols} />
        )}

        {/* Empty states */}
        {!selectedAccountId ? (
          <div className="p-8 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
            <div className="text-xs text-slate-700 mb-1">No portfolio selected</div>
            <div className="text-[10px] text-slate-800">Select a portfolio above to view execution records.</div>
          </div>
        ) : isLoading ? (
          <div className="text-center py-12 text-xs text-slate-700 uppercase tracking-widest">Loading trades...</div>
        ) : trades.length === 0 ? (
          <div className="p-8 bg-[#0d1117] border border-slate-800/80 rounded-sm text-center">
            <TrendingUp className="w-8 h-8 text-slate-800 mx-auto mb-3" />
            <div className="text-xs text-slate-700 mb-1">No execution records.</div>
            <div className="text-[10px] text-slate-800 mb-4">Begin structured execution to activate analytics.</div>
            <button
              onClick={() => setIsEntryModalOpen(true)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs rounded-sm transition-all"
            >
              <Plus className="w-3 h-3 inline mr-1.5" />Log First Trade
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-3 font-mono">
              {trades.length} record{trades.length !== 1 ? 's' : ''} · {trades.filter(t => t.status === 'closed').length} closed · {trades.filter(t => t.status === 'open').length} open
            </div>
            {trades.map(trade => (
              <TradeCard
                key={trade.id}
                trade={trade}
                account={selectedAccount}
                onEdit={t => { setEditingTrade(t); setIsEntryModalOpen(true); }}
                onDelete={id => deleteTradeMutation.mutate(id)}
              />
            ))}
          </div>
        )}

        {isEntryModalOpen && (
          <TradeEntryModal
            accountId={selectedAccountId}
            editTrade={editingTrade}
            onClose={() => { setIsEntryModalOpen(false); setEditingTrade(null); }}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ['trades'] })}
          />
        )}
      </div>

      {/* AI Insights Sidebar */}
      <div className="lg:col-span-1">
        {selectedAccountId && (
          <AIJournalAnalysis trades={trades} accountId={selectedAccountId} />
        )}
      </div>
    </div>
  );
}