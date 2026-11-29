<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

return [
	'routes' => [
		['name' => 'page#index', 'url' => '/', 'verb' => 'GET'],
		['name' => 'config#get', 'url' => '/api/config', 'verb' => 'GET'],
		['name' => 'config#set', 'url' => '/api/config', 'verb' => 'PUT'],
		['name' => 'log#index', 'url' => '/api/log', 'verb' => 'GET'],
		['name' => 'log#add', 'url' => '/api/log', 'verb' => 'POST'],
		['name' => 'log#undone', 'url' => '/api/log/{id}/undone', 'verb' => 'POST'],
	],
	// read-only, for other services: /ocs/v2.php/apps/visitplan/api/v1/planning
	'ocs' => [
		['name' => 'planning#show', 'url' => '/api/v1/planning', 'verb' => 'GET'],
	],
];
