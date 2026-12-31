import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRiskReward, parseSpokenDirection, parseSpokenNumber, toVoiceDateInput, validateTradeFields } from './tradeVoice.js';

test('parses spoken prices and lot sizes', () => {
  assert.equal(parseSpokenNumber('forty five oh nine point nine one five'), 4509.915);
  assert.equal(parseSpokenNumber('one lot'), 1);
  assert.equal(parseSpokenNumber('one zero'), 10);
  assert.equal(parseSpokenNumber('four thousand five hundred nine'), 4509);
  assert.equal(parseSpokenNumber('$4,509.25'), 4509.25);
  assert.equal(parseSpokenNumber('is 45 29 .878'), 4529.878);
  assert.equal(parseSpokenNumber('45 29 point 878'), 4529.878);
});

test('returns null for unclear number speech', () => {
  assert.equal(parseSpokenNumber('about a lot'), null);
});

test('maps buy and sell language to form directions', () => {
  assert.equal(parseSpokenDirection('buy EURUSD'), 'Long');
  assert.equal(parseSpokenDirection('sell gold'), 'Short');
  assert.equal(parseSpokenDirection('maybe up'), null);
});

test('keeps local datetimes local when preparing confirmation fields', () => {
  assert.equal(toVoiceDateInput('2026-12-31T09:15'), '2026-12-31T09:15');
  assert.equal(toVoiceDateInput('2026-12-31'), '2026-12-31T00:00');
  assert.equal(toVoiceDateInput('not a date'), '');
});

test('validates direction-specific levels and calculates planned risk reward', () => {
  const long = { direction: 'Long', entry_price: '10', stop_loss: '9', take_profit: '12', quantity: '1' };
  assert.deepEqual(validateTradeFields(long).errors, {});
  assert.equal(calculateRiskReward(long), 2);
  assert.equal(validateTradeFields({ ...long, direction: 'Short' }).errors.stop_loss, 'Stop loss must be above entry for a Short trade.');
  assert.equal(validateTradeFields({ ...long, take_profit: '' }).errors.stop_loss, undefined);
  assert.ok(validateTradeFields({ ...long, stop_loss: '11', take_profit: '' }).errors.stop_loss);
  const short = { direction: 'Short', entry_price: '10', stop_loss: '11', take_profit: '8', quantity: '1' };
  assert.deepEqual(validateTradeFields(short).errors, {});
});

test('flags non-numeric price input', () => {
  assert.equal(validateTradeFields({
    direction: 'Long', entry_price: 'market', stop_loss: '', take_profit: '', quantity: '1',
  }).errors.entry_price, 'Enter a valid number.');
});

test('rejects invalid size and flags a live-price deviation without blocking otherwise valid fields', () => {
  const trade = { direction: 'Long', entry_price: '103', stop_loss: '100', take_profit: '109', quantity: '0' };
  const result = validateTradeFields(trade, 100);
  assert.equal(result.errors.quantity, 'Size must be greater than 0.');
  assert.equal(result.warnings.entry_price, 'Entry is more than 2% away from the live price.');
});
