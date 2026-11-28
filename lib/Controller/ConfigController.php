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
 * Stores the shared planning data (appointment types, practitioners, weekly patterns,
 * vacations, location) as one JSON document. Calendar entries themselves are never
 * stored here: they live in the Nextcloud calendar and are read and written through CalDAV
 * with the rights of the signed-in user.
 */
class ConfigController extends Controller {
	private const KEY_DATA = 'planning_data';
	private const KEY_REV = 'planning_rev';
	private const MAX_BYTES = 1048576;

	public function __construct(
		IRequest $request,
		private IAppConfig $appConfig,
		private IUserSession $userSession,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[NoAdminRequired]
	public function get(): DataResponse {
		$user = $this->userSession->getUser();
		return new DataResponse([
			'rev' => (int)$this->appConfig->getValueString(Application::APP_ID, self::KEY_REV, '0', true),
			'payload' => $this->appConfig->getValueString(Application::APP_ID, self::KEY_DATA, '', true),
			'uid' => $user !== null ? $user->getUID() : '',
		]);
	}

	/**
	 * @param int $rev revision the client last loaded; a mismatch means someone else saved meanwhile
	 * @param string $payload the planning data as a JSON object
	 */
	#[NoAdminRequired]
	public function set(int $rev, string $payload): DataResponse {
		if (strlen($payload) > self::MAX_BYTES) {
			return new DataResponse(['error' => 'too_large'], Http::STATUS_REQUEST_ENTITY_TOO_LARGE);
		}
		$decoded = json_decode($payload, true);
		if (!is_array($decoded)) {
			return new DataResponse(['error' => 'invalid_json'], Http::STATUS_BAD_REQUEST);
		}
		$current = (int)$this->appConfig->getValueString(Application::APP_ID, self::KEY_REV, '0', true);
		if ($rev !== $current) {
			return new DataResponse(['error' => 'conflict', 'rev' => $current], Http::STATUS_CONFLICT);
		}
		$next = $current + 1;
		$this->appConfig->setValueString(Application::APP_ID, self::KEY_DATA, $payload, true);
		$this->appConfig->setValueString(Application::APP_ID, self::KEY_REV, (string)$next, true);
		return new DataResponse(['rev' => $next]);
	}
}
