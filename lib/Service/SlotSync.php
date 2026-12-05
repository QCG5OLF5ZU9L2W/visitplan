<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\VisitPlan\Service;

/**
 * Save-time sync of a slot: derives the X-VISITPLAN fields, title, colour and description from
 * the template in the description, with the same rules as eventToObj in src/core.js.
 *
 * Used by the DAV plugin while a user (the reception in the Calendar app, John, johm) saves an
 * entry, so that the state is right at once and not only the next time VisitPlan shows the slot.
 * Pure logic without Nextcloud classes, so it can be tested on its own.
 *
 * Only lines VisitPlan owns for the person and the state are rewritten. Everything else stays as
 * it was: start, end, type, colour of the type, foreign properties, reminders.
 * The rules here and in src/core.js must stay the same; tests/sync_cases.json checks both.
 */
final class SlotSync {
	/** Lines this sync rewrites. Other X-VISITPLAN fields (kind, type, paid, colour of the type, practitioner, ref, batch) stay. */
	private const MANAGED = ['SUMMARY', 'DESCRIPTION', 'COLOR', 'TRANSP', 'X-VISITPLAN-STATE', 'X-VISITPLAN-REASON', 'X-VISITPLAN-OFFREF',
		'X-VISITPLAN-PERSON', 'X-VISITPLAN-FIRSTNAME', 'X-VISITPLAN-SMS', 'X-VISITPLAN-NOTE', 'X-VISITPLAN-EMAIL', 'X-VISITPLAN-PHONE', 'X-VISITPLAN-FREED', 'X-VISITPLAN-FREED-BY',
		'X-VISITPLAN-CHAIN', 'X-VISITPLAN-STEP'];
	private const DISPLAY = ['offPrefix' => 'ENTFÄLLT', 'donePrefix' => 'ABGESAGT', 'offColor' => '#D3D3D3', 'cancelColor' => '#FFA07A', 'doneColor' => '#D8BFD8'];
	private const LABELS = ['person' => 'Name', 'firstName' => 'Vorname', 'email' => 'E-Mail', 'phone' => 'Telefon', 'sms' => 'SMS-Erinnerung', 'note' => 'Anmerkung', 'reason' => 'Grund'];
	private const ALIASES = ['person' => ['name', 'nachname', 'last name', 'surname'], 'firstName' => ['vorname', 'first name', 'given name'], 'email' => ['e-mail', 'email', 'mail'],
		'phone' => ['telefon', 'telefonnummer', 'phone', 'tel', 'mobil'], 'sms' => ['sms-erinnerung', 'sms erinnerung', 'sms-reminder', 'sms reminder', 'sms'],
		'note' => ['anmerkung', 'anmerkungen', 'bemerkung', 'notiz', 'note', 'remark', 'comment'], 'reason' => ['grund', 'reason']];
	/** The two fixed lines on top of the template, as in src/core.js. */
	private const LINK_LINE = '▶ In VisitPlan bearbeiten: ';
	private const REQUIRED_LINE = 'Pflichtfelder: Name, Vorname, Telefon';
	private const YES = '/^(ja|j|yes|y|x|1|true|oui|si|sí|tak)$/iu';
	private const CSS3 = 'aliceblue:f0f8ff,antiquewhite:faebd7,aquamarine:7fffd4,azure:f0ffff,beige:f5f5dc,bisque:ffe4c4,blanchedalmond:ffebcd,burlywood:deb887,cornsilk:fff8dc,gainsboro:dcdcdc,honeydew:f0fff0,khaki:f0e68c,lavender:e6e6fa,lavenderblush:fff0f5,lemonchiffon:fffacd,lightblue:add8e6,lightcyan:e0ffff,lightgoldenrodyellow:fafad2,lightgray:d3d3d3,lightgreen:90ee90,lightpink:ffb6c1,lightsalmon:ffa07a,lightskyblue:87cefa,lightsteelblue:b0c4de,lightyellow:ffffe0,linen:faf0e6,mintcream:f5fffa,mistyrose:ffe4e1,moccasin:ffe4b5,navajowhite:ffdead,oldlace:fdf5e6,palegoldenrod:eee8aa,palegreen:98fb98,paleturquoise:afeeee,palevioletred:db7093,papayawhip:ffefd5,peachpuff:ffdab9,pink:ffc0cb,plum:dda0dd,powderblue:b0e0e6,seashell:fff5ee,silver:c0c0c0,skyblue:87ceeb,thistle:d8bfd8,wheat:f5deb3,whitesmoke:f5f5f5,red:ff0000,green:008000,blue:0000ff,yellow:ffff00,orange:ffa500,purple:800080,teal:008080,navy:000080,maroon:800000,olive:808000,gray:808080,black:000000,brown:a52a2a,crimson:dc143c,coral:ff7f50,tomato:ff6347,gold:ffd700,orchid:da70d6,violet:ee82ee,indigo:4b0082,turquoise:40e0d0,salmon:fa8072,sienna:a0522d,steelblue:4682b4,royalblue:4169e1,seagreen:2e8b57,forestgreen:228b22,darkgreen:006400,darkblue:00008b,darkred:8b0000,darkorange:ff8c00,slategray:708090,dimgray:696969,firebrick:b22222,chocolate:d2691e,peru:cd853f,tan:d2b48c,goldenrod:daa520,limegreen:32cd32,mediumseagreen:3cb371,cadetblue:5f9ea0,dodgerblue:1e90ff,cornflowerblue:6495ed,mediumpurple:9370db,slateblue:6a5acd,hotpink:ff69b4,deeppink:ff1493,darkviolet:9400d3,darkcyan:008b8b,darkkhaki:bdb76b,rosybrown:bc8f8f,sandybrown:f4a460,yellowgreen:9acd32,mediumaquamarine:66cdaa,darkseagreen:8fbc8f,mediumturquoise:48d1cc,darkslategray:2f4f4f,midnightblue:191970';

