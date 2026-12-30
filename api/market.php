<?php
/**
 * Marketplace orders. The price, total and stock always come from the database, never from the browser.
 *   GET                          orders you placed and orders for your products
 *   POST {"do":"order", ...}     place an order, paid on delivery
 *   POST {"do":"status", "order_id", "status"}   the seller moves an order on; the buyer can cancel while it is pending
 */
require_once __DIR__ . '/config/http.php';
$me = requireUser(); $id = $me['id'];

function orderList(string $where, array $p, bool $selling): array {
    $rows = q("SELECT o.*, i.title, i.quantity, i.unit_price, i.product_id, i.seller_id, pr.image_url, s.business_name, s.phone AS seller_phone
        FROM marketplace_orders o JOIN marketplace_order_items i ON i.order_id = o.id LEFT JOIN marketplace_products pr ON pr.id = i.product_id LEFT JOIN sellers s ON s.user_id = i.seller_id
        WHERE $where ORDER BY o.created_at DESC LIMIT 100", $p)->fetchAll();
    return array_map(fn($r) => ['id' => $r['id'], 'title' => $r['title'], 'quantity' => (int) $r['quantity'], 'unit_price' => (float) $r['unit_price'], 'total_amount' => (float) $r['total_amount'], 'currency' => $r['currency'],
        'status' => $r['status'], 'payment_method' => $r['payment_method'], 'payment_status' => $r['payment_status'], 'image_url' => $r['image_url'], 'created_at' => date('c', strtotime($r['created_at'])),
        'shop' => $r['business_name'], 'buyer_name' => $r['buyer_name'], 'delivery_address' => $r['delivery_address'], 'district' => $r['district'], 'city' => $r['city'], 'delivery_instructions' => $r['delivery_instructions'],
        'phone' => $selling ? $r['phone'] : $r['seller_phone']], $rows);   // each side gets the other's number for the delivery
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') json(['bought' => orderList('o.buyer_id = ?', [$id], false), 'sold' => orderList('i.seller_id = ?', [$id], true)]);

$b = body();
if (($b['do'] ?? '') === 'order') {
    $qty = (int) ($b['quantity'] ?? 1);
    $f = [];
    foreach (['buyer_name' => 160, 'phone' => 30, 'email' => 190, 'delivery_address' => 300, 'district' => 80, 'city' => 80, 'delivery_instructions' => 500] as $k => $max) $f[$k] = text($b[$k] ?? '', $max);
    if ($qty < 1 || $qty > 1000) fail('Choose how many you want.');
    foreach (['buyer_name' => 'your name', 'phone' => 'a phone number for the delivery', 'delivery_address' => 'the delivery address', 'district' => 'your district', 'city' => 'your city or town'] as $k => $say) if ($f[$k] === '') fail("Please enter $say.", 400, $k);
    if (!phoneKey($f['phone'])) fail('That phone number doesn\'t look right.', 400, 'phone');
    if ($f['email'] !== '' && !filter_var($f['email'], FILTER_VALIDATE_EMAIL)) fail('That email address doesn\'t look right.', 400, 'email');
    throttleCheck('order', 20, 60, $id); throttleHit('order', $id);
    $order = transaction(function () use ($b, $qty, $f, $id, $me) {
        $p = q('SELECT p.*, s.status AS seller_status FROM marketplace_products p LEFT JOIN sellers s ON s.user_id = p.seller_id WHERE p.id = ? FOR UPDATE', [text($b['product_id'] ?? '', 36)])->fetch();
        if (!$p || !$p['available'] || $p['seller_status'] !== 'approved') fail('This product isn\'t for sale at the moment.', 409, 'unavailable');
        if ($p['seller_id'] === $id) fail('You can\'t order your own product.', 409, 'own');
        if ((int) $p['stock_count'] < $qty) fail((int) $p['stock_count'] === 0 ? 'This product is sold out.' : "Only {$p['stock_count']} left.", 409, 'stock');
        $oid = uuid(); $total = number_format((float) $p['price'] * $qty, 2, '.', '');
        q('INSERT INTO marketplace_orders (id, buyer_id, buyer_name, phone, email, delivery_address, district, city, delivery_instructions, total_amount, currency) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          [$oid, $id, $f['buyer_name'], $f['phone'], $f['email'] ?: null, $f['delivery_address'], $f['district'], $f['city'], $f['delivery_instructions'] ?: null, $total, $p['currency']]);
        q('INSERT INTO marketplace_order_items (id, order_id, product_id, seller_id, title, quantity, unit_price, total_price) VALUES (?,?,?,?,?,?,?,?)', [uuid(), $oid, $p['id'], $p['seller_id'], $p['title'], $qty, $p['price'], $total]);
        q('UPDATE marketplace_products SET stock_count = stock_count - ? WHERE id = ?', [$qty, $p['id']]);
        notify($p['seller_id'], 'order', "New order: $qty x {$p['title']}, from {$me['full_name']}", ['actor_id' => $id, 'reference_id' => $oid]);
        return ['id' => $oid, 'total_amount' => (float) $total, 'currency' => $p['currency']];
    });
    json(['order' => $order], 201);
}
if (($b['do'] ?? '') === 'status') {
    $new = text($b['status'] ?? '', 20);
    $r = transaction(function () use ($b, $new, $id) {
        $o = q('SELECT * FROM marketplace_orders WHERE id = ? FOR UPDATE', [text($b['order_id'] ?? '', 36)])->fetch();
        $items = $o ? q('SELECT * FROM marketplace_order_items WHERE order_id = ?', [$o['id']])->fetchAll() : [];
        $seller = $items && $items[0]['seller_id'] === $id; $buyer = $o && $o['buyer_id'] === $id;
        if (!$o || (!$seller && !$buyer)) fail('That order isn\'t yours.', 404, 'not_found');
        $next = ['pending' => ['confirmed', 'cancelled'], 'confirmed' => ['on_the_way', 'cancelled'], 'on_the_way' => ['delivered'], 'delivered' => [], 'cancelled' => []][$o['status']];
        if (!in_array($new, $next, true) || (!$seller && !($new === 'cancelled' && $o['status'] === 'pending'))) fail('That order can\'t be changed that way now.', 409, 'status');
        q('UPDATE marketplace_orders SET status = ?, payment_status = ? WHERE id = ?', [$new, $new === 'delivered' ? 'paid' : $o['payment_status'], $o['id']]);
        if ($new === 'cancelled') foreach ($items as $i) q('UPDATE marketplace_products SET stock_count = stock_count + ? WHERE id = ?', [$i['quantity'], $i['product_id']]);
        $say = ['confirmed' => 'is confirmed', 'on_the_way' => 'is on the way', 'delivered' => 'was delivered', 'cancelled' => 'was cancelled'][$new];
        notify($seller ? $o['buyer_id'] : $items[0]['seller_id'], 'order', "The order for {$items[0]['title']} $say", ['actor_id' => $id, 'reference_id' => $o['id']]);
        return $new;
    });
    json(['status' => $r]);
}
fail('That request isn\'t in the right format.');
