<?php
/**
 * Ask for a password reset code by email.
 * The answer is the same whether or not the account exists, and the code itself is never stored or sent back.
 */
require_once __DIR__ . '/../config/mail.php';
require_once __DIR__ . '/../config/http.php';
method('POST');
$who = text(body()['identifier'] ?? '', 190);
if ($who === '') fail('Enter your email, username or phone number.');
throttleCheck('reset', 6, 15); throttleHit('reset');

if (!emailIsSetUp() && APP_ENV !== 'local') {
    error_log('Umurage Hub: a password reset was asked for, but email is not set up (SMTP_USER / SMTP_PASS in .env)');
    fail('This site can\'t send emails yet, so no code was sent. Please contact the Umurage Hub team.', 503, 'email_off');
}
$u = findAccount($who);
$code = null;
if ($u && $u['status'] === 'active') {
    // At most 4 codes an hour for one account. Past that nothing is sent, but the answer stays the same.
    $key = accountKey('reset:' . $u['id']);
    $sent = (int) q('SELECT COUNT(*) FROM auth_throttle WHERE kind = \'reset_sent\' AND who = ? AND created_at > DATE_SUB(NOW(), INTERVAL 60 MINUTE)', [$key])->fetchColumn();
    if ($sent < 4) {
        throttleHit('reset_sent', $key);
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        q('REPLACE INTO password_resets (user_id, code_hash, attempts, created_at, expires_at) VALUES (?, ?, 0, NOW(), DATE_ADD(NOW(), INTERVAL 10 MINUTE))',
          [$u['id'], hash('sha256', $u['id'] . ':' . $code)]);
    }
}
// Answer first, then send the email, so the time it takes doesn't show whether the account exists.
$answer = json_encode(['success' => true, 'message' => emailIsSetUp()
    ? 'If that account exists, a 6-digit code is on its way to its email address.'
    : 'Email isn\'t set up on this computer. If that account exists, its code is in the Apache error log (XAMPP > Apache > Logs > error.log).']);
ignore_user_abort(true);
while (ob_get_level() > 0) ob_end_clean();
header_remove('Content-Encoding');
header('Connection: close'); header('Content-Length: ' . strlen($answer));
echo $answer; flush();
if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
if ($code !== null) sendResetCode($u['email'], $code);
