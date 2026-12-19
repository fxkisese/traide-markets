# Built-in user guide

The app has three ways to learn it:

- **Welcome tour.** It runs once, on a user's first sign-in, in 8 steps.
- **A feature tour for every feature** (36 of them). They run from the Help Center or from the `?` button.
- **The Help Center** at `/guide`. It is searchable, with a card per feature: what it is, why it matters, steps, tips, common mistakes, a "Show me" button and a done tick.

The feature list and the order come from [FEATURES.md](FEATURES.md).

## Where things live

| File | What it does |
|---|---|
| `src/guide/tours.js` | **All guide text**: the welcome tour, every feature tour and the Help Center card text. Edit wording here only. |
| `src/guide/engine.js` | Runs a tour on top of [driver.js](https://driverjs.com). It finds targets, opens pages, waits for elements and for the user's actions, and handles the keyboard. |
| `src/guide/sandbox.js` | Practice mode: blocks every data write while a tour runs. |
| `src/guide/progress.js` | Saves progress: the `user_onboarding` row, with localStorage as a fallback. |
| `src/guide/GuideProvider.jsx` | React context: starts and resumes tours, and auto-starts the welcome tour once. |
| `src/guide/HelpButton.jsx` | The `?` button in the top bar. |
| `src/pages/Guide.jsx` | The Help Center page. |
| `src/guide/guide.css` | Popover styles, using the app's colour tokens, so light and dark mode both work. |
| `db/migrations/0005_user_onboarding.sql` | The progress table. |

**Why driver.js:** it doesn't depend on any framework, so React 18 is no problem. It is about 5 KB gzipped, has no dependencies, and keeps the highlighted element usable, which "try it" steps need. It works with the touch and keyboard features the engine adds.

## Targets: `data-tour`

Tours point at elements by a `data-tour="name"` attribute, **never** by CSS classes, so restyling a page can't break a tour.

To add a marker, add only the attribute:

```jsx
<Card data-tour="home-kpis">…</Card>
```

`Tabs`, `Segmented`, `Card`, `Button` and `Input` in `components/ui` pass the attribute through.

If several elements share a name, the first visible one is used. This is how the sidebar and the mobile drawer can share `nav-*` names.

## Adding or changing a tour

Add an entry to `TOURS` in `tours.js`:

```js
{
  id: 'my-feature', stage: 2, title: 'My feature', page: '/MyPage',
  what: '…', why: '…', how: ['…'], tips: ['…'], mistakes: ['…'],
  steps: [
    { target: 'my-card', title: 'Short title', body: 'One or two short sentences. **Bold** allowed.' },
    { target: 'my-open-button', action: 'click', opens: true, title: '…', body: 'Tap to open it.' },
    { target: 'my-form-field', inside: true, action: 'input', title: '…', body: '…', after: 'Shown once they type.' },
    { target: 'my-form-save', inside: true, action: 'click', practice: true, title: '…', body: '…', after: PRACTICE_AFTER },
  ],
}
```

The header of `tours.js` documents every step field: `target`, `route`, `action`, `practice`, `opens`, `inside`, `after`, `interactive`, `missing`, `only` and `variants`.

Rules of thumb:

- One idea per step, in 1–2 short sentences. Explain jargon the first time it appears.
- Any button that saves, posts or deletes must be a `practice: true` step, and must be listed in `BLOCK`.
- `page` decides which tours the `?` button offers on a page. A `?tab=` query in `page` ranks a tour first on that tab.
- If a target can be missing (an empty list, a narrow screen), give the step a `missing` text. The step then shows in the middle of the screen with that note, instead of breaking.

## Practice mode (no real data is ever changed)

While a tour runs:

- `sandbox.js` wraps every entity's `create`/`bulkCreate`/`update`/`delete`, plus `auth.updateMe`, `deleteAccount`, `UploadFile`, `importAll` and `resetAll`. They throw a `SandboxError`. The app's normal error toast shows it as a blue "Practice only" note instead of a red error.
  - Exception: `UserOnboarding`, the guide's own progress, can still be written.
- The engine catches every form `submit`, and taps on the buttons in `BLOCK`.
- Enter is blocked in `BLOCK_ENTER` fields (the coach box).
- Practice steps say "Practice only: nothing was saved".

These are three separate layers. A tap that slips past one is caught by the next.

## Progress and resume

Progress is stored per user: completed tours, the current tour, the current step, whether the welcome tour was dismissed, and when it was last updated.

- It is saved to localStorage (`traide-guide:<email>`) straight away, and to the `user_onboarding` row about 0.6 s later.
- Signing in on another device merges both copies: a tour completed on either counts, and the most recent position wins.
- If the table is missing or the request fails, the guide keeps working on localStorage alone.
- **A refresh mid-tour resumes the tour.** If the user was inside a dialog, it resumes at the step that opens that dialog.

## Database: migration 0005

`db/migrations/0005_user_onboarding.sql` creates `user_onboarding`. It has one row per user, keyed by `created_by`, which plays the role of `user_id`.

The table is in the API's **owner** access group (`server/tables.js`), so each user can read and write only their own row. The browser never talks to the database directly, so there is no Postgres RLS. The rule is enforced by the API.

"Reset my data" keeps guide progress.

Run it on the dev database:

```bash
ENV_FILE=.env.test.local npm run migrate
```

Run it on production (`.env.local`) only when you are ready to ship.

Until the migration runs, the progress request fails with a 500, which shows once in the browser console. Progress still saves in localStorage.

## Accessibility

- **Keyboard:**
  - Tab moves around the popover and stays inside it.
  - Enter presses the focused button.
  - ← and → go back and next.
  - Esc ends the tour and returns focus to where it was.
- **ARIA:**
  - The popover is a `dialog`, labelled by its title and described by its text.
  - "Step N of M" and the result of a "try it" action are read out through a live region.
  - The `?` menu is a proper `menu`, with arrow-key navigation.
- **Visibility:**
  - The highlighted element gets a ring in the primary colour.
  - Popovers use the app's colour tokens, so contrast holds in light and dark mode.
  - Animations stop under "reduce motion".
- **Mobile:**
  - Popovers fit the screen width.
  - Steps marked `only: 'desktop'` are dropped on phones.
  - Fallback targets switch to the drawer and tab bar.

## Testing

There are no automated guide tests in the repo yet. To check by hand:

1. Run `npm run dev:demo`.
2. Clear localStorage. The welcome tour should start.
3. Open `/guide` and run each "Show me". Do this at desktop width, and at a phone width in dev tools.
4. During a tour, try to save something. You should see "Practice only", and the data should be unchanged.
