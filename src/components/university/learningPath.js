/**
 * Small helpers behind the curriculum overview: day streaks and the "up next" recommendation.
 * Kept free of React so they are easy to test and reuse.
 */

/** A local calendar day as YYYY-MM-DD (streaks follow the learner's own day, not UTC). */
export function dayKey(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

/**
 * The streak to show now. A streak whose last active day is before yesterday has lapsed.
 * Profiles from before last_active was tracked keep their stored value.
 */
export function liveStreak(profile) {
  if (!profile) return 0;
  const s = profile.streak || 0;
  if (!profile.last_active) return s;
  return profile.last_active === dayKey() || profile.last_active === yesterdayKey() ? s : 0;
}

/** The streak after learning today: same day keeps it, the day after extends it, a gap restarts it. */
export function nextStreak(profile) {
  const s = profile?.streak || 0;
  if (profile?.last_active === dayKey()) return Math.max(1, s);
  if (profile?.last_active === yesterdayKey()) return s + 1;
  return 1;
}

const LEVEL_RANK = { beginner: 0, intermediate: 1, advanced: 2 };
const rank = (level) => LEVEL_RANK[String(level || '').toLowerCase()] ?? 0;

export const UP_NEXT_REASON = {
  resume: 'Pick up where you left off',
  pinned: 'From a track you pinned',
  level: 'Recommended for your level',
  next: 'Next in your path',
};

/**
 * The single lesson to suggest next, or null when everything is complete.
 *   groups: [{ track, lessons }] in display order (pinned tracks first).
 * Order of preference: the track the learner last worked in, a pinned track, the first track
 * whose next lesson fits their chosen difficulty, then simply the first unfinished lesson.
 * The first incomplete lesson of a track is always unlocked, since every earlier one is done.
 */
export function pickUpNext({ groups, done, progress = [], lessonMap = {}, difficulty, pinned = new Set() }) {
  const nextIn = (g) => g.lessons.find((l) => !done.has(l.slug));
  const when = (p) => String(p.updated_date || p.created_date || '');
  const recent = progress.filter((p) => p.status === 'completed').sort((a, b) => when(b).localeCompare(when(a)));
  for (const p of recent) {
    const slug = lessonMap[p.lesson_id]?.track ?? p.track;
    const g = groups.find((x) => x.track.slug === slug);
    const n = g && nextIn(g);
    if (n) return { lesson: n, track: g.track, reason: 'resume' };
  }
  const max = rank(difficulty);
  for (const g of groups) {
    const n = nextIn(g);
    if (n && pinned.has(g.track.slug)) return { lesson: n, track: g.track, reason: 'pinned' };
  }
  for (const g of groups) {
    const n = nextIn(g);
    if (n && rank(n.level) <= max) return { lesson: n, track: g.track, reason: 'level' };
  }
  for (const g of groups) {
    const n = nextIn(g);
    if (n) return { lesson: n, track: g.track, reason: 'next' };
  }
  return null;
}
