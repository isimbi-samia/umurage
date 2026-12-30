<?php
/**
 * Umurage Hub: runs one request from the app against the rules in tables.php.
 * Column and table names are only ever taken from those lists, and every value is sent
 * to MySQL separately from the SQL, so nothing typed on a page can change a query.
 */
require_once __DIR__ . '/tables.php';

const URL_COLUMNS = ['avatar_url','cover_image_url','thumbnail_url','media_url','audio_url','image_url','file_url','cover_url'];
const MAX_ROWS = 500;

function tableRule(string $name): array {
    $r = tables()[$name] ?? null;
    if (!$r) fail('That can\'t be opened.', 404, 'no_table');
    return $r;
}
function columnSql(array $rule, string $col): string {
    if (!isset($rule['cols'][$col])) fail("There is no \"" . preg_replace('/[^a-z_0-9]/i', '', $col) . '" here.', 400, 'no_column');
    return $rule['expr'][$col] ?? "t.`{$col}`";
}

/** One condition from the app: [column, operator, value]. */
function condition(array $rule, $f, array &$params): string {
    if (!is_array($f) || count($f) < 3) fail('That request isn\'t in the right format.');
    [$col, $op, $val] = array_values($f);
    $c = columnSql($rule, (string) $col); $type = $rule['cols'][$col];
    $ops = ['eq' => '=', 'neq' => '<>', 'gt' => '>', 'gte' => '>=', 'lt' => '<', 'lte' => '<='];
    if ($op === 'is' || ($op === 'eq' && $val === null)) { if ($val === null) return "$c IS NULL"; $params[] = $val ? 1 : 0; return "$c = ?"; }
    if (isset($ops[$op])) { $params[] = toDb($type, $val); return "$c {$ops[$op]} ?"; }
    if ($op === 'ilike' || $op === 'like') { $params[] = is_scalar($val) ? (string) $val : ''; return "$c LIKE ?"; }
    if ($op === 'in') {
        $val = is_array($val) ? array_slice(array_values($val), 0, 500) : [];
        if (!$val) return '1=0';
        foreach ($val as $x) $params[] = toDb($type, $x);
        return "$c IN (" . implode(',', array_fill(0, count($val), '?')) . ')';
    }
    fail('That request isn\'t in the right format.');
}

function whereSql(array $rule, array $req, array &$params, array $scope): string {
    $w = ['(' . $scope[0] . ')'];
    array_push($params, ...$scope[1]);
    foreach ((array) ($req['filters'] ?? []) as $f) $w[] = condition($rule, $f, $params);
    foreach ((array) ($req['or'] ?? []) as $group) {
        $o = [];
        foreach ((array) $group as $f) $o[] = condition($rule, $f, $params);
        if ($o) $w[] = '(' . implode(' OR ', $o) . ')';
    }
    return implode(' AND ', $w);
}

function runSelect(string $table, array $req): array {
    $rule = tableRule($table); $from = $rule['from'] ?? $table;
    $p = []; $where = whereSql($rule, $req, $p, $rule['read']);
    $count = null;
    if (!empty($req['count'])) $count = (int) q("SELECT COUNT(*) FROM `$from` t WHERE $where", $p)->fetchColumn();
    if (!empty($req['head'])) return ['data' => null, 'count' => $count];

    $cols = $req['select'] ?? '*';
    $list = $cols === '*' || $cols === '' ? array_keys($rule['cols']) : array_values(array_filter(array_map('trim', explode(',', (string) $cols))));
    $sel = [];
    foreach ($list as $c) { if ($c === '*') { foreach ($rule['cols'] as $k => $_) $sel[] = columnSql($rule, $k) . " AS `$k`"; continue; } $sel[] = columnSql($rule, $c) . " AS `$c`"; }
    $order = [];
    foreach ((array) ($req['order'] ?? []) as $o) $order[] = columnSql($rule, (string) ($o[0] ?? '')) . (empty($o[1]) ? ' DESC' : ' ASC');
    if (isset($rule['cols']['id'])) $order[] = 't.`id`';   // ties always come back in the same order, so pages never skip a row
    $limit = max(0, min(MAX_ROWS, (int) ($req['limit'] ?? MAX_ROWS))); $off = max(0, (int) ($req['offset'] ?? 0));
    $rows = q('SELECT ' . implode(', ', $sel) . " FROM `$from` t WHERE $where" . ($order ? ' ORDER BY ' . implode(', ', $order) : '') . " LIMIT $off, $limit", $p)->fetchAll();
    return ['data' => array_map(fn($r) => castRow($table, $r), $rows), 'count' => $count];
}

/** The values the app may set, checked and ready to save. */
function cleanValues(array $rule, array $allowed, array $v): array {
    $out = [];
    foreach ($v as $k => $x) {
        if (!in_array($k, $allowed, true)) continue;   // anything else (user_id, votes, verified...) is ignored, not trusted
        if (in_array($k, URL_COLUMNS, true)) $x = safeUrl($x === null ? null : text($x, 600));
        $out[$k] = $x;
    }
    return $out;
}

