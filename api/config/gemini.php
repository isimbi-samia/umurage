<?php
/** Ask Google Gemini something. Returns the text, or null when it isn't set up or doesn't answer. */
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/mail.php';   // caBundle()

function gemini(string $system, array $contents, bool $asJson = false): ?string {
    if (GEMINI_API_KEY === '' || !function_exists('curl_init')) return null;
    $body = ['system_instruction' => ['parts' => [['text' => $system]]], 'contents' => $contents,
             'generationConfig' => ['temperature' => 0.3, 'maxOutputTokens' => 2048] + ($asJson ? ['responseMimeType' => 'application/json'] : [])];
    $c = curl_init('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode(GEMINI_MODEL) . ':generateContent');
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 60, CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-goog-api-key: ' . GEMINI_API_KEY], CURLOPT_POSTFIELDS => json_encode($body)]);
    if ($ca = caBundle()) curl_setopt($c, CURLOPT_CAINFO, $ca);
    $r = curl_exec($c); $code = (int) curl_getinfo($c, CURLINFO_HTTP_CODE);
    if ($r === false || $code !== 200) { error_log('Umurage Hub: Gemini did not answer (' . ($r === false ? curl_error($c) : "HTTP $code") . ')'); return null; }
    $d = json_decode((string) $r, true);
    $t = trim(implode('', array_map(fn($p) => $p['text'] ?? '', $d['candidates'][0]['content']['parts'] ?? [])));
    return $t === '' ? null : $t;
}
