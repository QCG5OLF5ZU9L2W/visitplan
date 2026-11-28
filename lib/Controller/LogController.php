<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\VisitPlan\Controller;

use OCA\VisitPlan\AppInfo\Application;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataResponse;
use OCP\IAppConfig;
use OCP\IRequest;
use OCP\IUserSession;

/**
 * Change log: who did what and when. User and time are set here on the server.
 * Recent entries carry the data needed to undo them; older ones keep only the text.
 */
class LogController extends Controller {
	private const KEY_LOG = 'planning_log';
	private const MAX_ENTRIES = 80;
	private const MAX_UNDOABLE = 10;
	private const MAX_ENTRY_BYTES = 400000;

	public function __construct(
		IRequest $request,
		private IAppConfig $appConfig,
		private IUserSession $userSession,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	/** @return list<array<string, mixed>> */
	private function read(): array {
		$raw = $this->appConfig->getValueString(Application::APP_ID, self::KEY_LOG, '[]', true);
		$list = json_decode($raw, true);
		return is_array($list) ? array_values($list) : [];
	}

	/** @param list<array<string, mixed>> $list */
	private function write(array $list): void {
		$this->appConfig->setValueString(Application::APP_ID, self::KEY_LOG, json_encode($list, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), true);
	}

	#[NoAdminRequired]
	public function index(): DataResponse {
		return new DataResponse(['entries' => $this->read()]);
	}

	/**
	 * @param string $entry JSON object with action, info and optional undo data
	 */
	#[NoAdminRequired]
	public function add(string $entry): DataResponse {
		if (strlen($entry) > self::MAX_ENTRY_BYTES) {
			return new DataResponse(['error' => 'too_large'], Http::STATUS_REQUEST_ENTITY_TOO_LARGE);
		}
		$data = json_decode($entry, true);
		if (!is_array($data) || !isset($data['action']) || !is_string($data['action'])) {
			return new DataResponse(['error' => 'invalid_entry'], Http::STATUS_BAD_REQUEST);
		}
		$user = $this->userSession->getUser();
		$item = [
			'id' => bin2hex(random_bytes(6)),
			'at' => time(),
			'user' => $user !== null ? $user->getUID() : '',
			'action' => substr($data['action'], 0, 40),
			'info' => isset($data['info']) && is_array($data['info']) ? $data['info'] : [],
			'undo' => isset($data['undo']) && is_array($data['undo']) ? $data['undo'] : null,
			'undone' => false,
		];
		$list = $this->read();
		array_unshift($list, $item);
		$list = array_slice($list, 0, self::MAX_ENTRIES);
		$undoable = 0;
		foreach ($list as $i => $row) {
			if (!empty($row['undo'])) {
				$undoable++;
				if ($undoable > self::MAX_UNDOABLE) {
					$list[$i]['undo'] = null;
				}
			}
		}
		$this->write($list);
		return new DataResponse(['id' => $item['id']]);
	}

	#[NoAdminRequired]
	public function undone(string $id): DataResponse {
		$list = $this->read();
		$found = false;
		foreach ($list as $i => $row) {
			if (($row['id'] ?? '') === $id) {
				$list[$i]['undo'] = null;
				$list[$i]['undone'] = true;
				$found = true;
			}
		}
		if (!$found) {
			return new DataResponse(['error' => 'not_found'], Http::STATUS_NOT_FOUND);
		}
		$this->write($list);
		return new DataResponse(['ok' => true]);
	}
}
