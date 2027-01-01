import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRewardRisk, calculateRiskAmount, calculateTradeDerivedFields } from './tradeCalculations.js';

test('calculates short trade reward-to-risk', () => {
  assert.ok(Math.abs(calculateRewardRisk(4534.910, 4548.435, 4061.623) - (473287 / 13525)) < 0.0001);
});

test('calculates 0.5 percent risk of 100000', () => {
  assert.equal(calculateRiskAmount(100000, 0.5), 500);
});

test('rejects invalid risk inputs', () => {
  assert.equal(calculateRiskAmount(0, 0.5), null);
  assert.equal(calculateRiskAmount(100000, 0), null);
  assert.equal(calculateRewardRisk(100, 100, 110), null);
});

test('server derives risk and reward fields', () => {
  const result = calculateTradeDerivedFields({
    entry_price: 4534.910,
    stop_loss: 4548.435,
    take_profit: 4061.623,
    risk_pct: 0.5,
  }, 100000);
  assert.equal(result.account_size, 100000);
  assert.equal(result.risk_amount, 500);
  assert.ok(Math.abs(result.reward_risk - 34.988) < 0.01);
});
