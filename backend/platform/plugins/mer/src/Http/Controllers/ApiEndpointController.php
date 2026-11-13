<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Models\MerApiEndpoint;
use Botble\Mer\Models\MerApiKey;
use Botble\Mer\Models\MerApiLog;
use Botble\Mer\Services\ApiScannerService;
use Botble\Mer\Services\ApiTesterService;
use Botble\Setting\Supports\SettingStore;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class ApiEndpointController extends BaseController
{
    public function __construct(
        protected ApiScannerService $scannerService,
        protected ApiTesterService $testerService
    ) {
    }
    public function index(Request $request): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.api_management_title'));

        MerApiEndpoint::ensureTableAndDefaults();

        $query = MerApiEndpoint::query();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('path', 'LIKE', "%{$search}%")
                    ->orWhere('description', 'LIKE', "%{$search}%");
            });
        }

        if ($group = $request->input('group')) {
            $query->where('group', $group);
        }

        if ($method = $request->input('method')) {
            $query->where('method', strtoupper($method));
        }

        if ($request->has('status') && $request->input('status') !== '') {
            $query->where('is_active', (bool) $request->input('status'));
        }

        $perPage = (int) $request->input('per_page', 15);
        if ($perPage < 5 || $perPage > 200) {
            $perPage = 15;
        }
        $endpoints = $query->orderBy('group')->orderBy('path')->paginate($perPage)->withQueryString();

        $groups = MerApiEndpoint::query()->select('group')->distinct()->pluck('group')->all();
        $totalEndpoints = MerApiEndpoint::query()->count();
        $activeEndpoints = MerApiEndpoint::query()->where('is_active', true)->count();
        $apiGlobalEnabled = (bool) setting('mer_api_v2_enabled', 1);

        // API Keys & Roles cho Tab 2
        $apiKeys = MerApiKey::query()->orderByDesc('id')->paginate(15, ['*'], 'keys_page')->withQueryString();
        $roles = [
            [
                'name'        => trans('plugins/mer::mer.role_admin_name'),
                'slug'        => 'admin',
                'description' => trans('plugins/mer::mer.role_admin_desc'),
                'scopes'      => ['dashboard:read', 'settings:manage', 'permissions:manage', 'logs:manage', 'ecommerce:*'],
            ],
            [
                'name'        => trans('plugins/mer::mer.role_manager_name'),
                'slug'        => 'manager',
                'description' => trans('plugins/mer::mer.role_manager_desc'),
                'scopes'      => ['dashboard:read', 'settings:read', 'logs:read', 'ecommerce:read', 'ecommerce:write'],
            ],
            [
                'name'        => trans('plugins/mer::mer.role_viewer_name'),
                'slug'        => 'viewer',
                'description' => trans('plugins/mer::mer.role_viewer_desc'),
                'scopes'      => ['dashboard:read', 'logs:read', 'ecommerce:read'],
            ],
        ];

        // API Request Logs cho Tab 3 (Mang toàn bộ logs vào /mer/apis)
        $logQuery = MerApiLog::query()->orderByDesc('id');
        if ($logSearch = $request->input('log_search')) {
            $logQuery->where(function ($q) use ($logSearch) {
                $q->where('path', 'LIKE', "%{$logSearch}%")
                    ->orWhere('ip_address', 'LIKE', "%{$logSearch}%")
                    ->orWhere('request_body', 'LIKE', "%{$logSearch}%")
                    ->orWhere('response_body', 'LIKE', "%{$logSearch}%");
            });
        }
        if ($logMethod = $request->input('log_method')) {
            $logQuery->where('method', strtoupper($logMethod));
        }
        if ($logStatus = $request->input('log_status')) {
            if ($logStatus === '2xx') {
                $logQuery->whereBetween('status_code', [200, 299]);
            } elseif ($logStatus === '4xx') {
                $logQuery->whereBetween('status_code', [400, 499]);
            } elseif ($logStatus === '5xx') {
                $logQuery->whereBetween('status_code', [500, 599]);
            } else {
                $logQuery->where('status_code', (int) $logStatus);
            }
        }
        $apiLogs = $logQuery->paginate(20, ['*'], 'logs_page')->withQueryString();

        $logStats = [
            'total'    => MerApiLog::query()->count(),
            '2xx'      => MerApiLog::query()->whereBetween('status_code', [200, 299])->count(),
            '4xx'      => MerApiLog::query()->whereBetween('status_code', [400, 499])->count(),
            '5xx'      => MerApiLog::query()->whereBetween('status_code', [500, 599])->count(),
            'avg_time' => round((float) (MerApiLog::query()->avg('response_time') ?? 0), 1),
        ];

        $activeTab = $request->input('tab', 'endpoints');

        return view('plugins/mer::endpoints.index', compact(
            'endpoints',
            'groups',
            'totalEndpoints',
            'activeEndpoints',
            'apiGlobalEnabled',
            'apiKeys',
            'roles',
            'apiLogs',
            'logStats',
            'activeTab'
        ));
    }

    public function storeKey(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'name'        => ['required', 'string', 'max:255'],
            'permissions' => ['nullable', 'array'],
        ]);

        $key    = 'mer_pk_' . strtolower(Str::random(32));
        $secret = 'mer_sk_' . strtolower(Str::random(48));

        MerApiKey::query()->create([
            'name'        => $validated['name'],
            'key'         => $key,
            'secret'      => $secret,
            'permissions' => $validated['permissions'] ?? ['*'],
            'status'      => 'active',
        ]);

        return $response
            ->setPreviousUrl(route('mer.apis.index', ['tab' => 'keys']))
            ->setMessage(trans('plugins/mer::mer.api_key_created_success'));
    }

    public function destroyKey(int|string $id, BaseHttpResponse $response): BaseHttpResponse
    {
        $key = MerApiKey::query()->findOrFail($id);
        $key->delete();

        return $response
            ->setPreviousUrl(route('mer.apis.index', ['tab' => 'keys']))
            ->setMessage(trans('plugins/mer::mer.api_key_revoked_success'));
    }

    public function destroyLog(int|string $id, BaseHttpResponse $response): BaseHttpResponse
    {
        $log = MerApiLog::query()->findOrFail($id);
        $log->delete();

        return $response
            ->setPreviousUrl(route('mer.apis.index', ['tab' => 'logs']))
            ->setMessage(trans('plugins/mer::mer.log_deleted_success'));
    }

    public function clearLogs(BaseHttpResponse $response): BaseHttpResponse
    {
        MerApiLog::query()->truncate();

        return $response
            ->setPreviousUrl(route('mer.apis.index', ['tab' => 'logs']))
            ->setMessage(trans('plugins/mer::mer.all_logs_cleared_success'));
    }

    public function scanSystemRoutes(BaseHttpResponse $response): BaseHttpResponse
    {
        $addedCount = $this->scannerService->scanRoutes();

        return $response
            ->setMessage(trans('plugins/mer::mer.api_scanned_success', ['count' => $addedCount]))
            ->setNextUrl(route('mer.apis.index'));
    }

    public function create(): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.create_api_endpoint_title'));

        $groups = MerApiEndpoint::query()->select('group')->distinct()->pluck('group')->all();

        return view('plugins/mer::endpoints.create', compact('groups'));
    }

    public function store(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'group' => ['required', 'string', 'max:100'],
            'method' => ['required', 'in:GET,POST,PUT,DELETE,PATCH'],
            'path' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'permission' => ['required', 'in:public,read,write,delete,admin'],
            'parameters' => ['nullable', 'string'],
            'response_sample' => ['nullable', 'string'],
            'is_active' => ['nullable', 'boolean'],
            'rate_limit' => ['required', 'integer', 'min:1', 'max:60000'],
        ]);

        $validated['path'] = '/' . ltrim($validated['path'], '/');
        $validated['is_active'] = $request->boolean('is_active', true);

        if (! empty($validated['parameters']) && is_string($validated['parameters'])) {
            $decoded = json_decode($validated['parameters'], true);
            $validated['parameters'] = json_last_error() === JSON_ERROR_NONE ? $decoded : [];
        }

        if (! empty($validated['response_sample']) && is_string($validated['response_sample'])) {
            $decoded = json_decode($validated['response_sample'], true);
            $validated['response_sample'] = json_last_error() === JSON_ERROR_NONE ? $decoded : [];
        }

        MerApiEndpoint::create($validated);

        return $response
            ->setNextUrl(route('mer.apis.index'))
            ->setMessage(trans('plugins/mer::mer.create_endpoint_success'));
    }

    public function edit(int $id): View
    {
        $endpoint = MerApiEndpoint::findOrFail($id);
        PageTitle::setTitle(trans('plugins/mer::mer.edit_api_endpoint_title', ['method' => $endpoint->method, 'path' => $endpoint->path]));

        $groups = MerApiEndpoint::query()->select('group')->distinct()->pluck('group')->all();

        return view('plugins/mer::endpoints.edit', compact('endpoint', 'groups'));
    }

    public function update(int $id, Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $endpoint = MerApiEndpoint::findOrFail($id);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'group' => ['required', 'string', 'max:100'],
            'method' => ['required', 'in:GET,POST,PUT,DELETE,PATCH'],
            'path' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'permission' => ['required', 'in:public,read,write,delete,admin'],
            'parameters' => ['nullable', 'string'],
            'response_sample' => ['nullable', 'string'],
            'is_active' => ['nullable', 'boolean'],
            'rate_limit' => ['required', 'integer', 'min:1', 'max:60000'],
        ]);

        $validated['path'] = '/' . ltrim($validated['path'], '/');
        $validated['is_active'] = $request->boolean('is_active', true);

        if (isset($validated['parameters']) && is_string($validated['parameters'])) {
            $decoded = json_decode($validated['parameters'], true);
            $validated['parameters'] = json_last_error() === JSON_ERROR_NONE ? $decoded : [];
        }

        if (isset($validated['response_sample']) && is_string($validated['response_sample'])) {
            $decoded = json_decode($validated['response_sample'], true);
            $validated['response_sample'] = json_last_error() === JSON_ERROR_NONE ? $decoded : [];
        }

        $endpoint->update($validated);

        return $response
            ->setNextUrl(route('mer.apis.index'))
            ->setMessage(trans('plugins/mer::mer.update_endpoint_success'));
    }

    public function destroy(int $id, BaseHttpResponse $response): BaseHttpResponse
    {
        $endpoint = MerApiEndpoint::findOrFail($id);
        $endpoint->delete();

        return $response
            ->setMessage(trans('plugins/mer::mer.delete_endpoint_success'));
    }

    public function toggle(int $id, BaseHttpResponse $response): BaseHttpResponse
    {
        $endpoint = MerApiEndpoint::findOrFail($id);
        $endpoint->is_active = ! $endpoint->is_active;
        $endpoint->save();

        $statusText = $endpoint->is_active ? trans('plugins/mer::mer.api_status_on') : trans('plugins/mer::mer.api_status_off');

        return $response
            ->setData(['is_active' => $endpoint->is_active])
            ->setMessage(trans('plugins/mer::mer.endpoint_toggle_success', ['status' => $statusText, 'method' => $endpoint->method, 'path' => $endpoint->path]));
    }

    public function toggleGlobal(Request $request, BaseHttpResponse $response, SettingStore $settingStore): BaseHttpResponse
    {
        $current = (bool) setting('mer_api_v2_enabled', 1);
        $newVal = ! $current;

        $settingStore->set('mer_api_v2_enabled', $newVal ? 1 : 0)->save();

        $msg = $newVal
            ? trans('plugins/mer::mer.api_toggle_all_on_success')
            : trans('plugins/mer::mer.api_toggle_all_off_success');

        return $response
            ->setData(['enabled' => $newVal])
            ->setMessage($msg);
    }

    public function syncDefaults(BaseHttpResponse $response): BaseHttpResponse
    {
        MerApiEndpoint::seedDefaultEndpoints();

        return $response
            ->setMessage(trans('plugins/mer::mer.api_restore_default_success'));
    }

    public function test(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $result = $this->testerService->test(
            $request->input('path', '/'),
            $request->input('method', 'GET'),
            $request->input('api_key', ''),
            $request->input('body', '')
        );

        if (! ($result['success'] ?? false)) {
            return $response->setError()->setData($result)->setMessage($result['message'] ?? trans('plugins/mer::mer.error'));
        }

        return $response->setData($result)->setMessage($result['message'] ?? trans('plugins/mer::mer.success'));
    }

    public function export(Request $request)
    {
        $format = $request->input('format', 'json');
        $endpoints = MerApiEndpoint::query()->get();

        if ($format === 'postman') {
            $postman = $this->scannerService->exportPostman($endpoints);
            return response()->json($postman, 200, [
                'Content-Disposition' => 'attachment; filename="mer_api_collection_postman.json"',
            ]);
        }

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'total' => $endpoints->count(),
            'endpoints' => $endpoints,
        ], 200, [
            'Content-Disposition' => 'attachment; filename="mer_api_endpoints_backup.json"',
        ]);
    }

    public function import(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $request->validate([
            'file' => ['nullable', 'file'],
            'json_content' => ['nullable', 'string'],
        ]);

        $content = '';
        if ($request->hasFile('file')) {
            $content = file_get_contents($request->file('file')->getRealPath());
        } elseif ($request->filled('json_content')) {
            $content = $request->input('json_content');
        }

        if (empty($content)) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.api_import_json_required'));
        }

        try {
            $count = $this->scannerService->importJson($content);
            return $response
                ->setNextUrl(route('mer.apis.index'))
                ->setMessage(trans('plugins/mer::mer.api_imported_success', ['count' => $count]));
        } catch (\Throwable $e) {
            return $response->setError()->setMessage($e->getMessage());
        }
    }
}
