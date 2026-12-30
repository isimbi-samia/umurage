<?php
/** Search everything at once: people, posts, discussions, events, places, products and courses. */
require_once __DIR__ . '/config/http.php';
$me = currentUser(); $s = text($_GET['q'] ?? '', 80);
if (mb_strlen($s) < 2) json(['results' => []]);
$x = '%' . addcslashes($s, '%_\\') . '%'; $first = addcslashes($s, '%_\\') . '%';
$run = fn(string $kind, string $sql, array $p) => array_map(fn($r) => ['kind' => $kind] + $r, q($sql, $p)->fetchAll());
$out = array_merge(
    $run('person', 'SELECT id, full_name AS title, CONCAT(\'@\', username) AS detail, avatar_url AS image, username AS slug FROM profiles WHERE username LIKE ? OR full_name LIKE ? ORDER BY username LIKE ? DESC, verified DESC, followers_count DESC LIMIT 5', [$x, $x, $first]),
    $run('post', 'SELECT id, title, CONCAT_WS(\' · \', type, category) AS detail, thumbnail_url AS image FROM posts WHERE published = 1 AND title <> \'\' AND (title LIKE ? OR category LIKE ? OR description LIKE ?) ORDER BY title LIKE ? DESC, created_at DESC LIMIT 6', [$x, $x, $x, $first]),
    $run('place', 'SELECT id, name AS title, CONCAT_WS(\', \', district, province) AS detail, image_url AS image FROM cultural_places WHERE verification_status = \'verified\' AND is_published = 1 AND (name LIKE ? OR kinyarwanda_name LIKE ? OR district LIKE ?) LIMIT 4', [$x, $x, $x]),
    $run('event', 'SELECT id, title, CONCAT_WS(\' · \', DATE_FORMAT(start_date, \'%e %b %Y\'), location) AS detail, image_url AS image FROM cultural_events WHERE title LIKE ? OR location LIKE ? ORDER BY start_date >= NOW() DESC, start_date LIMIT 4', [$x, $x]),
    $run('topic', 'SELECT id, title, CONCAT(category, \' · \', replies_count, IF(replies_count = 1, \' reply\', \' replies\')) AS detail, NULL AS image FROM discussion_topics WHERE title LIKE ? OR body LIKE ? ORDER BY created_at DESC LIMIT 4', [$x, $x]),
    $run('product', 'SELECT p.id, p.title, CONCAT(FORMAT(p.price, 0), \' \', p.currency) AS detail, p.image_url AS image FROM marketplace_products p JOIN sellers s ON s.user_id = p.seller_id AND s.status = \'approved\' WHERE p.available = 1 AND (p.title LIKE ? OR p.category LIKE ?) LIMIT 4', [$x, $x]),
    $run('course', 'SELECT id, title, category AS detail, thumbnail_url AS image FROM courses WHERE is_published = 1 AND title LIKE ? LIMIT 3', [$x])
);
json(['results' => $out]);
