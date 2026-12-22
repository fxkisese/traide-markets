import { useMemo, useState } from 'react';
import { Compass, Coins, ArrowLeftRight, Target, Receipt, ShieldAlert, Layers, Footprints } from 'lucide-react';
import { Card, CardHeader, Badge, Tabs } from '../ui';
import { useLivePrices } from '../market/useLivePrice';
import { priceStore, generateHistory, hasRealHistory } from '../market/priceEngine';
import { useEntityList } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { useNSEBoard } from './NSEListings';
import { NSE_STOCKS, STOCK_MAP, DEFAULT_FEE_RATE } from './nseData';
import * as K from './nseKnowledge';
import { DividendsLens, ReturnsLens, GoalLens, CostsLens, RiskLens, PassiveLens, StartLens } from './NSEIntelLenses';
import { cn, fmtPct, groupBy, sum } from '../../lib/utils';

const HIST_DAYS = 400; // all of the feed's daily closes (about 14 months)

const LENSES = [
  { value: 'dividends', label: 'Dividends', icon: Coins, C: DividendsLens },
  { value: 'returns', label: 'Returns & FX', icon: ArrowLeftRight, C: ReturnsLens },
  { value: 'goal', label: 'Your goal', icon: Target, C: GoalLens },
  { value: 'costs', label: 'Costs', icon: Receipt, C: CostsLens },
  { value: 'risk', label: 'Risk & flows', icon: ShieldAlert, C: RiskLens },
  { value: 'passive', label: 'Passive & diversify', icon: Layers, C: PassiveLens },
  { value: 'start', label: 'Getting started', icon: Footprints, C: StartLens },
];

/**
 * Everything the lenses read, in one place: a price per tracked stock (feed, else the exchange's
 * snapshot), real daily closes where the feed has them, USD/KES, the board, the user's fee rate
 * and open NSE holdings. Recomputed when prices update.
 */
function useIntelData() {
  const quotes = useLivePrices();
  const board = useNSEBoard();
  const { user } = useAuth();
  const { data: trades = [] } = useEntityList('NSETrade');
  const sim = priceStore.isSimulated;

  return useMemo(() => {
    const hist = (t) => (sim || hasRealHistory(t) ? generateHistory(t, HIST_DAYS) : null);
    const priceOf = (t) => K.nsePrice(t, quotes[t], sim);
    const stocks = NSE_STOCKS.filter((s) => !K.isSuspended(s.ticker)).map((s) => {
      const p = priceOf(s.ticker);
      return { stock: s, price: p.price, source: p.source, candles: hist(s.ticker) };
    });
    const sources = new Set(stocks.map((r) => r.source));
    const fxq = quotes.USDKES;
    const fxRate = fxq && Number.isFinite(fxq.price) && (sim || (fxq.real && !fxq.unavailable)) ? fxq.price : null;
    const holdings = Object.entries(groupBy(trades.filter((t) => t.status === 'open'), 'ticker')).map(([t, lots]) => {
      const px = priceOf(t)?.price ?? 0;
      return { ticker: t, sector: STOCK_MAP[t]?.sector || 'Other', value: sum(lots, (l) => l.quantity) * px };
    }).filter((h) => h.value > 0);
    const rate = Number(user?.fee_rate);
    return {
      sim, stocks, holdings, board,
      priceSource: sources.size === 1 ? [...sources][0] : 'mixed',
      fxRate, fxCandles: hist('USDKES'),
      feeRate: Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_FEE_RATE,
      feeFromProfile: Number.isFinite(rate) && rate > 0,
      election: K.electionCycle(),
      liquidity: K.liquidityProfile(board.rows),
      passive: K.passiveOptions(),
    };
  }, [quotes, board, user, trades, sim]);
}

/** Four headline reads; each opens the lens behind it. */
function KeyReads({ data, onOpen }) {
  const profiles = data.stocks.map((r) => K.dividendProfile(r.stock, r.price));
  const covered = profiles.filter((p) => p.verdict === 'sustainable').sort((a, b) => b.yield - a.yield)[0];
  const traps = profiles.filter((p) => p.trap).length;
  const fx = K.changeOver(data.fxCandles, 365, data.fxRate);
  const fxMove = fx ? K.kesMoveVsUsd(fx.from, fx.to) : null;
  const cost = K.tradeCost({ price: 100, shares: 100, rate: data.feeRate });
  const e = data.election;
  const tiles = [
    {
      lens: 'dividends', label: 'Best covered yield',
      value: covered ? `${covered.ticker} ${covered.yield.toFixed(1)}%` : '—',
      sub: `${covered ? `cover ${covered.cover.toFixed(1)}× · ` : 'no covered payer found · '}${traps} possible yield trap${traps === 1 ? '' : 's'}`,
    },
    {
      lens: 'returns', label: 'Shilling vs USD, 1 year',
      value: fxMove == null ? '—' : fmtPct(fxMove, 1), tone: fxMove == null ? null : fxMove >= 0 ? 'text-emerald-400' : 'text-rose-400',
      sub: fxMove == null ? 'USD/KES history unavailable' : fxMove >= 0 ? 'added to returns counted in dollars' : 'taken off returns counted in dollars',
    },
    {
      lens: 'costs', label: 'Round trip at your rate',
      value: `${cost.roundTrip.toFixed(2)}%`,
      sub: `rise needed to break even · ${(data.feeRate * 100).toFixed(2)}% per side`,
    },
    {
      lens: 'risk', label: 'Kenya votes in',
      value: `${e.daysTo} days`,
      sub: `${e.phase.label} · ${e.next.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <button key={t.lens} type="button" onClick={() => onOpen(t.lens)} className="card card-hover p-3.5 text-left">
          <p className="label">{t.label}</p>
          <p className={cn('mt-2 truncate text-xl font-semibold text-slate-50', t.tone)}>{t.value}</p>
          <p className="mt-1 text-2xs leading-snug text-slate-500">{t.sub}</p>
        </button>
      ))}
    </div>
  );
}

const SOURCE_BADGE = { feed: ['emerald', 'feed prices'], snapshot: ['slate', 'NSE close snapshot'], demo: ['amber', 'demo data'], mixed: ['slate', 'feed + NSE snapshot'] };

/** The NSE Hub's investor intelligence: what drives a return on the NSE, computed for today's market. */
export default function NSEInvestorIntel() {
  const data = useIntelData();
  const [lens, setLens] = useState('dividends');
  const open = (v) => setLens(v);
  const { C } = LENSES.find((l) => l.value === lens);
  const [tone, label] = SOURCE_BADGE[data.priceSource] || SOURCE_BADGE.mixed;
  return (
    <section data-tour="nse-investor-intel" className="space-y-3" aria-label="Investor intelligence">
      <KeyReads data={data} onOpen={open} />
      <Card>
        <CardHeader label="Price, dividends, the shilling, costs and politics" title="Investor intelligence" icon={Compass} actions={<Badge tone={tone}>{label}</Badge>} />
        <div className="border-b border-slate-800 px-4 py-2.5">
          <Tabs size="sm" value={lens} onChange={open} tabs={LENSES.map(({ value, label: l, icon }) => ({ value, label: l, icon }))} />
        </div>
        <div key={lens} className="animate-fadeUp p-4"><C data={data} /></div>
      </Card>
    </section>
  );
}
