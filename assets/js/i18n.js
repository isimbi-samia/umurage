/* Umurage Hub: languages. The translations themselves are in lang.js.
   In a page:    <h1 data-i18n>Settings</h1>                     the text is translated
                 <input data-i18n-placeholder="Search">          the placeholder and the spoken name
                 <button data-i18n-label="Search">               the spoken name (aria-label)
   In a script:  t('Settings')
   Things added to the page later are translated by themselves. */
const I18n = (() => {
  const KEY = 'umurage-lang';
  const LANGS = [{ code: 'en', short: 'EN', name: 'English' }, { code: 'rw', short: 'RW', name: 'Ikinyarwanda' }, { code: 'fr', short: 'FR', name: 'Français' }, { code: 'sw', short: 'SW', name: 'Kiswahili' }];
  let lang = 'en';
  try { lang = localStorage.getItem(KEY) || 'en'; } catch (e) { /* English */ }
  if (!LANGS.some(l => l.code === lang)) lang = 'en';
  document.documentElement.lang = lang;

  /** The text in the chosen language, or the English when there is no translation. */
  function t(english) {
    const row = Object.prototype.hasOwnProperty.call(window.UMURAGE_WORDS, english) ? window.UMURAGE_WORDS[english] : null;
    return (row && row[lang]) || english.replace(/ \([a-z]+\)$/, '');   // "Following (button)" is written "Following"
  }
  function one(el) {
    if (el.hasAttribute('data-i18n')) {
      if (!el.getAttribute('data-i18n')) el.setAttribute('data-i18n', el.textContent.trim().replace(/\s+/g, ' '));   // remember the English
      const say = t(el.getAttribute('data-i18n'));
      if (el.textContent !== say) el.textContent = say;
    }
    const ph = el.getAttribute('data-i18n-placeholder'), label = el.getAttribute('data-i18n-label');
    if (ph) { el.placeholder = t(ph); el.setAttribute('aria-label', t(ph)); }
    if (label) el.setAttribute('aria-label', t(label));
  }
  const MARKED = '[data-i18n], [data-i18n-placeholder], [data-i18n-label]';
  function apply(root) {
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.matches && root.matches(MARKED)) one(root);
    root.querySelectorAll(MARKED).forEach(one);
  }
  function set(code) {
    lang = code;
    try { localStorage.setItem(KEY, code); } catch (e) { /* only for this page */ }
    document.documentElement.lang = code;
    apply(document);
    document.dispatchEvent(new Event('langchange'));
  }
  /* Translate what the browser reads or a script adds, before it is painted. While the page is still arriving,
     an element may hold only half its text: it waits until something comes after it. */
  let half = new Set();
  const whole = el => { if (document.readyState !== 'loading') return true; for (let n = el; n && n !== document.body; n = n.parentNode) if (n.nextSibling) return true; return false; };
  const check = () => { for (const el of [...half]) if (whole(el)) { half.delete(el); one(el); } };
  new MutationObserver(list => {
    for (const m of list) m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.matches(MARKED)) half.add(n);
      n.querySelectorAll(MARKED).forEach(x => half.add(x));
    });
    check();
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', check);
  return { t, set, apply, LANGS, get lang() { return lang; } };
})();
const t = I18n.t;
