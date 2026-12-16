import Anthropic from '@anthropic-ai/sdk';
import { normalizeTrades, summarize, mostTraded } from '../src/lib/journalStats.js';
import { briefingFromFacts } from '../src/lib/briefingTemplate.js';
import { OVERVIEW_SYMBOLS } from '../src/lib/instruments.js';
import { briefingEvents } from '../src/lib/calendar.js';
import { rankHeadlines, userInterests } from '../src/lib/newsTags.js';

/**
 * The dashboard's "Today's briefing" (GET /api/market/briefing).
 *
 * Facts first: live quotes for the user's watchlist and most-traded instruments (or, with neither,
 * a global overview: major indices, key FX, gold, oil, BTC) and their last 30 days of trading.
 * Claude then writes a short briefing from those facts only. Without a configured model, or if
 * the call fails or is declined, the same facts are written up by a fixed template.
 *
 * Model access, server-side only (first one set wins):
 *   ANTHROPIC_API_KEY                                   : the Claude API directly
 *   NEON_AI_GATEWAY_BASE_URL + NEON_AI_GATEWAY_TOKEN    : Claude through the Neon AI Gateway
 * BRIEFING_MODEL overrides the model (default claude-opus-5-5).
 */

const CACHE_MS = 15 * 60_000;
const DAYS = 30;
const DEFAULT_MODEL = 'claude-opus-5-5';

const SYSTEM = `You write the short daily briefing on a retail trader's dashboard.
Use only the facts in the JSON you are given: never invent prices, news, events or causes that are not in it, and give no buy or sell recommendations.
Write Markdown: three or four short paragraphs, each starting with a bold label.
1. **Market summary.** The overall tone across the overview instruments, naming the biggest moves. If a headline in "headlines" plainly explains a move, you may mention it, citing only what the headline says.
2. **Your instruments.** if "personalized" is true, otherwise **Key movers.** The two or three biggest moves among "focus", with price and change. Say "delayed" for any whose status is not "live".
3. **Today's calendar.** Only if "events" is not empty: the next one or two high-impact events with their "time" (already in the user's time zone) and which of the user's "focus" instruments that currency could move, e.g. "US CPI at 15:30: expect volatility on USD pairs and gold". For a released event with an "actual", say whether it beat or missed the forecast ("result"). Never predict direction.
4. **Your trading.** One or two practical points from "perf". If there are no trades, invite them to log their first trade.
Stay under 140 words in total. Plain, direct language.`;

