import { useSyncExternalStore } from 'react';

export type Look = 'dark' | 'light' | 'auto';
const listeners = new Set<() => void>();
const system = window.matchMedia?.('(prefers-color-scheme: light)');
let choice: Look = 'dark';
try { choice = (localStorage.getItem('umurage-theme') as Look) || 'dark'; } catch { /* storage is off: dark */ }

const shown = (): 'dark' | 'light' => (choice === 'auto' ? (system?.matches ? 'light' : 'dark') : choice);
function paint() {
  const dark = shown() === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f0a06' : '#faf5ec');
  listeners.forEach(f => f());
}
system?.addEventListener?.('change', () => { if (choice === 'auto') paint(); });

/** Change the look. The new one spreads in a circle from the button that was pressed. */
export function setLook(next: Look, from?: Element | null) {
  const change = () => { choice = next; try { localStorage.setItem('umurage-theme', next); } catch { /* only for this visit */ } paint(); };
  const root = document.documentElement, start = (document as any).startViewTransition;
  const r = from?.getBoundingClientRect();
  if (!start || !r || (!r.width && !r.height) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { change(); return; }
  const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
  const end = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
  root.classList.add('theme-spreading');
  const done = () => root.classList.remove('theme-spreading');
  try {
    const vt = start.call(document, change);
    vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 750, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' } as KeyframeAnimationOptions)).catch(() => {});
    vt.finished.then(done, done);
  } catch { done(); change(); }
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useLook = () => ({ choice: useSyncExternalStore(subscribe, () => choice), shown: useSyncExternalStore(subscribe, shown) });
