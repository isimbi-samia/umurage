<?php
/** For administrators: verification requests, sellers and map places that wait for a decision. */
require_once __DIR__ . '/config/http.php';
$me = requireAdmin();
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $people = "JOIN profiles p ON p.id = t.%s";
    json([
        'verification' => array_map(fn($r) => ['evidence_links' => json_decode((string) $r['evidence_links'], true) ?: []] + $r, q("SELECT t.*, p.username, p.avatar_url FROM verification_applications t " . sprintf($people, 'user_id') . " WHERE t.status = 'pending' ORDER BY t.created_at LIMIT 100")->fetchAll()),
        'sellers' => q("SELECT t.id, t.user_id, t.business_name, t.phone, t.email, t.district, t.city, t.description, t.created_at, p.username, p.avatar_url FROM sellers t " . sprintf($people, 'user_id') . " WHERE t.status = 'pending' ORDER BY t.created_at LIMIT 100")->fetchAll(),
        'places' => q("SELECT t.*, p.username, (SELECT GROUP_CONCAT(CONCAT_WS(' ', source_title, source_url) SEPARATOR '\n') FROM cultural_place_sources s WHERE s.place_id = t.id) AS sources
            FROM cultural_places t LEFT JOIN profiles p ON p.id = t.created_by WHERE t.verification_status = 'pending' ORDER BY t.created_at LIMIT 100")->fetchAll(),
    ]);
}
method('POST');
$b = body(); $id = text($b['id'] ?? '', 36); $yes = !empty($b['approve']); $note = text($b['note'] ?? '', 1000) ?: null;
transaction(function () use ($b, $id, $yes, $note, $me) {
    switch ($b['kind'] ?? '') {
        case 'verification':
            $r = q("SELECT * FROM verification_applications WHERE id = ? AND status = 'pending' FOR UPDATE", [$id])->fetch() ?: fail('That was already decided.', 409);
            q('UPDATE verification_applications SET status = ?, review_notes = ?, reviewed_at = NOW() WHERE id = ?', [$yes ? 'approved' : 'rejected', $note, $id]);
            if ($yes) q('UPDATE profiles SET verified = 1, verified_type = ? WHERE id = ?', [mb_substr($r['category'], 0, 60), $r['user_id']]);
            notify($r['user_id'], 'verification', $yes ? 'You are now verified on Umurage Hub. Murakoze!' : 'Your verification request was not approved this time.' . ($note ? " $note" : ''));
            break;
        case 'seller':
            $r = q("SELECT * FROM sellers WHERE id = ? AND status = 'pending' FOR UPDATE", [$id])->fetch() ?: fail('That was already decided.', 409);
            q('UPDATE sellers SET status = ? WHERE id = ?', [$yes ? 'approved' : 'rejected', $id]);
            notify($r['user_id'], 'order', $yes ? "{$r['business_name']} is approved. You can add your products now." : "{$r['business_name']} was not approved this time." . ($note ? " $note" : ''));
            break;
        case 'place':
            $r = q("SELECT * FROM cultural_places WHERE id = ? AND verification_status = 'pending' FOR UPDATE", [$id])->fetch() ?: fail('That was already decided.', 409);
            if ($yes && !q('SELECT 1 FROM cultural_place_sources WHERE place_id = ?', [$id])->fetchColumn()) fail('A place needs at least one source before it can go on the map.');
            q('UPDATE cultural_places SET verification_status = ?, is_published = ?, verified_by = ?, verified_at = NOW(), review_notes = ? WHERE id = ?', [$yes ? 'verified' : 'rejected', $yes ? 1 : 0, $me['id'], $note, $id]);
            if ($r['created_by']) notify($r['created_by'], 'place', $yes ? "{$r['name']} is now on the cultural map. Murakoze!" : "{$r['name']} was not added to the map this time." . ($note ? " $note" : ''));
            break;
        default: fail('That request isn\'t in the right format.');
    }
});
json(['success' => true]);
