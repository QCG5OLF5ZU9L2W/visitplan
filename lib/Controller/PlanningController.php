<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\VisitPlan\Controller;

use OCA\VisitPlan\AppInfo\Application;
use OCA\VisitPlan\Service\PlanningView;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataResponse;
use OCP\AppFramework\OCSController;
use OCP\IAppConfig;
use OCP\IRequest;

/**
 * Read-only view of the planning data for other services.
 *
 * It is an OCS endpoint, so a service can call it with the app password of a Nextcloud user
 * and the header "OCS-APIRequest: true", without a browser session. It never writes, and it
 * gives no access to calendars: those stay with CalDAV and the shares of that user.
 */
class PlanningController extends OCSController {
	public function __construct(
		IRequest $request,
		private IAppConfig $appConfig,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[NoAdminRequired]
	public function show(): DataResponse {
		$raw = $this->appConfig->getValueString(Application::APP_ID, 'planning_data', '', true);
		$rev = (int)$this->appConfig->getValueString(Application::APP_ID, 'planning_rev', '0', true);
		$data = $raw !== '' ? json_decode($raw, true) : null;
		return new DataResponse(PlanningView::build(is_array($data) ? $data : [], $rev));
	}
}
