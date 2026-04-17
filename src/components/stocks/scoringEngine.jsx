// Scoring Engine - calculates fundamental and technical scores for stocks

export const scoringEngine = {
  // Engine implementation
};

/**
 * Computes a comprehensive score based on fundamentals and mode
 * @param {Object} result - The fundamentals data object
 * @param {string} mode - The scoring mode ('fundamental', 'technical', 'hybrid')
 * @returns {Object} Score object with breakdown and total
 */
export const computeScore = (result, mode = 'hybrid') => {
  if (!result) {
    return { total: 0, fundamental: 0, technical: 0, components: {} };
  }

  let fundamentalScore = 50; // Base score

  // PE Ratio scoring (lower is better, inversely scaled)
  if (result.peRatio) {
    const pe = result.peRatio;
    if (pe < 15) fundamentalScore += 15;
    else if (pe < 20) fundamentalScore += 10;
    else if (pe < 30) fundamentalScore += 5;
    else fundamentalScore -= 5;
  }

  // Revenue Growth scoring
  if (result.revenueGrowthYoY) {
    const revenueGrowth = result.revenueGrowthYoY;
    if (revenueGrowth > 20) fundamentalScore += 15;
    else if (revenueGrowth > 10) fundamentalScore += 10;
    else if (revenueGrowth > 0) fundamentalScore += 5;
  }

  // EPS Growth scoring
  if (result.epsGrowthYoY) {
    const epsGrowth = result.epsGrowthYoY;
    if (epsGrowth > 20) fundamentalScore += 10;
    else if (epsGrowth > 10) fundamentalScore += 5;
    else if (epsGrowth < 0) fundamentalScore -= 5;
  }

  // Profit Margin scoring
  if (result.netProfitMargin) {
    const margin = result.netProfitMargin;
    if (margin > 20) fundamentalScore += 10;
    else if (margin > 10) fundamentalScore += 5;
    else if (margin < 0) fundamentalScore -= 10;
  }

  // ROE scoring
  if (result.roe) {
    const roe = result.roe;
    if (roe > 20) fundamentalScore += 8;
    else if (roe > 15) fundamentalScore += 5;
    else if (roe < 0) fundamentalScore -= 5;
  }

  // Debt to Equity scoring
  if (result.debtToEquity) {
    const dte = result.debtToEquity;
    if (dte < 0.5) fundamentalScore += 8;
    else if (dte < 1) fundamentalScore += 4;
    else if (dte > 2) fundamentalScore -= 8;
  }

  // PEG Ratio scoring
  if (result.pegRatio) {
    const peg = result.pegRatio;
    if (peg < 1) fundamentalScore += 10;
    else if (peg < 1.5) fundamentalScore += 5;
  }

  // Clamp score between 0-100
  fundamentalScore = Math.max(0, Math.min(100, fundamentalScore));

  // For technical and hybrid modes, use base technical score
  const technicalScore = 55; // Placeholder for technical analysis

  let totalScore = fundamentalScore;
  if (mode === 'technical') totalScore = technicalScore;
  else if (mode === 'hybrid') totalScore = (fundamentalScore + technicalScore) / 2;

  return {
    total: Math.round(totalScore),
    fundamental: Math.round(fundamentalScore),
    technical: Math.round(technicalScore),
    components: {
      peRatio: result.peRatio || null,
      revenueGrowth: result.revenueGrowthYoY || null,
      epsGrowth: result.epsGrowthYoY || null,
      profitMargin: result.netProfitMargin || null,
      roe: result.roe || null,
      debtToEquity: result.debtToEquity || null,
      pegRatio: result.pegRatio || null,
    },
  };
};
