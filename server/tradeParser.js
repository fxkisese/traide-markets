import Anthropic from '@anthropic-ai/sdk';
import { TRADE_DROPDOWNS, TRADE_PARSE_FIELDS } from '../src/lib/tradeOptions.js';

const DEFAULT_MODEL = 'claude-opus-5-5';
const MAX_TRANSCRIPT = 5000;
const NUMBER_FIELDS = new Set(['entry_price', 'stop_loss', 'take_profit', 'quantity', 'exit_price', 'pnl']);
const DATE_FIELDS = new Set(['entry_date', 'exit_date']);
const CONFIDENCE = ['high', 'medium', 'low'];

const cleanOptions = (values, label, max = 200) => {
  if (!Array.isArray(values) || values.length > max || values.some((v) => typeof v !== 'string' || !v.trim() || v.length > 120)) {
    throw Object.assign(new Error(`Invalid ${label} options.`), { status: 400 });
  }
  return [...new Set(values.map((v) => v.trim()))];
};

function jsonSchema(options) {
  const fields = {};
  const confidence = {};
  for (const name of TRADE_PARSE_FIELDS) {
    const allowed = name === 'symbol' ? options.symbols
      : name === 'account_name' ? options.accounts
        : TRADE_DROPDOWNS[name];
    if (allowed) {
      fields[name] = { type: ['string', 'null'], enum: [...allowed, null] };
    } else if (NUMBER_FIELDS.has(name)) {
      fields[name] = { type: ['number', 'null'] };
    } else if (DATE_FIELDS.has(name)) {
      fields[name] = { type: ['string', 'null'] };
    } else if (name === 'tags') {
      fields[name] = { anyOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }] };
    } else {
      fields[name] = { type: ['string', 'null'] };
    }
    confidence[name] = { type: 'string', enum: CONFIDENCE };
  }
  return {
    type: 'object',
    additionalProperties: false,
    required: ['fields', 'confidence'],
    properties: {
      fields: { type: 'object', additionalProperties: false, required: TRADE_PARSE_FIELDS, properties: fields },
      confidence: { type: 'object', additionalProperties: false, required: TRADE_PARSE_FIELDS, properties: confidence },
    },
  };
}

export function normalizeTradeParse(raw, options) {
  const result = { fields: {}, confidence: {} };
  const source = raw?.fields || {};
  const reportedConfidence = raw?.confidence || {};

  for (const name of TRADE_PARSE_FIELDS) {
    let value = source[name] ?? null;
    let confidence = CONFIDENCE.includes(reportedConfidence[name]) ? reportedConfidence[name] : 'low';
    const allowed = name === 'symbol' ? options.symbols
      : name === 'account_name' ? options.accounts
        : TRADE_DROPDOWNS[name];

    if (value != null && allowed) {
      if (typeof value !== 'string') value = null;
      else value = allowed.find((option) => option.toLowerCase() === value.trim().toLowerCase()) ?? null;
      if (value == null) confidence = 'low';
    } else if (value != null && NUMBER_FIELDS.has(name)) {
      value = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : null;
      if (!Number.isFinite(value)) { value = null; confidence = 'low'; }
    } else if (value != null && DATE_FIELDS.has(name)) {
      if (typeof value !== 'string' || value.length > 40 || !Number.isFinite(Date.parse(value))) {
        value = null;
        confidence = 'low';
      }
    } else if (value != null && name === 'tags') {
      if (!Array.isArray(value) || value.length > 30 || value.some((tag) => typeof tag !== 'string')) {
        value = null;
        confidence = 'low';
      } else value = value.map((tag) => tag.trim()).filter(Boolean);
    } else if (value != null && !allowed && !NUMBER_FIELDS.has(name) && !DATE_FIELDS.has(name)) {
      if (typeof value !== 'string' || value.length > 2000) {
        value = null;
        confidence = 'low';
      }
    }
    result.fields[name] = value;
    result.confidence[name] = confidence;
  }
  return result;
}

