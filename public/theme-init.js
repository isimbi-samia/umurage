/* Runs before the page shows, so it never flashes in the wrong colours. */
(function () {
  var t = 'dark', l = 'en';
  try { t = localStorage.getItem('umurage-theme') || 'dark'; l = localStorage.getItem('umurage-lang') || 'en'; } catch (e) {}
  if (t === 'auto') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.classList.toggle('dark', t !== 'light');
  document.documentElement.lang = l;
  var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === 'light' ? '#faf5ec' : '#0f0a06';
})();
