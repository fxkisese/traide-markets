import { createHash } from 'node:crypto';
import { createCache } from './cache.js';
import { tagHeadline } from '../src/lib/newsTags.js';
import { COUNTRY_CURRENCY, CURRENCY_COUNTRY } from '../src/lib/calendar.js';
import { INSTRUMENTS } from '../src/lib/instruments.js';

/**
 * Economic calendar and market news for the app (GET /api/market/calendar, /api/market/news),
 * behind one interface like the prices in server/market.js. Keys stay on the server.
 *
 * Calendar
 *   Finnhub (FINNHUB_API_KEY, if the plan includes the economic calendar): times, impact,
 *     actual / forecast / previous; refreshed every 10 minutes, every 2 around releases.
 *   Forex Factory weekly feed (free, no key): times, impact, forecast and previous for this week.
 *     It has no actual values. Fetched at most every 30 minutes, as its publisher asks.
 * News
 *   Publishers' RSS feeds (free, no key), plus Finnhub market and company news when a key is set.
 *   Each headline is tagged with the instruments and currencies it is about (src/lib/newsTags.js).
 *
 * Everything fetched is saved in market_cache. When a source fails, the last saved copy is served
 * with stale: true, so the page shows it as delayed instead of breaking.
 */

const FF_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const FINNHUB = 'https://finnhub.io/api/v1';
const UA = 'TraideMarkets/1.0 (+https://www.traidemarkets.trade)';

