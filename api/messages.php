<?php
/**
 * Private messages.
 *   GET                         your chats, each with the other person, the last message and how many are unread
 *   GET  ?chat=ID&before=|after=   messages in one chat (the newest 50, older ones, or only newer ones)
 *   POST {"start": personId}    open (or find) the chat with someone
 *   POST {"chat": ID, "content": ..., "media_url": ...}   send
 *   POST {"chat": ID, "read": true}                       mark what you received as read
 */
require_once __DIR__ . '/config/query.php';
$me = requireUser(); $id = $me['id'];

function myChat(string $chat, string $me): void {
    if (!q('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?', [$chat, $me])->fetchColumn()) fail('You\'re not part of that chat.', 403, 'forbidden');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $b = body();
    if (isset($b['start'])) {
        $other = text($b['start'], 36);
        if ($other === $id) fail('You can\'t message yourself.');
        if (!q("SELECT 1 FROM users WHERE id = ? AND status = 'active'", [$other])->fetchColumn()) fail('That person isn\'t here any more.', 404, 'not_found');
        $pair = [$id, $other]; sort($pair); $key = hash('sha256', implode(':', $pair));
        $find = fn() => q('SELECT id FROM conversations WHERE pair_key = ?', [$key])->fetchColumn();
        $chat = $find();
        if (!$chat) {
            try {
                $chat = transaction(function () use ($key, $pair) {
                    $c = uuid();
                    q('INSERT INTO conversations (id, pair_key) VALUES (?, ?)', [$c, $key]);
                    foreach ($pair as $p) q('INSERT INTO conversation_members (id, conversation_id, user_id) VALUES (?, ?, ?)', [uuid(), $c, $p]);
                    return $c;
                });
            } catch (PDOException $e) { $chat = $find(); if (!$chat) throw $e; }   // both people pressed Message at once
        }
        json(['id' => $chat]);
    }
    $chat = text($b['chat'] ?? '', 36); myChat($chat, $id);
    if (!empty($b['read'])) {
        q('UPDATE messages SET `read` = 1 WHERE conversation_id = ? AND sender_id <> ? AND `read` = 0', [$chat, $id]);
        json(['success' => true]);
    }
    $content = text($b['content'] ?? '', 4000); $media = safeUrl(text($b['media_url'] ?? '', 600));
    if ($content === '' && !$media) fail('A message can\'t be empty.');
    throttleCheck('message', 60, 1, $id); throttleHit('message', $id);
    $mid = uuid();
    transaction(function () use ($mid, $chat, $id, $content, $media) {
        q('INSERT INTO messages (id, conversation_id, sender_id, content, media_url) VALUES (?, ?, ?, ?, ?)', [$mid, $chat, $id, $content, $media]);
        q('UPDATE conversations SET updated_at = NOW(3) WHERE id = ?', [$chat]);
    });
    json(['message' => castRow('messages', q('SELECT * FROM messages WHERE id = ?', [$mid])->fetch())], 201);
}

if (($chat = text($_GET['chat'] ?? '', 36)) !== '') {
    myChat($chat, $id);
    $w = 'conversation_id = ?'; $p = [$chat]; $dir = 'DESC';
    if (($a = text($_GET['after'] ?? '', 40)) !== '') { $w .= ' AND created_at > ?'; $p[] = toDb('d', $a); $dir = 'ASC'; }
    if (($a = text($_GET['before'] ?? '', 40)) !== '') { $w .= ' AND created_at < ?'; $p[] = toDb('d', $a); }
    $rows = q("SELECT * FROM messages WHERE $w ORDER BY created_at $dir, id $dir LIMIT 51", $p)->fetchAll();
    $more = count($rows) > 50; $rows = array_slice($rows, 0, 50);
    if ($dir === 'DESC') $rows = array_reverse($rows);
    // Which of my messages the other person has read, so ticks can change without loading everything again
    $readTo = q('SELECT MAX(created_at) FROM messages WHERE conversation_id = ? AND sender_id = ? AND `read` = 1', [$chat, $id])->fetchColumn();
    json(['messages' => array_map(fn($r) => castRow('messages', $r), $rows), 'more' => $more, 'read_to' => $readTo ? isoDate($readTo) : null]);
}

$rows = q("SELECT c.id, c.updated_at, o.id AS uid, o.username, o.full_name, o.avatar_url, o.verified, IF(o.show_activity = 1, o.last_seen_at, NULL) AS seen,
        lm.id AS mid, lm.content, lm.media_url, lm.sender_id, lm.created_at AS mat, lm.`read` AS mread,
        (SELECT COUNT(*) FROM messages u WHERE u.conversation_id = c.id AND u.`read` = 0 AND u.sender_id <> ?) AS unread
    FROM conversation_members m JOIN conversations c ON c.id = m.conversation_id
    JOIN conversation_members om ON om.conversation_id = c.id AND om.user_id <> m.user_id JOIN profiles o ON o.id = om.user_id
    LEFT JOIN messages lm ON lm.id = (SELECT x.id FROM messages x WHERE x.conversation_id = c.id ORDER BY x.created_at DESC, x.id DESC LIMIT 1)
    WHERE m.user_id = ? ORDER BY c.updated_at DESC LIMIT 200", [$id, $id])->fetchAll();
json(['conversations' => array_map(fn($r) => [
    'id' => $r['id'], 'updated_at' => isoDate($r['updated_at']), 'unread_count' => (int) $r['unread'],
    'other_user' => ['id' => $r['uid'], 'username' => $r['username'], 'full_name' => $r['full_name'], 'avatar_url' => $r['avatar_url'], 'verified' => (bool) $r['verified'], 'last_seen_at' => $r['seen'] ? isoDate($r['seen']) : null],
    'last_message' => $r['mid'] ? ['id' => $r['mid'], 'content' => $r['content'], 'media_url' => $r['media_url'], 'sender_id' => $r['sender_id'], 'read' => (bool) $r['mread'], 'created_at' => isoDate($r['mat'])] : null,
], $rows)]);