	/**
	 * @param string $ics the entry as it is being saved
	 * @param array $settings the `settings` object of the planning data, plus `appUrl`: the absolute address of
	 *                        VisitPlan for the link in the template (none: no link)
	 * @return string|null the entry to store instead, or null when nothing has to change
	 */
	public static function apply(string $ics, array $settings, \DateTimeInterface $now): ?string {
		if (($settings['serverSync'] ?? true) === false) {
			return null;
		}
		$lines = preg_split('/\r?\n/', preg_replace('/\r?\n[ \t]/', '', $ics));
		$begin = null;
		$end = null;
		$depth = 0;
		$events = 0;
		foreach ($lines as $i => $line) {
			if ($begin === null || $end !== null) {
				if ($line === 'BEGIN:VEVENT') {
					$events++;
					if ($begin === null) {
						$begin = $i;
						$depth = 0;
					}
				}
				continue;
			}
			if ($depth === 0 && $line === 'END:VEVENT') {
				$end = $i;
			} elseif (stripos($line, 'BEGIN:') === 0) {
				$depth++;
			} elseif (stripos($line, 'END:') === 0) {
				$depth--;
			}
		}
		// one entry only: repeating entries with exceptions are not VisitPlan slots
		if ($begin === null || $end === null || $events !== 1) {
			return null;
		}

		$props = [];
		$depth = 0;
		for ($i = $begin + 1; $i < $end; $i++) {
			$line = $lines[$i];
			if (stripos($line, 'BEGIN:') === 0) {
				$depth++;
				continue;
			}
			if ($depth > 0) {
				if (stripos($line, 'END:') === 0) {
					$depth--;
				}
				continue;
			}
			$c = strpos($line, ':');
			if ($c === false) {
				continue;
			}
			$head = explode(';', substr($line, 0, $c));
			$name = strtoupper($head[0]);
			if (isset($props[$name])) {
				continue;
			}
			$params = [];
			foreach (array_slice($head, 1) as $p) {
				$k = strpos($p, '=');
				if ($k > 0) {
					$params[strtoupper(substr($p, 0, $k))] = trim(substr($p, $k + 1), '"');
				}
			}
			$props[$name] = ['value' => substr($line, $c + 1), 'params' => $params];
		}
		$g = static fn (string $n): string => isset($props[$n]) ? self::unesc($props[$n]['value']) : '';
		if ($g('X-VISITPLAN-KIND') !== 'slot' || !isset($props['DTSTART'])) {
			return null;
		}
		$tz = (string)($settings['tz'] ?? '') ?: 'Europe/Berlin';
		$start = self::parseDt($props['DTSTART'], $tz);
		if ($start === null) {
			return null;
		}
		$stop = isset($props['DTEND']) ? self::parseDt($props['DTEND'], $tz) : null;
		$stop = $stop ?? $start->modify('+20 minutes');
		// the past is never changed
		if ($stop <= $now) {
			return null;
		}

		$raw = ['state' => $g('X-VISITPLAN-STATE') ?: 'free', 'person' => $g('X-VISITPLAN-PERSON'), 'firstName' => $g('X-VISITPLAN-FIRSTNAME'),
			'email' => $g('X-VISITPLAN-EMAIL'), 'phone' => $g('X-VISITPLAN-PHONE'), 'sms' => $g('X-VISITPLAN-SMS') === '1', 'note' => $g('X-VISITPLAN-NOTE'),
			'reason' => $g('X-VISITPLAN-REASON'), 'offRef' => $g('X-VISITPLAN-OFFREF')];
		$o = $raw;
		$description = $g('DESCRIPTION');
		$pd = self::parseDescription($description);
		$st = $o['state'];
		$o['notes'] = $pd['found'] ? $pd['notes'] : $description;
		if ($pd['found']) {
			foreach (['person', 'firstName', 'email', 'phone', 'note'] as $k) {
				$val = $pd['fields'][$k] ?? '';
				if ($st !== 'free' || $val !== '') {
					$o[$k] = $val;
				}
			}
			if ($pd['fields']['sms'] !== $o['sms'] && ($st !== 'free' || $pd['fields']['sms'])) {
				$o['sms'] = $pd['fields']['sms'];
			}
			if (array_key_exists('reason', $pd['fields'])) {
				$o['reason'] = $pd['fields']['reason'];
			}
		}
		$code = $g('X-VISITPLAN-TYPE') ?: $g('CATEGORIES');
		$cancelPrefix = trim((string)($settings['cancelPrefix'] ?? '')) ?: 'ABSAGEN';
		$has = $o['person'] !== '' || $o['firstName'] !== '';
		// a free slot whose title was changed: somebody typed the name there instead of into the template
		if (!$has && $o['state'] === 'free') {
			$tn = self::nameFromTitle($g('SUMMARY'), $code, $cancelPrefix);
			if ($tn !== null) {
				$o['person'] = $tn['person'];
				$o['firstName'] = $tn['firstName'];
				if ($tn['note'] !== '' && $o['note'] === '') {
					$o['note'] = $tn['note'];
				}
				$has = true;
			}
		}
		if ($st === 'free' && $has) {
			$st = 'booked';
		} elseif ($st === 'off' && $has) {
			$st = 'cancel';
		} elseif ($st !== 'free' && $st !== 'off' && !$has) {
			$st = 'free';
		}
		if (!self::hasPerson($st)) {
			$o['person'] = $o['firstName'] = $o['email'] = $o['phone'] = $o['note'] = '';
			$o['sms'] = false;
		}
		if ($st === 'free' || $st === 'booked') {
			$o['reason'] = $o['offRef'] = '';
		}
		$o['state'] = $st;
		// Nothing to do when the hidden fields already say what the description says.
		// VisitPlan's own writes and complete writes of services end here.
		$same = true;
		foreach ($raw as $k => $v) {
			if ($o[$k] !== $v) {
				$same = false;
			}
		}
		// left over on a slot that is no longer free: the name of whoever cancelled must not stay in the next booking
		if ($st !== 'free' && ($g('X-VISITPLAN-FREED') !== '' || $g('X-VISITPLAN-FREED-BY') !== '')) {
			$same = false;
		}
		if ($same) {
			return null;
		}

		$d = [];
		foreach (self::DISPLAY as $k => $def) {
			$v = $settings[$k] ?? null;
			$d[$k] = is_string($v) && trim($v) !== '' ? trim($v) : $def;
		}
		$own = ['SUMMARY:' . self::esc(self::summaryFor($o, $code, $cancelPrefix, $d, !empty($settings['noteInTitle'])))];
		$link = '';
		$appUrl = (string)($settings['appUrl'] ?? '');
		$uid = $g('UID');
		$practId = $g('X-VISITPLAN-PRACTITIONER');
		if ($appUrl !== '' && $uid !== '' && $practId !== '') {
			$day = $start->setTimezone(new \DateTimeZone($tz))->format('Y-m-d');
			$link = $appUrl . '#slot=' . self::encodeUri($practId) . '/' . $day . '/' . self::encodeUri($uid);
		}
		$own[] = 'DESCRIPTION:' . self::esc(self::describe(self::hasPerson($st) ? $o : ['notes' => $o['notes'], 'reason' => $st === 'off' ? $o['reason'] : ''], $link));
		$typeColor = $g('X-VISITPLAN-COLOR');
		$shown = $st === 'off' ? $d['offColor'] : ($st === 'cancel' ? $d['cancelColor'] : ($st === 'cancelled' ? $d['doneColor'] : $typeColor));
		if (!self::isHex($shown)) {
			$shown = $typeColor;
		}
		$color = self::isHex($shown) ? 'COLOR:' . self::nearestColorName($shown) : null;
		if ($color !== null) {
			$own[] = $color;
		}
		if ($st === 'off' || $st === 'cancelled') {
			$own[] = 'TRANSP:TRANSPARENT';
		}
		if ($st !== 'free' && $st !== 'booked') {
			if ($o['reason'] !== '') {
				$own[] = 'X-VISITPLAN-REASON:' . self::esc($o['reason']);
			}
			if ($o['offRef'] !== '') {
				$own[] = 'X-VISITPLAN-OFFREF:' . self::esc($o['offRef']);
			}
		}
		$own[] = 'X-VISITPLAN-STATE:' . self::esc($st);
		// a booked slot that became free: a patient cancelled; the moment lets the slot be offered to someone on the waiting list
		if ($st === 'free') {
			$freed = $raw['state'] === 'booked' ? gmdate('Ymd\\THis\\Z', $now->getTimestamp()) : $g('X-VISITPLAN-FREED');
			if ($freed !== '') {
				$own[] = 'X-VISITPLAN-FREED:' . self::esc($freed);
			}
			// who cancelled, set by the service that released the slot; kept while the slot stays free
			if ($g('X-VISITPLAN-FREED-BY') !== '') {
				$own[] = 'X-VISITPLAN-FREED-BY:' . self::esc($g('X-VISITPLAN-FREED-BY'));
			}
		}
		if (self::hasPerson($st)) {
			// an appointment of a chain keeps its chain while someone is booked; a slot made free belongs to no chain
			if ($g('X-VISITPLAN-CHAIN') !== '') {
				$own[] = 'X-VISITPLAN-CHAIN:' . self::esc($g('X-VISITPLAN-CHAIN'));
				if ($g('X-VISITPLAN-STEP') !== '') {
					$own[] = 'X-VISITPLAN-STEP:' . self::esc($g('X-VISITPLAN-STEP'));
				}
			}
			if ($o['person'] !== '') {
				$own[] = 'X-VISITPLAN-PERSON:' . self::esc($o['person']);
			}
			if ($o['firstName'] !== '') {
				$own[] = 'X-VISITPLAN-FIRSTNAME:' . self::esc($o['firstName']);
			}
			$own[] = 'X-VISITPLAN-SMS:' . ($o['sms'] ? '1' : '0');
			if ($o['note'] !== '') {
				$own[] = 'X-VISITPLAN-NOTE:' . self::esc($o['note']);
			}
			if ($o['email'] !== '') {
				$own[] = 'X-VISITPLAN-EMAIL:' . self::esc($o['email']);
			}
			if ($o['phone'] !== '') {
				$own[] = 'X-VISITPLAN-PHONE:' . self::esc($o['phone']);
			}
		}

		// rebuild the entry: managed lines are replaced where the first of them stood, all other lines stay in their order
		$out = [];
		$depth = 0;
		$placed = false;
		foreach ($lines as $i => $line) {
			$inside = $i > $begin && $i < $end;
			if ($inside && stripos($line, 'BEGIN:') === 0) {
				$depth++;
			}
			$top = $inside && $depth === 0;
			if ($inside && $depth > 0 && stripos($line, 'END:') === 0) {
				$depth--;
			}
			if ($top) {
				$name = strtoupper(explode(';', substr($line, 0, (int)strpos($line . ':', ':')))[0]);
				if ($name === 'COLOR' && $color === null) {
					$out[] = $line;
					continue;
				}
				if (in_array($name, self::MANAGED, true)) {
					if (!$placed) {
						array_push($out, ...$own);
						$placed = true;
					}
					continue;
				}
			}
			if ($i === $end && !$placed) {
				array_push($out, ...$own);
				$placed = true;
			}
			$out[] = $line;
		}
		while ($out !== [] && end($out) === '') {
			array_pop($out);
		}
		return implode("\r\n", array_map([self::class, 'fold'], $out)) . "\r\n";
	}

