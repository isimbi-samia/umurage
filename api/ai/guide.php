<?php
/**
 * The AI guide. It answers from the verified records in cultural_knowledge when some match,
 * and names a source only when a record really was used.
 */
require_once __DIR__ . '/../config/gemini.php';
method('POST');
$me = requireUser(); $b = body();
$msgs = array_slice(array_filter((array) ($b['messages'] ?? []), 'is_array'), -8);
$ask = text(end($msgs)['content'] ?? '', 2000);
if ($ask === '') fail('Ask a question first.');
$lang = in_array($b['language'] ?? '', ['en', 'rw', 'fr', 'sw'], true) ? $b['language'] : 'en';
throttleCheck('ai', 40, 60, $me['id']); throttleHit('ai', $me['id']);

$stop = ['about','what','when','where','which','tell','this','that','with','from','does','mbwira','kubijyanye','bijyanye','parlez','dans','avec','pour','quel','quelle','rwanda','rwandan'];
$words = array_values(array_unique(array_filter(preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($ask)), fn($w) => mb_strlen($w) > 3 && !in_array($w, $stop, true))));
$records = [];
if ($words = array_slice($words, 0, 6)) {
    $or = []; $p = [];
    foreach ($words as $w) { $or[] = '(title LIKE ? OR topic LIKE ?)'; array_push($p, "%$w%", "%$w%"); }
    $records = q("SELECT title, content, source_name, source_url FROM cultural_knowledge WHERE verification_status = 'verified' AND (" . implode(' OR ', $or) . ') LIMIT 4', $p)->fetchAll();
}
$sources = array_values(array_unique(array_filter(array_map(fn($r) => $r['source_name'] ?: $r['title'], $records))));
$name = ['en' => 'English', 'rw' => 'Kinyarwanda', 'fr' => 'French', 'sw' => 'Swahili'][$lang];
$system = "You are the guide of Umurage Hub, a community site about Rwandan culture and heritage. Answer in the language the person writes in; if that is unclear, use $name. "
    . "Be warm, accurate and brief: at most three short paragraphs, plain text. If you are not sure, or accounts differ, say so. Never invent dates, quotations, names or sources, and never claim an institution confirmed something. "
    . ($records ? "Use these checked records first:\n" . implode("\n\n", array_map(fn($r) => "{$r['title']}: {$r['content']}", $records)) : 'No checked record matches this question, so do not cite any source.');
$contents = array_map(fn($m) => ['role' => ($m['role'] ?? '') === 'user' ? 'user' : 'model', 'parts' => [['text' => text($m['content'] ?? '', 2000)]]], array_values($msgs));
while ($contents && $contents[0]['role'] !== 'user') array_shift($contents);

$answer = gemini($system, $contents);
if ($answer !== null) json(['content' => $answer, 'sources' => $sources, 'from' => 'ai']);
// No AI: show the checked records themselves if there are any, and say so plainly if not.
if ($records) json(['content' => implode("\n\n", array_map(fn($r) => "{$r['title']}\n{$r['content']}", $records)), 'sources' => $sources, 'from' => 'records']);
json(['content' => null, 'sources' => [], 'from' => GEMINI_API_KEY === '' ? 'off' : 'unavailable']);
