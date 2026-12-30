<?php
/**
 * Umurage Hub: settings and the database connection (same way as StockMS).
 *
 * Passwords and keys are not in this file. They live in the .env file in the main
 * umurage folder (next to index.html): copy .env.example to .env and fill it in.
 *
 * Where a setting comes from, first match wins:
 *   1. the server's own environment   2. .env   3. the default below (a fresh XAMPP)
 */

/** Where .env is, or null if there is none. ".env.txt" is accepted too: Notepad likes to add .txt. */
function envFilePath(): ?string {
    $custom = getenv('UMURAGE_ENV_FILE');
    if ($custom) return is_file($custom) ? $custom : null;
    $root = dirname(__DIR__, 2);
    foreach (['.env', '.env.txt'] as $name) {
        if (is_file("$root/$name")) return "$root/$name";
    }
    return null;
}

/**
 * The settings in .env, read once (UTF-8, or UTF-16 if Notepad saved it as "Unicode").
 * One KEY=value per line; # starts a comment;
 * a value may be wrapped in "double" or 'single' quotes (needed if it has a # in it).
 * When a key appears twice, the last one counts.
 */
function envFile(): array {
    static $vars = null;
    if ($vars !== null) return $vars;
    $vars = [];
    $path = envFilePath();
    if ($path === null || !is_readable($path)) return $vars;
    $text = (string) file_get_contents($path);
    if (strncmp($text, "\xEF\xBB\xBF", 3) === 0) $text = substr($text, 3);   // Notepad's UTF-8 mark
    elseif (strpos($text, "\0") !== false && function_exists('iconv')) {    // saved as "Unicode" (UTF-16)
        $from = strncmp($text, "\xFE\xFF", 2) === 0 ? 'UTF-16BE' : 'UTF-16LE';
        if (strncmp($text, "\xFF\xFE", 2) === 0 || strncmp($text, "\xFE\xFF", 2) === 0) $text = substr($text, 2);
        $text = (string) @iconv($from, 'UTF-8//IGNORE', $text);
    }
    foreach (preg_split('/\r\n|\r|\n/', $text) as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#') continue;
        if (strncmp($line, 'export ', 7) === 0) $line = ltrim(substr($line, 7));
        if (!preg_match('/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/', $line, $m)) continue;
        $v = $m[2];
        if ($v !== '' && $v[0] === '"') {
            $v = preg_match('/^"((?:[^"\\\\]|\\\\.)*)"/', $v, $q) ? stripcslashes($q[1]) : substr($v, 1);
        } elseif ($v !== '' && $v[0] === "'") {
            $end = strpos($v, "'", 1);
            $v = $end === false ? substr($v, 1) : substr($v, 1, $end - 1);
        } else {
            $v = trim(preg_replace('/\s+#.*$/', '', $v));   // a comment after the value
        }
        $vars[$m[1]] = $v;
    }
    return $vars;
}

/** One setting: the server's environment, then .env, then $default (whose type it takes). */
function env(string $key, $default = '') {
    $v = getenv($key);
    if ($v === false) $v = envFile()[$key] ?? null;
    if ($v === null) return $default;
    if (is_int($default)) return (int) $v;
    return (string) $v;
}

define('DB_HOST',    env('DB_HOST', 'localhost'));
define('DB_PORT',    env('DB_PORT', 3306));
define('DB_NAME',    env('DB_NAME', 'umurage'));
define('DB_USER',    env('DB_USER', 'root'));
define('DB_PASS',    env('DB_PASS', ''));

// 'local' on XAMPP (reset codes that can't be emailed go to the Apache error log), 'production' on a live server.
// Without a setting it counts as local only when the site is opened as localhost.
define('APP_ENV', env('APP_ENV', in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
    && preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i', (string) ($_SERVER['HTTP_HOST'] ?? '')) ? 'local' : 'production'));

// Email through Gmail (or another SMTP server)
define('SMTP_HOST',      env('SMTP_HOST', 'smtp.gmail.com'));
define('SMTP_PORT',      env('SMTP_PORT', 587));
define('SMTP_USER',      env('SMTP_USER', ''));
define('SMTP_PASS',      env('SMTP_PASS', ''));
define('MAIL_FROM_NAME', env('MAIL_FROM_NAME', 'Umurage Hub'));
define('MAIL_FROM',      env('MAIL_FROM', ''));
define('MAIL_REPLY_TO',  env('MAIL_REPLY_TO', ''));

// AI guide and transcription (Google Gemini). Empty: those two features say they are off.
define('GEMINI_API_KEY', env('GEMINI_API_KEY', ''));
define('GEMINI_MODEL',   env('GEMINI_MODEL', 'gemini-3.7-flash'));

// Kigali time (UTC+2) for both PHP date() and MySQL NOW()
const APP_TZ_OFFSET = '+02:00';
date_default_timezone_set('Africa/Kigali');

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        $pdo->exec("SET time_zone = '" . APP_TZ_OFFSET . "', collation_connection = 'utf8mb4_unicode_ci'");
    }
    return $pdo;
}

/** Run one statement with its values. */
function q(string $sql, array $params = []): PDOStatement {
    $st = db()->prepare($sql);
    $st->execute(array_values($params));
    return $st;
}

/** Run $fn so that either everything in it is saved or nothing is. */
function transaction(callable $fn) {
    $pdo = db();
    if ($pdo->inTransaction()) return $fn();
    $pdo->beginTransaction();
    try { $r = $fn(); $pdo->commit(); return $r; }
    catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
}

function uuid(): string {
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}
