<?php
/**
 * Umurage Hub — email sending.
 * Uses Gmail's SMTP server with SMTP_USER / SMTP_PASS from .env (no extra
 * libraries needed). Without them nothing is sent, and the reason is recorded.
 */
require_once __DIR__ . '/db.php';

/**
 * Umurage Hub's own up-to-date copy of the certificates Mozilla trusts (api/config/cacert.pem).
 * PHP on Windows XAMPP often has no list, or one too old to check Gmail.
 */
function ownCaBundle(): ?string {
    $f = __DIR__ . '/cacert.pem';
    return @is_readable($f) ? $f : null;
}

/** XAMPP's own certificate list, if this is XAMPP. */
function xamppCaBundle(): ?string {
    $root = rtrim(str_replace('\\', '/', (string) ($_SERVER['DOCUMENT_ROOT'] ?? '')), '/');
    $candidates = ['C:/xampp/apache/bin/curl-ca-bundle.crt'];
    if ($root !== '') array_unshift($candidates, dirname($root) . '/apache/bin/curl-ca-bundle.crt');
    foreach ($candidates as $f) {
        if (@is_readable($f)) return $f;
    }
    return null;
}

/**
 * Certificate list for curl (the AI guide): Umurage Hub's own copy, else
 * php.ini's curl.cainfo (null = leave it to php.ini), else XAMPP's.
 */
function caBundle(): ?string {
    if ($own = ownCaBundle()) return $own;
    $ini = (string) ini_get('curl.cainfo');
    if ($ini !== '' && @is_readable($ini)) return null;
    return xamppCaBundle();
}

/** Certificate lists to try for the email server, best first. null = PHP's own setting (php.ini / the system). */
function smtpCaChoices(): array {
    $list = [];
    $xampp = xamppCaBundle();
    $ini = (string) ini_get('openssl.cafile');
    if ($xampp && $ini !== '' && @realpath($ini) === @realpath($xampp)) $xampp = null;   // php.ini already uses it
    foreach ([ownCaBundle(), '', $xampp] as $ca) {
        if ($ca === null) continue;
        if (!in_array($ca, $list, true)) $list[] = $ca;
    }
    return array_map(fn($c) => $c === '' ? null : $c, $list);
}

/** Can this server send email? (SMTP_USER and SMTP_PASS are filled in.) */
function emailIsSetUp(): bool {
    return defined('SMTP_USER') && trim((string) SMTP_USER) !== '' && defined('SMTP_PASS') && trim((string) SMTP_PASS) !== '';
}

/** Last SMTP error, so the reason can be logged. */
$GLOBALS['UMURAGE_MAIL_ERROR'] = '';
/** A hint after a send that worked, such as "port 587 is closed, 465 was used". */
$GLOBALS['UMURAGE_MAIL_NOTE'] = '';

function sendMail(string $to, string $subject, string $htmlBody): bool {
    $GLOBALS['UMURAGE_MAIL_ERROR'] = '';
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
        $GLOBALS['UMURAGE_MAIL_ERROR'] = "Invalid recipient: {$to}";
        return false;
    }
    // Only through the email account in .env. PHP's mail() was the fallback once, but on XAMPP it
    // does nothing and on most hosts it "succeeds" while Gmail drops the message, so no email ever arrived.
    if (emailIsSetUp()) {
        $ok = smtpSend($to, $subject, $htmlBody);
    } else {
        $ok = false;
        $GLOBALS['UMURAGE_MAIL_ERROR'] = function_exists('envFilePath') && envFilePath() === null
            ? 'Email is not set up: there is no .env file in the main umurage folder yet. Copy .env.example to .env and fill in SMTP_USER and SMTP_PASS.'
            : 'Email is not set up: SMTP_USER / SMTP_PASS are empty in the .env file.';
    }
    if (!$ok) error_log("Umurage Hub: could not send email '{$subject}' to {$to}: " . $GLOBALS['UMURAGE_MAIL_ERROR']);
    return $ok;
}

/** The address emails come from: MAIL_FROM, or the Gmail account that sends them (SMTP_USER). */
function mailFrom(): string {
    $from = defined('MAIL_FROM') ? trim((string) MAIL_FROM) : '';
    if (filter_var($from, FILTER_VALIDATE_EMAIL)) return $from;
    $user = defined('SMTP_USER') ? trim((string) SMTP_USER) : '';
    return filter_var($user, FILTER_VALIDATE_EMAIL) ? $user : '';
}

/** The App Password without the spaces Google shows it with (or that copying adds, such as non-breaking spaces). */
function smtpPassword(): string {
    $p = (string) SMTP_PASS;
    $clean = @preg_replace('/[\s\x{00A0}\x{2007}\x{202F}\x{200B}\x{FEFF}]+/u', '', $p);
    return $clean ?? str_replace(' ', '', $p);
}