	private static function hasPerson(string $state): bool {
		return $state === 'booked' || $state === 'cancel' || $state === 'cancelled';
	}

	private static function parseDt(array $prop, string $tz): ?\DateTimeImmutable {
		if (!preg_match('/^(\d{8})(?:T(\d{4})(\d{2})?(Z)?)?$/', $prop['value'], $m)) {
			return null;
		}
		if (!isset($m[2]) || $m[2] === '') {
			return null; // all-day: not a slot
		}
		$text = $m[1] . 'T' . $m[2] . (isset($m[3]) && $m[3] !== '' ? $m[3] : '00');
		if (!empty($m[4])) {
			$zone = new \DateTimeZone('UTC');
		} else {
			try {
				$zone = new \DateTimeZone($prop['params']['TZID'] ?? $tz);
			} catch (\Exception $e) {
				$zone = new \DateTimeZone($tz);
			}
		}
		$dt = \DateTimeImmutable::createFromFormat('Ymd\THis', $text, $zone);
		return $dt === false ? null : $dt;
	}

	/** @return array{found: bool, fields: array, notes: string} */
	private static function parseDescription(string $text): array {
		$fields = [];
		$notes = [];
		$found = false;
		foreach (preg_split('/\r?\n/', $text) as $line) {
			$key = null;
			// the fixed lines on top are written anew each time, never kept as a note
			if (preg_match('/^\s*▶/u', $line) && str_contains($line, trim(self::LINK_LINE))) {
				continue;
			}
			if (preg_match('/^\s*Pflichtfelder\s*:/iu', $line)) {
				continue;
			}
			if (preg_match('/^\s*([^:]{1,40}):\s*(.*)$/u', $line, $m)) {
				$label = mb_strtolower(trim(preg_replace('/\*+\s*$/', '', $m[1])));
				foreach (self::ALIASES as $k => $aliases) {
					if ($key === null && ($label === mb_strtolower(self::LABELS[$k]) || in_array($label, $aliases, true))) {
						$key = $k;
					}
				}
			}
			if ($key !== null && !array_key_exists($key, $fields)) {
				$fields[$key] = trim($m[2]);
				$found = true;
			} else {
				$notes[] = $line;
			}
		}
		if ($found) {
			$fields['sms'] = (bool)preg_match(self::YES, $fields['sms'] ?? '');
		}
		return ['found' => $found, 'fields' => $fields, 'notes' => trim(implode("\n", $notes))];
	}