export function createBriefing({ db, market, ai = {}, news = null }) {
  const model = ai.model || DEFAULT_MODEL;
  let client = null;
  let direct = false;
  if (ai.anthropicKey) {
    client = new Anthropic({ apiKey: ai.anthropicKey, timeout: 30_000, maxRetries: 1 });
    direct = true;
  } else if (ai.gatewayUrl && ai.gatewayToken) {
    client = new Anthropic({ apiKey: null, authToken: ai.gatewayToken, baseURL: `${ai.gatewayUrl.replace(/\/+$/, '')}/anthropic`, timeout: 30_000, maxRetries: 1 });
  }
  let modelOffUntil = 0; // after an access error, stop trying for a while instead of slowing every briefing
  let lastModelError = null;
  const cache = new Map(); // email -> { at, key, body }

  const withExtra = (r) => ({ ...(r.extra || {}), ...r });

  async function facts(user, { tz } = {}) {
    const email = user.email;
    const [watch, nseWatch, trades, nse, cal, heads] = await Promise.all([
      db(`select symbol from watchlist_item where created_by = $1 order by sort_order nulls last, created_date`, [email]).catch(() => []),
      db(`select ticker from nse_watchlist where created_by = $1`, [email]).catch(() => []),
      db(`select * from trade where created_by = $1 order by created_date desc limit 1000`, [email]),
      db(`select * from nse_trade where created_by = $1 order by created_date desc limit 1000`, [email]),
      news ? news.calendar().catch(() => null) : null,
      news ? news.headlines().catch(() => null) : null,
    ]);
    const watched = [...new Set([...watch.map((r) => r.symbol), ...nseWatch.map((r) => r.ticker)].filter(Boolean))];
    const data = await market.quotes(watched);
    const q = data.quotes;
    const rows = normalizeTrades(trades.map(withExtra), nse.map(withExtra), { usdKes: q.USDKES?.price });
    const fact = (s) => q[s] && {
      symbol: s, label: data.instruments[s]?.label || s, price: q[s].price,
      changePct: Number.isFinite(q[s].changePct) ? Number(q[s].changePct.toFixed(2)) : null, status: q[s].status,
    };
    const traded = mostTraded(rows, 5).map((t) => t.symbol);
    const focusSymbols = [...new Set([...watched, ...traded])].filter((s) => q[s]).slice(0, 8);
    const personalized = focusSymbols.length > 0;
    const since = Date.now() - DAYS * 864e5;
    const recent = rows.filter((r) => r.status === 'open' || (r.closedAt && Date.parse(r.closedAt) >= since));
    const s = summarize(recent);
    const closedRecent = recent.filter((r) => r.status === 'closed' && r.pnl != null);
    const bestRow = closedRecent.reduce((b, r) => (!b || r.pnl > b.pnl ? r : b), null);
    const worstRow = closedRecent.reduce((w, r) => (!w || r.pnl < w.pnl ? r : w), null);
    const round = (v) => (v == null || !Number.isFinite(v) ? v === Infinity ? 'infinite' : null : Number(v.toFixed(2)));
    // Today's high-impact releases (user's time zone) and the headlines most about their markets.
    const events = cal?.events ? briefingEvents(cal.events, { tz }) : [];
    const interests = userInterests([...watched, ...traded]);
    const headlines = heads?.items ? rankHeadlines(heads.items.filter((h) => Date.now() - Date.parse(h.publishedAt) < 12 * 3600_000), interests).slice(0, 4)
      .map((h) => ({ title: h.title, source: h.source, about: [...h.tags.symbols, ...h.tags.currencies].slice(0, 4), relevantToUser: h.relevant })) : [];
    return {
      asOf: new Date().toISOString(),
      events,
      headlines,
      personalized,
      focus: (personalized ? focusSymbols : OVERVIEW_SYMBOLS).map(fact).filter(Boolean),
      overview: OVERVIEW_SYMBOLS.map(fact).filter(Boolean),
      perf: rows.length ? {
        days: DAYS, closed: s.closed, open: s.open, net: round(s.net), winRate: round(s.winRate),
        profitFactor: s.profitFactor === Infinity ? Infinity : round(s.profitFactor),
        best: round(s.best), bestSymbol: bestRow?.symbol || null, worst: round(s.worst), worstSymbol: worstRow?.symbol || null,
        totalTradesLogged: rows.length,
      } : null,
    };
  }

  async function write(f) {
    if (!client || Date.now() < modelOffUntil) return null;
    const params = {
      model,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Facts (JSON):\n${JSON.stringify({ ...f, perf: f.perf && { ...f.perf, profitFactor: f.perf.profitFactor === Infinity ? 'infinite (no losing trades)' : f.perf.profitFactor } })}` }],
    };
    try {
      // On a direct Claude API connection a declined request is retried on a fallback model.
      const res = direct
        ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
        : await client.messages.create(params);
      if (res.stop_reason === 'refusal') return null;
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
      lastModelError = null;
      return text ? { text, model: res.model } : null;
    } catch (e) {
      lastModelError = e instanceof Anthropic.APIError ? `${e.status ?? ''} ${e.message}`.trim() : e.message;
      // Access and billing errors (bad key, no plan access, no credit) won't clear on a retry: back off.
      const billing = e instanceof Anthropic.APIError && e.status === 400 && /credit balance|billing/i.test(e.message || '');
      if (e instanceof Anthropic.APIError && ([401, 402, 403, 404].includes(e.status) || billing)) modelOffUntil = Date.now() + 3600_000;
      console.warn('[briefing] model unavailable, using the template:', lastModelError.slice(0, 160));
      return null;
    }
  }

  return async function briefing(user, { tz = null } = {}) {
    const f = await facts(user, { tz });
    // Any change to the journal's figures (a trade added, edited or deleted), or a release on
    // today's calendar, writes a new briefing.
    const key = JSON.stringify([f.focus.map((x) => x.symbol), f.perf?.closed, f.perf?.open, f.perf?.totalTradesLogged, f.perf?.net, f.perf?.winRate,
      f.events.map((e) => `${e.title}|${e.time}|${e.released}|${e.actual ?? ''}`), tz]);
    const hit = cache.get(user.email);
    if (hit && hit.key === key && Date.now() - hit.at < CACHE_MS && hit.body.generatedBy === 'claude') return hit.body;
    const written = await write(f);
    const body = {
      text: written?.text || briefingFromFacts(f),
      generatedBy: written ? 'claude' : 'template',
      model: written?.model || null,
      personalized: f.personalized,
      focus: f.focus.map((x) => x.symbol),
      delayed: f.focus.concat(f.overview).some((x) => x.status !== 'live'),
      events: f.events.length,
      asOf: f.asOf,
    };
    cache.set(user.email, { at: Date.now(), key, body });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return body;
  };
}
