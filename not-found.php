<?php
/**
 * Umurage Hub: opened for an address that doesn't exist (see .htaccess).
 * Links from before the pages were plain files, like /post/123 or /library, are sent to the new page.
 * Everything else sees 404.html.
 */
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/') . '/';
$path = trim(substr((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), strlen($base)), '/');
$query = (string) ($_SERVER['QUERY_STRING'] ?? '');

$moved = ['profile/edit' => 'edit-profile', 'profile/followers' => 'followers', 'profile/following' => 'following', 'events' => 'cultural-events', 'map' => 'cultural-map', 'reset-password' => 'forgot-password'];
$to = null;
if (preg_match('~^post/([A-Za-z0-9-]{1,64})$~', $path, $m)) $to = 'post.html?id=' . $m[1];
else {
    $page = $moved[$path] ?? $path;
    if (preg_match('~^[a-z][a-z-]*$~', $page) && is_file(__DIR__ . "/$page.html")) $to = "$page.html" . ($query !== '' ? '?' . $query : '');
}
if ($to !== null) { header('Location: ' . $base . $to, true, 302); exit; }

http_response_code(404);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
echo str_replace('<head>', '<head><base href="' . htmlspecialchars($base, ENT_QUOTES) . '">', (string) file_get_contents(__DIR__ . '/404.html'));
