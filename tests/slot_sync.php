<?php
// Run with: php -d zend.assertions=1 tests/slot_sync.php
// Save-time sync of slots (lib/Service/SlotSync.php) against the cases shared with tests/core.test.js.
declare(strict_types=1);
require __DIR__ . '/../lib/Service/SlotSync.php';
use OCA\VisitPlan\Service\SlotSync;

$n = 0;
function check(bool $ok, string $what): void { global $n; if (!$ok) { fwrite(STDERR, "FAILED: $what\n"); exit(1); } $n++; }

/** Top-level properties of the VEVENT: name => unescaped value (first occurrence). */
function props(string $ics): array {
	$out = [];
	$depth = -1;
	foreach (preg_split('/\r?\n/', preg_replace('/\r?\n[ \t]/', '', $ics)) as $line) {
		if ($line === 'BEGIN:VEVENT') { $depth = 0; continue; }
		if ($depth < 0) { continue; }
		if ($line === 'END:VEVENT' && $depth === 0) { break; }
		if (str_starts_with($line, 'BEGIN:')) { $depth++; continue; }
		if (str_starts_with($line, 'END:')) { $depth--; continue; }
		if ($depth > 0 || !str_contains($line, ':')) { continue; }
		[$head, $value] = explode(':', $line, 2);
		$name = explode(';', $head)[0];
		if (!isset($out[$name])) {
			$out[$name] = preg_replace_callback('/\\\\([;,nN])/', fn ($m) => strtolower($m[1]) === 'n' ? "\n" : $m[1], $value);
		}
	}
	return $out;
}

$data = json_decode((string)file_get_contents(__DIR__ . '/sync_cases.json'), true);
$now = new DateTimeImmutable($data['now']);
$managed = '/^(SUMMARY|DESCRIPTION|COLOR|TRANSP|X-VISITPLAN-(STATE|REASON|OFFREF|PERSON|FIRSTNAME|SMS|NOTE|EMAIL|PHONE|FREED|FREED-BY|CHAIN|STEP))[;:]/';
foreach ($data['cases'] as $case) {
	$name = $case['name'];
	$ics = implode("\r\n", $case['ics']) . "\r\n";
	$settings = array_merge($data['settings'], $case['settings'] ?? []);
	$out = SlotSync::apply($ics, $settings, $now);
	$e = $case['expect'];
	if (!empty($case['unchanged'])) {
		check($out === null, "$name: left unchanged");
		continue;
	}
	check($out !== null, "$name: changed");
	$p = props($out);
	check(($p['X-VISITPLAN-STATE'] ?? '') === $e['state'], "$name: state " . ($p['X-VISITPLAN-STATE'] ?? ''));
	check(($p['SUMMARY'] ?? '') === $e['summary'], "$name: title " . ($p['SUMMARY'] ?? ''));
	check(($p['COLOR'] ?? '') === $e['color'], "$name: colour");
	check(isset($p['TRANSP']) === $e['transp'], "$name: blocks time");
	check(($p['X-VISITPLAN-PERSON'] ?? '') === $e['person'] && ($p['X-VISITPLAN-FIRSTNAME'] ?? '') === $e['firstName'], "$name: person");
	check(($p['X-VISITPLAN-NOTE'] ?? '') === $e['note'] && ($p['X-VISITPLAN-PHONE'] ?? '') === $e['phone'], "$name: remark and phone");
	check((($p['X-VISITPLAN-SMS'] ?? '0') === '1') === $e['sms'], "$name: sms");
	if (array_key_exists('freed', $e)) {
		check(isset($p['X-VISITPLAN-FREED']) === $e['freed'] && (!$e['freed'] || $p['X-VISITPLAN-FREED'] === '20291201T100000Z'), "$name: moment the slot became free");
	}
	if (array_key_exists('chain', $e)) {
		check(($p['X-VISITPLAN-CHAIN'] ?? '') === $e['chain'], "$name: chain");
	}
	if (array_key_exists('freedBy', $e)) {
		check(($p['X-VISITPLAN-FREED-BY'] ?? '') === $e['freedBy'], "$name: who cancelled");
	}
	if (array_key_exists('reason', $e)) {
		check(($p['X-VISITPLAN-REASON'] ?? '') === $e['reason'], "$name: reason");
	}
	// the template carries the person, so that VisitPlan reads the same state later
	check(str_contains($p['DESCRIPTION'], 'Name: ' . $e['person']) && str_contains($p['DESCRIPTION'], 'Vorname: ' . $e['firstName']), "$name: template");
	// the link to the slot in VisitPlan and the required fields on top, written once
	check(str_starts_with($p['DESCRIPTION'], "▶ In VisitPlan bearbeiten: {$data['link']}\nPflichtfelder: Name, Vorname, Telefon\nName: "), "$name: link on top");
	check(substr_count($p['DESCRIPTION'], 'Pflichtfelder') === 1 && !str_contains($p['DESCRIPTION'], '*:'), "$name: fixed lines once, labels without stars");
		// writing it again changes nothing
	check(SlotSync::apply($out, $settings, $now) === null, "$name: second save leaves it alone");
	// every line VisitPlan does not manage here stays, in the same order
	$keep = array_values(array_filter($case['ics'], fn ($l) => !preg_match($managed, $l)));
	$got = array_values(array_filter(preg_split('/\r\n/', preg_replace('/\r\n[ \t]/', '', rtrim($out))), fn ($l) => !preg_match($managed, $l)));
	check($keep === $got, "$name: other lines kept in order");
}
check(SlotSync::apply("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Lunch\r\nDTSTART:20300101T120000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n", $data['settings'], $now) === null, 'foreign entry left alone');
check(SlotSync::apply('not a calendar', $data['settings'], $now) === null, 'garbage left alone');
echo "$n checks passed\n";
