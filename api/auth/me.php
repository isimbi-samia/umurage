<?php
/** Who is signed in on this device, and how large a file this server accepts. */
require_once __DIR__ . '/../config/http.php';
$bytes = function (string $v): int { $n = (float) $v; $u = strtolower(substr(trim($v), -1)); return (int) ($n * (['g' => 1 << 30, 'm' => 1 << 20, 'k' => 1 << 10][$u] ?? 1)); };
$me = currentUser();
$post = $bytes((string) ini_get('post_max_size')); $up = $bytes((string) ini_get('upload_max_filesize'));
json(['success' => true, 'user' => $me ? myProfile($me['id']) : null,
      'upload_max_bytes' => min($up ?: PHP_INT_MAX, $post ?: PHP_INT_MAX), 'ai' => GEMINI_API_KEY !== '']);