/** Read one SMTP reply (possibly several lines): [code, text]. */
function smtpRead($fp): array {
    $text = '';
    while (($line = fgets($fp, 1024)) !== false) {
        $text .= $line;
        if (strlen($line) < 4 || $line[3] === ' ') break;
    }
    return [(int) substr($text, 0, 3), trim($text)];
}

/** Send one SMTP command: the reply text, or false with the reason in UMURAGE_MAIL_ERROR. */
function smtpCmd($fp, string $command, array $expect, ?string $logAs = null) {
    fwrite($fp, $command . "\r\n");
    [$code, $text] = smtpRead($fp);
    if (!in_array($code, $expect, true)) {
        $GLOBALS['UMURAGE_MAIL_ERROR'] = ($logAs ?? strtok($command, ' ')) . ' failed: ' . ($text !== '' ? $text : 'no reply from the mail server (timed out)');
        return false;
    }
    return $text;
}

function smtpClose($fp): void {
    @fwrite($fp, "QUIT\r\n");
    @fclose($fp);
}

/** Run $fn, collecting PHP's warnings into $warnings instead of printing them (a failed connection gives several). */
function withWarnings(callable $fn, ?string &$warnings) {
    $list = [];
    set_error_handler(function ($no, $msg) use (&$list) { $list[] = $msg; return true; });
    try { $result = $fn(); } finally { restore_error_handler(); }
    $warnings = implode(' ', $list);
    return $result;
}

/** True when an error is about the server's certificate. */
function isCertError(string $msg): bool {
    return (bool) preg_match('/certificate verify failed|0A000086|14090086|unable to get (local )?issuer|self[- ]signed|certificate has expired|not yet valid|failed loading cafile/i', $msg);
}

/**
 * Connect to the email server and switch encryption on, checking its certificate
 * against $ca (a file, or null for PHP's own setting). Returns the connection, ready
 * to log in, or null with the reason in UMURAGE_MAIL_ERROR (starting "certificate
 * check failed" when the certificate was the problem).
 * $verify = false is only for smtpCertDiagnosis(), which never logs in.
 */
