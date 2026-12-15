# TRAIDE Markets

Kenyan-first trading intelligence platform and journal, focused on the Nairobi Securities Exchange (NSE).

React 18 + Vite + Tailwind in the browser, a small Node API in `server/`, and Postgres (Neon) for accounts and data.

## Setup

Needs Node 20.12 or newer and a Postgres database (a free Neon project works).

1. **Install**
   ```bash
   npm install
   ```
2. **Settings.** Copy `.env.example` to `.env.local` and fill it in. `.env.local` is gitignored, so never commit it.
   For development, point `DATABASE_URL` at a Neon **dev branch**, not production (Neon → Branches → Create branch → Connect).
3. **Create the tables**
   ```bash
   npm run migrate
   ```
4. **Run.** This starts the app and the API together:
   ```bash
   npm run dev      # app: http://localhost:5173 (calls to /api go to the API on :8787)
   ```
   Open the app, create an account, and you're in. New accounts start empty.

## Environment variables

| Name | Needed | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string. Keep it secret. |
| `ADMIN_EMAILS` | recommended | Comma-separated emails that get the admin role on sign-up or sign-in. |
| `EODHD_API_KEY` | for prices | eodhd.com API token for real market prices. Without it, prices are unavailable. |
| `MARKET_LIVE_SECONDS`, `MARKET_HISTORY_SECONDS` | no | How often the server fetches prices (defaults suit the free plan). |
| `PORT`, `HOST` | no | Where `npm start` listens (default `8787`, `0.0.0.0`). |
| `USE_HTTPS` | no | Default `true` in production: Secure cookies and HSTS. Set `false` only while testing over plain http. |
| `SEED_PASSWORD` | no | Password for the account `npm run seed -- --create` makes. |

Settings are read from the real environment first, then `.env.local`, then `.env`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | App (Vite) and API together, with live reload. |
| `npm run migrate` | Applies new files in `db/migrations/` and records them in `schema_migrations`. |
| `npm run seed -- --email you@example.com` | Adds demo data to an existing account (see below). |
| `npm run build` | Builds the app into `dist/`. |
| `npm start` | Production server: the API plus the built app from `dist/`. |
| `npm run test:e2e` | End-to-end API test against a Neon dev branch (see below). |
| `npm run dev:demo` | The old browser-only demo: sample data in localStorage, no server. |

### Migrations

Schema changes go in a **new** numbered file, for example `db/migrations/0002_add_trade_tags.sql`, followed by `npm run migrate`.
Never edit a migration that has already run (the runner warns when one changed). Each file runs once, inside a transaction.
`0001_initial.sql` uses `if not exists` throughout, so it is also safe on a database that already has the tables.

### Demo data

Demo data is only ever added by hand:

```bash
npm run seed -- --email you@example.com              # your account: demo trades, accounts, notes, watchlist…
npm run seed -- --email you@example.com --replace    # first delete that account's own data
SEED_PASSWORD=... npm run seed -- --email demo@example.com --create   # also create the account
```

The first run also adds shared community content from six fictional members. Those accounts cannot sign in.
Shared tables (rooms, research sources, strategy engine) are only filled while they are empty.

In the app, **Profile → Settings → Reset to demo data** replaces only the signed-in user's own data. It never touches anyone else's data or their community posts.

### Bringing data over from the browser-only version

The old version kept everything in the browser's localStorage. To move it into your account, use either:

- **Profile → Settings → Full account export (JSON)** in the old version (`npm run dev:demo`), then **Migration** → drop the `.json` file.
- **Migration** in the new version, on the same browser and address the old version ran on: it finds that data and offers **Import into my account**.

Only your own records are imported (demo community posts are left out), and importing twice does not create duplicates.

### End-to-end test

```bash
# .env.test.local (gitignored) holds a Neon DEV branch: DATABASE_URL=...
npm run build        # optional: also tests serving dist/
npm run test:e2e
```

It runs the migrations on that branch, then checks sign-up, log-in, log-out, creating, editing and deleting a trade, that a second user cannot see, edit or delete the first user's data, the open and admin access rules, reset to demo data, and the seed command. It refuses to run against the database in `.env.local` or a branch named production, and deletes its test accounts when done.

## Running it on your own server (for example an Oracle Cloud VM)

`npm start` is a normal Node process. It needs no Vercel or Netlify.

```bash
git clone https://github.com/fxkisese/traide-markets.git && cd traide-markets
npm ci
cp .env.example .env    # fill in the production DATABASE_URL, ADMIN_EMAILS, EODHD_API_KEY
npm run migrate
npm run build
npm start               # listens on :8787
```

Put HTTPS in front of it (Caddy is simplest: `your.domain { reverse_proxy localhost:8787 }`) and keep it running with systemd:

```ini
# /etc/systemd/system/traide.service
[Service]
WorkingDirectory=/home/ubuntu/traide-markets
ExecStart=/usr/bin/node server/index.js
Restart=always
User=ubuntu
[Install]
WantedBy=multi-user.target
```

