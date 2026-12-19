/**
 * Picks the data layer:
 *   default              -> remoteClient: the Traide Markets API and Neon database (real accounts, synced devices)
 *   VITE_DATA_MODE=local -> localClient: browser-only demo with sample data, no server (npm run dev:demo)
 */
import * as local from './localClient';
import * as remote from './remoteClient';
import { installSandbox, guard } from '../guide/sandbox';

export const IS_LOCAL = import.meta.env.VITE_DATA_MODE === 'local';
const impl = IS_LOCAL ? local : remote;

// Guided tours run in practice mode: every write is refused while one is active (src/guide/sandbox.js).
export const base44 = installSandbox(impl.base44);
export const onDataChange = impl.onDataChange;
export const ENTITY_NAMES = impl.ENTITY_NAMES;
export const exportAll = async () => impl.exportAll();
export const importAll = guard(async (data) => impl.importAll(data));
/** Demo mode: wipes this browser. Server mode: replaces only this user's own data with demo data. */
export const resetAll = guard(async (user) => (IS_LOCAL ? local.resetAll() : remote.resetToDemo(user)));
/** Server mode: data the old browser-only version left in this browser, if any, ready for importAll. */
export function browserData() {
  if (IS_LOCAL) return null;
  try { const data = local.exportAll(); return remote.countImportable(data) ? data : null; } catch { return null; }
}
export const countImportable = (data) => remote.countImportable(data);
export const getProfiles = async (emails) => (IS_LOCAL ? {} : remote.getProfiles(emails));
