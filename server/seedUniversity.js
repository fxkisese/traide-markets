// Copies the built-in Trading University curriculum (src/components/university/curriculum.js) into
// the course_track and lesson tables, published, so admins can edit it in the app.
//
//   npm run seed:university                                  uses .env.local (careful: production)
//   ENV_FILE=.env.test.local npm run seed:university         a dev branch
//
// Safe to run again: a track or lesson whose slug already exists is left exactly as it is, so edits
// made in the app are never overwritten. Lesson slugs keep the old ids (nse-1, risk-2...) so every
// learner's existing learning_progress rows still match.
import { pathToFileURL } from 'node:url';
import { loadEnv, requireDatabaseUrl } from './env.js';
import { createPool, queryFn } from './db.js';
import { TRACKS, LESSONS } from '../src/components/university/curriculum.js';
import { trackFromLegacy, lessonFromLegacy } from '../src/lib/lessonSchema.js';

export async function seedUniversity(db, { log = console.log } = {}) {
  let tracks = 0;
  let lessons = 0;
  for (const [i, t] of TRACKS.entries()) {
    const r = trackFromLegacy(t, i);
    const rows = await db(
      `insert into course_track (slug, title, description, color, path, sort_order, status)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict (slug) do nothing returning slug`,
      [r.slug, r.title, r.description, r.color, r.path, r.sort_order, r.status]);
    tracks += rows.length;
  }
  for (const [i, l] of LESSONS.entries()) {
    const r = lessonFromLegacy(l, i);
    const rows = await db(
      `insert into lesson (slug, track, title, summary, level, minutes, xp, sort_order, status, sections, quiz, sources)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) on conflict (slug) do nothing returning slug`,
      [r.slug, r.track, r.title, r.summary, r.level, r.minutes, r.xp, r.sort_order, r.status,
        JSON.stringify(r.sections), JSON.stringify(r.quiz), JSON.stringify(r.sources)]);
    lessons += rows.length;
  }
  log(`Trading University: ${tracks} of ${TRACKS.length} tracks and ${lessons} of ${LESSONS.length} lessons added`
    + (tracks + lessons < TRACKS.length + LESSONS.length ? ' (the rest already existed and were left alone).' : '.'));
  return { tracks, lessons };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadEnv();
  const pool = createPool(requireDatabaseUrl());
  seedUniversity(queryFn(pool))
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
