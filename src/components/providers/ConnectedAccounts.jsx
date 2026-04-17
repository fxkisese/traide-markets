import React, { useState } from 'react';
import { PROVIDERS, PROVIDER_CATEGORIES } from './providerRegistry';
import CsvImportModal from './CsvImportModal';
import { Upload, Plug, ChevronRight, X, Zap, Search } from 'lucide-react';

// ─── Status Config ─────────────────────────────────────────────────────────
const STATUS = {
  connected:       { label: 'Connected',       badge: 'bg-emerald-950/40 border-emerald-800/40 text-emerald-400', dot: 'bg-emerald-500' },
  active:          { label: 'Active',           badge: 'bg-slate-800/40 border-slate-700/40 text-slate-400',       dot: 'bg-slate-500' },
  available:       { label: 'Available',        badge: 'bg-blue-950/30 border-blue-800/30 text-blue-400',          dot: 'bg-blue-500' },
  manual_only:     { label: 'Manual Only',      badge: 'bg-slate-900/60 border-slate-700/40 text-slate-500',       dot: 'bg-slate-600' },
  needs_reconnect: { label: 'Needs Reconnect',  badge: 'bg-amber-950/30 border-amber-800/30 text-amber-400',       dot: 'bg-amber-500 animate-pulse' },
  syncing:         { label: 'Syncing',          badge: 'bg-blue-950/30 border-blue-800/30 text-blue-400',          dot: 'bg-blue-500 animate-pulse' },
  error:           { label: 'Error',            badge: 'bg-rose-950/30 border-rose-800/30 text-rose-400',          dot: 'bg-rose-500 animate-pulse' },
};

