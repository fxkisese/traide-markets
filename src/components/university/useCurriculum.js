import { useMemo } from 'react';
import { useEntityList } from '../../lib/hooks';
import { normalizeLesson, trackFromLegacy, lessonFromLegacy } from '../../lib/lessonSchema';
import { TRACKS, LESSONS } from './curriculum';

const bySort = (a, b) => (a.sort_order ?? 1e9) - (b.sort_order ?? 1e9) || String(a.slug).localeCompare(String(b.slug));

/** The built-in curriculum in the database shape. Shown whenever the database has no lessons. */
export const FALLBACK_TRACKS = TRACKS.map(trackFromLegacy).sort(bySort);
export const FALLBACK_LESSONS = LESSONS.map(lessonFromLegacy);

/** A database row in the shape the viewer uses (normalized blocks; id and slug kept). */
const lessonRow = (r) => ({ ...normalizeLesson(r).lesson, id: r.id, slug: r.slug, status: r.status, updated_date: r.updated_date });

/**
 * Trading University tracks and lessons, sorted by sort_order.
 *   includeDrafts: also return drafts (the admin Manage tab; the server only sends them to admins).
 * Learners get published content only. If the database has no published lessons yet, or the
 * request fails, the built-in curriculum (curriculum.js) is returned so the page never goes blank.
 * Every lesson's progress key is its slug (the old ids: nse-1, risk-2...).
 */
export function useCurriculum({ includeDrafts = false } = {}) {
  const tq = useEntityList('CourseTrack', { sort: 'sort_order' });
  const lq = useEntityList('Lesson', { sort: 'sort_order' });
  return useMemo(() => {
    const loading = tq.isLoading || lq.isLoading;
    const failed = !!(tq.error || lq.error);
    const visible = (r) => includeDrafts || r.status === 'published';
    const dbLessons = (lq.data || []).filter(visible).map(lessonRow).sort(bySort);
    const dbTracks = (tq.data || []).filter(visible).sort(bySort);
    const fromDb = !failed && dbLessons.length > 0;
    const tracks = fromDb && dbTracks.length ? dbTracks : FALLBACK_TRACKS;
    const lessons = fromDb ? dbLessons : includeDrafts ? [] : FALLBACK_LESSONS;
    return {
      tracks,
      lessons,
      lessonMap: Object.fromEntries(lessons.map((l) => [l.slug, l])),
      source: fromDb ? 'database' : 'builtin',
      loading,
      error: tq.error || lq.error || null,
      // Raw rows for the admin editor (every row the server sent, drafts included for admins).
      rows: { tracks: (tq.data || []).slice().sort(bySort), lessons: (lq.data || []).slice().sort(bySort) },
    };
  }, [tq.data, lq.data, tq.isLoading, lq.isLoading, tq.error, lq.error, includeDrafts]);
}
