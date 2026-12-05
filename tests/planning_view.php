<?php
// Run with: php -d zend.assertions=1 tests/planning_view.php
declare(strict_types=1);
require __DIR__ . '/../lib/Service/PlanningView.php';
use OCA\VisitPlan\Service\PlanningView;

$n = 0;
function check(bool $ok, string $what): void { global $n; if (!$ok) { fwrite(STDERR, "FAILED: $what\n"); exit(1); } $n++; }

$data = [
	'settings' => ['country' => 'DE', 'region' => 'NW', 'tz' => 'Europe/Berlin', 'cancelPrefix' => 'ABSAGEN', 'holidayOverrides' => ['corpuschristi' => false],
		'closedDays' => [['date' => '2027-05-07', 'label' => 'Brückentag'], ['date' => 'nonsense']]],
	'types' => [['id' => 't1', 'code' => 'KG', 'name' => 'Krankengymnastik', 'color' => '#98FB98', 'duration' => 20, 'paid' => true, 'resource' => 'Sono', 'internal' => 'x'], ['id' => 't2', 'code' => '']],
	'practitioners' => [
		['id' => 'p1', 'name' => 'Dr. Erika Muster', 'calMode' => 'auto', 'calendars' => ['2027' => 'anna/visitplan-p1-2027', 'x' => 'bad'], 'waitlists' => ['2027' => 'anna/visitplan-wait-p1-2027', 'y' => 'bad'], 'colors' => ['t1' => '#DDA0DD']],
		['id' => 'p2', 'name' => 'Max Beispiel', 'calMode' => 'fixed', 'fixedCal' => 'max/sprechzeiten', 'calendars' => ['2026' => 'anna/alt'], 'types' => ['t9', 'x']],
		['id' => 'p3', 'name' => 'Lea Probe', 'types' => ['t1', 'gone'], 'durations' => ['t1' => 30, 'x' => 5]],
	],
	'waitlists' => ['2027' => 'anna/visitplan-wait-praxis-2027', 'z' => 'bad'],
	'waitlist' => 'anna/visitplan-waitlist-ab12',
	'chains' => [['id' => 'k1', 'name' => 'Vorsorge', 'steps' => [['typeId' => 't1', 'afterDays' => 0, 'toleranceDays' => 0], ['typeId' => 't1', 'afterDays' => 28, 'toleranceDays' => 3], ['typeId' => 'gone', 'afterDays' => 7]]], ['id' => '', 'steps' => []]],
	'delays' => [['practitionerId' => 'p1', 'date' => '2027-01-11', 'minutes' => 30, 'since' => '2027-01-11T09:12:00Z'], ['practitionerId' => 'p1', 'date' => 'x', 'minutes' => 5]],
	'patterns' => [['id' => 'pat1', 'practitionerId' => 'p1', 'blocks' => [['weekday' => 1]]]],
	'reductions' => [['id' => 'r1']],
	'vacations' => [
		['id' => 'v1', 'label' => 'Krankheit', 'practitionerId' => 'p1', 'from' => '2027-07-05', 'to' => '2027-07-09', 'allDay' => true],
		['id' => 'v2', 'label' => 'Fortbildung', 'practitionerId' => '', 'from' => '2027-08-02', 'to' => '2027-08-02', 'allDay' => false, 'fromMin' => 720, 'toMin' => 1080],
		['id' => 'v3', 'from' => 'bad', 'to' => '2027-08-02'],
	],
];
$out = PlanningView::build($data, 7);
$json = json_encode($out, JSON_UNESCAPED_UNICODE);
check($out['version'] === 1 && $out['rev'] === 7, 'version and revision');
check($out['settings']['offPrefix'] === 'ENTFÄLLT' && $out['settings']['donePrefix'] === 'ABGESAGT', 'prefixes of slots that do not take place');
check(array_keys($out) === ['version', 'rev', 'settings', 'types', 'practitioners', 'vacations', 'waitlists', 'waitlist', 'chains', 'delays'], 'no patterns, no staffing rules');
check($out['chains'] === [['id' => 'k1', 'name' => 'Vorsorge', 'steps' => [['typeId' => 't1', 'afterDays' => 0, 'toleranceDays' => 0], ['typeId' => 't1', 'afterDays' => 28, 'toleranceDays' => 3]]]], 'chains: steps of existing types only');
check($out['delays'] === [['practitionerId' => 'p1', 'date' => '2027-01-11', 'minutes' => 30, 'since' => '2027-01-11T09:12:00Z']], 'delays: valid ones only');
check($out['settings']['delayNoticeFrom'] === 15, 'notice from 15 minutes by default');
check($out['waitlist'] === 'anna/visitplan-waitlist-ab12', 'the one waiting list');
check(strpos($json, 'Krankheit') === false && strpos($json, 'Fortbildung') === false, 'no absence labels');
check(strpos($json, 'pat1') === false && strpos($json, '#DDA0DD') === false && strpos($json, 'internal') === false, 'nothing beyond the listed fields');
check($out['vacations'] === [
	['practitionerId' => 'p1', 'from' => '2027-07-05', 'to' => '2027-07-09', 'allDay' => true],
	['practitionerId' => '', 'from' => '2027-08-02', 'to' => '2027-08-02', 'allDay' => false, 'fromMin' => 720, 'toMin' => 1080],
], 'absences: period and practitioner only');
check($out['types'] === [['id' => 't1', 'code' => 'KG', 'name' => 'Krankengymnastik', 'color' => '#98FB98', 'duration' => 20, 'paid' => true, 'resource' => 'Sono']], 'types');
check($out['practitioners'][0] === ['id' => 'p1', 'name' => 'Dr. Erika Muster', 'calendarMode' => 'yearly', 'calendar' => '', 'calendars' => ['2027' => 'anna/visitplan-p1-2027'], 'waitlists' => ['2027' => 'anna/visitplan-wait-p1-2027'], 'types' => ['t1'], 'durations' => ['t1' => 20]], 'calendar per year');
check($out['practitioners'][2]['durations'] === ['t1' => 30], 'durations: own minutes of offered types');
check($out['practitioners'][1]['types'] === [] && $out['practitioners'][2]['types'] === ['t1'], 'offered types: only types that exist; none assigned stays none');
check($out['practitioners'][1]['calendarMode'] === 'fixed' && $out['practitioners'][1]['calendar'] === 'max/sprechzeiten', 'fixed calendar');
check(strpos($json, '"calendars":{}') !== false, 'empty calendar map is an object');
check($out['settings']['closedDays'] === [['date' => '2027-05-07', 'label' => 'Brückentag']] && $out['settings']['holidayOverrides'] === ['corpuschristi' => false], 'settings');
check($out['waitlists'] === ['2027' => 'anna/visitplan-wait-praxis-2027'], 'waiting lists of the practice, for people who take any practitioner');
$empty = json_encode(PlanningView::build([], 0));
check(strpos($empty, '"holidayOverrides":{}') !== false && strpos($empty, '"types":[]') !== false && strpos($empty, '"waitlists":{}') !== false && strpos($empty, '"waitlist":""') !== false, 'empty document');
echo "$n checks passed\n";
