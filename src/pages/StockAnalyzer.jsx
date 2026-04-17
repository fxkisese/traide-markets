import React, { useState, useEffect, useCallback, useRef } from 'react';
import { InvokeLLM } from '@/api/llm';
import { RefreshCw, Search, AlertTriangle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import FundamentalScoreCard from '@/components/stocks/FundamentalScoreCard';
import MetricCards from '@/components/stocks/MetricCards';
import AIExplanation from '@/components/stocks/AIExplanation';
import ModeSelector from '@/components/stocks/ModeSelector';
import { computeScore } from '@/components/stocks/scoringEngine';

const DEFAULT_TICKERS = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN'];
const REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes — fundamentals don't change every 15s

// ── Skeleton placeholders (first-load only) ───────────────────────────────────
function SkeletonLoader() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="bg-slate-800/60 rounded-3xl h-52 w-full" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-slate-800/60 rounded-2xl h-40 w-full" />
        ))}
      </div>
      <div className="bg-slate-800/60 rounded-2xl h-24 w-full" />
    </div>
  );
}

export default function StockAnalyzerPage() {
  const [ticker, setTicker] = useState('AAPL');
  const [inputVal, setInputVal] = useState('AAPL');
  const [mode, setMode] = useState('hybrid');

  // Primary data state — never set to null after first successful fetch
  const [fundamentals, setFundamentals] = useState(null);
  const lastValidDataRef = useRef(null);    // persists across failed refreshes

  const [aiSummary, setAiSummary] = useState('');
  const lastValidSummaryRef = useRef('');

  const [firstLoading, setFirstLoading] = useState(false); // skeleton shown only here
  const [refreshing, setRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [scoreAnim, setScoreAnim] = useState(false);
  const [nextRefreshIn, setNextRefreshIn] = useState(REFRESH_INTERVAL / 1000);

  const isFetchingRef = useRef(false);
  const intervalRef = useRef(null);
  const countdownRef = useRef(null);
  const isTabActiveRef = useRef(true);

  // ── Core fetch ──────────────────────────────────────────────────────────────
  const fetchFundamentals = useCallback(async (isAutoRefresh = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    const hasExistingData = lastValidDataRef.current !== null;

    if (!hasExistingData) {
      setFirstLoading(true);
    } else if (isAutoRefresh) {
      setRefreshing(true); // silent refresh — keep old data visible
    }

    const fetchStart = Date.now();
    console.debug(`[StockAnalyzer] Fetching ${ticker} | mode=${mode} | autoRefresh=${isAutoRefresh}`);

    try {
      const result = await InvokeLLM({
        prompt: `Fetch REAL fundamental data for stock ticker: ${ticker}. Use the latest available financial data.
Return ONLY a JSON object with these exact fields (use null for unavailable data):
{
  "companyName": string,
  "sector": string,
  "revenueGrowthYoY": number (percent),
  "revenueTTM": number (billions USD),
  "epsTTM": number,
  "epsGrowthYoY": number (percent),
  "netProfitMargin": number (percent),
  "freeCashFlow": number (billions USD),
  "debtToEquity": number,
  "roe": number (percent),
  "peRatio": number,
  "pegRatio": number,
  "priceToBook": number,
  "evEbitda": number,
  "earningsSurprises": array of last 4 quarters surprise % (numbers),
  "institutionalOwnershipChange": number (percent change),
  "insiderActivity": string ("buying" | "selling" | "neutral"),
  "industryAvgPE": number,
  "forwardPEGrowth": number (percent, forward guidance),
  "marginExpansion": number (percent YoY change in margin)
}`,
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

      console.debug(`[StockAnalyzer] Fetch OK in ${Date.now() - fetchStart}ms`, result);

      // ✅ Success — update both state and persistent ref
      lastValidDataRef.current = result;
      setFundamentals(result);
      setHasError(false);
      setLastUpdated(new Date());
      setScoreAnim(true);
      setTimeout(() => setScoreAnim(false), 800);

      // AI summary (non-blocking — don't let failure stop UI)
      try {
        const score = computeScore(result, mode);
        const summaryResult = await InvokeLLM({
          prompt: `Write a 3-5 sentence retail-friendly fundamental analysis summary for ${result.companyName || ticker}.
Data: Revenue growth ${result.revenueGrowthYoY ?? 'N/A'}% YoY, Net margin ${result.netProfitMargin ?? 'N/A'}%, 
Debt/Equity ${result.debtToEquity ?? 'N/A'}, ROE ${result.roe ?? 'N/A'}%, P/E ${result.peRatio ?? 'N/A'} vs industry ${result.industryAvgPE ?? 'N/A'}, 
Free cash flow ${result.freeCashFlow ?? 'N/A'}B, EPS growth ${result.epsGrowthYoY ?? 'N/A'}%, Insider activity: ${result.insiderActivity ?? 'N/A'}.
Fundamental score: ${score.total ?? 'N/A'}/100 in ${mode} mode.
Format: "Revenue has grown X% year-over-year. Profit margins are [expanding/contracting]. Debt levels are [low/moderate/high]. The stock is trading [above/below] industry valuation levels. Overall fundamentals are [improving/stable/deteriorating]."
Under 120 words. No jargon. Retail-friendly.`,
        });
        const text = typeof summaryResult === 'string'
          ? summaryResult
          : (summaryResult?.content || summaryResult?.text || '');
        lastValidSummaryRef.current = text;
        setAiSummary(text);
      } catch (summaryErr) {
        console.debug('[StockAnalyzer] AI summary failed (non-critical):', summaryErr);
        // Keep last valid summary
        if (lastValidSummaryRef.current) setAiSummary(lastValidSummaryRef.current);
      }

    } catch (err) {
      console.error(`[StockAnalyzer] Fetch FAILED after ${Date.now() - fetchStart}ms:`, err);
      // ❌ Failure — only show error banner if we have no data at all
      if (lastValidDataRef.current !== null) {
        setFundamentals(lastValidDataRef.current);
        if (lastValidSummaryRef.current) setAiSummary(lastValidSummaryRef.current);
        // Don't set hasError — silently keep old data; no scary banner on auto-refresh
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

  // ── Reset on ticker/mode change ─────────────────────────────────────────────
  useEffect(() => {
    setHasError(false);
    setAiSummary('');
    lastValidSummaryRef.current = '';
    fetchFundamentals(false);
  }, [ticker]); // Only re-fetch on ticker change; mode just recalculates score locally

  // ── Auto-refresh interval ───────────────────────────────────────────────────
  useEffect(() => {
    const handleVisibility = () => {
      isTabActiveRef.current = !document.hidden;
      // Resume immediately when tab becomes active
      if (!document.hidden) {
        setNextRefreshIn(REFRESH_INTERVAL / 1000);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Interval to trigger refresh
    intervalRef.current = setInterval(() => {
      if (isTabActiveRef.current && !isFetchingRef.current) {
        fetchFundamentals(true);
      }
    }, REFRESH_INTERVAL);

    // Countdown display ticker
    countdownRef.current = setInterval(() => {
      if (isTabActiveRef.current) {
        setNextRefreshIn(prev => (prev <= 1 ? REFRESH_INTERVAL / 1000 : prev - 1));
      }
    }, 1000);

    return () => {
      clearInterval(intervalRef.current);
      clearInterval(countdownRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchFundamentals]);

  // ── Derived values ──────────────────────────────────────────────────────────
  const displayData = fundamentals ?? lastValidDataRef.current;
  const score = displayData ? computeScore(displayData, mode) : null;
  const isFirstLoad = firstLoading && displayData === null;

  const handleSearch = (e) => {
    e.preventDefault();
    const t = inputVal.trim().toUpperCase();
    if (t && t !== ticker) {
      lastValidDataRef.current = null; // allow skeleton on new ticker
      setFundamentals(null);
      setTicker(t);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* ── Sticky Header ── */}
      <div className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur-xl border-b border-slate-800 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-white truncate">Stock Fundamental Analyzer</h1>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Clock className="w-3 h-3" />
              Fundamentals only · auto-refresh in {nextRefreshIn}s
            </p>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              value={inputVal}
              onChange={e => setInputVal(e.target.value.toUpperCase())}
              placeholder="Ticker"
              className="bg-slate-800 border-slate-700 text-white w-28 uppercase"
              maxLength={10}
            />
            <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700">
              <Search className="w-4 h-4" />
            </Button>
          </form>

          {/* Quick picks */}
          <div className="flex gap-1 flex-wrap">
            {DEFAULT_TICKERS.map(t => (
              <button
                key={t}
                onClick={() => {
                  if (t !== ticker) {
                    lastValidDataRef.current = null;
                    setFundamentals(null);
                    setTicker(t);
                    setInputVal(t);
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  ticker === t ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Refresh status */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
            <RefreshCw className={`w-3.5 h-3.5 flex-shrink-0 ${refreshing ? 'animate-spin text-blue-400' : ''}`} />
            {refreshing
              ? <span className="text-blue-400">Updating...</span>
              : lastUpdated
              ? <span className="hidden sm:inline">{lastUpdated.toLocaleTimeString()}</span>
              : null}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        {/* Mode selector — ALWAYS visible */}
        <ModeSelector mode={mode} onChange={setMode} />

        {/* Error banner — only shows when first load fails with zero data */}
        {hasError && !fundamentals && (
          <div className="flex items-center gap-3 bg-yellow-900/25 border border-yellow-700/40 rounded-xl px-4 py-3 text-sm text-yellow-300">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>
              Could not load data for <strong>{ticker}</strong>. Retrying in {nextRefreshIn}s.
            </span>
          </div>
        )}

        {/* Last updated badge — always visible when data exists */}
        {lastUpdated && !hasError && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Clock className="w-3 h-3" />
            Last updated: {lastUpdated.toLocaleTimeString()}
          </div>
        )}

        {/* ── Content ── */}
        {isFirstLoad ? (
          <SkeletonLoader />
        ) : displayData && score ? (
          <>
            <FundamentalScoreCard
              score={score}
              company={displayData.companyName || ticker}
              sector={displayData.sector}
              mode={mode}
              animate={scoreAnim}
              lastUpdated={lastUpdated}
            />
            <MetricCards fundamentals={displayData} mode={mode} score={score} />
            <AIExplanation summary={aiSummary} loading={refreshing && !aiSummary} />
          </>
        ) : firstLoading ? (
          <SkeletonLoader />
        ) : (
          // No data yet, not loading — shouldn't normally appear
          <div className="text-center py-20 text-slate-500 text-sm">
            Enter a ticker symbol to begin analysis
          </div>
        )}
      </div>
    </div>
  );
}