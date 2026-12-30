<?php
/**
 * Reading and changing data. The rules are in config/tables.php.
 *   { "queries": [ {table, select, filters, or, order, limit, offset, count, head}, ... ] }   several reads in one trip
 *   { "op": "insert"|"upsert"|"update"|"delete", "table": ..., "values": ..., "filters": [...] }
 */
require_once __DIR__ . '/config/query.php';
method('POST');
$b = body();

if (isset($b['queries'])) {
    $out = [];
    foreach (array_slice((array) $b['queries'], 0, 40) as $r) {
        try { $out[] = runSelect(text($r['table'] ?? ''), is_array($r) ? $r : []); }
        catch (ApiError $e) { $out[] = ['error' => ['message' => $e->getMessage(), 'code' => $e->tag]]; }   // one bad read doesn't spoil the others
    }
    json(['results' => $out]);
}

$table = text($b['table'] ?? ''); $values = is_array($b['values'] ?? null) ? $b['values'] : [];
switch ($b['op'] ?? '') {
    case 'insert': json(['data' => runInsert($table, $values)]);
    case 'upsert': json(['data' => runInsert($table, $values, true)]);
    case 'update': json(['data' => runUpdate($table, $values, $b)]);
    case 'delete': json(['data' => runDelete($table, $b)]);
}
fail('That request isn\'t in the right format.');
