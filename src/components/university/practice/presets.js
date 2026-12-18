/* Lesson drills. An "Apply it" block in a lesson links to ?tab=practice&drill=<id>; each id
 * (see DRILLS in lib/lessonSchema.js) sets up the price-action drill for one skill. */

export const DRILL_PRESETS = {
  'read-the-trend': {
    goal: 'Decide whether this market is trending up, trending down or ranging, then pick your bias.',
    tips: [
      'Uptrend: higher highs and higher lows. Downtrend: lower highs and lower lows.',
      'Price above a rising EMA 20, with EMA 20 above EMA 50, supports an uptrend read.',
      'If swings overlap and price keeps returning to the middle, call it a range.',
    ],
    settings: { regime: 'mystery', regimePool: ['trendUp', 'trendDown', 'range'] },
    ind: { ema20: true, ema50: true },
  },
  'market-structure': {
    goal: 'Read the swing labels (HH, HL, LH, LL). Is the trend intact, or has its last swing broken?',
    tips: [
      'An uptrend holds while each pullback makes a higher low.',
      'A close below the last higher low is a change of character: the first sign a trend may turn.',
      'Breakouts often come back to retest the level they broke.',
    ],
    settings: { regime: 'mystery', regimePool: ['trendUp', 'trendDown', 'reversal', 'breakout'] },
    ov: { structure: true },
  },
  'mark-the-zone': {
    goal: 'Use the zone tool to box the supply or demand zone price is reacting to, then pick your bias. After the reveal, compare your box with the engine map.',
    tips: [
      'Demand: a tight base just before a strong rally. Supply: a tight base just before a strong drop.',
      'Fresh, untested zones hold more often. Each test weakens a zone.',
      'A broken zone often flips role: old demand becomes supply.',
    ],
    settings: { regime: 'mystery', regimePool: ['trendUp', 'trendDown', 'range'], cutMode: 'keyLevel' },
    tool: 'zone',
    showMap: true,
  },
  'r-multiple': {
    goal: 'Plan every trade with a stop and a target. Results are counted in R, the amount you risked: +2R made twice the risk, −1R lost it.',
    tips: [
      'Expectancy is your average R per trade. Aim for positive expectancy, not a high win rate.',
      'With a 1 : 2 reward-to-risk plan, winning 40% of trades is still profitable.',
      'Close a trade early only for a reason you decided before you entered.',
    ],
    trade: true,
  },
  'position-sizing': {
    goal: 'Set your account size and the % you will risk, then plan the trade. Position size = money at risk ÷ stop distance.',
    tips: [
      'Risk the same small share of the account on every trade, usually 0.5–2%.',
      'A wider stop means a smaller position, not a bigger risk.',
      'Round the size down, never up.',
    ],
    trade: true,
    sizing: true,
  },
};
