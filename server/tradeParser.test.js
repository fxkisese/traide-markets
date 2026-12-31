import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTradeParse } from './tradeParser.js';

test('normalizes only exact allowed dropdown values and downgrades unknown choices', () => {
  const parsed = normalizeTradeParse({
    fields: { symbol: 'xauusd', direction: 'Buy', session: 'Asia', entry_price: '4509.9' },
    confidence: { symbol: 'high', direction: 'high', session: 'high', entry_price: 'medium' },
  }, { symbols: ['XAUUSD'], accounts: [] });
  assert.equal(parsed.fields.symbol, 'XAUUSD');
  assert.equal(parsed.fields.direction, null);
  assert.equal(parsed.confidence.direction, 'low');
  assert.equal(parsed.fields.session, null);
  assert.equal(parsed.confidence.session, 'low');
  assert.equal(parsed.fields.entry_price, 4509.9);
});
