App.start(() => {
  const form = $('#loginForm'); needs(form, ['identifier', 'password']);
  const more = $('[data-next]'); if (param('next')) more.href += '?next=' + encodeURIComponent(param('next'));
  onSend(form, async f => {
    const r = await api('auth/login.php', { identifier: f.identifier, password: f.password });
    toast.later(`Murakaza neza, ${nameOf(r.user).split(' ')[0]}!`);
    App.enter(r);
  }, 'Signing in');
});
