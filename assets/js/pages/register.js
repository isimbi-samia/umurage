App.start(() => {
  const form = $('#joinForm'), more = $('[data-next]'); if (param('next')) more.href += '?next=' + encodeURIComponent(param('next'));
  form.elements.username.addEventListener('input', e => { e.target.value = e.target.value.replace(/\s+/g, '_'); });
  form.addEventListener('input', () => { const a = form.elements.password.value, b = form.elements.password_again; b.setCustomValidity(b.value && a !== b.value ? 'The two passwords are different.' : ''); });
  onSend(form, async f => {
    if (f.password !== f.password_again) throw problem('The two passwords are different.', 'password_again');
    if (!form.elements.terms.checked) throw problem('Please accept the terms and privacy policy to continue.');
    const r = await api('auth/register.php', { full_name: f.full_name, username: f.username.toLowerCase(), email: f.email, phone_number: f.phone_number, password: f.password, role: f.role });
    toast.later('Welcome to Umurage Hub!');
    App.enter(r);
  }, 'Creating your account');
});
