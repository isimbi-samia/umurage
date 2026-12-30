<?php
/** Suggest a place for the map. It stays hidden until an administrator has checked it and its source. */
require_once __DIR__ . '/config/query.php';
method('POST');
$me = requireUser(); $b = body();
throttleCheck('place', 10, 60, $me['id']);
$name = text($b['name'] ?? '', 200); $lat = $b['latitude'] ?? null; $lng = $b['longitude'] ?? null; $source = text($b['source_title'] ?? '', 255);
if ($name === '') fail('Give the place a name.', 400, 'name');
if (!is_numeric($lat) || !is_numeric($lng) || $lat < -3.0 || $lat > -0.9 || $lng < 28.7 || $lng > 31.0) fail('Mark a spot inside Rwanda on the map.', 400, 'latitude');
if ($source === '') fail('Say where this information comes from, so it can be checked.', 400, 'source_title');
$cat = in_array($b['category'] ?? '', ['museum','heritage_site','historical_site','cultural_institution','cultural_landscape','other'], true) ? $b['category'] : 'other';
$prov = in_array($b['province'] ?? '', ['Southern','Northern','Eastern','Western','Kigali'], true) ? $b['province'] : null;
throttleHit('place', $me['id']);
$id = transaction(function () use ($me, $b, $name, $lat, $lng, $source, $cat, $prov) {
    $id = uuid();
    q('INSERT INTO cultural_places (id, name, kinyarwanda_name, category, description, historical_context, latitude, longitude, province, district, image_url, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [$id, $name, text($b['kinyarwanda_name'] ?? '', 200) ?: null, $cat, text($b['description'] ?? '', 5000) ?: null, text($b['historical_context'] ?? '', 5000) ?: null, (string) (float) $lat, (string) (float) $lng, $prov,
       text($b['district'] ?? '', 80) ?: null, safeUrl(text($b['image_url'] ?? '', 600)), $me['id']]);
    q('INSERT INTO cultural_place_sources (id, place_id, source_title, source_url, created_by) VALUES (?,?,?,?,?)', [uuid(), $id, $source, safeUrl(text($b['source_url'] ?? '', 600)), $me['id']]);
    return $id;
});
json(['id' => $id], 201);
