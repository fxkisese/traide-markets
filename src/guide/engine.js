/**
 * Runs one guided tour at a time on top of driver.js (which draws the highlight and the popover).
 *
 * The engine adds what a multi-page app needs:
 *  - opens the right page for each step and waits for its element (never points at nothing);
 *  - "try it" steps that wait for a real click or input, then explain what happened;
 *  - practice mode: Save-type buttons are caught, form submits and data writes are blocked;
 *  - resume after a refresh, and keyboard control (Esc closes, arrows move, Tab stays in the popover).
 */
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import './guide.css';
import { setSandbox } from './sandbox';
import { BLOCK, BLOCK_ENTER, DEFAULT_MISSING } from './tours';

const sel = (name) => `[data-tour="${name}"]`;
const BLOCK_SELECTOR = BLOCK.map(sel).join(',');
const BLOCK_ENTER_SELECTOR = BLOCK_ENTER.map(sel).join(',');
const WAIT_MS = 7000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isMobile = () => window.matchMedia?.('(max-width: 1023px)').matches;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Plain text with **bold**, safe for driver's innerHTML. */
const html = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

function visible(el) {
  if (!el?.isConnected) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none';
}

/** The first visible element among the step's targets. null in the list means "the middle of the screen is fine". */
function find(target) {
  const list = target == null ? [null] : Array.isArray(target) ? target : [target];
  for (const t of list) {
    if (t === null) return { el: null, name: null };
    for (const el of document.querySelectorAll(sel(t))) if (visible(el)) return { el, name: t };
  }
  return null;
}

function routeMatches(route, loc) {
  const u = new URL(route, window.location.origin);
  if (u.pathname.toLowerCase() !== loc.pathname.toLowerCase()) return false;
  const have = new URLSearchParams(loc.search);
  for (const [k, v] of u.searchParams) if (have.get(k) !== v) return false;
  return true;
}

/** Steps that apply to this screen size. */
export const stepsFor = (tour) => tour.steps.filter((s) => !s.only || (s.only === 'mobile') === isMobile());

/** After a refresh, a step inside a dialog resumes at the step that opens it. */
export function resumeIndex(steps, i) {
  let j = Math.min(Math.max(0, i | 0), steps.length - 1);
  while (j > 0 && steps[j].inside) j--;
  return j;
}

/** Where the step lives: its own route, or the nearest earlier one, or the tour's page. */
function routeOf(tour, steps, i) {
  for (let k = i; k >= 0; k--) if (steps[k].route) return steps[k].route;
  return tour.page;
}

