/**
 * Picks the data layer:
 *   default              -> remoteClient: the Traide Markets API and Neon database (real accounts, synced devices)
 *   VITE_DATA_MODE=local -> localClient: browser-only demo with sample data, no server (npm run dev:demo)
 */
import * as local from './localClient';
import * as remote from './remoteClient';

export const IS_LOCAL = import.meta.env.VITE_DATA_MODE === 'local';
const impl = IS_LOCAL ? local : remote;

export const base44 = impl.base44;
export const onDataChange = impl.onDataChange;
export const ENTITY_NAMES = impl.ENTITY_NAMES;
export const exportAll = async () => impl.exportAll();
export const importAll = async (data) => impl.importAll(data);
export const resetAll = () => { if (IS_LOCAL) local.resetAll(); };
export const getProfiles = async (emails) => (IS_LOCAL ? {} : remote.getProfiles(emails));
