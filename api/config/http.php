<?php
/**
 * Umurage Hub: what every endpoint needs (JSON answers, errors, sign-in check, limits).
 * Include this first in each file under api/.
 */
ini_set('display_errors', '0');   // a PHP notice must never end up inside a JSON answer
ini_set('log_errors', '1');
require_once __DIR__ . '/db.php';

set_exception_handler(function (Throwable $e) {
    $raw = $e->getMessage();
    if ($e instanceof ApiError) sendError($raw, $e->status, $e->tag);
    if ($e instanceof PDOException) {
        if (preg_match("/1406 Data too long for column '([a-z_]+)'/", $raw, $m)) sendError(ucfirst(str_replace('_', ' ', $m[1])) . ' is too long. Please shorten it.', 400, 'too_long');
        if (strpos($raw, '1062') !== false) sendError('That already exists.', 409, '23505');
        if (preg_match('/1452|1048|1366|1292|1264|1265|4025|3140|22007/', $raw)) sendError('Some of the information isn\'t in the right format. Please check it and try again.', 400, 'bad_value');
    }
    $ref = 'E-' . strtoupper(bin2hex(random_bytes(3)));
    error_log("Umurage API error [{$ref}] " . get_class($e) . ": {$raw} in {$e->getFile()}:{$e->getLine()}");
    $msg = "Something went wrong on our side (ref {$ref}). Please try again.";
    if (APP_ENV === 'local' && $e instanceof PDOException) {   // setup problems, spelled out on your own computer only
        if (preg_match('/\[1049\]|Unknown database/', $raw)) $msg = 'The database "' . DB_NAME . '" doesn\'t exist yet. In phpMyAdmin click New, create it, then Import database/umurage.sql.';
        elseif (preg_match('/\[2002\]|Connection refused|actively refused/i', $raw)) $msg = 'MySQL isn\'t running. Open the XAMPP Control Panel and click Start next to MySQL.';
        elseif (preg_match('/\[1045\]|Access denied/', $raw)) $msg = 'MySQL refused DB_USER or DB_PASS (see .env). On a fresh XAMPP they are root and an empty password.';
        elseif (preg_match('/1146|1054/', $raw)) $msg = 'The database is missing tables. In phpMyAdmin open "' . DB_NAME . '" and Import database/umurage.sql.';
    }
    sendError($msg, 500, 'server_error');
});

/** A problem the person can be told about in plain words. */
class ApiError extends RuntimeException {
    public int $status; public string $tag;
    public function __construct(string $message, int $status = 400, string $tag = 'error') {
        parent::__construct($message); $this->status = $status; $this->tag = $tag;
    }
}

function fail(string $message, int $status = 400, string $tag = 'error'): void { throw new ApiError($message, $status, $tag); }

function sendError(string $message, int $status, string $tag): void {
    json(['success' => false, 'message' => $message, 'code' => $tag], $status);
}

function json($data, int $status = 200): void {
    if (!headers_sent()) http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (PHP_SAPI !== 'cli') {
    if (extension_loaded('zlib') && !ini_get('zlib.output_compression') && strpos((string) ($_SERVER['HTTP_ACCEPT_ENCODING'] ?? ''), 'gzip') !== false) ob_start('ob_gzhandler');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    // Same site only: no Access-Control-Allow-Origin, so other websites can't use this API from a visitor's browser.
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}

function method(string ...$allowed): void {
    if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', $allowed, true)) fail('That isn\'t supported here.', 405, 'method');
}

function body(): array {
    static $b = null;
    if ($b === null) { $d = json_decode((string) file_get_contents('php://input'), true); $b = is_array($d) ? $d : []; }
    return $b;
}

/** A text value from the request, trimmed and never an array. */
function text($v, int $max = 100000): string { return is_scalar($v) ? mb_substr(trim((string) $v), 0, $max) : ''; }

// ── Who is asking ────────────────────────────────────────────────────

function bearerToken(): string {
    $c = [$_SERVER['HTTP_AUTHORIZATION'] ?? '', $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''];
    if (function_exists('getallheaders')) foreach ((array) getallheaders() as $k => $v) if (strcasecmp($k, 'Authorization') === 0) $c[] = $v;
    foreach ($c as $h) if ($h && preg_match('/^Bearer\s+([A-Za-z0-9]{40,128})$/i', trim($h), $m)) return $m[1];
    return '';
}

