const SMALL_NUMBERS = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19,
};
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALES = { hundred: 100, thousand: 1000, million: 1_000_000 };
const NUMBER_WORDS = new Set([...Object.keys(SMALL_NUMBERS), ...Object.keys(TENS), ...Object.keys(SCALES), 'and']);

function parseNumberWords(words) {
  if (!words.length || words.some((word) => !NUMBER_WORDS.has(word))) return null;
  let total = 0;
  let current = 0;
  for (const word of words) {
    if (word === 'and') continue;
    if (Object.hasOwn(SMALL_NUMBERS, word)) current += SMALL_NUMBERS[word];
    else if (Object.hasOwn(TENS, word)) current += TENS[word];
    else if (word === 'hundred') current = Math.max(1, current) * 100;
    else {
      total += Math.max(1, current) * SCALES[word];
      current = 0;
    }
  }
  return total + current;
}

function parseSpokenInteger(text) {
  if (/^[+-]?\d+(?:\s+\d+)*$/.test(text.trim())) return Number(text.replace(/\s+/g, ''));
  const words = text.split(/\s+/).filter(Boolean);
  if (words.some((word) => word === 'oh' || word === 'zero')) {
    const chunks = [];
    let chunk = [];
    let startsWithZero = false;
    for (const [index, word] of words.entries()) {
      if (word === 'oh' || word === 'zero') {
        if (chunk.length) chunks.push(String(parseNumberWords(chunk)));
        chunk = [];
        startsWithZero = true;
        if (index === words.length - 1) chunks.push('0');
      } else {
        chunk.push(word);
      }
    }
    if (chunk.length) chunks.push(`${startsWithZero ? '0' : ''}${parseNumberWords(chunk)}`);
    if (chunks.length && chunks.every((part) => part !== 'null')) return Number(chunks.join(''));
  }
  return parseNumberWords(words);
}

export function parseSpokenNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const normalized = value.toLowerCase().trim()
    .replace(/[,$]/g, '')
    .replace(/\b(?:entry|stop loss|take profit|exit|price|size|lots?|dollars?)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^(?:(?:it\s+)?is|equals)\s+/, '')
    .trim();
  if (/^[+-]?\.\d+$/.test(normalized)) return Number(normalized);
  const numeric = normalized.match(/^([+-]?\d+(?:\s+\d+)*)(?:\s*\.\s*(\d+))?$/);
  if (numeric) {
    const whole = numeric[1].replace(/\s+/g, '');
    const number = Number(numeric[2] ? `${whole}.${numeric[2]}` : whole);
    return Number.isFinite(number) ? number : null;
  }

  const parts = normalized.split(/\bpoint\b|\bdecimal\b/);
  if (parts.length > 2) return null;
  const whole = parseSpokenInteger(parts[0].trim());
  if (whole == null) return null;
  if (parts.length === 1) return whole;

  const decimalWords = parts[1].trim().split(/\s+/).filter(Boolean);
  if (!decimalWords.length) return null;
  const decimal = /^\d+$/.test(parts[1].trim())
    ? parts[1].trim()
    : decimalWords.every((word) => Object.hasOwn(SMALL_NUMBERS, word))
      ? decimalWords.map((word) => SMALL_NUMBERS[word]).join('')
      : decimalWords.every((word) => Object.hasOwn(TENS, word) || NUMBER_WORDS.has(word))
        ? String(parseNumberWords(decimalWords))
        : null;
  if (decimal == null) return null;
  return Number(`${whole}.${decimal}`);
}

export function parseSpokenDirection(value) {
  if (typeof value !== 'string') return null;
  const words = value.toLowerCase().match(/[a-z]+/g) || [];
  if (words.some((word) => ['buy', 'long'].includes(word))) return 'Long';
  if (words.some((word) => ['sell', 'short'].includes(word))) return 'Short';
  return null;
}

