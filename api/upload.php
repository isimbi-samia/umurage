<?php
/**
 * Save an uploaded file. The name is chosen here, the type is checked by looking inside the file,
 * and the uploads folder never runs programs (see uploads/.htaccess).
 */
require_once __DIR__ . '/config/http.php';
method('POST');
$me = requireUser();
$f = $_FILES['file'] ?? null;
$limit = ini_get('upload_max_filesize');
if (!$f && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) fail("That file is too large for this server (the limit is {$limit}B).", 413, 'too_large');
if (!$f || is_array($f['error'])) fail('Choose a file first.');
if (in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) fail("That file is too large for this server (the limit is {$limit}B).", 413, 'too_large');
if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) fail('The file didn\'t arrive completely. Please try again.');
throttleCheck('upload', 60, 60, $me['id']); throttleHit('upload', $me['id']);

$ext = strtolower(pathinfo((string) $f['name'], PATHINFO_EXTENSION));
$mb = 1048576;
// kind => [largest size, extensions, what the file must really be]. No SVG or HTML: both can carry scripts.
$kinds = [
    'image' => [15 * $mb,  ['jpg','jpeg','png','webp','gif','avif','bmp'], '#^image/(jpeg|png|webp|gif|avif|bmp|x-ms-bmp)$#'],
    'video' => [500 * $mb, ['mp4','mov','webm','m4v','mkv','avi','mpg','mpeg'], '#^(video/|application/octet-stream$)#'],
    'audio' => [60 * $mb,  ['mp3','wav','ogg','oga','m4a','aac','flac','weba'], '#^(audio/|video/(mp4|webm|ogg)|application/ogg|application/octet-stream$)#'],
    'document' => [200 * $mb, ['pdf','doc','docx','ppt','pptx','xls','xlsx','epub','txt','rtf','odt'], '#^(application/(pdf|msword|zip|x-ole-storage|CDFV2|epub\+zip|rtf|octet-stream|vnd\.)|text/(plain|rtf))#'],
];
$kind = null;
foreach ($kinds as $k => $def) if (in_array($ext, $def[1], true)) { $kind = $k; break; }
if (!$kind) fail('That kind of file can\'t be added here.', 415, 'type');
if ($ext === 'webm' && strpos((string) ($f['type'] ?? ''), 'audio/') === 0) { $kind = 'audio'; $ext = 'weba'; }   // sound recorded in the browser
$mime = class_exists('finfo') ? (string) (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) : '';
if ($mime !== '' && !preg_match($kinds[$kind][2], $mime)) fail('That file isn\'t what its name says it is. Please choose another.', 415, 'type');
if ($kind === 'image' && !in_array($ext, ['avif'], true) && !@getimagesize($f['tmp_name'])) fail('That picture can\'t be opened. Please choose another.', 415, 'type');
if ($f['size'] > $kinds[$kind][0]) fail('That file is too large. The most for this kind is ' . ($kinds[$kind][0] / $mb) . 'MB.', 413, 'too_large');

$dir = 'uploads/' . $kind . '/' . date('Y-m');
$root = dirname(__DIR__);
if (!is_dir("$root/$dir") && !@mkdir("$root/$dir", 0775, true) && !is_dir("$root/$dir")) { error_log("Umurage Hub: can't create $root/$dir"); fail('This server can\'t save files yet: the uploads folder isn\'t writable.', 500, 'uploads'); }
$path = "$dir/" . bin2hex(random_bytes(12)) . ".$ext";
if (!move_uploaded_file($f['tmp_name'], "$root/$path")) fail('The file couldn\'t be saved. Please try again.', 500, 'uploads');
@chmod("$root/$path", 0644);
json(['path' => $path, 'kind' => $kind, 'size' => (int) $f['size']], 201);
