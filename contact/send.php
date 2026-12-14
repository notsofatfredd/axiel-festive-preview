<?php
declare(strict_types=1);

/* Nothing may be printed before the redirect. */
ini_set('display_errors', '0');
ob_start();

function field(string $key, int $max): string
{
    $v = $_POST[$key] ?? '';
    if (!is_string($v)) {
        return '';
    }
    $v = trim($v);
    return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max);
}

/* A cell that a spreadsheet would run as a formula gets a leading apostrophe. */
function safe_cell(string $v): string
{
    return $v !== '' && strpbrk($v[0], '=+-@') !== false ? "'" . $v : $v;
}

/* The saved list: one row per real enquiry in _private/leads.csv, rows older than 365 days dropped.
   Any failure is swallowed, so the visitor's redirect is never affected. */
function save_lead(string $name, string $business, string $reach, string $need, bool $emailed): void
{
    try {
        $dir = __DIR__ . '/_private';
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        if (!is_dir($dir)) {
            return;
        }
        if (!is_file($dir . '/.htaccess')) {
            @file_put_contents($dir . '/.htaccess', "Require all denied\n");
        }

        $h = @fopen($dir . '/leads.csv', 'c+');
        if ($h === false) {
            return;
        }
        if (!flock($h, LOCK_EX)) {
            fclose($h);
            return;
        }

        $header = ['date', 'name', 'business', 'reach', 'need', 'emailed'];
        $cutoff = time() - 365 * 86400;
        $keep = [];
        $dropped = 0;
        rewind($h);
        while (($cells = fgetcsv($h)) !== false) {
            if ($cells === [null] || $cells === $header) {
                continue;
            }
            $when = strtotime((string) $cells[0]);
            if ($when !== false && $when < $cutoff) {
                $dropped++;
                continue;
            }
            $keep[] = $cells;
        }

        $new = [
            (new DateTimeImmutable('now', new DateTimeZone('Africa/Johannesburg')))->format(DATE_ATOM),
            safe_cell($name),
            safe_cell($business),
            safe_cell($reach),
            safe_cell($need),
            $emailed ? 'yes' : 'no',
        ];

        if ($dropped > 0) {
            rewind($h);
            ftruncate($h, 0);
            fputcsv($h, $header);
            foreach ($keep as $row) {
                fputcsv($h, $row);
            }
        } else {
            fseek($h, 0, SEEK_END);
            if (fstat($h)['size'] === 0) {
                fputcsv($h, $header);
            }
        }
        fputcsv($h, $new);
        fflush($h);
        flock($h, LOCK_UN);
        fclose($h);
    } catch (Throwable $e) {
        /* Saving must never break the visitor's path. */
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: /contact/', true, 303);
    exit;
}

$name     = field('name', 120);
$business = field('business', 160);
$reach    = field('reach', 160);
$need     = field('need', 4000);
$website  = $_POST['website'] ?? '';
$website  = is_string($website) ? trim($website) : 'filled';

if ($website !== '') {
    header('Location: /contact/sent/', true, 303);
    exit;
}

if ($name === '' || $reach === '' || $need === '') {
    header('Location: /contact/failed/', true, 303);
    exit;
}

session_start();

$hourAgo = time() - 3600;
$_SESSION['send_times'] = array_values(array_filter(
    $_SESSION['send_times'] ?? [],
    static fn($t): bool => is_int($t) && $t > $hourAgo
));

if (count($_SESSION['send_times']) >= 3) {
    header('Location: /contact/failed/', true, 303);
    exit;
}

$name     = str_replace(["\r", "\n"], '', $name);
$business = str_replace(["\r", "\n"], '', $business);
$reach    = str_replace(["\r", "\n"], '', $reach);

$subject = 'Website enquiry: ' . ($business !== '' ? $business : $name);

$service = $_POST['service'] ?? '';
$services = ['Website check-up', 'Brand and logo', 'Website', 'The Desk', 'Care plan'];
$serviceLine = is_string($service) && in_array($service, $services, true) ? "Service: " . $service . "\n" : '';

$body = $serviceLine
      . "Name: " . $name . "\n"
      . "Business: " . $business . "\n"
      . "Reach: " . $reach . "\n"
      . "\n"
      . $need . "\n";

$headers = "From: AXIEL website <website@axiel.co.za>\r\n"
         . "Content-Type: text/plain; charset=UTF-8\r\n";

if (filter_var($reach, FILTER_VALIDATE_EMAIL)) {
    $headers .= "Reply-To: " . $reach . "\r\n";
}

$sent = @mail('info@axiel.co.za', $subject, $body, $headers);

save_lead($name, $business, $reach, $need, (bool) $sent);

if ($sent) {
    $_SESSION['send_times'][] = time();
    header('Location: /contact/sent/', true, 303);
} else {
    header('Location: /contact/failed/', true, 303);
}
exit;
