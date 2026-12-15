/**
 * Terms of service, shown at /terms without signing in (Google sign-in and the store listings link to it).
 * Written to match what the app actually does: a journal and research tool, not a broker or adviser.
 */
import { OPERATOR, CONTACT_EMAIL, SITE } from '../lib/legal';

const UPDATED = '16 December 2026';

const H = ({ children }) => <h2 className="mt-8 text-lg font-semibold text-slate-100">{children}</h2>;
const P = ({ children }) => <p className="mt-3">{children}</p>;
const L = ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-5">{children}</ul>;

export default function Terms() {
  const contact = CONTACT_EMAIL
    ? <a className="text-emerald-400 underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    : <span className="rounded bg-amber-500/15 px-1 text-amber-400">[contact email]</span>;

  return (
    <div className="h-full overflow-y-auto" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <article className="mx-auto max-w-2xl px-5 py-10 text-[15px] leading-relaxed text-slate-300">
        <a href="/" className="text-sm text-emerald-400">← Back to the app</a>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-100">Terms of service</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated {UPDATED}</p>

        <P>
          These terms apply when you use {OPERATOR} at <a className="text-emerald-400 underline" href={SITE}>{SITE.replace('https://', '')}</a> or
          in our Android and iOS apps. By creating an account or using the app you agree to them. If you do not agree, please do
          not use the app.
        </P>

        <H>What the app is</H>
        <P>
          {OPERATOR} is a trading journal and market-research tool. You record your own trades, review your statistics and
          follow market prices for indices, stocks, forex, commodities, crypto and the Nairobi Securities Exchange.
        </P>
        <L>
          <li><b>We are not a broker.</b> The app is not connected to any brokerage, exchange or CDS account. It cannot place trades, hold money or move funds.</li>
          <li><b>We are not an investment adviser.</b> Nothing in the app (prices, charts, signals, scores, briefings, coaching or Community posts) is investment, financial, legal or tax advice, or a recommendation to buy or sell anything.</li>
          <li><b>Trading is risky.</b> You can lose more than you expect. Every trading decision you make is your own, and so is its result.</li>
        </L>

        <H>Market data and AI-written text</H>
        <P>
          Prices come from third-party providers. Some are real-time, others are delayed or show the last daily close, and the
          app labels them where it can. Data can be late, incomplete or wrong, and some instruments may show no price at all.
          Company figures such as P/E or dividend yield are reference values that may be out of date. The daily briefing may be
          written by an AI model and can contain mistakes. Check anything important against an official source before you act
          on it.
        </P>

        <H>Your account</H>
        <L>
          <li>You must be at least 18 years old.</li>
          <li>Give a real email address and keep your password (or the Google account you sign in with) secure. You are responsible for what happens under your account.</li>
          <li>One person per account. Do not share it or sign in to someone else's.</li>
        </L>

        <H>Your content</H>
        <P>
          Your journal entries, notes and uploads stay yours. You give us permission to store and process them only to run the
          app for you, as described in our <a className="text-emerald-400 underline" href="/privacy">privacy policy</a>. When you
          post in Community, other signed-in members can see the post with your display name and profile picture, and you give
          us permission to show it to them.
        </P>

        <H>Community rules</H>
        <P>When you post or comment in Community, do not:</P>
        <L>
          <li>harass, threaten or abuse anyone, or post hateful, sexual or violent material;</li>
          <li>promote pump-and-dump schemes, sell signals or accounts, or advertise without permission;</li>
          <li>pretend to be someone else, or claim to be a licensed adviser if you are not;</li>
          <li>share other people's personal information, or content you do not have the right to share;</li>
          <li>post spam, malware, or anything illegal under Kenyan law.</li>
        </L>
        <P>We may remove content that breaks these rules, and suspend or close accounts that break them repeatedly or seriously.</P>

        <H>Acceptable use</H>
        <P>
          Do not try to break into, overload or reverse-engineer the service, scrape it in bulk, get around its limits, or use it
          to do anything unlawful.
        </P>

        <H>Ending your use</H>
        <P>
          You can stop using the app at any time and delete your account in Profile → Delete my account. We may suspend or close
          an account that breaks these terms. We may also change or stop parts of the service; if we shut it down entirely we
          will give reasonable notice so you can export your data.
        </P>

        <H>No guarantees</H>
        <P>
          The app is provided "as is" and "as available". We work to keep it running and accurate, but we do not promise it will
          always be available, error-free, or that any data, signal or statistic is correct or complete.
        </P>

        <H>Limits on our liability</H>
        <P>
          As far as the law allows, {OPERATOR} is not liable for trading losses, lost profits, or any indirect or consequential
          loss arising from your use of the app or reliance on its content. Nothing in these terms limits rights you have under
          Kenyan consumer protection law that cannot be excluded.
        </P>

        <H>Changes to these terms</H>
        <P>
          If we change these terms we will update the date above, and tell you in the app if the change is significant. If you
          keep using the app after a change, the new terms apply.
        </P>

        <H>Governing law</H>
        <P>These terms are governed by the laws of Kenya, and the courts of Kenya have jurisdiction over any dispute.</P>

        <H>Contact</H>
        <P>Questions about these terms: {contact}.</P>
      </article>
    </div>
  );
}
