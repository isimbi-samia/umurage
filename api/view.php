<?php
/** Count that someone opened a post, story, topic or library item: once per person. Shares are counted here too. */
require_once __DIR__ . '/config/http.php';
method('POST');
$me = currentUser(); $b = body(); $id = text($b['id'] ?? '', 36); $type = text($b['type'] ?? '', 20);
if (!empty($b['shared'])) {
    if (!$me || $type !== 'post') json(['success' => true]);
    throttleCheck('share', 1, 60, substr($me['id'], 0, 20) . ':' . $id); throttleHit('share', substr($me['id'], 0, 20) . ':' . $id);
    q('UPDATE posts SET shares_count = shares_count + 1, updated_at = updated_at WHERE id = ? AND published = 1', [$id]);
    json(['success' => true]);
}
$t = ['post' => ['posts', 'views_count', 'user_id'], 'story' => ['stories', 'views', 'user_id'], 'topic' => ['discussion_topics', 'views_count', 'user_id'], 'library' => ['library_items', 'views_count', 'user_id']][$type] ?? null;
if (!$me || !$t) json(['success' => true, 'counted' => false]);
$owner = q("SELECT `{$t[2]}` FROM `{$t[0]}` WHERE id = ?", [$id])->fetchColumn();
if ($owner === false || $owner === $me['id']) json(['success' => true, 'counted' => false]);   // looking at your own doesn't count
$new = q('INSERT IGNORE INTO content_views (content_type, content_id, user_id) VALUES (?, ?, ?)', [$type, $id, $me['id']])->rowCount() > 0;
if ($new) q("UPDATE `{$t[0]}` SET `{$t[1]}` = `{$t[1]}` + 1 WHERE id = ?", [$id]);
json(['success' => true, 'counted' => $new]);