	/** @return array{person: string, firstName: string, note: string}|null */
	private static function nameFromTitle(string $title, string $code, string $cancelPrefix): ?array {
		$t = trim($title);
		$pre = $cancelPrefix . ' · ';
		if (str_starts_with($t, $pre)) {
			$t = trim(substr($t, strlen($pre)));
		}
		if ($code !== '' && mb_stripos($t, $code) === 0 && !preg_match('/^[A-Za-z0-9\x{00C0}-\x{024F}]/u', mb_substr($t, mb_strlen($code)))) {
			$t = mb_substr($t, mb_strlen($code));
		}
		$t = trim(preg_replace('/^[\s:\-\x{2013}\x{00B7},]+/u', '', $t));
		if ($t === '') {
			return null;
		}
		$i = mb_strpos($t, ';');
		$note = $i !== false ? trim(mb_substr($t, $i + 1)) : '';
		$words = preg_split('/\s+/u', trim($i !== false ? mb_substr($t, 0, $i) : $t), -1, PREG_SPLIT_NO_EMPTY);
		if ($words === []) {
			return null;
		}
		return ['person' => array_pop($words), 'firstName' => implode(' ', $words), 'note' => $note];
	}

	private static function summaryFor(array $o, string $code, string $cancelPrefix, array $d, bool $noteInTitle): string {
		$name = implode(' ', array_filter([$o['firstName'], $o['person']], static fn ($x) => $x !== ''));
		$t = $code;
		if (self::hasPerson($o['state']) && $name !== '') {
			// a code that ends in a colon ("KV:") gets no second one
			$t .= (str_ends_with($t, ':') ? ' ' : ': ') . $name;
			if ($noteInTitle && $o['note'] !== '') {
				$t .= '; ' . $o['note'];
			}
		}
		$pre = $o['state'] === 'cancel' ? $cancelPrefix : ($o['state'] === 'off' ? $d['offPrefix'] : ($o['state'] === 'cancelled' ? $d['donePrefix'] : ''));
		return $pre !== '' ? $pre . ' · ' . $t : $t;
	}

