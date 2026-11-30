<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\VisitPlan\Dav;

use OCA\VisitPlan\AppInfo\Application;
use OCA\VisitPlan\Service\SlotSync;
use OCP\IAppConfig;
use OCP\IURLGenerator;
use Sabre\CalDAV\ICalendar;
use Sabre\CalDAV\ICalendarObject;
use Sabre\DAV\ICollection;
use Sabre\DAV\IFile;
use Sabre\DAV\Server;
use Sabre\DAV\ServerPlugin;

/**
 * Save-time sync of slots, registered for Nextcloud's DAV server in appinfo/info.xml.
 *
 * Acts only while a user saves a calendar entry (PUT), with that user's rights, and only on
 * entries with X-VISITPLAN-KIND:slot. It never reads or writes calendars on its own.
 * When it changes the entry, Sabre leaves out the ETag in the answer, so clients read the entry again.
 */
class SlotSyncPlugin extends ServerPlugin {
	public function __construct(
		private IAppConfig $appConfig,
		private IURLGenerator $urlGenerator,
	) {
	}

	public function initialize(Server $server): void {
		// after the CalDAV plugin (priority 100) has checked that the entry is valid iCalendar
		$server->on('beforeWriteContent', [$this, 'beforeWriteContent'], 110);
		$server->on('beforeCreateFile', [$this, 'beforeCreateFile'], 110);
	}

	public function getPluginName(): string {
		return 'visitplan-slot-sync';
	}

	/** @param resource|string $data */
	public function beforeWriteContent(string $path, IFile $node, &$data, bool &$modified): void {
		if ($node instanceof ICalendarObject) {
			$this->sync($data, $modified);
		}
	}

	/** @param resource|string $data */
	public function beforeCreateFile(string $path, &$data, ICollection $parent, bool &$modified): void {
		if ($parent instanceof ICalendar) {
			$this->sync($data, $modified);
		}
	}

	/** @param resource|string $data */
	private function sync(&$data, bool &$modified): void {
		if (is_resource($data)) {
			// a stream can be read once; hand on the text instead
			$data = (string)stream_get_contents($data);
		}
		if (!is_string($data) || stripos($data, 'X-VISITPLAN-KIND:slot') === false) {
			return;
		}
		$planning = json_decode($this->appConfig->getValueString(Application::APP_ID, 'planning_data', '', true), true);
		$settings = is_array($planning) && is_array($planning['settings'] ?? null) ? $planning['settings'] : [];
		try {
			$settings['appUrl'] = $this->urlGenerator->linkToRouteAbsolute('visitplan.page.index');
		} catch (\Throwable $e) {
			$settings['appUrl'] = '';
		}
		try {
			$new = SlotSync::apply($data, $settings, new \DateTimeImmutable('now'));
		} catch (\Throwable $e) {
			return; // never block a save because of the sync
		}
		if ($new !== null) {
			$data = $new;
			$modified = true;
		}
	}
}
