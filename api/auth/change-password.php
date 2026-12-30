<?php
/** Change your password: needs the current one, and signs out your other devices. */
require_once __DIR__ . '/../config/http.php';
method('POST');
$me = requireUser(); $b = body();
$old = is_string($b['current'] ?? null) ? $b['current'] : ''; $new = is_string($b['password'] ?? null) ? $b['password'] : '';
throttleCheck('password', 6, 15, $me['id']);
$u = q('SELECT email, password_hash FROM users WHERE id = ?', [$me['id']])->fetch();
if (!password_verify($old, $u['password_hash'])) { throttleHit('password', $me['id']); fail('Your current password isn\'t right.', 403, 'current'); }
if ($p = passwordProblem($new, [$me['username'], $u['email'], $me['full_name']])) fail($p, 400, 'password');
if ($old === $new) fail('Choose a password that is different from your current one.', 400, 'password');
transaction(function () use ($me, $new) {
    q('UPDATE users SET password_hash = ?, password_changed_at = NOW() WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $me['id']]);
    q('DELETE FROM sessions WHERE user_id = ? AND token <> ?', [$me['id'], $me['token']]);
    q('DELETE FROM password_resets WHERE user_id = ?', [$me['id']]);
});
json(['success' => true, 'message' => 'Your password is changed, and your other devices are signed out.']);
