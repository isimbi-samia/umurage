<?php
/** Create an account and sign in. */
require_once __DIR__ . '/../config/http.php';
method('POST');
$b = body();
$email = mb_strtolower(text($b['email'] ?? '', 190));
$username = mb_strtolower(ltrim(text($b['username'] ?? '', 40), '@'));
$name = text($b['full_name'] ?? '', 120);
$phone = text($b['phone_number'] ?? '', 30);
$password = is_string($b['password'] ?? null) ? $b['password'] : '';
$role = in_array($b['role'] ?? '', ROLES, true) ? $b['role'] : 'user';

if ($name === '') fail('Please enter your full name.', 400, 'full_name');
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Please enter a valid email address.', 400, 'email');
if ($p = usernameProblem($username)) fail($p, 400, 'username');
$phoneKey = $phone === '' ? null : phoneKey($phone);
if ($phone !== '' && !$phoneKey) fail('That phone number doesn\'t look right.', 400, 'phone_number');
if ($p = passwordProblem($password, [$username, $email, $name])) fail($p, 400, 'password');
throttleCheck('register', 40, 60); throttleHit('register');

if (q('SELECT 1 FROM profiles WHERE username = ?', [$username])->fetchColumn()) fail('That username is already taken.', 409, 'username');
if (q('SELECT 1 FROM users WHERE email = ? OR (phone_login IS NOT NULL AND phone_login = ?)', [$email, $phoneKey])->fetchColumn())
    fail('An account with that email or phone number already exists. Try signing in, or reset your password.', 409, 'email');

$id = uuid();
transaction(function () use ($id, $email, $phoneKey, $password, $username, $name, $phone, $role) {
    q('INSERT INTO users (id, email, phone_login, password_hash) VALUES (?, ?, ?, ?)', [$id, $email, $phoneKey, password_hash($password, PASSWORD_DEFAULT)]);
    q('INSERT INTO profiles (id, username, full_name, email, phone_number, role) VALUES (?, ?, ?, ?, ?, ?)', [$id, $username, $name, $email, $phone ?: null, $role]);
});
json(signedIn($id), 201);
