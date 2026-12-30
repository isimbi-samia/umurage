<?php
/** Set a new password with the emailed code. Five wrong codes and the code stops working. */
require_once __DIR__ . '/../config/http.php';
method('POST');
$b = body();
$who = text($b['identifier'] ?? '', 190); $code = preg_replace('/\D/', '', text($b['code'] ?? '', 20)); $new = is_string($b['password'] ?? null) ? $b['password'] : '';
if ($who === '' || strlen($code) !== 6) fail('Enter the 6-digit code from the email.', 400, 'code');
throttleCheck('reset_verify', 20, 15);

$bad = 'That code is wrong or no longer works. Check it, or ask for a new one.';   // the same words for every reason
$u = findAccount($who);
$r = $u ? q('SELECT * FROM password_resets WHERE user_id = ? AND expires_at > NOW()', [$u['id']])->fetch() : null;
if (!$r) { throttleHit('reset_verify'); fail($bad, 401, 'code'); }
// Count the try before looking at the code, so many tries sent at once can't slip past the limit.
$counted = q('UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = ? AND code_hash = ? AND attempts < 5', [$u['id'], $r['code_hash']])->rowCount();
if (!$counted || !hash_equals($r['code_hash'], hash('sha256', $u['id'] . ':' . $code))) { throttleHit('reset_verify'); fail($bad, 401, 'code'); }

if (!empty($b['check'])) {   // the page checks the code before it asks for a new password; that try isn't counted
    q('UPDATE password_resets SET attempts = attempts - 1 WHERE user_id = ? AND attempts > 0', [$u['id']]);
    json(['success' => true]);
}
if ($p = passwordProblem($new, [$u['username'], $u['email'], $u['full_name']])) {
    q('UPDATE password_resets SET attempts = attempts - 1 WHERE user_id = ? AND attempts > 0', [$u['id']]);
    fail($p, 400, 'password');
}
transaction(function () use ($u, $new) {
    q('UPDATE users SET password_hash = ?, password_changed_at = NOW() WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $u['id']]);
    q('DELETE FROM sessions WHERE user_id = ?', [$u['id']]);   // sign out everywhere
    q('DELETE FROM password_resets WHERE user_id = ?', [$u['id']]);
});
json(['success' => true, 'message' => 'Your password is changed. Please sign in.']);
