import Anthropic from '@anthropic-ai/sdk';
import { LESSON_DRAFT_SCHEMA, normalizeLesson, ensureVideos, LEVELS } from '../src/lib/lessonSchema.js';

/**
 * Trading University "Draft from my notes" (POST /api/ai/lesson-draft, admins only).
 * Claude turns an admin's raw notes and YouTube links into a lesson in the block format
 * (src/lib/lessonSchema.js). The result is always a draft: the app opens it in the editor and
 * nothing is published without a person reviewing it.
 *
 * Uses the same model access as the briefing (ANTHROPIC_API_KEY, or the Neon AI Gateway).
 * Without either, available() is false and the app builds a plain skeleton draft in the browser.
 */

const DEFAULT_MODEL = 'claude-opus-5-5';
const MAX_NOTES = 60_000;

const SYSTEM = `You write lessons for Trading University, the course inside a trading journal app used by Kenyan retail traders (NSE investors, forex, gold and prop-firm traders).
You are given an admin's raw research notes and YouTube links. Turn them into one lesson.

Rules:
- Write original explanations in plain English for Kenyan retail traders. Do not copy sentences from the notes' sources; explain the ideas in your own words.
- Short paragraphs. Use **bold** for key terms, "- " bullet lists where they help, and [text](https://...) links only to URLs that appear in the notes.
- Use KES for NSE examples and USD for forex and gold. Times in East Africa Time (EAT).
- Anything regulatory, legal or tax-related (CMA, KRA, NSE rules, broker licensing, withholding tax) must say "verify with CMA" (or the relevant body), because rules change.
- Never promise profits or quote win rates that are not in the notes.
- Put every YouTube link from the notes into a "video" block (field "url", optional "caption") in the section it fits best, and list each one in "sources" with kind "youtube". Other links in the notes go in "sources" as "article".
- 2 to 5 sections, each with a short heading ("h") and blocks.

Block types (only these fields):
- text: { "type": "text", "text": markdown }
- video: { "type": "video", "url": YouTube URL, "caption"? }
- callout: { "type": "callout", "tone": "tip" | "warning" | "mistake" | "kenya", "title", "text" }. Use "kenya" for local notes (CMA, KRA, M-Pesa funding, EAT session times).
- example: { "type": "example", "title", "rows": [[label, value], ...], "result" }: a worked example with real numbers that add up.
- chart: { "type": "chart", "ticker", "annotations": [...] } only if the notes describe a chart; ticker is an NSE ticker such as SCOM or EQTY. Annotation kinds: zone {from, to, label: "demand" | "supply"}, line {price, label}, point/label/arrow {index, label}.
- takeaways: { "type": "takeaways", "items": [...] }: end the last section with 3 to 5 key takeaways.
- apply: { "type": "apply", "text", "drill"? }: a short practice task. drill is one of position-sizing, market-structure, mark-the-zone, r-multiple, read-the-trend when one fits.

Also write 3 to 5 multiple-choice quiz questions that test understanding, not recall of trivia: 2 to 5 options each, "answer" is the 0-based index of the correct option, and a one or two sentence "explanation".
level is one of ${LEVELS.join(', ')}. minutes is a realistic reading time including videos. xp is 150 for Beginner, 175 for Intermediate, 200 for Advanced.`;

