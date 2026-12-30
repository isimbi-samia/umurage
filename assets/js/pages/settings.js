App.start(user => {
  const NOTICES = [['likes', 'Likes', 'When someone likes your post'], ['comments', 'Comments and replies', 'On your posts and discussions'], ['follows', 'New followers', 'When someone follows you'], ['new_posts', 'Posts from people you follow', 'When they share something new'], ['events', 'Your events', 'When someone says they are coming'], ['invites', 'Invitations', 'When someone invites you to a discussion']];
  const line = (key, title, text, on) => html`<div class="set-line"><p><b>${title}</b><small>${text}</small></p>${switchButton(title, on, html`data-act="flip" data-key="${key}"`)}</div>`;
  const notify = () => (App.user.settings && App.user.settings.notify) || {};
  const me = () => show('#me', html`${avatar(App.user, 'xl')}<span class="grow"><b class="cut">${nameOf(App.user)}</b><small class="cut">${App.user.email}</small></span><span class="gold small not-phone">Edit profile</span>${icon('chevron-right', 'subtle')}`);
  function draw() { me(); show('#notices', NOTICES.map(([k, a, b]) => line(k, a, b, notify()[k] !== false))); show('#privacy', line('activity', 'Show when I\'m online', 'People you chat with can see when you were last here.', App.user.show_activity)); }
  Actions.flip = async b => {
    const on = b.getAttribute('aria-checked') !== 'true', k = b.dataset.key; b.setAttribute('aria-checked', on); b.disabled = true;
    try { await App.saveProfile(k === 'activity' ? { show_activity: on } : { settings: { ...(App.user.settings || {}), notify: { ...notify(), [k]: on } } }); } catch (e) { b.setAttribute('aria-checked', !on); throw e; } finally { b.disabled = false; }
  };
  const radios = (box, now) => $$('[role="radio"]', $(box)).forEach(b => b.setAttribute('aria-checked', b.dataset.value === now));
  $('#look').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { Theme.set(b.dataset.value, b); radios('#look', b.dataset.value); } });
  $('#language').addEventListener('click', e => { const b = e.target.closest('button'); if (b) I18n.set(b.dataset.value); });
  const paint = () => { radios('#look', Theme.mode); radios('#language', I18n.lang); $$('[data-language]').forEach(s => { s.value = I18n.lang; }); };
  document.addEventListener('themechange', paint); document.addEventListener('langchange', paint); document.addEventListener('userchange', () => { if (App.user) me(); });
  Actions.outEverywhere = () => askFirst({ title: 'Sign out on every device?', text: 'You\'ll need your password to sign in again, here too.', yes: 'Sign out', run: () => App.logout(true) });

  const form = $('#passwordForm'); form.elements.username.value = user.email || ''; needs(form, ['current_password', 'password', 'password_again'], f => f.elements.password.value.length >= 8);
  onSend(form, async f => {
    if (f.password !== f.password_again) throw problem('The two new passwords are different.', 'password_again');
    let r; try { r = await api('auth/change-password.php', { current: f.current_password, password: f.password }); } catch (e) { if (e.code === 'current') e.code = 'current_password'; throw e; }
    form.reset(); $$('.strength', form).forEach(s => { s.hidden = true; }); toast.ok(r.message);
  }, 'Saving');
  draw(); paint();
});
