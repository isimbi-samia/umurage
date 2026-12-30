/* Umurage Hub: the dark and the light look.
   Loaded first in <head>, so a page never flashes in the wrong colours.
   The choice is kept on this device: 'dark', 'light' or 'auto' (follows the phone or computer).
   A new look spreads in a circle from the button you pressed. */
const Theme = (() => {
  const KEY = 'umurage-theme';
  const root = document.documentElement;
  const system = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
  const stored = () => { try { return localStorage.getItem(KEY) || 'dark'; } catch (e) { return 'dark'; } };
  const shown = () => { const m = stored(); return m === 'auto' ? (system && system.matches ? 'light' : 'dark') : m; };

  function paint() {
    const dark = shown() === 'dark';
    root.classList.toggle('dark', dark);
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = dark ? '#0f0a06' : '#faf5ec';
    document.dispatchEvent(new Event('themechange'));
  }

  function set(mode, from) {
    const change = () => { try { localStorage.setItem(KEY, mode); } catch (e) { /* only for this page */ } paint(); };
    const r = from && from.getBoundingClientRect();
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || !r || !r.width || still) { change(); return; }
    const x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
    const end = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
    root.classList.add('theme-spreading');
    const done = () => root.classList.remove('theme-spreading');
    let move;
    try { move = document.startViewTransition(change); } catch (e) { done(); change(); return; }
    move.ready.then(() => root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 750, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
    )).catch(() => {});
    move.finished.then(done, done);
  }

  if (system && system.addEventListener) system.addEventListener('change', () => { if (stored() === 'auto') paint(); });
  window.addEventListener('storage', e => { if (e.key === KEY) paint(); });   // changed in another tab
  paint();
  return { set, get mode() { return stored(); }, get shown() { return shown(); } };
})();