export function createLessonDrafter({ ai = {} } = {}) {
  const model = ai.model || DEFAULT_MODEL;
  // Every configured connection, tried in order: when one has an access or billing problem
  // (bad key, no credit), the next one is used, and the broken one is skipped for an hour.
  const routes = [];
  if (ai.anthropicKey) routes.push({ name: 'Claude API', direct: true, client: new Anthropic({ apiKey: ai.anthropicKey, timeout: 180_000, maxRetries: 1 }), offUntil: 0 });
  if (ai.gatewayUrl && ai.gatewayToken) {
    routes.push({ name: 'Neon AI Gateway', direct: false, client: new Anthropic({ apiKey: null, authToken: ai.gatewayToken, baseURL: `${ai.gatewayUrl.replace(/\/+$/, '')}/anthropic`, timeout: 180_000, maxRetries: 1 }), offUntil: 0 });
  }
  const client = routes.length > 0;
  const accessProblem = (e) => e instanceof Anthropic.APIError
    && ([401, 402, 403, 404].includes(e.status) || (e.status === 400 && /credit balance|billing/i.test(e.message || '')));

  async function callRoute(route, params) {
    // On a direct Claude API connection a declined request is retried on a fallback model.
    return route.direct
      ? route.client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : route.client.messages.create(params);
  }
  async function call(params) {
    const live = routes.filter((r) => Date.now() >= r.offUntil);
    let last;
    for (const route of live.length ? live : routes) {
      try { return await callRoute(route, params); } catch (e) {
        if (!accessProblem(e)) throw e;
        route.offUntil = Date.now() + 3600_000;
        console.warn(`[lesson-draft] ${route.name} unavailable (${e.status}): ${String(e.message).slice(0, 120)}`);
        last = e;
      }
    }
    throw last;
  }

  /**
   * notes: the admin's text. track / trackTitle: where the lesson will live (context only).
   * Resolves to { lesson, warnings, model }, or throws an Error with a message for the admin.
   */
  async function draft({ notes, track = '', trackTitle = '' }) {
    if (!client) throw Object.assign(new Error('AI drafting is not set up on the server.'), { status: 503 });
    const text = String(notes || '').trim();
    if (text.length < 20) throw Object.assign(new Error('Paste a few lines of notes or links first.'), { status: 400 });
    if (text.length > MAX_NOTES) throw Object.assign(new Error(`Notes are too long (${text.length.toLocaleString()} characters). Keep them under ${MAX_NOTES.toLocaleString()}.`), { status: 413 });

    const params = {
      model,
      max_tokens: 16000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: LESSON_DRAFT_SCHEMA } },
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: `${track ? `Track: ${trackTitle || track} (${track})\n\n` : ''}<notes>\n${text}\n</notes>\n\nWrite the lesson as JSON.`,
      }],
    };
    let res;
    try {
      try {
        res = await call(params);
      } catch (e) {
        // A connection that rejects structured output (e.g. a gateway): ask for plain JSON instead.
        if (!(e instanceof Anthropic.BadRequestError) || !/output_config|format|schema/i.test(e.message || '')) throw e;
        const { format, ...rest } = params.output_config;
        res = await call({ ...params, output_config: rest, system: `${SYSTEM}\n\nReply with only the JSON object (keys: title, summary, level, minutes, xp, sections, quiz, sources), no other text.` });
      }
    } catch (e) {
      const msg = e instanceof Anthropic.APIError ? `${e.status ?? ''} ${e.message}`.trim() : e.message;
      console.warn('[lesson-draft] model call failed:', String(msg).slice(0, 200));
      if (accessProblem(e)) throw Object.assign(new Error('AI drafting is unavailable: the AI account has no access or credit.'), { status: 503 });
      throw Object.assign(new Error('The AI could not write a draft right now. Try again in a minute.'), { status: 502 });
    }
    if (res.stop_reason === 'refusal') throw Object.assign(new Error('The AI declined to draft from these notes.'), { status: 422 });
    if (res.stop_reason === 'max_tokens') throw Object.assign(new Error('The draft came out too long. Split the notes into two lessons.'), { status: 422 });
    const out = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    let raw;
    try { raw = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { throw Object.assign(new Error('The AI returned something that is not a lesson. Try again.'), { status: 502 }); }

    const { lesson, errors, ok } = normalizeLesson({ ...raw, track, status: 'draft' });
    if (!ok) throw Object.assign(new Error(`The draft is not usable: ${errors.join(' ')}`), { status: 422 });
    ensureVideos(lesson, text);
    lesson.status = 'draft';
    return { lesson, warnings: errors, model: res.model };
  }

  return { available: () => !!client, draft };
}
