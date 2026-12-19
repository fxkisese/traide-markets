/**
 * Trading University lesson format, shared by the app, the server (AI drafts) and the seed script.
 * Plain JavaScript with no imports, so Node can load it directly.
 *
 * Lesson: { slug, track, title, summary, level, minutes, xp, sort_order, status,
 *           sections: [{ h, blocks: [Block] }], quiz: [{ q, options, answer, explanation, image? }],
 *           sources: [{ title, url, kind }] }
 */

export const BLOCK_TYPES = ['text', 'video', 'image', 'chart', 'callout', 'example', 'takeaways', 'apply', 'mindmap'];
/** Block types an AI draft may use (images need a real URL; mind maps are drawn by hand). */
export const AI_BLOCK_TYPES = BLOCK_TYPES.filter((t) => t !== 'image' && t !== 'mindmap');
export const CALLOUT_TONES = ['tip', 'warning', 'mistake', 'kenya'];
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const STATUSES = ['draft', 'published'];
export const SOURCE_KINDS = ['youtube', 'article', 'notes', 'book'];
export const TRACK_COLORS = ['emerald', 'rose', 'blue', 'amber', 'cyan', 'purple'];
export const TRACK_PATHS = ['nse', 'forex', 'both'];
export const ANNOTATION_KINDS = ['zone', 'line', 'point', 'arrow', 'label'];
/** Practice drills an "apply" block can open: each is a preset of the price-action drill (components/university/practice/presets.js). */
export const DRILLS = [
  { value: 'position-sizing', label: 'Position sizing' },
  { value: 'market-structure', label: 'Market structure' },
  { value: 'mark-the-zone', label: 'Mark the zone' },
  { value: 'r-multiple', label: 'R-multiple & expectancy' },
  { value: 'read-the-trend', label: 'Read the trend' },
];
/** App pages an "apply" block can link to. */
export const APPLY_LINKS = [
  { value: '/Journal', label: 'Journal' },
  { value: '/Checklist', label: 'Checklist' },
  { value: '/Psychology', label: 'Psychology' },
  { value: '/NSEHub', label: 'NSE Hub' },
  { value: '/StockAnalyzer', label: 'Stock Analyzer' },
  { value: '/Analytics', label: 'Analytics' },
];
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The 11-character video id from a YouTube watch, youtu.be, shorts, embed or live URL; null otherwise. */
export function youtubeId(url) {
  if (typeof url !== 'string') return null;
  let u;
  try { u = new URL(url.trim()); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const ok = (id) => (/^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : null);
  if (host === 'youtu.be') return ok(u.pathname.slice(1).split('/')[0]);
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') return ok(u.searchParams.get('v'));
    const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
    if (m) return ok(m[2]);
  }
  return null;
}

/** Start time in seconds from a YouTube URL's t= / start= (e.g. 90, 90s, 1m30s), or null. */
export function youtubeStart(url) {
  try {
    const u = new URL(url);
    const t = u.searchParams.get('t') || u.searchParams.get('start');
    if (!t) return null;
    if (/^\d+$/.test(t)) return Number(t);
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    return m ? (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0) : null;
  } catch { return null; }
}

export const youtubeThumb = (id) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
export const isHttpUrl = (s) => typeof s === 'string' && /^https?:\/\/[^\s]+$/i.test(s.trim());

const str = (v, max = 20000) => (v == null ? '' : String(v)).slice(0, max);
const num = (v, fallback = null) => { const n = Number(v); return v === '' || v == null || !Number.isFinite(n) ? fallback : n; };
const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);

function normalizeAnnotation(a) {
  if (!a || typeof a !== 'object') return null;
  const kind = pick(a.kind ?? a.type, ANNOTATION_KINDS, null);
  if (!kind) return null;
  if (kind === 'zone') {
    const from = num(a.from), to = num(a.to);
    if (from == null || to == null) return null;
    return { kind, from: Math.min(from, to), to: Math.max(from, to), label: pick(a.label, ['demand', 'supply'], 'demand'), ...(a.text ? { text: str(a.text, 120) } : {}) };
  }
  if (kind === 'line') {
    const price = num(a.price);
    return price == null ? null : { kind, price, label: str(a.label, 80) };
  }
  const index = num(a.index);
  if (index == null) return null;
  return { kind, index: Math.max(0, Math.round(index)), ...(num(a.price) != null ? { price: num(a.price) } : {}), label: str(a.label ?? a.text, 80), ...(kind === 'arrow' ? { direction: a.direction === 'down' ? 'down' : 'up' } : {}) };
}

