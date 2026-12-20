import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils';
import LoginArt from './LoginArt';

/** Story frames. `seconds` is how long each stays up; the progress bar's CSS animation times it. */
export const SLIDES = [
  {
    id: 'art', seconds: 9,
    eyebrow: 'Built for the NSE', caption: 'Journal every trade. Read every market.',
  },
  {
    id: 'limit', seconds: 8, src: '/brand/mindset-limit.webp', alt: 'Your greatest limit is you.',
    eyebrow: 'Mindset · Discipline', caption: 'Your edge is the rules you keep when nobody is watching.',
  },
  {
    id: 'risk', seconds: 8, src: '/brand/mindset-risk.webp', alt: 'No risk, no story.',
    eyebrow: 'Mindset · Conviction', caption: 'Take the trade you planned. Journal the one you took.',
  },
];
const pad = (n) => String(n).padStart(2, '0');

/**
 * The sign-in hero as a short story, filling the screen: the TRAIDE art, then the mindset photos,
 * crossfading on a timer (story bars; hover pauses, a click or tap moves on). A blurred copy of the
 * current photo washes the whole page behind the sign-in card.
 * `cue` names a slide to jump to when it changes: the page sends 'risk' when someone chooses to sign up,
 * 'limit' when they go back to signing in, and 'art' on success, so the logo lights up as the desk opens.
 * With reduced motion the CSS animations are off, so nothing advances by itself; the bars still work.
 */
export default function LoginStory({ energy = 0, cue }) {
  const [index, setIndex] = useState(0);
  const firstCue = useRef(true);
  const slide = SLIDES[index];

  useEffect(() => {
    if (firstCue.current) { firstCue.current = false; return; } // the first slide is always the logo
    const k = SLIDES.findIndex((s) => s.id === cue);
    if (k >= 0) setIndex(k);
  }, [cue]);

  const next = () => setIndex((n) => (n + 1) % SLIDES.length);

  return (
    <>
      <div className="login-ambient" aria-hidden="true">
        {SLIDES.filter((s) => s.src).map((s) => (
          <img key={s.id} src={s.src} alt="" className={cn(s.id === slide.id && 'is-active')} decoding="async" />
        ))}
      </div>

      <div className="login-story">
        <div className="login-story-frame" onClick={next}>
          {SLIDES.map((s, k) => (
            <div key={s.id} className={cn('login-story-slide', `is-${s.id}`, k === index && 'is-active')} aria-hidden={k !== index}>
              {s.src ? (
                <img className="login-story-photo" src={s.src} alt={s.alt} draggable={false} decoding="async" style={{ '--kb': `${s.seconds + 2}s` }} />
              ) : (
                <LoginArt energy={energy} />
              )}
            </div>
          ))}
        </div>
        <div className="login-story-shade" aria-hidden="true" />
        <div className="login-story-grain" aria-hidden="true" />

        <div className="login-story-brand">
          <img src="/brand/logo-120.png" alt="" width="36" height="36" />
          <span><b>TRAIDE</b> Markets</span>
        </div>

        <div className="login-story-foot">
          <div key={slide.id} className="login-story-caption">
            <span className="login-story-eyebrow">{slide.eyebrow}</span>
            <p>{slide.caption}</p>
          </div>
          <div className="login-story-nav">
            <span className="login-story-count"><b>{pad(index + 1)}</b> / {pad(SLIDES.length)}</span>
            <div className="login-story-bars">
              {SLIDES.map((s, k) => (
                <button
                  key={s.id}
                  type="button"
                  className={cn('login-story-bar', k < index && 'is-seen', k === index && 'is-active')}
                  onClick={() => setIndex(k)}
                  aria-label={`Show ${s.alt || 'the TRAIDE Markets logo'}`}
                  aria-current={k === index}
                >
                  <i
                    key={k === index ? `on-${index}` : 'off'}
                    style={{ '--dur': `${s.seconds}s` }}
                    onAnimationEnd={k === index ? (e) => e.animationName === 'login-story-fill' && next() : undefined}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
