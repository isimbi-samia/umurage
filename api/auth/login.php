<?php
/** Sign in with an email, username or phone number and a password. */
require_once __DIR__ . '/../config/http.php';
method('POST');
$b = body();
$who = text($b['identifier'] ?? '', 190); $pw = is_string($b['password'] ?? null) ? $b['password'] : '';
if ($who === '' || $pw === '') fail('Enter your email, username or phone number, and your password.');
$key = accountKey($who);
throttleCheck('login', 30, 15); throttleCheck('login', 8, 15, $key);

$u = findAccount($who);
// Check a password either way, so the answer takes as long whether or not the account exists.
$ok = password_verify($pw, $u['password_hash'] ?? '$2y$10$abcdefghijklmnopqrstuuPZQbV1mZr5nG9c3f3m1cQe9sG6v1b9K') && $u;
if (!$ok) { throttleHit('login'); throttleHit('login', $key); fail('Those details don\'t match. Check them and try again.', 401, 'bad_login'); }
if ($u['status'] !== 'active') fail('This account is blocked. Contact the Umurage Hub team.', 403, 'blocked');
throttleReset('login', $key);
if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
json(signedIn($u['id']));
