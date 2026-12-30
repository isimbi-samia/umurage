<?php
/** A very small answer the open page asks for every few seconds: what is new since last time. */
require_once __DIR__ . '/config/http.php';
$me = requireUser();
$n = q('SELECT SUM(`read` = 0) AS unread, MAX(created_at) AS latest FROM notifications WHERE user_id = ?', [$me['id']])->fetch();
$m = q('SELECT SUM(x.`read` = 0 AND x.sender_id <> ?) AS unread, MAX(x.created_at) AS latest FROM messages x JOIN conversation_members c ON c.conversation_id = x.conversation_id AND c.user_id = ?', [$me['id'], $me['id']])->fetch();
json(['notifications' => (int) $n['unread'], 'notifications_at' => $n['latest'], 'messages' => (int) $m['unread'], 'messages_at' => $m['latest'],
      'posts_at' => q('SELECT MAX(created_at) FROM posts WHERE published = 1')->fetchColumn() ?: null]);