/** One block, cleaned. Returns null (and adds a message to errors) when it cannot be used. */
export function normalizeBlock(b, errors = [], where = 'block') {
  if (!b || typeof b !== 'object') { errors.push(`${where}: not an object`); return null; }
  const type = b.type;
  switch (type) {
    case 'text': return str(b.text).trim() ? { type, text: str(b.text) } : (errors.push(`${where}: empty text`), null);
    case 'video': {
      const id = youtubeId(b.url);
      if (!id) { errors.push(`${where}: "${str(b.url, 80)}" is not a YouTube link`); return null; }
      const start = num(b.start) ?? youtubeStart(b.url);
      return { type, url: str(b.url, 500).trim(), ...(start ? { start: Math.max(0, Math.round(start)) } : {}), ...(b.caption ? { caption: str(b.caption, 300) } : {}) };
    }
    case 'image':
      if (!isHttpUrl(b.url) && !/^data:image\//.test(b.url || '')) { errors.push(`${where}: image needs an https:// URL`); return null; }
      return { type, url: str(b.url, 2_100_000).trim(), alt: str(b.alt, 300), ...(b.caption ? { caption: str(b.caption, 300) } : {}) };
    case 'chart': {
      const series = Array.isArray(b.series) ? b.series.map((x) => num(typeof x === 'object' && x ? x.close : x)).filter((x) => x != null).slice(0, 1000) : null;
      const ticker = str(b.ticker, 40).trim().toUpperCase();
      if (!ticker && !series?.length) { errors.push(`${where}: chart needs a ticker or a series`); return null; }
      return {
        type,
        ...(ticker ? { ticker } : {}),
        ...(series?.length ? { series } : {}),
        ...(num(b.range) ? { range: Math.min(1000, Math.max(10, Math.round(num(b.range)))) } : {}),
        ...(b.caption ? { caption: str(b.caption, 300) } : {}),
        annotations: (Array.isArray(b.annotations) ? b.annotations : []).map(normalizeAnnotation).filter(Boolean).slice(0, 30),
      };
    }
    case 'callout':
      return { type, tone: pick(b.tone, CALLOUT_TONES, 'tip'), title: str(b.title, 200), text: str(b.text) };
    case 'example': {
      const rows = (Array.isArray(b.rows) ? b.rows : []).filter(Array.isArray).map((r) => [str(r[0], 200), str(r[1], 200)]).slice(0, 30);
      return { type, title: str(b.title, 300), rows, result: str(b.result, 500) };
    }
    case 'takeaways': {
      const items = (Array.isArray(b.items) ? b.items : []).map((x) => str(x, 400).trim()).filter(Boolean).slice(0, 20);
      return items.length ? { type, items } : (errors.push(`${where}: takeaways need at least one item`), null);
    }
    case 'apply': {
      const drill = DRILLS.some((d) => d.value === b.drill) ? b.drill : null;
      const link = typeof b.link === 'string' && /^\/[A-Za-z0-9/_-]*$/.test(b.link) ? b.link : null;
      return { type, text: str(b.text, 1000), ...(drill ? { drill } : {}), ...(link ? { link } : {}) };
    }
    case 'mindmap': {
      // A central topic with branches; each branch is a title and its points (inline markdown).
      const branches = (Array.isArray(b.branches) ? b.branches : []).map((br) => {
        if (!br || typeof br !== 'object') return null;
        const items = (Array.isArray(br.items) ? br.items : []).map((x) => str(x, 300).trim()).filter(Boolean).slice(0, 12);
        const title = str(br.title, 120).trim();
        return title || items.length ? { title: title || 'Branch', items } : null;
      }).filter(Boolean).slice(0, 12);
      if (!branches.length) { errors.push(`${where}: a mind map needs at least one branch`); return null; }
      return { type, title: str(b.title, 120).trim() || 'Mind map', branches, ...(b.caption ? { caption: str(b.caption, 300) } : {}) };
    }
    default:
      errors.push(`${where}: unknown block type "${str(type, 30)}"`);
      return null;
  }
}

export function normalizeQuizItem(q, errors = [], where = 'question') {
  if (!q || typeof q !== 'object') { errors.push(`${where}: not an object`); return null; }
  const options = (Array.isArray(q.options) ? q.options : []).map((o) => str(o, 300).trim()).filter(Boolean).slice(0, 5);
  const answer = num(q.answer);
  if (!str(q.q).trim()) { errors.push(`${where}: question text is empty`); return null; }
  if (options.length < 2) { errors.push(`${where}: needs 2 to 5 options`); return null; }
  if (answer == null || answer < 0 || answer >= options.length || !Number.isInteger(answer)) { errors.push(`${where}: the correct option is not one of the options`); return null; }
  return { q: str(q.q, 600), options, answer, explanation: str(q.explanation, 1500), ...(isHttpUrl(q.image) ? { image: q.image.trim() } : {}) };
}

export function normalizeSource(s) {
  if (!s || typeof s !== 'object' || !isHttpUrl(s.url)) return null;
  return { title: str(s.title, 300).trim() || s.url.trim(), url: s.url.trim(), kind: pick(s.kind, SOURCE_KINDS, youtubeId(s.url) ? 'youtube' : 'article') };
}

/**
 * Cleans a lesson from any source (editor, AI draft, seed). Converts old { h, body } sections.
 * Returns { lesson, errors }: errors lists what was dropped or is missing; the lesson is usable
 * only when ok is true (a title and at least one section with content).
 */
export function normalizeLesson(raw, { defaults = {} } = {}) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { lesson: null, errors: ['The lesson is not a JSON object.'], ok: false };
  const sections = (Array.isArray(raw.sections) ? raw.sections : []).map((s, si) => {
    if (!s || typeof s !== 'object') return null;
    const blocks = Array.isArray(s.blocks) ? s.blocks : typeof s.body === 'string' ? [{ type: 'text', text: s.body }] : [];
    return { h: str(s.h ?? s.heading ?? s.title, 200).trim() || `Section ${si + 1}`, blocks: blocks.map((b, bi) => normalizeBlock(b, errors, `Section ${si + 1}, block ${bi + 1}`)).filter(Boolean) };
  }).filter(Boolean);
  const lesson = {
    slug: str(raw.slug ?? raw.id ?? defaults.slug, 64).trim().toLowerCase(),
    track: str(raw.track ?? defaults.track, 64).trim(),
    title: str(raw.title, 200).trim(),
    summary: str(raw.summary, 300).trim(),
    level: pick(raw.level, LEVELS, 'Beginner'),
    minutes: num(raw.minutes, 5),
    xp: num(raw.xp, 150),
    sort_order: num(raw.sort_order, defaults.sort_order ?? null),
    status: pick(raw.status, STATUSES, defaults.status ?? 'draft'),
    sections,
    quiz: (Array.isArray(raw.quiz) ? raw.quiz : []).map((q, i) => normalizeQuizItem(q, errors, `Question ${i + 1}`)).filter(Boolean),
    sources: (Array.isArray(raw.sources) ? raw.sources : []).map(normalizeSource).filter(Boolean).slice(0, 30),
  };
  if (!lesson.title) errors.push('The lesson has no title.');
  if (!sections.some((s) => s.blocks.length)) errors.push('The lesson has no content: add at least one block.');
  return { lesson, errors, ok: !!lesson.title && sections.some((s) => s.blocks.length) };
}