export const RSS_FEEDS = [
  { url: 'https://www.forexlive.com/feed/news', source: 'ForexLive', hint: 'forex' },
  { url: 'https://www.fxstreet.com/rss/news', source: 'FXStreet', hint: 'forex' },
  { url: 'https://www.cnbc.com/id/20910258/device/rss/rss.html', source: 'CNBC', hint: null },
  { url: 'https://feeds.bloomberg.com/markets/news.rss', source: 'Bloomberg', hint: null },
  { url: 'https://feeds.marketwatch.com/marketwatch/marketpulse/', source: 'MarketWatch', hint: 'stocks' },
  { url: 'https://www.investing.com/rss/news_25.rss', source: 'Investing.com', hint: 'stocks' },
  { url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', source: 'CoinDesk', hint: 'crypto' },
  { url: 'https://cointelegraph.com/rss', source: 'Cointelegraph', hint: 'crypto' },
];

/*
 * Today's briefing: for each market in the mood (src/lib/marketMood.js), the latest stories from the
 * big financial publishers, found with a Google News search limited to their sites. Kept apart from
 * the general headlines (they would crowd them out) and fetched every 15 minutes. Each story keeps
 * its publisher's name; its link goes through Google News to the publisher's page.
 */
export const DRIVER_SITES = ['reuters.com', 'bloomberg.com', 'wsj.com', 'ft.com', 'apnews.com', 'cnbc.com'];
export const DRIVER_FEEDS = [
  { key: 'stocks', q: '("S&P 500" OR Nasdaq OR "Wall Street" OR "US stocks" OR "stock futures")' },
  { key: 'gold', q: 'gold (price OR prices OR bullion OR futures)' },
  { key: 'yen', q: '(yen OR "Bank of Japan")' },
  { key: 'oil', q: '("oil prices" OR "oil futures" OR crude OR Brent OR OPEC)' },
  { key: 'dollar', q: '("U.S. dollar" OR "US dollar" OR "dollar index" OR greenback OR "the dollar")' },
  { key: 'crypto', q: '(bitcoin OR BTC)' },
];
export const googleNewsUrl = (q, sites = DRIVER_SITES, days = 2) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(`${q} (${sites.map((s) => `site:${s}`).join(' OR ')}) when:${days}d`)}&hl=en-US&gl=US&ceid=US:en`;
const DRIVER_EACH = 8;
const DRIVERS_EVERY = 15 * 60_000;

const MIN = 60_000;
const HOUR = 60 * MIN;
const CAL_KEY = 'news:calendar:v1';
const NEWS_KEY = 'news:headlines:v1';
const KEEP_DAYS = 14;
const NEWS_MAX_AGE = 48 * HOUR;
const NEWS_MAX = 150;
const RETRY_MS = 2 * MIN; // after a failed fetch, wait at least this long before trying again
const RELOAD_MS = MIN; // re-read the shared cache at most this often (other instances may have refreshed it)

const hash = (s) => createHash('sha1').update(s).digest('base64url').slice(0, 16);
const str = (v) => (v == null || v === '' ? null : String(v).trim() || null);

function denied(status) { const e = new Error(`refused (${status})`); e.denied = true; return e; }

async function getText(fetchImpl, url, { accept = '*/*', timeoutMs = 10_000 } = {}) {
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ac && setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: ac?.signal });
    if (res.status === 401 || res.status === 403) throw denied(res.status);
    if (res.status === 429) throw new Error('rate limited');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('timed out');
    throw e;
  } finally { if (timer) clearTimeout(timer); }
}
const getJSON = async (fetchImpl, url) => {
  const text = await getText(fetchImpl, url, { accept: 'application/json' });
  try { return JSON.parse(text); } catch { throw new Error('unreadable response'); }
};

// ---- calendar sources --------------------------------------------------------

const IMPACT = { high: 'high', medium: 'medium', med: 'medium', moderate: 'medium', low: 'low', holiday: 'holiday', non: 'low', none: 'low', 3: 'high', 2: 'medium', 1: 'low' };

async function forexFactory(fetchImpl) {
  const rows = await getJSON(fetchImpl, FF_URL);
  if (!Array.isArray(rows)) throw new Error('unexpected calendar format');
  return rows.map((r) => {
    const t = Date.parse(r.date);
    if (!Number.isFinite(t) || !r.title) return null;
    const cur = String(r.country || '').toUpperCase();
    return {
      id: `ff:${hash(`${cur}|${r.title}|${r.date}`)}`,
      time: new Date(t).toISOString(),
      currency: cur && cur !== 'ALL' ? cur : null,
      country: CURRENCY_COUNTRY[cur] || null,
      title: String(r.title).trim(),
      impact: IMPACT[String(r.impact || '').toLowerCase()] || 'low',
      actual: str(r.actual), forecast: str(r.forecast), previous: str(r.previous),
      source: 'Forex Factory',
    };
  }).filter(Boolean);
}

const fmtNum = (v, unit) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  const base = Number.isFinite(n) ? String(Number(n.toFixed(4))) : String(v);
  const u = String(unit || '').trim();
  return !u ? base : u === '%' || u.length === 1 ? `${base}${u}` : `${base} ${u}`;
};

async function finnhubCalendar(fetchImpl, key, now) {
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const body = await getJSON(fetchImpl, `${FINNHUB}/calendar/economic?from=${day(now - 7 * 864e5)}&to=${day(now + 7 * 864e5)}&token=${encodeURIComponent(key)}`);
  const rows = body?.economicCalendar ?? body?.result ?? body;
  if (!Array.isArray(rows)) throw new Error('unexpected calendar format');
  return rows.map((r) => {
    const raw = String(r.time || '');
    const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`);
    if (!Number.isFinite(t) || !r.event) return null;
    const country = String(r.country || '').toUpperCase() || null;
    return {
      id: `fh:${hash(`${country}|${r.event}|${raw}`)}`,
      time: new Date(t).toISOString(),
      currency: COUNTRY_CURRENCY[country] || null,
      country: country === 'EMU' || country === 'EZ' || country === 'EA' ? 'EU' : country === 'UK' ? 'GB' : country,
      title: String(r.event).trim(),
      impact: IMPACT[String(r.impact ?? '').toLowerCase()] || 'low',
      actual: fmtNum(r.actual, r.unit), forecast: fmtNum(r.estimate ?? r.forecast, r.unit), previous: fmtNum(r.prev ?? r.previous, r.unit),
      source: 'Finnhub',
    };
  }).filter(Boolean);
}

// ---- news sources ------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
export function decodeXml(s = '') {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z#0-9]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function parseDate(s, now) {
  const v = String(s || '').trim();
  let t = Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(v) ? `${v.replace(' ', 'T')}Z` : v);
  if (!Number.isFinite(t)) return null;
  if (t > now + 5 * MIN) t = now; // a feed's clock ahead of ours
  return t;
}

