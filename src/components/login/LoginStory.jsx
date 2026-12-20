import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils';
import LoginArt from './LoginArt';

/** Story frames. `seconds` is how long each stays up; the progress bar's CSS animation times it. */
export const SLIDES = [
  { id: 'art', seconds: 9 },
  { id: 'limit', seconds: 7, src: '/brand/mindset-limit.webp', alt: 'Your greatest limit is you.' },
  { id: 'risk', seconds: 7, src: '/brand/mindset-risk.webp', alt: 'No risk, no story.' },
];

/**
 * The sign-in hero as a short story: the TRAIDE art, then the mindset photos, crossfading on a timer
 * (Instagram-style bars; hover pauses, a click or tap moves on).
 * `cue` names a slide to jump to when it changes: the page sends 'risk' when someone chooses to sign up,
 * 'limit' when they go back to signing in, and 'art' on success, so the logo lights up as the desk opens.
 * With reduced motion the CSS animations are off, so nothing advances by itself; the bars still work.
 */
export default function LoginStory({ energy = 0, cue }) {
  const [index, setIndex] = useState(0);
  const firstCue = useRef(true);

  useEffect(() => {
    if (firstCue.current) { firstCue.current = false; return; } // the first slide is always the logo
    const k = SLIDES.findIndex((s) => s.id === cue);
    if (k >= 0) setIndex(k);
  }, [cue]);

  const next = () => setIndex((n) => (n + 1) % SLIDES.length);

  return (
    <div className="login-story">
      <div className="login-story-frame" onClick={next}>
        {SLIDES.map((s, k) => (
          <div key={s.id} className={cn('login-story-slide', `is-${s.id}`, k === index && 'is-active')} aria-hidden={k !== index}>
            {s.src ? (
              <div className="login-story-photo">
                <img src={s.src} alt={s.alt} draggable={false} decoding="async" style={{ '--kb': `${s.seconds + 2}s` }} />
              </div>
            ) : (
              <LoginArt energy={energy} />
            )}
          </div>
        ))}
      </div>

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
  );
}
