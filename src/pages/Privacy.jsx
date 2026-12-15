/**
 * Privacy policy, shown at /privacy without signing in (the App Store and Google Play link to it).
 * Written from what the app actually stores and sends. Set the contact email in src/lib/legal.js before publishing.
 */

// Operator name and contact email are shared with the terms page: set them in src/lib/legal.js.
import { OPERATOR, CONTACT_EMAIL } from '../lib/legal';
const UPDATED = '16 December 2026';

const H = ({ children }) => <h2 className="mt-8 text-lg font-semibold text-slate-100">{children}</h2>;
const P = ({ children }) => <p className="mt-3">{children}</p>;
const L = ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-5">{children}</ul>;

export default function Privacy() {
  const contact = CONTACT_EMAIL
    ? <a className="text-emerald-400 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    : <span className="rounded bg-amber-500/15 px-1 text-amber-400">[contact email]</span>;

  return (
    <div className="h-full overflow-y-auto" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <article className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed text-slate-300">
        <a href="/" className="text-sm text-emerald-400">← Back to the app</a>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-100">Privacy policy</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated {UPDATED}</p>

        <P>
          {OPERATOR} is a trading journal and market-research app covering global markets (indices, stocks, forex, commodities and crypto) and the Nairobi Securities Exchange. This page explains what
          we store about you, why, who else handles it, and how to delete it. We do not sell your data, show ads, or use
          analytics or tracking tools.
        </P>

        <H>What we store</H>
        <L>
          <li><b>Your account:</b> email address, a scrambled (hashed) form of your password that cannot be turned back into the password, and the name, username, bio and profile picture you choose to add.</li>
          <li><b>If you sign in with Google:</b> Google tells us your Google account ID, email address, name and profile picture. We store the ID to recognise you next time, and use the email, name and picture to set up your account. We never see your Google password, and the app has no access to your Gmail, Drive, contacts or anything else in your Google account.</li>
          <li><b>Your settings:</b> trading preferences such as risk limits, theme and layout choices.</li>
          <li><b>What you put into the app:</b> trades, trading accounts and balances, journal notes, emotion check-ins, checklists, watchlists (the instruments you follow), alerts, learning progress, strategy and practice-bot settings, and files you upload (such as a profile picture or a chart screenshot).</li>
          <li><b>What you share in Community:</b> posts, comments, likes, bookmarks, follows and reports.</li>
          <li><b>Sign-in security:</b> a session cookie that keeps you signed in for up to 30 days, and a count of recent failed sign-in attempts so we can pause sign-in after repeated wrong passwords.</li>
        </L>
        <P>
          Trading figures are what you type in. The app is not connected to your brokerage or CDS account and cannot place
          trades or move money.
        </P>

        <H>How we use it</H>
        <P>
          Only to run the app for you: to sign you in, save and show your journal, calculate your statistics and insights, and
          show your Community posts to other members. Most insights and coaching text are produced by rules inside the app.
          The daily briefing on the home screen may be written by an AI model (see Anthropic below), from a short summary: the
          symbols on your watchlist and the ones you trade most, totals such as win rate, net profit and your best and worst trade for the last 30 days, and
          current market prices. Your name, email, notes and emotion check-ins are not included, and the AI provider does not use
          this data to train its models.
        </P>

        <H>Who can see it</H>
        <L>
          <li><b>Only you:</b> your trades, accounts, notes, emotion logs, watchlists, alerts, learning progress and settings.</li>
          <li><b>Other signed-in members:</b> what you post in Community, together with your display name, username and profile picture.</li>
          <li><b>App administrators:</b> may review Community posts and reports to remove abuse.</li>
        </L>

        <H>Services that handle data for us</H>
        <L>
          <li><b>Vercel</b> hosts the app and its server. Like any web server it briefly logs technical details of requests, such as IP address and time.</li>
          <li><b>Neon</b> runs the database where your account and entries are stored, in the European Union (Frankfurt, Germany).</li>
          <li><b>Pyth</b> and <b>EODHD</b> provide market prices. Our server asks them for prices by ticker symbol only; nothing about you is sent.</li>
          <li><b>Google</b> confirms who you are when you choose Sign in with Google.</li>
          <li><b>Anthropic</b> (Claude) writes the daily market briefing from the summary described above, when that feature is turned on.</li>
        </L>
        <P>
          These providers may process data outside Kenya. They handle it only to provide their service to us.
        </P>

        <H>On your device</H>
        <P>
          The app saves your theme and sidebar preference in your browser's storage, and keeps a copy of the app's own files so it
          opens quickly. The sign-in cookie is the only cookie, and it is used only for signing in.
        </P>

        <H>How long we keep it</H>
        <P>
          For as long as you have an account. When you delete your account, your data is removed from the live database straight
          away. Copies in the database provider's backups are overwritten within 30 days.
        </P>

        <H>Your choices and rights</H>
        <L>
          <li><b>See and download your data:</b> Profile → Export gives you everything in a file.</li>
          <li><b>Correct it:</b> edit or delete any entry in the app, and change your profile at any time.</li>
          <li><b>Delete your account:</b> Profile → Delete my account removes your account and everything in it. You will need your password.</li>
        </L>
        <P>
          Under Kenya's Data Protection Act, 2019 and similar laws you may also ask us what we hold about you, object to how it is
          used, or complain to the Office of the Data Protection Commissioner. Write to {contact} and we will reply within 30 days.
        </P>

        <H>Children</H>
        <P>The app is for adults. Do not use it if you are under 18.</P>

        <H>Changes</H>
        <P>If we change this policy we will update the date above, and tell you in the app if the change is significant.</P>

        <H>Contact</H>
        <P>Questions about privacy: {contact}. See also our <a className="text-emerald-400 underline" href="/terms">terms of service</a>.</P>
      </article>
    </div>
  );
}