export function createEngine({ navigate, getLocation, notify, onStep, onEnd }) {
  let run = null; // { tour, steps, index, found, done, clicked, token, dom, before }
  let d = null;
  let seq = 0;
  let synthetic = false;

  const block = (e) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.(); };

  /** Closes dialogs and panels a tour opened (they all close on Escape). */
  async function closeOverlays() {
    synthetic = true;
    try { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); } finally { synthetic = false; }
    await sleep(220);
  }

  /* ---------------------------------------------------------------- events */
  function onClick(e) {
    if (!run) return;
    const t = e.target;
    if (!(t instanceof Element) || t.closest('.driver-popover')) return;
    const { step, found } = run;
    if (found?.el && step.action === 'click' && found.el.contains(t)) {
      if (step.practice) { block(e); markDone(step.after); return; }
      if (!run.clicked) {
        run.clicked = true;
        markDone(step.after);
        const at = run.index;
        setTimeout(() => { if (run && run.index === at) go(at + 1); }, step.opens ? 350 : 700);
      }
      return;
    }
    if (t.closest(BLOCK_SELECTOR)) { block(e); notify?.('Practice only', 'This would save or send something, so it is paused during the tour.'); }
  }

  function onSubmit(e) {
    if (!run) return;
    block(e);
    notify?.('Practice only', 'Nothing is saved during a tour.');
  }

  function onKeyDown(e) {
    if (!run || synthetic) return;
    if (e.key === 'Escape') { skip(); return; } // also lets the app close any open dialog
    if (e.key === 'Enter' && !e.shiftKey && e.target instanceof Element && BLOCK_ENTER_SELECTOR && e.target.closest(BLOCK_ENTER_SELECTOR)) {
      block(e);
      notify?.('Practice only', 'Sending is paused during the tour.');
      return;
    }
    const inPopover = e.target instanceof Element && e.target.closest('.driver-popover');
    if (inPopover && e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (inPopover && e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  }

  function onInput(e) {
    if (!run) return;
    const { step, found } = run;
    if (step.action === 'input' && found?.el && e.target instanceof Node && found.el.contains(e.target)) markDone(step.after);
  }

  function listen(on) {
    const f = on ? 'addEventListener' : 'removeEventListener';
    window[f]('click', onClick, true);
    window[f]('submit', onSubmit, true);
    window[f]('keydown', onKeyDown, true);
    window[f]('input', onInput, true);
    window[f]('change', onInput, true);
  }

  /* --------------------------------------------------------------- popover */
  function nextLabel() {
    const { step, steps, index, done } = run;
    if (index === steps.length - 1) return 'Finish';
    if (step.action && step.practice && !done) return 'Skip this';
    return 'Next';
  }

  function markDone(after) {
    if (!run || run.done) return;
    run.done = true;
    if (after) run.afterText = after;
    const dom = run.dom;
    if (!dom) return;
    if (after) dom.after.textContent = after;
    if (dom.nextButton) dom.nextButton.textContent = nextLabel();
  }

  function decorate(p) {
    if (!run) return;
    const { steps, index, tour } = run;
    const id = `traide-tour-${seq}`;
    // driver.js may reuse the popover between steps: start from a clean one.
    p.wrapper.querySelectorAll('.traide-tour-skip, .traide-tour-progress, .traide-tour-after').forEach((n) => n.remove());
    p.wrapper.setAttribute('role', 'dialog');
    p.wrapper.setAttribute('aria-modal', 'false');
    p.wrapper.setAttribute('aria-label', `${tour.title}: step ${index + 1} of ${steps.length}`);
    p.title.id = `${id}-title`;
    p.description.id = `${id}-desc`;
    p.wrapper.setAttribute('aria-labelledby', p.title.id);
    p.wrapper.setAttribute('aria-describedby', p.description.id);
    // Text shown after a "try it" action; read out by screen readers.
    const after = document.createElement('p');
    after.className = 'traide-tour-after';
    after.setAttribute('aria-live', 'polite');
    if (run.afterText) after.textContent = run.afterText;
    p.description.after(after);
    // "Step 3 of 7" and a Skip button.
    const progress = document.createElement('span');
    progress.className = 'traide-tour-progress';
    progress.textContent = `Step ${index + 1} of ${steps.length}`;
    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'traide-tour-skip';
    skipBtn.textContent = 'Skip tour';
    skipBtn.addEventListener('click', () => skip());
    p.footer.prepend(skipBtn);
    p.footerButtons.before(progress);
    p.closeButton.setAttribute('aria-label', 'Close tour');
    p.closeButton.title = 'Close tour (Esc)';
    if (p.previousButton) p.previousButton.style.display = index === 0 ? 'none' : '';
    run.dom = { ...p, after };
  }

  function render(found) {
    const { step, steps, index } = run;
    const variant = step.variants?.[String(found?.name ?? (found ? 'null' : ''))];
    const title = variant?.title ?? step.title;
    let body = html(variant?.body ?? step.body);
    if (!found) body += `<span class="traide-tour-note">${html(step.missing || DEFAULT_MISSING)}</span>`;
    const el = found?.el || undefined;
    run.found = found;
    run.done = !step.action || !el;
    d.highlight({
      element: el,
      disableActiveInteraction: !(el && (step.action || step.interactive)),
      focus: step.action === 'input' ? 'none' : 'popover',
      popover: {
        title: html(title),
        description: body,
        side: step.side,
        align: step.align || 'start',
        showButtons: ['next', 'previous', 'close'],
        nextBtnText: nextLabel(),
        prevBtnText: 'Back',
        closeBtnLabel: 'Close tour',
        popoverClass: 'traide-tour',
        onPopoverRender: decorate,
        onNextClick: () => next(),
        onPrevClick: () => back(),
        onCloseClick: () => skip(),
      },
    });
    if (step.action === 'input' && el) {
      const field = el.matches('input,select,textarea') ? el : el.querySelector('input,select,textarea');
      setTimeout(() => field?.focus({ preventScroll: true }), 60);
    }
    onStep?.(run.tour.id, index);
  }

  function waiting() {
    d.highlight({ popover: { title: 'One moment…', description: 'Opening the next part of the tour.', showButtons: ['close'], popoverClass: 'traide-tour', closeBtnLabel: 'Close tour', onCloseClick: () => skip() } });
  }

  /* ------------------------------------------------------------ navigation */
  async function show(i, { from } = {}) {
    const token = ++seq;
    const { tour, steps } = run;
    const step = steps[i];
    const prev = from != null ? steps[from] : null;
    run.index = i; run.step = step; run.clicked = false; run.done = false; run.dom = null; run.afterText = '';
    if (prev?.inside && !step.inside) await closeOverlays();
    const route = routeOf(tour, steps, i);
    if (!routeMatches(route, getLocation())) navigate(route);
    const slow = setTimeout(() => { if (run && token === seq) waiting(); }, 500);
    let found = find(step.target);
    for (const end = Date.now() + (step.wait ?? WAIT_MS); !found && Date.now() < end;) {
      await sleep(150);
      if (!run || token !== seq) { clearTimeout(slow); return; }
      found = find(step.target);
    }
    clearTimeout(slow);
    if (!run || token !== seq) return;
    found?.el?.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'auto' });
    render(found);
  }

  function go(i) {
    if (!run) return;
    if (i >= run.steps.length) { finish(); return; }
    const from = run.index;
    show(Math.max(0, i), { from });
  }

  function next() {
    if (!run) return;
    const { step, found, clicked } = run;
    // "Open it for me": Next presses a button that only opens a dialog or panel.
    if (step.action === 'click' && step.opens && !clicked && found?.el) {
      const btn = found.el.matches('button,a,[role="button"]') ? found.el : found.el.querySelector('button,a,[role="button"]');
      if (btn) { btn.click(); return; } // the click handler moves on
    }
    go(run.index + 1);
  }

  async function back() {
    if (!run || run.index === 0) return;
    let j = run.index - 1;
    // Going back out of a dialog: return to the step outside it, with the dialog closed.
    if (run.step.inside && run.steps[j].opens) {
      while (j > 0 && run.steps[j].inside) j--;
      await closeOverlays();
      show(j);
      return;
    }
    go(j);
  }

  function end(reason) {
    if (!run) return;
    const { tour, step, before } = run;
    const wasInside = step?.inside;
    run = null;
    seq++;
    listen(false);
    setSandbox(false);
    try { d?.destroy(); } catch { /* already gone */ }
    d = null;
    if (wasInside) closeOverlays();
    if (before instanceof HTMLElement && document.contains(before)) before.focus({ preventScroll: true });
    onEnd?.(tour.id, reason);
  }

  function finish() { end('done'); }
  function skip() { end('skipped'); }

  return {
    isRunning: () => !!run,
    current: () => (run ? { id: run.tour.id, index: run.index } : null),
    start(tour, index = 0) {
      if (run) end('replaced');
      const steps = stepsFor(tour);
      if (!steps.length) return;
      run = { tour, steps, index: 0, before: document.activeElement };
      d = driver({
        animate: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
        overlayClickBehavior: 'none',
        allowKeyboardControl: false,
        allowClose: true,
        smoothScroll: false,
        stagePadding: 6,
        stageRadius: 10,
        overlayOpacity: 0.55,
        popoverClass: 'traide-tour',
        onDestroyStarted: () => { if (run) end('skipped'); else d?.destroy(); },
      });
      setSandbox(true);
      listen(true);
      show(resumeIndex(steps, index));
    },
    stop: () => end('skipped'),
  };
}