/** Problems that block saving (shown in the editor). Warnings from normalizeLesson do not block. */
export function lessonSaveProblems(lesson, { slugs = [], trackSlugs = [] } = {}) {
  const out = [];
  if (!SLUG_RE.test(lesson.slug || '')) out.push('Slug: lowercase letters, numbers and dashes only (e.g. risk-4).');
  else if (slugs.includes(lesson.slug)) out.push(`Slug "${lesson.slug}" is already used by another lesson.`);
  if (!lesson.title?.trim()) out.push('Add a title.');
  if (!lesson.track) out.push('Pick a track.');
  else if (trackSlugs.length && !trackSlugs.includes(lesson.track)) out.push(`Track "${lesson.track}" does not exist.`);
  if (lesson.status === 'published') {
    if (!lesson.sections?.some((s) => s.blocks?.length)) out.push('A published lesson needs at least one block.');
    if (!lesson.quiz?.length) out.push('A published lesson needs at least one quiz question.');
  }
  return out;
}

/** Built-in tracks (curriculum.js) in the database shape. */
const LEGACY_PATH = { nse: 'nse', fund: 'nse', fx: 'forex' };
export function trackFromLegacy(t, i = 0) {
  // A track may set sort_order to sit before the others (negative) without renumbering them.
  return { slug: t.id, title: t.title, description: t.desc || '', color: t.color, path: LEGACY_PATH[t.id] || 'both', sort_order: t.sort_order ?? i * 10, status: 'published' };
}
export function lessonFromLegacy(l, i = 0) {
  // Old lessons have no summary: use the first sentence of the first section.
  const first = String(l.sections?.[0]?.body || '').split(/(?<=\.)\s/)[0];
  const summary = l.summary || (first.length <= 160 ? first : `${first.slice(0, 157).trimEnd()}…`);
  return normalizeLesson({ ...l, slug: l.id, summary, sort_order: i * 10, status: 'published', sources: l.sources || [] }).lesson;
}