export function createTradeParser({ ai = {} } = {}) {
  const client = ai.anthropicKey
    ? new Anthropic({ apiKey: ai.anthropicKey, timeout: 30_000, maxRetries: 1 })
    : ai.gatewayUrl && ai.gatewayToken
      ? new Anthropic({ apiKey: null, authToken: ai.gatewayToken, baseURL: `${ai.gatewayUrl.replace(/\/+$/, '')}/anthropic`, timeout: 30_000, maxRetries: 1 })
      : null;

  async function parse({ transcript, symbols, accounts, today }) {
    if (!client) throw Object.assign(new Error('AI trade parsing is not set up on the server.'), { status: 503 });
    const text = typeof transcript === 'string' ? transcript.trim() : '';
    if (!text) throw Object.assign(new Error('Speak or enter a trade description first.'), { status: 400 });
    if (text.length > MAX_TRANSCRIPT) throw Object.assign(new Error(`Transcript is too long (maximum ${MAX_TRANSCRIPT} characters).`), { status: 413 });
    const options = {
      symbols: cleanOptions(symbols, 'symbol'),
      accounts: cleanOptions(accounts, 'account', 100),
    };
    if (!options.symbols.length) throw Object.assign(new Error('No trade symbols are available to parse.'), { status: 400 });
    const allowed = {
      symbols: options.symbols,
      accounts: options.accounts,
      ...TRADE_DROPDOWNS,
    };
    const system = `Convert one spoken trade journal entry to the provided JSON schema.
Return JSON only, with no prose or markdown. Use null for any field not explicitly stated; never infer a trade value.
Use only these exact dropdown values: ${JSON.stringify(allowed)}.
Map buy to Long and sell to Short. Convert spoken prices and sizes accurately (for example, "forty five oh nine point nine one five" is 4509.915, and "one lot" is 1).
Normalize fuzzy dropdown phrases to the closest exact option only when the match is clear; otherwise use null and low confidence.
Resolve relative times using today's date ${today || 'unknown'}; use a local ISO datetime string (YYYY-MM-DDTHH:mm), and use null when the date or time is not clear.
Put an account's exact display name in account_name, never an account ID. Do not calculate P&L or invent values.
Set confidence for every field to high, medium, or low; be conservative.`;
    const params = {
      model: ai.model || DEFAULT_MODEL,
      max_tokens: 2200,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: jsonSchema(options) } },
      system,
      messages: [{ role: 'user', content: `<transcript>\n${text}\n</transcript>` }],
    };

    let response;
    try {
      response = await client.messages.create(params);
    } catch (error) {
      const message = error instanceof Anthropic.APIError ? `${error.status ?? ''} ${error.message}`.trim() : error.message;
      console.warn('[trade-parse] model call failed:', String(message).slice(0, 200));
      if (error instanceof Anthropic.APIError && [401, 402, 403].includes(error.status)) {
        throw Object.assign(new Error('AI trade parsing is unavailable: the AI account has no access or credit.'), { status: 503 });
      }
      throw Object.assign(new Error('Could not parse the trade right now. You can enter it manually or try again.'), { status: 502 });
    }
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      throw Object.assign(new Error('The transcript could not be parsed. You can enter the trade manually.'), { status: 422 });
    }
    const output = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('').trim();
    let parsed;
    try {
      parsed = JSON.parse(output);
    } catch {
      throw Object.assign(new Error('The parser returned an invalid response. You can enter the trade manually.'), { status: 502 });
    }
    if (!parsed || typeof parsed !== 'object' || !parsed.fields || !parsed.confidence) {
      throw Object.assign(new Error('The parser returned an incomplete response. You can enter the trade manually.'), { status: 502 });
    }
    return normalizeTradeParse(parsed, options);
  }

  return { available: () => !!client, parse };
}