// Publishers' names as an aggregator spells them, shortened to how they are known.
const PUBLISHERS = { 'bloomberg.com': 'Bloomberg', 'financial times': 'Financial Times', wsj: 'WSJ', 'the wall street journal': 'WSJ', 'ap news': 'AP', 'cnbc.com': 'CNBC' };
function publisherName(raw) {
  const r = String(raw || '').trim();
  return r ? { raw: r, name: PUBLISHERS[r.toLowerCase()] || r } : null;
}

/** Headlines from an RSS (or Atom) document. */
export function parseFeed(xml, feed, now = Date.now()) {
  const out = [];
  for (const m of String(xml).matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    const block = m[0];
    const tag = (name) => { const r = block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i')); return r ? decodeXml(r[1]) : ''; };
    const title = tag('title');
    let link = tag('link');
    if (!/^https?:\/\//i.test(link)) link = (block.match(/<link\b[^>]*href="([^"]+)"/i) || [])[1] || '';
    if (!/^https?:\/\//i.test(link)) { const g = tag('guid'); if (/^https?:\/\//i.test(g)) link = g; }
    const t = parseDate(tag('pubDate') || tag('dc:date') || tag('published') || tag('updated'), now);
    // An aggregator (Google News) names each story's own publisher, and adds " - Publisher" to the title.
    const publisher = publisherName(tag('source'));
    const clean = publisher ? title.replace(new RegExp(`\\s+[-–—|]\\s+${publisher.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '') : title;
    if (!clean || !/^https?:\/\//i.test(link) || t == null) continue;
    out.push({ title: clean.slice(0, 300), url: link.trim(), source: publisher?.name || feed.source, publishedAt: new Date(t).toISOString(), hint: feed.hint, related: [] });
  }
  return out;
}

async function rssHeadlines(fetchImpl, feeds, now) {
  const results = await Promise.allSettled(feeds.map(async (f) => parseFeed(await getText(fetchImpl, f.url, { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' }), f, now)));
  return {
    items: results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])),
    failed: results.map((r, i) => (r.status === 'rejected' ? `${feeds[i].source}: ${r.reason?.message || 'failed'}` : null)).filter(Boolean),
  };
}

const COMPANY_NEWS = INSTRUMENTS.filter((i) => i.cls === 'stocks' && i.market === 'US').map((i) => i.symbol);

async function finnhubHeadlines(fetchImpl, key, now) {
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const tok = `token=${encodeURIComponent(key)}`;
  const calls = [
    ...['general', 'forex', 'crypto'].map((c) => ({ url: `${FINNHUB}/news?category=${c}&${tok}`, hint: c === 'general' ? null : c })),
    ...COMPANY_NEWS.map((s) => ({ url: `${FINNHUB}/company-news?symbol=${s}&from=${day(now - 2 * 864e5)}&to=${day(now)}&${tok}`, hint: 'stocks', related: [s] })),
  ];
  const results = await Promise.allSettled(calls.map(async (c) => {
    const rows = await getJSON(fetchImpl, c.url);
    return (Array.isArray(rows) ? rows : []).slice(0, 40).map((r) => {
      const t = Number(r.datetime) * 1000;
      if (!r.headline || !/^https?:\/\//i.test(r.url || '') || !Number.isFinite(t)) return null;
      return { title: decodeXml(r.headline).slice(0, 300), url: r.url, source: r.source || 'Finnhub', publishedAt: new Date(Math.min(t, now)).toISOString(), hint: c.hint, related: [...(c.related || []), ...String(r.related || '').split(',').map((x) => x.trim()).filter(Boolean)] };
    }).filter(Boolean);
  }));
  const deniedAll = results.every((r) => r.status === 'rejected' && r.reason?.denied);
  if (deniedAll) throw denied(403);
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

const normTitle = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 90);

// ---- service -----------------------------------------------------------------

export function createNews({ db, finnhubKey = null, fetchImpl = fetch, cachePrefix = '', feeds = RSS_FEEDS, driverFeeds = DRIVER_FEEDS }) {
  const store = createCache(db, cachePrefix);
  const mem = { cal: null, calAt: 0, news: null, newsAt: 0 };
  let calRun = null;
  let newsRun = null;

  async function current(kind, key) {
    if (!mem[kind] || Date.now() - mem[`${kind}At`] > RELOAD_MS) {
      mem[kind] = (await store.load(key).catch(() => null)) || mem[kind] || {};
      mem[`${kind}At`] = Date.now();
    }
    return mem[kind];
  }
  const persist = (kind, key, data) => { mem[kind] = data; mem[`${kind}At`] = Date.now(); return store.save(key, data).catch((e) => console.warn(`[news] could not save ${kind}:`, e.message)); };

  // -- calendar --
  function calendarInterval(c, now) {
    if (c.source !== 'Finnhub') return 30 * MIN;
    // Around a release that has no actual yet, look again every 2 minutes.
    const waiting = (c.events || []).some((e) => (e.impact === 'high' || e.impact === 'medium') && !e.actual && Date.parse(e.time) <= now && Date.parse(e.time) > now - HOUR);
    const soon = (c.events || []).some((e) => e.impact === 'high' && Date.parse(e.time) > now && Date.parse(e.time) < now + 10 * MIN);
    return waiting || soon ? 2 * MIN : 10 * MIN;
  }

  async function refreshCalendar(c) {
    const now = Date.now();
    const next = { ...c, triedAt: now };
    let events = null;
    let source = null;
    const errors = [];
    let note = c.note || null;
    if (finnhubKey && !(c.finnhubOffUntil > now)) {
      try { events = await finnhubCalendar(fetchImpl, finnhubKey, now); source = 'Finnhub'; note = null; }
      catch (e) {
        if (e.denied) { next.finnhubOffUntil = now + 24 * HOUR; note = 'Your Finnhub plan does not include the economic calendar, so actual values are not available.'; }
        else errors.push(`Finnhub: ${e.message}`);
      }
    }
    if (!events) {
      try { events = await forexFactory(fetchImpl); source = 'Forex Factory'; }
      catch (e) { errors.push(`Forex Factory: ${e.message}`); }
    }
    if (events) {
      const times = events.map((e) => Date.parse(e.time));
      const [from, to] = [Math.min(...times), Math.max(...times)];
      // Replace what this fetch covers; keep older events (the "Past" tab) from earlier fetches.
      const kept = (c.events || []).filter((e) => {
        const t = Date.parse(e.time);
        return t > now - KEEP_DAYS * 864e5 && (t < from || t > to) && !(e.source !== source && t >= from - 864e5);
      });
      Object.assign(next, { events: [...kept, ...events].sort((a, b) => Date.parse(a.time) - Date.parse(b.time)), source, fetchedAt: now, error: null, note });
    } else {
      Object.assign(next, { error: errors.join(' · ') || 'Calendar unavailable', note });
    }
    await persist('cal', CAL_KEY, next);
    return next;
  }

  async function calendar() {
    let c = await current('cal', CAL_KEY);
    const now = Date.now();
    const due = now - (c.fetchedAt || 0) > calendarInterval(c, now) && now - (c.triedAt || 0) > RETRY_MS;
    if (due) c = await (calRun ??= refreshCalendar(c).finally(() => { calRun = null; }));
    const interval = calendarInterval(c, Date.now());
    return {
      source: c.source || null,
      hasActuals: c.source === 'Finnhub',
      updatedAt: c.fetchedAt ? new Date(c.fetchedAt).toISOString() : null,
      stale: !c.fetchedAt || Date.now() - c.fetchedAt > interval * 2 + RETRY_MS,
      refreshSeconds: Math.round(interval / 1000),
      error: c.error || null,
      note: c.note || null,
      events: c.events || [],
    };
  }

  // -- news --
  /* The briefing's per-market stories ({ [key]: headlines }). A market whose search fails or comes back
     empty (Google may refuse for a while) keeps its last list. */
  async function refreshDrivers(n, now) {
    const accept = 'application/rss+xml, application/xml, text/xml';
    const results = await Promise.allSettled(driverFeeds.map(async (f) => parseFeed(await getText(fetchImpl, googleNewsUrl(f.q), { accept }), { source: 'Google News', hint: null }, now)));
    const drivers = { ...(n.drivers || {}) };
    let ok = 0;
    results.forEach((r, i) => {
      const fresh = r.status === 'fulfilled' ? r.value.filter((it) => Date.parse(it.publishedAt) >= now - NEWS_MAX_AGE) : [];
      if (!fresh.length) return;
      ok += 1;
      const seen = new Set();
      drivers[driverFeeds[i].key] = fresh
        .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
        .filter((it) => { const nt = normTitle(it.title); if (seen.has(nt)) return false; seen.add(nt); return true; })
        .slice(0, DRIVER_EACH)
        .map((it) => ({ id: hash(it.url), title: it.title, url: it.url, source: it.source, publishedAt: it.publishedAt, tags: tagHeadline(it.title) }));
    });
    if (!ok && driverFeeds.length) console.warn('[news] publisher searches for the briefing failed; keeping the last ones');
    return { drivers, driversTriedAt: now, ...(ok ? { driversAt: now } : {}) };
  }

  async function refreshNews(n) {
    const now = Date.now();
    const next = { ...n, triedAt: now };
    const driversDue = now - (n.driversTriedAt || 0) > DRIVERS_EVERY;
    const [rss, drivers] = await Promise.all([rssHeadlines(fetchImpl, feeds, now), driversDue ? refreshDrivers(n, now) : null]);
    if (drivers) Object.assign(next, drivers);
    let fresh = rss.items;
    const errors = [...rss.failed];
    let finnhubOk = false;
    if (finnhubKey && !(n.finnhubOffUntil > now)) {
      try { fresh = [...fresh, ...(await finnhubHeadlines(fetchImpl, finnhubKey, now))]; finnhubOk = true; }
      catch (e) { if (e.denied) next.finnhubOffUntil = now + 24 * HOUR; errors.push(`Finnhub: ${e.message}`); }
    }
    if (fresh.length) {
      const byUrl = new Map();
      const titles = new Set();
      for (const it of [...fresh, ...(n.items || [])].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
        if (Date.parse(it.publishedAt) < now - NEWS_MAX_AGE) continue;
        const id = it.id || hash(it.url);
        const nt = normTitle(it.title);
        if (byUrl.has(id) || titles.has(nt)) continue;
        titles.add(nt);
        byUrl.set(id, { id, title: it.title, url: it.url, source: it.source, publishedAt: it.publishedAt, tags: it.tags || tagHeadline(it.title, { hint: it.hint, related: it.related }) });
      }
      const sources = [...new Set(fresh.map((x) => x.source))];
      Object.assign(next, {
        items: [...byUrl.values()].slice(0, NEWS_MAX),
        fetchedAt: now,
        sources: finnhubOk ? ['Finnhub', ...sources.filter((s) => feeds.some((f) => f.source === s))] : sources,
        error: errors.length ? `Some sources failed: ${errors.join(' · ')}` : null,
      });
    } else {
      next.error = errors.join(' · ') || 'News unavailable';
    }
    await persist('news', NEWS_KEY, next);
    return next;
  }

  async function headlines() {
    let n = await current('news', NEWS_KEY);
    const now = Date.now();
    if (now - (n.fetchedAt || 0) > 5 * MIN && now - (n.triedAt || 0) > RETRY_MS) n = await (newsRun ??= refreshNews(n).finally(() => { newsRun = null; }));
    return {
      sources: n.sources || [],
      updatedAt: n.fetchedAt ? new Date(n.fetchedAt).toISOString() : null,
      stale: !n.fetchedAt || Date.now() - n.fetchedAt > 15 * MIN,
      refreshSeconds: 300,
      error: n.error || null,
      items: n.items || [],
      // Stories older than two days are dropped here too, in case the searches have failed since.
      drivers: Object.fromEntries(Object.entries(n.drivers || {}).map(([k, list]) => [k, list.filter((it) => Date.parse(it.publishedAt) >= Date.now() - NEWS_MAX_AGE)])),
    };
  }

  return { calendar, headlines };
}
