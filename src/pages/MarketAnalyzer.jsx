import React, { useState, useEffect, useCallback, useRef } from 'react';
import { InvokeLLM } from '@/api/llm';
import { RefreshCw, Search, AlertTriangle, Clock, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import FundamentalScoreCard from '@/components/stocks/FundamentalScoreCard';
import MetricCards from '@/components/stocks/MetricCards';
import AIExplanation from '@/components/stocks/AIExplanation';
import ModeSelector from '@/components/stocks/ModeSelector';
import { computeScore } from '@/components/stocks/scoringEngine';

const DEFAULT_INSTRUMENTS = {
  forex: ['EURUSD', 'GBPUSD', 'USDJPY'],
  stocks: ['AAPL', 'MSFT', 'GOOGL'],
  commodities: ['XAUUSD', 'XAGUSD', 'CL'],
  indices: ['SPX', 'NDX', 'DJI'],
  crypto: ['BTCUSD', 'ETHUSD'],
};

const REFRESH_INTERVAL = 5 * 60 * 1000;

function SkeletonLoader() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="bg-slate-800/60 rounded-sm h-52 w-full" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-slate-800/60 rounded-sm h-40 w-full" />
        ))}
      </div>
    </div>
  );
}

export default function MarketAnalyzerPage() {
  const [ticker, setTicker] = useState('AAPL');
  const [inputVal, setInputVal] = useState('AAPL');
  const [mode, setMode] = useState('hybrid');
  const [fundamentals, setFundamentals] = useState(null);
  const lastValidDataRef = useRef(null);
  const [aiSummary, setAiSummary] = useState('');
  const lastValidSummaryRef = useRef('');
  const [firstLoading, setFirstLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [scoreAnim, setScoreAnim] = useState(false);
  const [nextRefreshIn, setNextRefreshIn] = useState(REFRESH_INTERVAL / 1000);
  const isFetchingRef = useRef(false);
  const intervalRef = useRef(null);
  const countdownRef = useRef(null);
  const isTabActiveRef = useRef(true);

  const fetchFundamentals = useCallback(async (isAutoRefresh = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    const hasExistingData = lastValidDataRef.current !== null;
    if (!hasExistingData) setFirstLoading(true);
    else if (isAutoRefresh) setRefreshing(true);

    try {
      const result = await InvokeLLM({
        prompt: `Fetch REAL fundamental data for instrument: ${ticker}. Detect if this is a stock, forex pair, commodity, index, or crypto. Adapt the metrics accordingly. For non-stocks, use relevant metrics (e.g., forex: spread dynamics, commodities: supply/demand, crypto: network activity). Return JSON with available fields, null for unavailable.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: 'object',
          properties: {
            companyName: { type: 'string' },
            sector: { type: 'string' },
            revenueGrowthYoY: { type: 'number' },
            revenueTTM: { type: 'number' },
            epsTTM: { type: 'number' },
            epsGrowthYoY: { type: 'number' },
            netProfitMargin: { type: 'number' },
            freeCashFlow: { type: 'number' },
            debtToEquity: { type: 'number' },
            roe: { type: 'number' },
            peRatio: { type: 'number' },
            pegRatio: { type: 'number' },
            priceToBook: { type: 'number' },
            evEbitda: { type: 'number' },
            earningsSurprises: { type: 'array', items: { type: 'number' } },
            institutionalOwnershipChange: { type: 'number' },
            insiderActivity: { type: 'string' },
            industryAvgPE: { type: 'number' },
            forwardPEGrowth: { type: 'number' },
            marginExpansion: { type: 'number' },
          },
        },
      });

      lastValidDataRef.current = result;
      setFundamentals(result);
      setHasError(false);
      setLastUpdated(new Date());
      setScoreAnim(true);
      setTimeout(() => setScoreAnim(false), 800);

      try {
        const score = computeScore(result, mode);
        const summaryResult = await InvokeLLM({
          prompt: `Write a 3-5 sentence fundamental analysis summary for ${result.companyName || ticker}. Fundamental score: ${score.total ?? 'N/A'}/100 in ${mode} mode. Be retail-friendly, under 120 words.`,
        });
        const text = typeof summaryResult === 'string' ? summaryResult : (summaryResult?.content || summaryResult?.text || '');
        lastValidSummaryRef.current = text;
        setAiSummary(text);
      } catch (summaryErr) {
        if (lastValidSummaryRef.current) setAiSummary(lastValidSummaryRef.current);
      }
    } catch (err) {
      if (lastValidDataRef.current !== null) {
        setFundamentals(lastValidDataRef.current);
        if (lastValidSummaryRef.current) setAiSummary(lastValidSummaryRef.current);
      } else {
        setHasError(true);
      }
    } finally {
      isFetchingRef.current = false;
      setFirstLoading(false);
      setRefreshing(false);
      setNextRefreshIn(REFRESH_INTERVAL / 1000);
    }
  }, [ticker, mode]);

  useEffect(() => {
    setHasError(false);
    setAiSummary('');
    lastValidSummaryRef.current = '';
    fetchFundamentals(false);
  }, [ticker]);

  useEffect(() => {
    const handleVisibility = () => {
      isTabActiveRef.current = !document.hidden;
      if (!document.hidden) setNextRefreshIn(REFRESH_INTERVAL / 1000);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    intervalRef.current = setInterval(() => {
      if (isTabActiveRef.current && !isFetchingRef.current) fetchFundamentals(true);
    }, REFRESH_INTERVAL);
    countdownRef.current = setInterval(() => {
      if (isTabActiveRef.current) setNextRefreshIn(prev => (prev <= 1 ? REFRESH_INTERVAL / 1000 : prev - 1));
    }, 1000);
    return () => {
      clearInterval(intervalRef.current);
      clearInterval(countdownRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchFundamentals]);

  const displayData = fundamentals ?? lastValidDataRef.current;
  const score = displayData ? computeScore(displayData, mode) : null;
  const isFirstLoad = firstLoading && displayData === null;

  const handleSearch = (e) => {
    e.preventDefault();
    const t = inputVal.trim().toUpperCase();
    if (t && t !== ticker) {
      lastValidDataRef.current = null;
      setFundamentals(null);
      setTicker(t);
    }
  };

  const allDefaults = Object.values(DEFAULT_INSTRUMENTS).flat();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-0">
          <p className="text-[9px] text-slate-700 uppercase tracking-[0.2em] mb-0.5">Traide Markets · Analysis</p>
          <h1 className="text-xl font-bold text-white tracking-tight">Market Analyzer</h1>
          <p className="text-[10px] text-slate-600 flex items-center gap-1.5 mt-0.5">
            <Clock className="w-3 h-3" />
            Multi-market research · auto-refresh in {nextRefreshIn}s
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <Input value={inputVal} onChange={e => setInputVal(e.target.value.toUpperCase())} placeholder="Symbol" className="bg-slate-800 border-slate-700 text-white w-28 uppercase" maxLength={10} />
          <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700"><Search className="w-4 h-4" /></Button>
        </form>

        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-blue-400' : ''}`} />
          {refreshing ? <span className="text-blue-400">Updating...</span> : lastUpdated ? <span className="hidden sm:inline">{lastUpdated.toLocaleTimeString()}</span> : null}
        </div>
      </div>

      {/* Quick picks */}
      <div className="flex gap-1 flex-wrap">
        {allDefaults.map(t => (
          <button key={t} onClick={() => { if (t !== ticker) { lastValidDataRef.current = null; setFundamentals(null); setTicker(t); setInputVal(t); } }}
            className={`px-2.5 py-1 rounded-sm text-[10px] font-mono transition-colors ${ticker === t ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
            {t}
          </button>
        ))}
      </div>

      <ModeSelector mode={mode} onChange={setMode} />

      {hasError && !fundamentals && (
        <div className="flex items-center gap-3 bg-amber-950/20 border border-amber-800/30 rounded-sm px-4 py-3 text-sm text-amber-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>Could not load data for <strong>{ticker}</strong>. Retrying in {nextRefreshIn}s.</span>
        </div>
      )}

      {lastUpdated && !hasError && (
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <Clock className="w-3 h-3" />
          Last updated: {lastUpdated.toLocaleTimeString()}
        </div>
      )}

      {isFirstLoad ? <SkeletonLoader /> : displayData && score ? (
        <>
          <FundamentalScoreCard score={score} company={displayData.companyName || ticker} sector={displayData.sector} mode={mode} animate={scoreAnim} lastUpdated={lastUpdated} />
          <MetricCards fundamentals={displayData} mode={mode} score={score} />
          <AIExplanation summary={aiSummary} loading={refreshing && !aiSummary} />
        </>
      ) : firstLoading ? <SkeletonLoader /> : (
        <div className="text-center py-20 border border-slate-800/60 rounded-sm bg-[#0d1117]">
          <TrendingUp className="w-8 h-8 text-slate-800 mx-auto mb-3" />
          <div className="text-xs text-slate-700 mb-1">Search any market to begin analysis</div>
          <div className="text-[10px] text-slate-800">Stocks · Forex · Commodities · Indices · Crypto</div>
        </div>
      )}
    </div>
  );
}