function rowsBy(string $from, string $where, array $p): array { return q("SELECT t.* FROM `$from` t WHERE $where", $p)->fetchAll(); }

function runInsert(string $table, array $values, bool $upsert = false): array {
    $me = requireUser(); $rule = tableRule($table); $from = $rule['from'] ?? $table;
    if (empty($rule['insert'])) fail('You can\'t add that here.', 403, 'forbidden');
    throttleCheck('write', 120, 5, $me['id']); throttleHit('write', $me['id']);
    $many = isset($values[0]) && is_array($values[0]) ? array_slice($values, 0, 50) : [$values];
    $owner = $rule['owner'] ?? 'user_id';
    return transaction(function () use ($many, $rule, $from, $table, $owner, $me, $upsert) {
        $out = [];
        foreach ($many as $v) {
            $v = cleanValues($rule, $rule['insert'], is_array($v) ? $v : []);
            if (isset($rule['before'])) $rule['before']('insert', $v);
            $v[$owner] = $me['id'];   // always the signed-in person
            $existing = null;
            if (isset($rule['unique'])) {   // liking twice, registering twice... is one row
                $w = []; $p = [];
                foreach ($rule['unique'] as $c) { $w[] = "t.`$c` = ?"; $p[] = $v[$c] ?? ''; }
                $existing = rowsBy($from, implode(' AND ', $w), $p)[0] ?? null;
            }
            if ($existing) {
                $set = array_diff_key($v, array_flip($rule['unique']), [$owner => 1]);
                if ($upsert && $set) {
                    $p = []; $sql = [];
                    foreach ($set as $c => $x) { $sql[] = "`$c` = ?"; $p[] = toDb($rule['cols'][$c], $x); }
                    q("UPDATE `$from` SET " . implode(', ', $sql) . ' WHERE id = ?', [...$p, $existing['id']]);
                    $row = rowsBy($from, 't.id = ?', [$existing['id']])[0];
                    if (isset($rule['after'])) $rule['after']('update', [$row]);
                    $existing = $row;
                }
                $out[] = castRow($table, $existing);
                continue;
            }
            $v['id'] = uuid();
            $p = [];
            foreach ($v as $c => $x) $p[] = toDb($rule['cols'][$c] ?? 's', $x);
            q("INSERT INTO `$from` (`" . implode('`, `', array_keys($v)) . '`) VALUES (' . implode(',', array_fill(0, count($v), '?')) . ')', $p);
            $row = rowsBy($from, 't.id = ?', [$v['id']])[0];
            if (isset($rule['after'])) $rule['after']('insert', [$row]);
            $out[] = castRow($table, $row);
        }
        return $out;
    });
}

function runUpdate(string $table, array $values, array $req): array {
    $me = requireUser(); $rule = tableRule($table); $from = $rule['from'] ?? $table;
    if (empty($rule['update'])) fail('You can\'t change that here.', 403, 'forbidden');
    if (empty($req['filters'])) fail('Say which one to change.');
    throttleCheck('write', 120, 5, $me['id']); throttleHit('write', $me['id']);
    return transaction(function () use ($table, $rule, $from, $values, $req, $me) {
        $v = cleanValues($rule, $rule['update'], $values);
        if (!$v) return [];
        $p = []; $where = whereSql($rule, $req, $p, $rule['change'] ?? ['t.user_id = ?', [$me['id']]]);
        $ids = array_column(rowsBy($from, $where, $p), 'id');
        if (!$ids) return [];
        if (isset($rule['before'])) $rule['before']('update', $v);
        $set = []; $sp = [];
        foreach ($v as $c => $x) { $set[] = "`$c` = ?"; $sp[] = toDb($rule['cols'][$c] ?? 's', $x); }
        $in = implode(',', array_fill(0, count($ids), '?'));
        q("UPDATE `$from` SET " . implode(', ', $set) . " WHERE id IN ($in)", [...$sp, ...$ids]);
        $rows = rowsBy($from, "t.id IN ($in)", $ids);
        if (isset($rule['after'])) $rule['after']('update', $rows);
        return array_map(fn($r) => castRow($table, $r), $rows);
    });
}

function runDelete(string $table, array $req): array {
    $me = requireUser(); $rule = tableRule($table); $from = $rule['from'] ?? $table;
    if (empty($rule['delete'])) fail('You can\'t delete that here.', 403, 'forbidden');
    if (empty($req['filters'])) fail('Say which one to delete.');
    return transaction(function () use ($table, $rule, $from, $req, $me) {
        $p = []; $where = whereSql($rule, $req, $p, $rule['deletable'] ?? $rule['change'] ?? ['t.user_id = ?', [$me['id']]]);
        $rows = rowsBy($from, $where, $p);
        if (!$rows) return [];
        $ids = array_column($rows, 'id');
        q("DELETE FROM `$from` WHERE id IN (" . implode(',', array_fill(0, count($ids), '?')) . ')', $ids);
        if (isset($rule['after'])) $rule['after']('delete', $rows);
        return array_map(fn($r) => castRow($table, $r), $rows);
    });
}