Open the port in the VM's firewall and in the Oracle security list. Sign-in needs HTTPS, because cookies are marked Secure.
`npm ci` installs dev dependencies too, and `npm run seed` and `npm run build` need them.

`vercel.json` and `api/server.js` still let the same API run on Vercel if you ever want that. Nothing depends on them.

## Phones and app stores

The same app runs in three ways, and each phone gets its own look:

- **Phones in the browser.** Under 1024px wide there's a bottom tab bar (Home, Journal, NSE, Community, More) and a slide-out menu, and dialogs open as bottom sheets. Content stays clear of the notch and the home bar.
- **iOS** (Safari, the installed app, the App Store app): Apple's system font, frosted translucent bars, large bold page titles, softer corners and touch feedback.
- **Android**: Roboto, Material 3 navigation with a pill behind the active tab, and tonal cards.

`index.html` puts `platform-ios`, `platform-android` or `platform-web` on `<html>` before the first paint, so the right look shows without a flash. The styles live in the "Phones and the installed apps" section of `src/index.css`.

### Installable web app

`public/manifest.webmanifest`, the icons in `public/icons/` and `public/sw.js` make the site installable:
- **Android (Chrome):** menu → Install app.
- **iPhone (Safari):** Share → Add to Home Screen.

It opens full screen with its own icon. The service worker only caches the app's own files. It never touches `/api`, so data is always live and never stored on the phone by it.

### Store apps (Capacitor)

`android/` and `ios/` are native projects built from `capacitor.config.json`. They load the live site (`server.url`), which has three effects:
- Sign-in cookies keep working (bundling the files instead would break sign-in on iOS).
- Every deploy updates the apps straight away, with no store re-submission.
- The phone needs internet access to use the app.

Before you publish:
- **Change `appId`** (`com.traidemarkets.app`) to a reverse domain you own, then run `npm run app:sync`. Stores don't allow changing it after the first upload.
- **Change `server.url`** if the site moves to your own domain.

| Command | What it does |
| --- | --- |
| `npm run app:android` | Syncs and opens the Android project in Android Studio. Build there, or use Build → Generate Signed App Bundle for Google Play. |
| `npm run app:ios` | Syncs and opens the iOS project in Xcode. **Needs a Mac:** run it there after `npm ci`. Windows can't finish the iOS sync. |
| `npm run app:assets` | Regenerates every app icon and launch-screen size from the images in `assets/`. |

Publishing needs a Google Play developer account ($25, one time) and an Apple Developer account ($99 a year). Apple reviews apps that mainly show a website strictly (guideline 4.2), so describe the journal and analysis features clearly when you submit.

## How it fits together

```
server/
  index.js     the server (npm start / npm run dev:api)
  app.js       HTTP: /api/* -> core.js; everything else -> dist/ (single-page app)
  core.js      the API: accounts, sessions, entities, access rules
  tables.js    the 31 entities -> tables and access groups
  db.js        Postgres pool (node-postgres)
  migrate.js   migration runner          seed.js   demo data command
  market.js    real prices from EODHD, cached in the database
db/migrations/ SQL migrations
src/api/
  base44Client.js  what the pages import: picks the server client, or the local one in demo mode
  remoteClient.js  calls /api with the same functions and return shapes as before
  localClient.js   the browser-only demo store
  demoData.js      demo data, shared by the seed command, the reset button and the demo
  aiEngine.js      local engine behind Core.InvokeLLM (no outside AI service)
```

**Accounts.** Passwords are hashed with scrypt. A session is a random token in an HttpOnly, SameSite=Lax cookie, and only its SHA-256 hash is stored. Sign-in locks for 15 minutes after 5 wrong passwords. Every write must carry an `X-Traide` header, which blocks cross-site form posts.

**Access rules,** all enforced by the server:

| Group | Entities | Rule |
| --- | --- | --- |
| owner | NSETrade, NSEWatchlist, Trade, Account, ChecklistItem, EmotionLog, Note, LearningProgress, LearningProfile, SocialLike, SocialBookmark, SocialNotification, Follow, Alert, SignalRating, NoteRating, MutedUser, MutedTopic, DashboardLayout, SupplyDemandZone | Only the creator can see or change a row. |
| open | SocialPost, SocialComment, SocialRoom, ResearchSource, Report | Every signed-in user can read. Only the creator or an admin can change a row, and others can only bump `*_count` fields. Rooms and sources are admin-write only. Reports are visible to their reporter and admins. |
| admin | StrategySignal, StrategyConfig, BotRun, BotOrder, BotPosition, BotAuditLog | Admins only. |

**Tables.** Each table has `id`, `created_by` (the owner's email, linked to `app_user` and kept in step if it changes), `created_date`, `updated_date`, real columns for the fields the pages filter and sort on, and an `extra jsonb` column for every other field, so nothing the app saves is lost.

## Important notes

- Market prices come from EODHD and may be delayed. Fundamentals (P/E, yield, ROE…) are illustrative reference values, so verify them against company filings.
- Fee estimates use an all-in default of 1.85% per side. Set your broker's actual rate in Profile.
- Signals, scores and coaching are educational and are **not investment advice**.