function smtpOpen(string $host, int $port, ?string $ca, bool $verify = true, ?array &$peerCert = null) {
    $GLOBALS['UMURAGE_MAIL_ERROR'] = '';
    $ssl = ['verify_peer' => $verify, 'verify_peer_name' => $verify, 'peer_name' => $host];
    if ($verify && $ca !== null) $ssl['cafile'] = $ca;
    if (!$verify) $ssl += ['allow_self_signed' => true, 'capture_peer_cert' => true];
    $ctx = stream_context_create(['ssl' => $ssl]);
    $remote = ($port === 465 ? 'ssl://' : 'tcp://') . "{$host}:{$port}";
    $errno = 0; $errstr = '';
    $fp = withWarnings(function () use ($remote, $ctx, &$errno, &$errstr) {
        return stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    }, $warn);
    if (!$fp) {
        if (isCertError($warn)) {   // port 465: the certificate is checked while connecting
            $GLOBALS['UMURAGE_MAIL_ERROR'] = "certificate check failed ({$warn})";
        } else {
            $why = $errstr ?: ($warn ?: 'no response');
            $GLOBALS['UMURAGE_MAIL_ERROR'] = "Could not connect to {$host}:{$port} ({$why}). Check your internet connection or firewall.";
        }
        return null;
    }
    stream_set_timeout($fp, 20);

    [$code, $text] = smtpRead($fp);
    if ($code !== 220) {
        $GLOBALS['UMURAGE_MAIL_ERROR'] = 'Server greeting failed: ' . ($text !== '' ? $text : 'no reply (for port 465 use SMTP_PORT 465; for 587 use 587)');
        smtpClose($fp);
        return null;
    }
    $me = 'umurage.local';
    if (smtpCmd($fp, "EHLO {$me}", [250]) === false) { smtpClose($fp); return null; }

    if ($port !== 465) {
        if (smtpCmd($fp, 'STARTTLS', [220]) === false) { smtpClose($fp); return null; }
        $crypto = STREAM_CRYPTO_METHOD_TLS_CLIENT;
        if (defined('STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT')) $crypto |= STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
        if (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT')) $crypto |= STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT;
        if (!withWarnings(fn() => stream_socket_enable_crypto($fp, true, $crypto), $why)) {
            $GLOBALS['UMURAGE_MAIL_ERROR'] = isCertError($why)
                ? "certificate check failed ({$why})"
                : 'Could not start a secure (TLS) connection' . ($why ? " ({$why})" : '') . '. Make sure extension=openssl is enabled in php.ini.';
            @fclose($fp);
            return null;
        }
        if ($verify && smtpCmd($fp, "EHLO {$me}", [250]) === false) { smtpClose($fp); return null; }
    }

    if (!$verify) {
        $cert = stream_context_get_params($fp)['options']['ssl']['peer_certificate'] ?? null;
        $peerCert = $cert ? (openssl_x509_parse($cert) ?: null) : null;
    }
    return $fp;
}

/**
 * Why the email server's certificate failed the check, in plain words. Connects once
 * more WITHOUT checking, only to look at the certificate it is given: it logs off
 * straight away and never sends the password over that connection.
 */
function smtpCertDiagnosis(string $host, int $port): string {
    $cert = null;
    $fp = smtpOpen($host, $port, null, false, $cert);
    if ($fp) smtpClose($fp);
    $again = ' Then send a test email again.';
    if (!$cert) return 'Umurage Hub could not see who issued the certificate it was given.' . $again;

    $now = time();
    $from = (int) ($cert['validFrom_time_t'] ?? 0);
    $to   = (int) ($cert['validTo_time_t'] ?? 0);
    if ($from && $to && ($now < $from || $now > $to)) {
        return "This computer's date or time is wrong (it says " . date('j M Y, H:i') . "), so the certificate looks out of date."
             . ' In Windows: Settings > Time & language > Date & time, turn on "Set time automatically" and "Set time zone automatically".' . $again;
    }

    $part = function ($v) { return is_array($v) ? implode(' ', $v) : (string) $v; };
    $iss = $cert['issuer'] ?? [];
    $cn = trim($part($iss['CN'] ?? ''));
    $org = trim($part($iss['O'] ?? ''));
    $issuer = $cn !== '' && $org !== '' && stripos($cn, $org) === false ? "{$cn} ({$org})" : ($cn ?: ($org ?: 'unknown'));
    if (stripos($issuer, 'Google Trust Services') !== false) {
        return "The certificate is Gmail's real one, but PHP couldn't check it. Make sure the file api/config/cacert.pem is there (unzip Umurage Hub again), then Stop and Start Apache in XAMPP." . $again;
    }
    $known = ['Avast', 'AVG', 'Kaspersky', 'ESET', 'Bitdefender', 'Norton', 'Symantec', 'McAfee', 'Sophos', 'Trend Micro',
              'F-Secure', 'Avira', 'Fortinet', 'FortiGate', 'Zscaler', 'Netskope', 'Webroot', 'Malwarebytes', 'Dr.Web', 'Panda', 'G DATA', 'Quick Heal'];
    foreach ($known as $name) {
        if (stripos($issuer, $name) !== false) {
            return "Your antivirus ({$name}) is checking email connections and puts its own certificate in place of Gmail's, so Umurage Hub can't be sure it is talking to Gmail."
                 . " Open {$name}, find its email protection (often called Mail Shield, Email protection or \"scan encrypted connections\") and turn off scanning of outgoing email (SMTP),"
                 . ' or add an exception for C:\\xampp\\apache\\bin\\httpd.exe.' . $again;
        }
    }
    return "The certificate Umurage Hub was given comes from \"{$issuer}\", not from Google, so something on this computer or network (an antivirus, firewall or office network filter) is checking email connections."
         . ' Turn off its email or SSL scanning, or allow C:\\xampp\\apache\\bin\\httpd.exe, or try another network such as a phone hotspot.' . $again;
}

/**
 * Open a checked, encrypted connection to the email server, trying each certificate list
 * in turn. null with the reason in UMURAGE_MAIL_ERROR.
 */
function smtpConnect(string $host, int $port) {
    foreach (smtpCaChoices() as $ca) {
        $fp = smtpOpen($host, $port, $ca);
        if ($fp) return $fp;
        if (strpos($GLOBALS['UMURAGE_MAIL_ERROR'], 'certificate check failed') !== 0) return null;   // another list won't help
    }
    $GLOBALS['UMURAGE_MAIL_ERROR'] = "Couldn't confirm that {$host} is genuine (its certificate failed the check). " . smtpCertDiagnosis($host, $port);
    return null;
}

/**
 * Minimal SMTP client: STARTTLS (port 587) or TLS (port 465), AUTH LOGIN,
 * one HTML message. The server's certificate is always checked: first with
 * Umurage Hub's own list, then PHP's setting, then XAMPP's list.
 */
function smtpSend(string $to, string $subject, string $html): bool {
    $host = trim((string) SMTP_HOST);
    $port = (int) SMTP_PORT;
    $user = trim((string) SMTP_USER);
    $pass = smtpPassword();

    $GLOBALS['UMURAGE_MAIL_NOTE'] = '';
    $fp = smtpConnect($host, $port);
    // Gmail listens on both 587 and 465, and many hosts close one of them: try the other before giving up.
    if (!$fp && strcasecmp($host, 'smtp.gmail.com') === 0 && in_array($port, [465, 587], true)
        && strpos($GLOBALS['UMURAGE_MAIL_ERROR'], 'Could not connect') === 0) {
        $first = $GLOBALS['UMURAGE_MAIL_ERROR'];
        $other = $port === 587 ? 465 : 587;
        $fp = smtpConnect($host, $other);
        if ($fp) $GLOBALS['UMURAGE_MAIL_NOTE'] = "Port {$port} is closed on this server, so Umurage Hub used port {$other}. Put SMTP_PORT={$other} in .env to skip the wait.";
        elseif (strpos($GLOBALS['UMURAGE_MAIL_ERROR'], 'Could not connect') === 0) $GLOBALS['UMURAGE_MAIL_ERROR'] = $first . " Port {$other} didn't answer either.";
    }
    if (!$fp) return false;

    if (smtpCmd($fp, 'AUTH LOGIN', [334]) === false) { smtpClose($fp); return false; }
    if (smtpCmd($fp, base64_encode($user), [334], 'Username') === false) { smtpClose($fp); return false; }
    if (smtpCmd($fp, base64_encode($pass), [235], 'Login') === false) {
        if (strpos($GLOBALS['UMURAGE_MAIL_ERROR'], '535') !== false) {
            $GLOBALS['UMURAGE_MAIL_ERROR'] .= ' — Gmail rejected the login. Use a Google App Password, not your normal password.';
        }
        smtpClose($fp);
        return false;
    }

    $from = mailFrom() ?: $user;
    if (smtpCmd($fp, "MAIL FROM:<{$from}>", [250]) === false) { smtpClose($fp); return false; }
    if (smtpCmd($fp, "RCPT TO:<{$to}>", [250, 251]) === false) { smtpClose($fp); return false; }
    if (smtpCmd($fp, 'DATA', [354]) === false) { smtpClose($fp); return false; }

    $fromName = defined('MAIL_FROM_NAME') ? MAIL_FROM_NAME : 'Umurage Hub';
    $enc = fn($s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
    $domain = substr((string) strrchr($from, '@'), 1) ?: 'umurage.local';
    $replyTo = defined('MAIL_REPLY_TO') ? trim((string) MAIL_REPLY_TO) : '';
    $headers = [
        'Date: ' . date('r'),
        'From: ' . $enc($fromName) . " <{$from}>",
        "To: <{$to}>",
        'Subject: ' . $enc($subject),
        'Message-ID: <' . bin2hex(random_bytes(12)) . "@{$domain}>",
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
    ];
    if (filter_var($replyTo, FILTER_VALIDATE_EMAIL)) array_splice($headers, 3, 0, ["Reply-To: <{$replyTo}>"]);
    // base64 body: no long lines and no lone "." lines to escape
    $message = implode("\r\n", $headers) . "\r\n\r\n" . rtrim(chunk_split(base64_encode($html), 76, "\r\n")) . "\r\n.";
    if (smtpCmd($fp, $message, [250], 'Sending') === false) { smtpClose($fp); return false; }

    smtpClose($fp);
    return true;
}

/** Email a password reset code. On XAMPP (APP_ENV=local) a code that can't be emailed goes to the Apache error log. */
function sendResetCode(string $to, string $code): bool {
    $html = <<<HTML
    <!DOCTYPE html><html><body style="font-family:Arial,sans-serif;background:#f6efe4;padding:40px 0">
    <div style="max-width:480px;margin:0 auto;background:#fffaf2;border:1px solid #e3d2b4;border-radius:14px;padding:36px">
      <h2 style="margin:0 0 8px;font-size:1.3rem;color:#5b3412">Umurage Hub: your reset code</h2>
      <p style="color:#6f5a42;font-size:.95rem;margin:0 0 24px">Type this code on the page where you asked to reset your password. It works for 10 minutes.</p>
      <div style="font-size:2.2rem;font-weight:800;letter-spacing:.3em;color:#8a5a0b;text-align:center;padding:18px;background:#f6ead2;border-radius:10px;margin-bottom:24px">{$code}</div>
      <p style="font-size:.8rem;color:#8b7a63;margin:0">If you didn't ask for this, you can ignore this email. Your password stays the same.</p>
    </div></body></html>
    HTML;
    $ok = sendMail($to, 'Umurage Hub: your reset code', $html);
    if (!$ok && APP_ENV === 'local') error_log("Umurage Hub [local only] password reset code for {$to}: {$code}");
    return $ok;
}
