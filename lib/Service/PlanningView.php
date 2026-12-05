<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\VisitPlan\Service;

/**
 * The part of the planning data that other services may read: practitioners with their
 * calendars, appointment types, location settings and absences. Weekly patterns, staffing
 * rules, colours per practitioner and the labels of absences are left out on purpose.
 *
 * The result is a contract, described in docs/planning-data.md. Add fields, do not rename or
 * remove them without raising VERSION.
 */
class PlanningView {
	public const VERSION = 1;

	/**
	 * @param array<string, mixed> $data the stored planning document
	 * @return array<string, mixed>
	 */
	public static function build(array $data, int $rev): array {
		$settings = self::arr($data['settings'] ?? null);
		$closed = [];
		foreach (self::arr($settings['closedDays'] ?? null) as $c) {
			if (is_array($c) && self::isDate($c['date'] ?? null)) {
				$closed[] = ['date' => $c['date'], 'label' => self::str($c['label'] ?? '')];
			}
		}
		$overrides = [];
		foreach (self::arr($settings['holidayOverrides'] ?? null) as $key => $on) {
			if (is_string($key) && is_bool($on)) {
				$overrides[$key] = $on;
			}
		}
		$types = [];
		foreach (self::arr($data['types'] ?? null) as $t) {
			if (!is_array($t) || self::str($t['code'] ?? '') === '') {
				continue;
			}
			$types[] = [
				'id' => self::str($t['id'] ?? ''),
				'code' => self::str($t['code']),
				'name' => self::str($t['name'] ?? ''),
				'color' => self::str($t['color'] ?? ''),
				'duration' => (int)($t['duration'] ?? 0),
				'paid' => !empty($t['paid']),
				'resource' => self::str($t['resource'] ?? ''),
			];
		}
		$practitioners = [];
		foreach (self::arr($data['practitioners'] ?? null) as $p) {
			if (!is_array($p) || self::str($p['id'] ?? '') === '') {
				continue;
			}
			$fixed = ($p['calMode'] ?? 'auto') === 'fixed';
			$calendars = [];
			if (!$fixed) {
				foreach (self::arr($p['calendars'] ?? null) as $year => $key) {
					if (preg_match('/^\d{4}$/', (string)$year) === 1 && is_string($key) && $key !== '') {
						$calendars[(string)$year] = $key;
					}
				}
			}
			// waiting lists (task lists, VTODO): one per year, for every calendar mode
			$waitlists = [];
			foreach (self::arr($p['waitlists'] ?? null) as $year => $key) {
				if (preg_match('/^\d{4}$/', (string)$year) === 1 && is_string($key) && $key !== '') {
					$waitlists[(string)$year] = $key;
				}
			}
			// from 0.5.33 the appointment types a practitioner offers, always as an explicit list of type ids;
			// a practitioner without such a list (saved before 0.5.33) offers all types
			$offered = [];
			$durations = [];
			foreach ($types as $t) {
				if ($t['id'] !== '' && (!is_array($p['types'] ?? null) || in_array($t['id'], $p['types'], true))) {
					$offered[] = $t['id'];
					// from 0.5.37 the minutes of each offered type at this practitioner: their own duration or the type's
					$own = is_array($p['durations'] ?? null) ? (int)($p['durations'][$t['id']] ?? 0) : 0;
					$durations[$t['id']] = $own > 0 ? $own : $t['duration'];
				}
			}
			$practitioners[] = [
				'id' => self::str($p['id']),
				'name' => self::str($p['name'] ?? ''),
				'calendarMode' => $fixed ? 'fixed' : 'yearly',
				'calendar' => $fixed ? self::str($p['fixedCal'] ?? '') : '',
				'calendars' => $calendars === [] ? new \stdClass() : $calendars,
				'waitlists' => $waitlists === [] ? new \stdClass() : $waitlists,
				'types' => $offered,
				'durations' => $durations === [] ? new \stdClass() : $durations,
			];
		}
		$vacations = [];
		foreach (self::arr($data['vacations'] ?? null) as $v) {
			if (!is_array($v) || !self::isDate($v['from'] ?? null) || !self::isDate($v['to'] ?? null)) {
				continue;
			}
			// no label: why somebody is away is nobody else's business
			$allDay = ($v['allDay'] ?? true) !== false;
			$row = ['practitionerId' => self::str($v['practitionerId'] ?? ''), 'from' => $v['from'], 'to' => $v['to'], 'allDay' => $allDay];
			if (!$allDay) {
				$row['fromMin'] = (int)($v['fromMin'] ?? 0);
				$row['toMin'] = (int)($v['toMin'] ?? 0);
			}
			$vacations[] = $row;
		}
		$practiceLists = [];
		foreach (self::arr($data['waitlists'] ?? null) as $year => $key) {
			if (preg_match('/^\d{4}$/', (string)$year) === 1 && is_string($key) && $key !== '') {
				$practiceLists[(string)$year] = $key;
			}
		}
		// from 0.5.35: chains of appointments (steps: type id, days after the step before, tolerance in days) and delays
		$typeIds = array_map(fn ($t) => $t['id'], $types);
		$chains = [];
		foreach (self::arr($data['chains'] ?? null) as $c) {
			if (!is_array($c) || self::str($c['id'] ?? '') === '') {
				continue;
			}
			$steps = [];
			foreach (self::arr($c['steps'] ?? null) as $st) {
				if (is_array($st) && in_array(self::str($st['typeId'] ?? ''), $typeIds, true)) {
					$steps[] = ['typeId' => self::str($st['typeId']), 'afterDays' => max(0, (int)($st['afterDays'] ?? 0)), 'toleranceDays' => max(0, (int)($st['toleranceDays'] ?? 0))];
				}
			}
			if ($steps !== []) {
				$chains[] = ['id' => self::str($c['id']), 'name' => self::str($c['name'] ?? ''), 'steps' => $steps];
			}
		}
		$delays = [];
		foreach (self::arr($data['delays'] ?? null) as $d) {
			if (is_array($d) && self::str($d['practitionerId'] ?? '') !== '' && self::isDate($d['date'] ?? null) && (int)($d['minutes'] ?? 0) > 0) {
				$delays[] = ['practitionerId' => self::str($d['practitionerId']), 'date' => $d['date'], 'minutes' => (int)$d['minutes'], 'since' => self::str($d['since'] ?? '')];
			}
		}
		return [
			'version' => self::VERSION,
			'rev' => $rev,
			'settings' => [
				'country' => self::str($settings['country'] ?? ''),
				'region' => self::str($settings['region'] ?? ''),
				'tz' => self::str($settings['tz'] ?? ''),
				'cancelPrefix' => self::str($settings['cancelPrefix'] ?? 'ABSAGEN'),
				'offPrefix' => self::str($settings['offPrefix'] ?? 'ENTFÄLLT'),
				'donePrefix' => self::str($settings['donePrefix'] ?? 'ABGESAGT'),
				'noteInTitle' => !empty($settings['noteInTitle']),
				'holidayOverrides' => $overrides === [] ? new \stdClass() : $overrides,
				'closedDays' => $closed,
				'delayNoticeFrom' => max(0, (int)($settings['delayNoticeFrom'] ?? 15)),
			],
			'types' => $types,
			'practitioners' => $practitioners,
			'vacations' => $vacations,
			'waitlists' => $practiceLists === [] ? new \stdClass() : $practiceLists,
			// from 0.5.30 the one waiting list of the practice; the year-keyed lists above are only read during the change-over
			'waitlist' => self::str($data['waitlist'] ?? ''),
			'chains' => $chains,
			'delays' => $delays,
		];
	}

	/** @return array<mixed> */
	private static function arr(mixed $v): array {
		return is_array($v) ? $v : [];
	}

	private static function str(mixed $v): string {
		return is_scalar($v) ? (string)$v : '';
	}

	private static function isDate(mixed $v): bool {
		return is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) === 1;
	}
}