export function toVoiceDateInput(value) {
  if (typeof value !== 'string' || !value) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function calculateRiskReward(fields) {
  const entry = finiteNumber(fields.entry_price);
  const stop = finiteNumber(fields.stop_loss);
  const target = finiteNumber(fields.take_profit);
  if (entry == null || stop == null || target == null || entry === stop) return null;
  return Math.abs(target - entry) / Math.abs(entry - stop);
}

function finiteNumber(value) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function validateTradeFields(fields, livePrice = null) {
  const errors = {};
  const warnings = {};
  const numericFields = ['entry_price', 'stop_loss', 'take_profit', 'quantity', 'exit_price', 'pnl', 'risk_pct', 'leverage', 'tv_profit_ticks', 'tv_stop_ticks'];
  for (const field of numericFields) {
    const value = fields[field];
    if (value !== '' && value != null && finiteNumber(value) == null) errors[field] = 'Enter a valid number.';
  }

  const entry = finiteNumber(fields.entry_price);
  const stop = finiteNumber(fields.stop_loss);
  const target = finiteNumber(fields.take_profit);
  const quantity = finiteNumber(fields.quantity);
  const riskPct = finiteNumber(fields.risk_pct);
  const leverage = finiteNumber(fields.leverage);
  if (entry == null && !errors.entry_price) errors.entry_price = 'Entry price is required.';
  if (quantity == null && !errors.quantity) errors.quantity = 'Size must be greater than 0.';
  else if (quantity != null && quantity <= 0) errors.quantity = 'Size must be greater than 0.';
  if (riskPct != null && (riskPct <= 0 || riskPct > 100)) errors.risk_pct = 'Risk must be greater than 0 and no more than 100%.';
  if (leverage != null && leverage <= 0) errors.leverage = 'Leverage must be greater than 0.';

  if (entry != null && stop != null && fields.direction === 'Long' && stop >= entry) {
    errors.stop_loss = 'Stop loss must be below entry for a Long trade.';
  } else if (entry != null && stop != null && fields.direction === 'Short' && stop <= entry) {
    errors.stop_loss = 'Stop loss must be above entry for a Short trade.';
  }
  if (entry != null && target != null && fields.direction === 'Long' && target <= entry) {
    errors.take_profit = 'Take profit must be above entry for a Long trade.';
  } else if (entry != null && target != null && fields.direction === 'Short' && target >= entry) {
    errors.take_profit = 'Take profit must be below entry for a Short trade.';
  }
  if (entry != null && stop != null && entry === stop) errors.stop_loss = 'Stop loss cannot equal entry.';
  if (entry != null && Number.isFinite(Number(livePrice)) && Number(livePrice) > 0
      && Math.abs(entry - Number(livePrice)) / Number(livePrice) > 0.02) {
    warnings.entry_price = 'Entry is more than 2% away from the live price.';
  }

  return { errors, warnings, rr: calculateRiskReward(fields) };
}

export function sessionForNow(now = new Date()) {
  const active = (timeZone, open, close) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', weekday: 'short', hour: 'numeric',
    }).formatToParts(now);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const hour = Number(values.hour);
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(values.weekday) && hour >= open && hour < close;
  };
  const london = active('Europe/London', 8, 17);
  const newYork = active('America/New_York', 8, 17);
  if (london && newYork) return 'London/NY Overlap';
  if (london) return 'London';
  if (newYork) return 'New York';
  if (active('Asia/Tokyo', 9, 18) || active('Australia/Sydney', 7, 16)) return 'Asian';
  return 'After-Hours';
}

export function createSpeechCapture() {
  let recognition = null;
  let transcript = '';

  return {
    startListening(onTranscript = () => {}) {
      const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
      if (!Recognition) throw new Error('Voice capture is not supported in this browser. You can still enter the trade manually.');
      if (recognition) throw new Error('Voice capture is already active.');

      recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      transcript = '';

      return new Promise((resolve, reject) => {
        recognition.onresult = (event) => {
          const parts = [];
          for (let index = 0; index < event.results.length; index += 1) parts.push(event.results[index][0].transcript);
          transcript = parts.join(' ').trim();
          onTranscript(transcript);
        };
        recognition.onerror = (event) => {
          recognition = null;
          if (event.error === 'no-speech' || event.error === 'aborted') resolve(transcript);
          else reject(new Error(event.error === 'not-allowed'
            ? 'Microphone access was denied. Allow microphone access or enter the trade manually.'
            : `Voice capture failed (${event.error}). You can enter the trade manually.`));
        };
        recognition.onend = () => {
          recognition = null;
          resolve(transcript);
        };
        try {
          recognition.start();
        } catch (error) {
          recognition = null;
          reject(new Error(`Could not start voice capture: ${error.message}`));
        }
      });
    },
    stopListening() {
      recognition?.stop();
    },
  };
}
