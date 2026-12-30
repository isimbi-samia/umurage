<?php
/**
 * Umurage Hub: opens the app for every page address (/library, /post/123, /profile...).
 * It works in any folder (http://localhost/umurage/ or the top of a domain) without changing a setting.
 */
$file = __DIR__ . '/dist/index.html';
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
if (!is_file($file)) {
    http_response_code(503);
    exit('<!doctype html><meta charset="utf-8"><title>Umurage Hub</title><p style="font:16px sans-serif;padding:2rem">Umurage Hub isn\'t built yet. In this folder run <b>npm install</b> and then <b>npm run build</b>, or use the ready-made zip.</p>');
}
$base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/') . '/';
// Only this site's own code may run on the page. Map pictures come from OpenStreetMap; other pictures may come from any https address.
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https:; "
    . "media-src 'self' blob: https:; connect-src 'self'; worker-src 'self'; frame-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'self'; object-src 'self'");
echo str_replace('<head>', '<head><base href="' . htmlspecialchars($base, ENT_QUOTES) . '">', (string) file_get_contents($file));
