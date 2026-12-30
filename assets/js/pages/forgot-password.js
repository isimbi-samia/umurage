App.start(user => {
  let who = '', code = '', wait = 0;
  const step = n => { [1, 2, 3].forEach(i => { $('#step' + i).hidden = i !== n; }); const f = $(`#step${n} input:not([hidden])`); if (f) f.focus(); };
  const again = $('#againButton');
  const tick = () => { again.disabled = wait > 0; again.textContent = wait > 0 ? `send it again in ${wait}s` : 'send it again'; if (wait > 0) { wait--; setTimeout(tick, 1000); } };
  async function ask() {
    const r = await api('auth/forgot-password.php', { identifier: who });
    $('#sentText').textContent = r.message; $('#codeForm').reset(); formError($('#codeForm'), ''); step(2); wait = 60; tick();
  }
  if (user) $('#askForm').elements.identifier.value = user.email || '';
  needs('#askForm', ['identifier']);
  onSend('#askForm', f => { who = f.identifier; return ask(); }, 'Sending');

  const digits = $('#codeForm').elements.code;
  digits.addEventListener('input', () => { digits.value = digits.value.replace(/\D/g, ''); if (digits.value.length === 6) $('#codeForm').requestSubmit(); });
  onSend('#codeForm', async f => { code = f.code; await api('auth/reset-password.php', { identifier: who, code, check: true }); step(3); }, 'Checking');
  again.addEventListener('click', () => ask().catch(e => formError($('#codeForm'), e.message)));

  needs('#newForm', ['password', 'password_again'], f => f.elements.password.value.length >= 8);
  onSend('#newForm', async f => {
    if (f.password !== f.password_again) throw problem('The two passwords are different.', 'password_again');
    try { await api('auth/reset-password.php', { identifier: who, code, password: f.password }); }
    catch (e) { $('#newCode').hidden = !/code/i.test(e.message); throw e; }
    App.forget(); toast.later('Your password is changed. Please sign in.'); location.replace('login.html');
  }, 'Saving');
  $('#newCode').addEventListener('click', () => { $('#newCode').hidden = true; step(1); });
});
