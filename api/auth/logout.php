<?php
/** Sign out this device, or with {"everywhere": true} every device. */
require_once __DIR__ . '/../config/http.php';
method('POST');
if ($me = currentUser()) {
    if (!empty(body()['everywhere'])) q('DELETE FROM sessions WHERE user_id = ?', [$me['id']]);
    else q('DELETE FROM sessions WHERE token = ?', [$me['token']]);
}
json(['success' => true]);