	private static function describe(array $o, string $link): string {
		$L = self::LABELS;
		$lines = $link !== '' ? [self::LINK_LINE . $link, self::REQUIRED_LINE] : [];
		array_push($lines, $L['person'] . ': ' . ($o['person'] ?? ''), $L['firstName'] . ': ' . ($o['firstName'] ?? ''), $L['email'] . ': ' . ($o['email'] ?? ''),
			$L['phone'] . ': ' . ($o['phone'] ?? ''), $L['sms'] . ': ' . (!empty($o['sms']) ? 'ja' : 'nein'), $L['note'] . ': ' . ($o['note'] ?? ''));
		if (!empty($o['reason'])) {
			$lines[] = $L['reason'] . ': ' . $o['reason'];
		}
		if (!empty($o['notes'])) {
			array_push($lines, '', $o['notes']);
		}
		return implode("\n", $lines);
	}

	/** Like encodeURIComponent in JavaScript, so that both write the same link. */
	private static function encodeUri(string $s): string {
		return strtr(rawurlencode($s), ['%21' => '!', '%2A' => '*', '%27' => "'", '%28' => '(', '%29' => ')']);
	}

	private static function isHex(string $s): bool {
		return (bool)preg_match('/^#[0-9a-fA-F]{6}$/', $s);
	}

