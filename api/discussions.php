<?php
/** Vote on a topic or reply (voting the same way again takes the vote back), or invite people to a topic. */
require_once __DIR__ . '/config/http.php';
method('POST');
$me = requireUser(); $b = body();
if (($b['do'] ?? '') === 'vote') {
    $kind = isset($b['reply_id']) ? 'reply' : 'topic'; $id = text($b["{$kind}_id"] ?? '', 36); $type = ($b['vote'] ?? '') === 'down' ? 'down' : 'up';
    $table = $kind === 'reply' ? 'discussion_replies' : 'discussion_topics';
    if (!q("SELECT 1 FROM $table WHERE id = ?", [$id])->fetchColumn()) fail('That is no longer there.', 404, 'not_found');
    $r = transaction(function () use ($me, $kind, $id, $type, $table) {
        $old = q("SELECT id, vote_type FROM discussion_votes WHERE user_id = ? AND {$kind}_id = ? FOR UPDATE", [$me['id'], $id])->fetch();
        $now = $type;
        if ($old && $old['vote_type'] === $type) { q('DELETE FROM discussion_votes WHERE id = ?', [$old['id']]); $now = null; }
        elseif ($old) q('UPDATE discussion_votes SET vote_type = ? WHERE id = ?', [$type, $old['id']]);
        else q("INSERT INTO discussion_votes (id, user_id, {$kind}_id, vote_type) VALUES (?, ?, ?, ?)", [uuid(), $me['id'], $id, $type]);
        q("UPDATE $table SET votes = (SELECT COALESCE(SUM(IF(vote_type = 'up', 1, -1)), 0) FROM discussion_votes WHERE {$kind}_id = $table.id), updated_at = updated_at WHERE id = ?", [$id]);
        return ['vote' => $now, 'votes' => (int) q("SELECT votes FROM $table WHERE id = ?", [$id])->fetchColumn()];
    });
    json($r);
}
if (($b['do'] ?? '') === 'invite') {
    $topic = q('SELECT id, title FROM discussion_topics WHERE id = ?', [text($b['topic_id'] ?? '', 36)])->fetch();
    if (!$topic) fail('That topic is no longer there.', 404, 'not_found');
    $ids = array_slice(array_unique(array_filter((array) ($b['people'] ?? []), 'is_string')), 0, 20);
    if (!$ids) fail('Choose at least one person.');
    throttleCheck('invite', 40, 60, $me['id']);
    foreach ($ids as $p) { throttleHit('invite', $me['id']); notify($p, 'invite', "{$me['full_name']} invited you to join \"{$topic['title']}\"", ['actor_id' => $me['id'], 'topic_id' => $topic['id']]); }
    json(['success' => true, 'invited' => count($ids)]);
}
fail('That request isn\'t in the right format.');
