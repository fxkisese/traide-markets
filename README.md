# TRAIDE Markets

Kenyan-first trading intelligence platform and journal, focused on the Nairobi Securities Exchange (NSE).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve dist/ on http://localhost:4173
```

First launch seeds realistic demo data (NSE trades, a global journal, prop accounts, community posts, strategy-engine records). Reset at any time in **Profile → Settings → Reset to demo data**.

Press **Ctrl + K** anywhere to open the command palette: jump to pages, look up NSE tickers, log trades.

## What's inside

| Area | Routes |
| --- | --- |
| Command | `/` Home dashboard, `/Terminal` live grid + heatmap + wire |
| Kenya | `/NSEHub` (intelligence, journal, portfolio, signals, academy, coach, community), `/StockAnalyzer` |
| Execution | `/Journal`, `/Analytics`, `/Compliance`, `/Checklist` |
| Intelligence | `/MarketsInsight`, `/MarketAnalyzer`, `/IntelligenceLab`, `/TradingOS` |
| Mind | `/Psychology`, `/Coach` |
| Learn | `/TradingUniversity`, `/KnowledgeBase` |
| Social | `/Community`, `/Discovery` |
| Account | `/Profile`, `/Migration`, `/ShareCode` |
| Admin | `/Moderation`, `/StrategyEngine` (paper mode only) |

## Architecture

```
src/
  api/
    base44Client.js   Base44-compatible client: 31 entities + auth + integrations, persisted to localStorage
    aiEngine.js       Local inference engine behind Core.InvokeLLM (coach, signals, journal review, scoring…)
    seed.js           First-run demo data
  components/
    market/           priceEngine (simulated real-time feed), charts, alerts
    nse/              NSE reference data, journal, portfolio, signals, trade logging
    compliance/       Rule engine → health score + violation log
    dashboard/        Trading OS panel registry
    ui/               Design-system primitives (Card, Button, Dialog, ScoreRing, Sparkline…)
  pages/              One file per route (lazy-loaded)
  Layout.jsx          Sidebar, top bar, ticker strip, command palette
```

### Moving to a real Base44 backend

Every page talks to `base44` from `src/api/base44Client.js` through the same surface as the Base44 SDK
(`entities.X.list/filter/create/update/delete`, `auth.me/updateMe`, `integrations.Core.InvokeLLM/UploadFile`).
Replace that file's export with the SDK client:

```js
import { createClient } from '@base44/sdk';
export const base44 = createClient({ appId: import.meta.env.VITE_BASE44_APP_ID });
```

AI calls pass a `task` and `context` alongside `prompt`. When you switch to a hosted LLM, build the prompt from
`context` and keep the response shapes defined in `aiEngine.js`.

### Live market data

`src/components/market/priceEngine.js` simulates quotes every 2 s. Swap `tick()` for a licensed NSE feed
(websocket or polling) and keep the same quote shape. Every chart, grid and alert updates automatically.

## Important notes

- **Market data is simulated.** Fundamentals (P/E, yield, ROE…) are illustrative reference values, so verify them against company filings.
- Fee estimates use an all-in default of 1.85% per side. Set your broker's actual rate in Profile.
- Signals, scores and coaching are educational and are **not investment advice**.
- Data lives in your browser's localStorage. Use Profile → Export to back it up.