	private static function nearestColorName(string $hex): string {
		$c = sscanf(substr($hex, 1), '%2x%2x%2x');
		$best = 'lightblue';
		$bd = PHP_INT_MAX;
		foreach (explode(',', self::CSS3) as $pair) {
			[$name, $h] = explode(':', $pair);
			$r = sscanf($h, '%2x%2x%2x');
			$dist = ($c[0] - $r[0]) ** 2 + ($c[1] - $r[1]) ** 2 + ($c[2] - $r[2]) ** 2;
			if ($dist < $bd) {
				$bd = $dist;
				$best = $name;
			}
		}
		return $best;
	}

	/** Same escaping as esc() in src/core.js, so that both write the same text. */
	private static function esc(string $s): string {
		return str_replace(["\\", ',', "\r\n", "\n"], ["\\\\", '\\,', '\\n', '\\n'], $s);
	}

	private static function unesc(string $s): string {
		return preg_replace_callback('/\\\\([;,nN])/', static fn ($m) => ($m[1] === 'n' || $m[1] === 'N') ? "\n" : $m[1], $s);
	}

	/** Fold at 73 bytes like fold() in src/core.js, without splitting a character. */
	private static function fold(string $line): string {
		$out = '';
		$len = 0;
		foreach (mb_str_split($line) as $ch) {
			$b = strlen($ch);
			if ($len + $b > 73) {
				$out .= "\r\n ";
				$len = 1;
			}
			$out .= $ch;
			$len += $b;
		}
		return $out;
	}
}
