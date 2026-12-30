/* Umurage Hub: the sliding highlight, as in StockMS.
   In a group of tabs, choices or menu links, one highlight slides from the old choice to the new one.
   It follows by itself: mark the chosen one with aria-selected, aria-checked or class "on".
   Menu links open another page. Newer browsers carry the highlight across to the next page (see
   "Moving between pages" in main.css); in the others it slides first, and then the page opens. */
(() => {
  const GROUPS = '.tabs, .choices, .side-nav, .bottom-nav, .chat-list';
  const ON = '[aria-selected="true"], [aria-checked="true"], .on';
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function place(box, jump) {
    const el = box._glide, on = box.querySelector(ON);
    if (!on || !on.offsetWidth) { el.style.opacity = '0'; box._placed = false; return; }
    let x = on.offsetLeft, y = on.offsetTop, p = on.offsetParent;
    while (p && p !== box) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent; }
    if (!box._placed || jump) el.classList.add('glide-now');
    Object.assign(el.style, { width: on.offsetWidth + 'px', height: on.offsetHeight + 'px', transform: `translate(${x}px, ${y}px)`, opacity: '1' });
    if (!box._placed || jump) { void el.offsetWidth; el.classList.remove('glide-now'); }   // it appears there the first time, and slides from then on
    box._placed = true;
  }
  function setup(box) {
    if (box._glide) { if (!box._glide.isConnected) { box.prepend(box._glide); place(box, true); } return; }   // the group was drawn again
    const el = document.createElement('span'); el.className = 'glide'; el.setAttribute('aria-hidden', 'true');
    box._glide = el; box.prepend(el);
    let soon = false; const again = () => { if (soon) return; soon = true; requestAnimationFrame(() => { soon = false; if (!el.isConnected) box.prepend(el); place(box); }); };
    new MutationObserver(l => { if (l.some(m => m.target !== el)) again(); }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-checked', 'class'] });
    if (window.ResizeObserver) new ResizeObserver(() => place(box, true)).observe(box);
    if (box.matches('.side-nav, .bottom-nav')) box.addEventListener('click', e => go(e, box));
    place(box, true);
  }
  function go(e, box) {
    const a = e.target.closest('a[href]');
    if (!a || a.classList.contains('plain') || 'onpagereveal' in window || still() || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.classList.contains('on')) return;
    e.preventDefault();
    box.querySelectorAll('.on').forEach(x => x.classList.remove('on')); a.classList.add('on'); place(box);
    setTimeout(() => { location.href = a.href; }, 300);
  }
  const scan = () => document.querySelectorAll(GROUPS).forEach(setup);
  let soon = false;
  new MutationObserver(() => { if (soon) return; soon = true; requestAnimationFrame(() => { soon = false; scan(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', scan);
  window.addEventListener('load', () => document.querySelectorAll(GROUPS).forEach(b => b._glide && place(b, true)));   // the letters have arrived: sizes may have changed
})();
