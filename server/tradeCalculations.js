export function finiteNumber(value) {
  if (value === '' || value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function calculateRewardRisk(entry, stop, target) {
  entry = finiteNumber(entry);
  stop = finiteNumber(stop);
  target = finiteNumber(target);
  if (entry == null || stop == null || target == null || entry === stop) return null;
  return Math.abs(target - entry) / Math.abs(entry - stop);
}

export function calculateRiskAmount(accountSize, riskPct) {
  accountSize = finiteNumber(accountSize);
  riskPct = finiteNumber(riskPct);
  if (accountSize == null || riskPct == null || accountSize <= 0 || riskPct <= 0) return null;
  return (accountSize * riskPct) / 100;
}

export function calculateTradeDerivedFields(data, accountSize = null) {
  const entry = data.entry_price;
  const stop = data.stop_loss;
  const target = data.take_profit;
  const riskPct = data.risk_pct ?? null;
  const size = data.account_size ?? accountSize;
  const rr = calculateRewardRisk(entry, stop, target);
  const riskAmount = calculateRiskAmount(size, riskPct);

  return {
    account_size: size == null ? null : Number(size),
    risk_amount: riskAmount,
    reward_risk: rr,
    rr_ratio: rr,
  };
}
