/**
 * Practice mode for guided tours.
 *
 * While a tour runs, nothing may create, change or delete the user's real data. The tours
 * themselves never press a Save button (the engine intercepts those clicks), and this module
 * is the second lock: every write in the data layer is refused while a tour is active.
 * Reads are untouched, so pages keep showing the user's real data.
 *
 * Only the guide's own progress (UserOnboarding) may still be saved.
 */
let active = false;
const listeners = new Set();

export const PRACTICE_MESSAGE = 'You are in a guided tour, so nothing was saved. Finish or close the tour to do this for real.';

export class SandboxError extends Error {
  constructor(message = PRACTICE_MESSAGE) {
    super(message);
    this.name = 'SandboxError';
    this.sandbox = true;
  }
}

export const isSandboxed = () => active;

export function setSandbox(on) {
  if (active === !!on) return;
  active = !!on;
  listeners.forEach((fn) => fn(active));
}

export const onSandboxChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

/** Rejects while a tour runs; otherwise calls through. */
export const guard = (fn) => function guarded(...args) {
  if (active) return Promise.reject(new SandboxError());
  return fn.apply(this, args);
};

const WRITES = ['create', 'bulkCreate', 'update', 'delete'];
const EXEMPT = new Set(['UserOnboarding']);

/** Wraps the data layer's write methods in place. Safe to call more than once. */
export function installSandbox(base44) {
  if (!base44 || base44.__sandboxed) return base44;
  for (const [name, ent] of Object.entries(base44.entities || {})) {
    if (EXEMPT.has(name)) continue;
    for (const m of WRITES) if (typeof ent[m] === 'function') ent[m] = guard(ent[m]);
  }
  const auth = base44.auth || {};
  for (const m of ['updateMe', 'deleteAccount']) if (typeof auth[m] === 'function') auth[m] = guard(auth[m]);
  const core = base44.integrations?.Core;
  if (core && typeof core.UploadFile === 'function') core.UploadFile = guard(core.UploadFile);
  Object.defineProperty(base44, '__sandboxed', { value: true });
  return base44;
}