/** JSON schema for an AI-drafted lesson (structured output). Blocks are kept loose; normalizeLesson checks them. */
export const LESSON_DRAFT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'summary', 'level', 'minutes', 'xp', 'sections', 'quiz', 'sources'],
  properties: {
    title: { type: 'string' },
    summary: { type: 'string' },
    level: { type: 'string', enum: LEVELS },
    minutes: { type: 'integer' },
    xp: { type: 'integer' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['h', 'blocks'],
        properties: {
          h: { type: 'string' },
          blocks: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['type'],
              properties: {
                type: { type: 'string', enum: AI_BLOCK_TYPES },
                text: { type: 'string' },
                url: { type: 'string' },
                caption: { type: 'string' },
                tone: { type: 'string', enum: CALLOUT_TONES },
                title: { type: 'string' },
                rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
                result: { type: 'string' },
                items: { type: 'array', items: { type: 'string' } },
                drill: { type: 'string', enum: DRILLS.map((d) => d.value) },
                ticker: { type: 'string' },
                annotations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['kind'],
                    properties: {
                      kind: { type: 'string', enum: ANNOTATION_KINDS },
                      from: { type: 'number' }, to: { type: 'number' }, price: { type: 'number' }, index: { type: 'integer' },
                      label: { type: 'string' }, direction: { type: 'string', enum: ['up', 'down'] },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    quiz: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['q', 'options', 'answer', 'explanation'],
        properties: { q: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, answer: { type: 'integer' }, explanation: { type: 'string' } },
      },
    },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'url', 'kind'],
        properties: { title: { type: 'string' }, url: { type: 'string' }, kind: { type: 'string', enum: SOURCE_KINDS } },
      },
    },
  },
};

/** Every YouTube link in a block of text, in order, without repeats. */
export function youtubeLinks(text = '') {
  const seen = new Set();
  const out = [];
  for (const m of String(text).matchAll(/https?:\/\/[^\s<>()"']+/g)) {
    const id = youtubeId(m[0]);
    if (id && !seen.has(id)) { seen.add(id); out.push({ id, url: m[0] }); }
  }
  return out;
}

/** Puts a video block for every pasted YouTube link that the draft left out, and lists each as a source. */
export function ensureVideos(lesson, notes) {
  const links = youtubeLinks(notes);
  const used = new Set(lesson.sections.flatMap((s) => s.blocks.filter((b) => b.type === 'video').map((b) => youtubeId(b.url))));
  const missing = links.filter((l) => !used.has(l.id));
  if (missing.length) {
    const target = lesson.sections[0] || (lesson.sections[0] = { h: 'Watch', blocks: [] });
    target.blocks.push(...missing.map((l) => ({ type: 'video', url: l.url })));
  }
  const sourced = new Set(lesson.sources.map((s) => youtubeId(s.url)).filter(Boolean));
  for (const l of links) if (!sourced.has(l.id)) lesson.sources.push({ title: 'YouTube video', url: l.url, kind: 'youtube' });
  return lesson;
}