function StatusBadge({ statusKey }) {
  const cfg = STATUS[statusKey] || STATUS.manual_only;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 border rounded-sm text-[8px] font-mono font-medium ${cfg.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function SupportBadge({ label }) {
  return (
    <span className="text-[7px] px-1.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-600 rounded-sm font-mono">
      {label}
    </span>
  );
}

function ProviderIcon({ provider }) {
  return (
    <div
      className="w-8 h-8 rounded-sm flex items-center justify-center flex-shrink-0 font-bold font-mono text-[9px] border"
      style={{ borderColor: `${provider.accentColor}30`, backgroundColor: `${provider.accentColor}10`, color: provider.accentColor }}
    >
      {provider.shortName?.slice(0, 3)}
    </div>
  );
}

// ─── Provider Detail Drawer ──────────────────────────────────────────────────
function ProviderDrawer({ provider, onClose, onImport }) {
  const statusKey = provider.nativeInTraide ? 'active'
    : provider.adapter_status === 'manual_only' ? 'manual_only'
    : 'available';

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="w-full max-w-sm bg-[#080c12] border-l border-slate-800 flex flex-col h-full overflow-y-auto">

        <div className="flex items-center justify-between p-4 border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-3">
            <ProviderIcon provider={provider} />
            <div>
              <div className="text-sm font-semibold text-white">{provider.name}</div>
              <div className="text-[9px] text-slate-600">{PROVIDER_CATEGORIES[provider.category]}</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-700 hover:text-slate-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 p-4 space-y-5">
          <StatusBadge statusKey={statusKey} />

          <div>
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Overview</div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{provider.description}</p>
          </div>

          <div>
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Import Support</div>
            <div className="flex flex-wrap gap-1.5">
              {provider.support_badges?.map(b => <SupportBadge key={b} label={b} />)}
            </div>
          </div>

          {provider.adapter_status === 'manual_only' && (
            <div className="p-3 bg-slate-900/40 border border-slate-800/40 rounded-sm">
              <p className="text-[9px] text-slate-500 leading-relaxed">
                Import your {provider.name} trade history using the CSV importer. Export your statement from {provider.name} and upload it — data is normalized automatically.
              </p>
            </div>
          )}

          <div>
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">Powers</div>
            <div className="grid grid-cols-2 gap-1">
              {['Journal', 'Analytics', 'Compliance', 'Risk Monitor', 'Psychology', 'Coach AI'].map(m => (
                <div key={m} className="flex items-center gap-1.5 text-[9px] text-slate-600">
                  <Zap className="w-2.5 h-2.5 text-slate-700" />
                  {m}
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 bg-slate-900/40 border border-slate-800/40 rounded-sm">
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Security</div>
            <p className="text-[9px] text-slate-600 leading-relaxed">
              {provider.nativeInTraide
                ? 'Data stored securely within Traide. No external connection required.'
                : 'Imported data is stored securely in your private account. Only you can access it.'}
            </p>
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 flex-shrink-0">
          {provider.nativeInTraide ? (
            <div className="text-center text-[9px] text-slate-600 py-1">Integrated natively — always active.</div>
          ) : (
            <button onClick={() => { onImport(); onClose(); }}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-slate-800/60 border border-slate-700/60 text-slate-300 text-[10px] rounded-sm hover:bg-slate-800 transition-all">
              <Upload className="w-3.5 h-3.5" />
              Import {provider.name} Statement
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Provider Row ────────────────────────────────────────────────────────────
function ProviderRow({ provider, onSelect, onImport, variant = 'default' }) {
  const statusKey = provider.nativeInTraide ? 'active'
    : provider.adapter_status === 'manual_only' ? 'manual_only'
    : 'available';

  const isImportCompat = variant === 'import_compatible';

  return (
    <div className={`flex items-center gap-3 p-3 border rounded-sm transition-all group
      ${isImportCompat
        ? 'border-slate-800/40 hover:border-slate-700/50 bg-transparent'
        : 'border-slate-800/50 bg-slate-900/30 hover:border-slate-700/60'}`}>
      <ProviderIcon provider={provider} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className={`font-semibold ${isImportCompat ? 'text-[10px] text-slate-400' : 'text-[11px] text-slate-300'}`}>
            {provider.name}
          </span>
          {provider.nativeInTraide && (
            <span className="text-[7px] px-1 py-0.5 bg-blue-950/20 text-blue-500 border border-blue-900/30 rounded-sm font-mono">Built-in</span>
          )}
        </div>
        <div className="flex flex-wrap gap-1 mt-0.5">
          {provider.support_badges?.slice(0, 4).map(b => <SupportBadge key={b} label={b} />)}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        <StatusBadge statusKey={statusKey} />
        {provider.supports_csv_import && (
          <button onClick={(e) => { e.stopPropagation(); onImport(); }}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 border border-slate-700 text-slate-300 text-[9px] rounded-sm hover:bg-slate-700 transition-all">
            <Upload className="w-2.5 h-2.5" />
            Import
          </button>
        )}
        <button onClick={() => onSelect(provider)} className="p-1 text-slate-700 hover:text-slate-400 transition-colors">
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Summary Bar ─────────────────────────────────────────────────────────────
function SummaryBar({ accounts, lastImport }) {
  const totalCapital = accounts.reduce((s, a) => s + (a.size || 0), 0);
  const now = new Date();
  const syncTime = `${String(now.getUTCHours()).padStart(2,'0')}:${String(now.getUTCMinutes()).padStart(2,'0')} UTC`;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 p-3 bg-slate-900/30 border border-slate-800/40 rounded-sm">
      <div className="flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span className="text-[9px] font-mono text-slate-500">Manual Active</span>
      </div>
      <div className="w-px h-3 bg-slate-800 hidden sm:block" />
      <span className="text-[9px] font-mono text-slate-500">{accounts.length} Portfolio{accounts.length !== 1 ? 's' : ''}</span>
      <div className="w-px h-3 bg-slate-800 hidden sm:block" />
      <span className="text-[9px] font-mono text-slate-500">${totalCapital.toLocaleString()} Tracked Capital</span>
      <div className="w-px h-3 bg-slate-800 hidden sm:block" />
      <span className="text-[9px] font-mono text-slate-600">{syncTime}</span>
      {lastImport && (
        <span className="text-[8px] font-mono text-emerald-500 ml-auto">{lastImport.created} trades imported</span>
      )}
      <div className={`ml-auto flex items-center gap-1.5 ${lastImport ? '' : ''}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span className="text-[8px] font-mono text-emerald-400">Healthy</span>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ConnectedAccounts({ accounts = [] }) {
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [lastImport, setLastImport] = useState(null);
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const visibleProviders = PROVIDERS.filter(p => p.is_visible !== false && p.name);
  const manualProviders = visibleProviders.filter(p => p.ui_group === 'manual');
  const importProviders = visibleProviders.filter(p => p.ui_group === 'import_compatible');

  const filteredImport = search
    ? importProviders.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (PROVIDER_CATEGORIES[p.category] || '').toLowerCase().includes(search.toLowerCase()) ||
        p.support_badges?.some(b => b.toLowerCase().includes(search.toLowerCase()))
      )
    : importProviders;

  const visibleImport = showAll ? filteredImport : filteredImport.slice(0, 5);

  return (
    <div className="p-5 bg-[#080c12] border border-slate-800/60 rounded-sm space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Plug className="w-3.5 h-3.5 text-slate-600" />
          <span className="text-[9px] text-slate-600 uppercase tracking-widest font-semibold">Connected Data Providers</span>
        </div>
        <button onClick={() => setShowCsvModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/60 border border-slate-700/60 text-slate-400 text-[9px] rounded-sm hover:bg-slate-800 transition-all">
          <Upload className="w-2.5 h-2.5" />
          Import CSV
        </button>
      </div>

      {/* Summary */}
      <SummaryBar accounts={accounts} lastImport={lastImport} />

      {/* Manual & Import Tools */}
      <div>
        <div className="text-[8px] text-slate-700 uppercase tracking-[0.15em] font-semibold mb-2 flex items-center gap-2">
          <span>Manual & Import</span>
          <div className="flex-1 h-px bg-slate-800/60" />
        </div>
        <div className="space-y-1.5">
          {manualProviders.map(p => (
            <ProviderRow key={p.id} provider={p} onSelect={setSelectedProvider} onImport={() => setShowCsvModal(true)} />
          ))}
        </div>
      </div>

      {/* Connected Brokers — empty state */}
      <div>
        <div className="text-[8px] text-slate-700 uppercase tracking-[0.15em] font-semibold mb-2 flex items-center gap-2">
          <span>Connected Brokers</span>
          <div className="flex-1 h-px bg-slate-800/60" />
        </div>
        <div className="p-4 border border-dashed border-slate-800/50 rounded-sm text-center">
          <div className="text-[10px] text-slate-700 mb-1">No brokers connected</div>
          <p className="text-[9px] text-slate-800 leading-relaxed max-w-xs mx-auto">
            Import a broker statement or create a manual account to start tracking trades.
          </p>
          <button onClick={() => setShowCsvModal(true)}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/60 border border-slate-700/60 text-slate-500 text-[9px] rounded-sm hover:bg-slate-800 transition-all">
            <Upload className="w-2.5 h-2.5" />
            Import Statement
          </button>
        </div>
      </div>

      {/* Import-Compatible Brokers */}
      <div>
        <div className="text-[8px] text-slate-700 uppercase tracking-[0.15em] font-semibold mb-2 flex items-center gap-2">
          <span>Supported Brokers</span>
          <div className="flex-1 h-px bg-slate-800/60" />
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 text-slate-700 pointer-events-none" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter…"
              className="pl-6 pr-2 py-0.5 bg-slate-900 border border-slate-800 rounded-sm text-[9px] text-slate-400 placeholder-slate-700 focus:outline-none focus:border-slate-700 w-24"
            />
          </div>
        </div>
        <p className="text-[9px] text-slate-700 mb-2">Import your statement from any supported broker to power all Traide modules.</p>

        <div className="space-y-1">
          {visibleImport.map(p => (
            <ProviderRow key={p.id} provider={p} variant="import_compatible" onSelect={setSelectedProvider} onImport={() => setShowCsvModal(true)} />
          ))}
          {filteredImport.length === 0 && (
            <div className="text-center py-4 text-[9px] text-slate-700">No brokers match "{search}"</div>
          )}
        </div>

        {!showAll && filteredImport.length > 5 && (
          <button onClick={() => setShowAll(true)}
            className="mt-2 w-full py-1.5 text-[8px] text-slate-700 hover:text-slate-500 border border-slate-800/40 rounded-sm transition-all hover:border-slate-700/60">
            Show {filteredImport.length - 5} more
          </button>
        )}
      </div>

      {/* Architecture note */}
      <div className="flex items-start gap-2 p-3 bg-slate-900/20 border border-slate-800/30 rounded-sm">
        <Zap className="w-3 h-3 text-slate-700 flex-shrink-0 mt-0.5" />
        <p className="text-[9px] text-slate-700 leading-relaxed">
          All imported data automatically powers Journal, Analytics, Compliance, Risk Monitor, and Coach AI.
        </p>
      </div>

      {/* Drawer */}
      {selectedProvider && (
        <ProviderDrawer
          provider={selectedProvider}
          onClose={() => setSelectedProvider(null)}
          onImport={() => { setSelectedProvider(null); setShowCsvModal(true); }}
        />
      )}

      {/* CSV Modal */}
      {showCsvModal && (
        <CsvImportModal
          accounts={accounts}
          onClose={() => setShowCsvModal(false)}
          onSuccess={(result) => { setLastImport(result); setShowCsvModal(false); }}
        />
      )}
    </div>
  );
}