function tokenHash(string $t): string { return hash('sha256', $t); }

/** The signed-in person as ['id','username','full_name','is_admin','token'], or null. */
function currentUser(): ?array {
    static $me = false;
    if ($me !== false) return $me;
    $t = bearerToken();
    if ($t === '') return $me = null;
    $row = q('SELECT s.token, s.last_seen_at AS seen, p.id, p.username, p.full_name, p.is_admin, p.verified
              FROM sessions s JOIN users u ON u.id = s.user_id AND u.status = \'active\' JOIN profiles p ON p.id = u.id
              WHERE s.token = ? AND s.expires_at > NOW()', [tokenHash($t)])->fetch();
    if (!$row) return $me = null;
    $row['is_admin'] = (bool) $row['is_admin'];
    if (!$row['seen'] || strtotime($row['seen']) < time() - 60) {   // at most once a minute
        q('UPDATE sessions SET last_seen_at = NOW() WHERE token = ?', [$row['token']]);
        q('UPDATE profiles SET last_seen_at = NOW(), updated_at = updated_at WHERE id = ?', [$row['id']]);
    }
    return $me = $row;
}

function requireUser(): array { $u = currentUser(); if (!$u) fail('Please sign in to continue.', 401, 'signed_out'); return $u; }
function requireAdmin(): array { $u = requireUser(); if (!$u['is_admin']) fail('Only an administrator can do this.', 403, 'forbidden'); return $u; }

// ── Limits (so nobody can guess passwords or flood the site) ─────────

function clientIp(): string {
    $peer = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    if (in_array($peer, ['127.0.0.1', '::1'], true)) {   // behind a tunnel on this computer
        foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP'] as $h) if (filter_var($_SERVER[$h] ?? '', FILTER_VALIDATE_IP)) return $_SERVER[$h];
    }
    return substr($peer, 0, 45);
}

function throttleCheck(string $kind, int $max, int $minutes, ?string $who = null): void {
    $n = (int) q('SELECT COUNT(*) FROM auth_throttle WHERE kind = ? AND who = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)', [$kind, $who ?? clientIp(), $minutes])->fetchColumn();
    if ($n >= $max) fail($minutes >= 60 ? 'You\'ve reached the limit for now. Please try again later.' : "Too many attempts. Please wait {$minutes} minutes and try again.", 429, 'too_many');
}
function throttleHit(string $kind, ?string $who = null): void {
    if (random_int(1, 50) === 1) {
        q('DELETE FROM auth_throttle WHERE created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
        q('DELETE FROM sessions WHERE expires_at < NOW()');
        q('DELETE FROM password_resets WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
    }
    q('INSERT INTO auth_throttle (kind, who) VALUES (?, ?)', [$kind, $who ?? clientIp()]);
}
function throttleReset(string $kind, ?string $who = null): void { q('DELETE FROM auth_throttle WHERE kind = ? AND who = ?', [$kind, $who ?? clientIp()]); }
function accountKey(string $s): string { return 'a:' . substr(hash('sha256', mb_strtolower($s)), 0, 48); }

// ── Accounts ─────────────────────────────────────────────────────────

const SESSION_DAYS = 30;
const ROLES = ['user','student','creator','elder','organization','museum','cultural_institution','researcher','tourist_guide','community_member'];

function startSession(string $userId): string {
    $t = bin2hex(random_bytes(32));
    q('INSERT INTO sessions (token, user_id, ip, user_agent, last_seen_at, expires_at) VALUES (?, ?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY))',
      [tokenHash($t), $userId, clientIp(), substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255), SESSION_DAYS]);
    return $t;
}

/** Rwandan numbers in one form: 0788123456, +250 788 123 456 and 250788123456 all become 250788123456. */
function phoneKey(string $p): ?string {
    $d = preg_replace('/\D+/', '', $p);
    if (strlen($d) === 10 && $d[0] === '0') $d = '250' . substr($d, 1);
    elseif (strlen($d) === 9 && $d[0] === '7') $d = '250' . $d;
    return strlen($d) >= 9 && strlen($d) <= 15 ? $d : null;
}

/** The account behind an email, username or phone number, or null. Never says which one matched. */
function findAccount(string $who): ?array {
    $who = trim($who);
    if ($who === '') return null;
    $sel = 'SELECT u.id, u.email, u.password_hash, u.status, p.username, p.full_name FROM users u JOIN profiles p ON p.id = u.id WHERE ';
    if (strpos($who, '@') > 0) $r = q($sel . 'u.email = ?', [mb_strtolower($who)])->fetch();
    else {
        $r = q($sel . 'p.username = ?', [ltrim($who, '@')])->fetch();
        if (!$r && ($ph = phoneKey($who))) $r = q($sel . 'u.phone_login = ?', [$ph])->fetch();
    }
    return $r ?: null;
}

function passwordProblem(string $pw, array $context = []): ?string {
    if (mb_strlen($pw) < 8) return 'Use at least 8 characters for your password.';
    if (strlen($pw) > 200) return 'That password is too long.';
    $low = mb_strtolower($pw);
    $common = ['password','password1','password12','password123','passw0rd','p@ssw0rd','12345678','123456789','1234567890','87654321','11111111','00000000',
        'qwerty123','qwertyuiop','iloveyou','abcd1234','abc12345','1q2w3e4r','admin123','welcome1','welcome123','changeme','rwanda123','rwanda2025','rwanda2026','kigali123',
        'kigali2025','kigali2026','murakoze','amahoro1','amahoro123','umurage1','umurage123','umuragehub'];
    if (in_array($low, $common, true) || preg_match('/^(.)\1+$/u', $pw) || strpos('01234567890123456789', $pw) !== false) return 'That password is easy to guess. Try a short sentence instead.';
    foreach ($context as $c) {
        $c = mb_strtolower(trim((string) $c));
        if (strpos($c, '@') !== false) $c = strstr($c, '@', true);
        if (mb_strlen($c) >= 4 && strpos($low, $c) !== false) return 'Leave your name, username and email out of your password.';
    }
    return null;
}

function usernameProblem(string $u): ?string {
    if (!preg_match('/^[a-z0-9_.]{3,30}$/', $u)) return 'Usernames are 3 to 30 letters, numbers, dots or underscores.';
    if (in_array($u, ['admin', 'administrator', 'umurage', 'umuragehub', 'support', 'help', 'official'], true)) return 'That username is reserved. Please choose another.';
    return null;
}

/** Everything the app needs about the signed-in person (only ever sent to them). */
function myProfile(string $id): array {
    require_once __DIR__ . '/tables.php';
    $row = q('SELECT * FROM profiles WHERE id = ?', [$id])->fetch();
    return castRow('profiles', $row);
}

function signedIn(string $userId, ?string $token = null): array {
    return ['success' => true, 'token' => $token ?? startSession($userId), 'user' => myProfile($userId)];
}

// ── Notifications ────────────────────────────────────────────────────

/** Tell someone about something. Respects their settings, never notifies you about yourself, and doesn't repeat likes and follows. */
function notify(string $to, string $type, string $message, array $x = []): void {
    $actor = $x['actor_id'] ?? null;
    if ($to === '' || $to === $actor) return;
    $s = q('SELECT settings FROM profiles WHERE id = ?', [$to])->fetchColumn();
    if ($s === false) return;
    $group = ['like' => 'likes', 'comment' => 'comments', 'reply' => 'comments', 'follow' => 'follows', 'invite' => 'invites', 'post' => 'new_posts', 'event' => 'events'][$type] ?? null;
    $set = json_decode((string) $s, true)['notify'] ?? [];
    if ($group && array_key_exists($group, $set) && !$set[$group]) return;
    if (in_array($type, ['like', 'follow', 'invite'], true)) {
        if (q('SELECT 1 FROM notifications WHERE user_id = ? AND actor_id <=> ? AND type = ? AND post_id <=> ? AND topic_id <=> ? LIMIT 1',
              [$to, $actor, $type, $x['post_id'] ?? null, $x['topic_id'] ?? null])->fetchColumn()) return;
    }
    q('INSERT INTO notifications (id, user_id, actor_id, type, title, message, post_id, topic_id, reference_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [uuid(), $to, $actor, $type, $x['title'] ?? null, mb_substr($message, 0, 500), $x['post_id'] ?? null, $x['topic_id'] ?? null, $x['reference_id'] ?? null]);
}
