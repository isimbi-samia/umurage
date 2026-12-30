<?php
/**
 * The feed: posts with their author, and whether you liked or saved them, in one answer.
 *   ?tab=foryou|following|popular|recent  &type=  &category=  &user=  &saved=1  &q=  &cursor=  &limit=
 */
require_once __DIR__ . '/config/tables.php';
$me = currentUser(); $id = $me['id'] ?? '';
$tab = text($_GET['tab'] ?? 'recent', 20); $limit = max(1, min(30, (int) ($_GET['limit'] ?? 10)));
$w = ["p.type <> 'story'"]; $prm = [];
$userId = text($_GET['user'] ?? '', 36);
if ($userId !== '' && $userId === $id) { $w[] = 'p.user_id = ?'; $prm[] = $id; }   // your own drafts show on your own profile
else { $w[] = 'p.published = 1'; if ($userId !== '') { $w[] = 'p.user_id = ?'; $prm[] = $userId; } }
foreach (['type', 'category', 'region'] as $k) if (($v = text($_GET[$k] ?? '', 80)) !== '') { $w[] = "p.`$k` = ?"; $prm[] = $v; }
if ($tab === 'following') { $w[] = '(p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?))'; $prm[] = $id; }
$join = '';
if (!empty($_GET['saved'])) { requireUser(); $join = 'JOIN saves sv ON sv.post_id = p.id AND sv.user_id = ' . db()->quote($id); }
if (($s = text($_GET['q'] ?? '', 100)) !== '') { $like = '%' . addcslashes($s, '%_\\') . '%'; $w[] = '(p.title LIKE ? OR p.description LIKE ? OR p.category LIKE ?)'; array_push($prm, $like, $like, $like); }

// Popular and "for you" have a score that changes, so they page by position; the rest page by time, so new posts never cause repeats.
$byScore = in_array($tab, ['popular', 'foryou'], true) && empty($_GET['saved']);
$score = $tab === 'popular'
    ? '(p.likes_count * 3 + p.comments_count * 4 + p.views_count)'
    : '((p.likes_count * 3 + p.comments_count * 4 + p.views_count * 0.2 + 3) / POW(TIMESTAMPDIFF(HOUR, p.created_at, NOW()) / 12 + 2, 1.3))';
$timeCol = $join ? 'sv.created_at' : 'p.created_at';
$cursor = text($_GET['cursor'] ?? '', 80); $offset = 0;
if ($byScore) $offset = max(0, (int) $cursor);
elseif (preg_match('/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d+)?)_([0-9a-f-]{36})$/', $cursor, $m)) { $w[] = "($timeCol < ? OR ($timeCol = ? AND p.id < ?))"; array_push($prm, $m[1], $m[1], $m[2]); }

$rows = q("SELECT p.*, p.views_count AS views, $timeCol AS cur, a.username, a.full_name, a.avatar_url, a.role, a.verified, a.verified_type, a.followers_count,
        EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked, EXISTS(SELECT 1 FROM saves s WHERE s.post_id = p.id AND s.user_id = ?) AS saved,
        EXISTS(SELECT 1 FROM follows f WHERE f.following_id = p.user_id AND f.follower_id = ?) AS following_author
    FROM posts p JOIN profiles a ON a.id = p.user_id $join WHERE " . implode(' AND ', $w) .
    ' ORDER BY ' . ($byScore ? "$score DESC, p.created_at DESC, p.id DESC" : "$timeCol DESC, p.id DESC") . ' LIMIT ' . ($limit + 1) . " OFFSET $offset", [$id, $id, $id, ...$prm])->fetchAll();
$more = count($rows) > $limit; $rows = array_slice($rows, 0, $limit);
$out = [];
foreach ($rows as $r) {
    $post = castRow('posts', array_intersect_key($r, tables()['posts']['cols']));
    $post['author'] = ['id' => $r['user_id'], 'username' => $r['username'], 'full_name' => $r['full_name'], 'avatar_url' => $r['avatar_url'], 'role' => $r['role'],
        'verified' => (bool) $r['verified'], 'verified_type' => $r['verified_type'], 'followers_count' => (int) $r['followers_count'], 'followed_by_me' => (bool) $r['following_author']];
    $post['liked_by_user'] = (bool) $r['liked']; $post['saved_by_user'] = (bool) $r['saved'];
    $out[] = $post;
}
$last = end($rows);
json(['posts' => $out, 'next' => !$more ? null : ($byScore ? (string) ($offset + $limit) : $last['cur'] . '_' . $last['id'])]);
