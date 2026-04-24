<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerOrderSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Orders
     * @authenticated
 */
class MerOrderSettingApiController extends BaseApiController
{
    /**
     * Get all settings
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerOrderSetting::query();

        if (! $request->boolean('include_reserved')) {
            $query
                ->where('key', 'not like', 'order_return:%')
                ->where('key', 'not like', 'invoice:%');
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('key', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $allowedSorts = ['key', 'updated_at', 'created_at'];
        $sortBy = (string) $request->input('sort_by', 'key');

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'key';
        }

        $sortOrder = strtolower((string) $request->input('sort_order', $request->input('sort_direction', 'asc')));
        $sortOrder = $sortOrder === 'desc' ? 'desc' : 'asc';

        $query->orderBy($sortBy, $sortOrder);

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        $items = $paginator->getCollection()->map(fn (MerOrderSetting $item): array => [
            'key' => $item->key,
            'value' => $item->value,
            'description' => $item->description,
            'updated_at' => $item->updated_at?->toIso8601String(),
        ]);

        return $this->apiPaginatedResponse($paginator, $items, 'Settings retrieved successfully');
    }

    /**
     * Get setting by key
     *
     * @urlParam key string required Setting key. Example: shipping_config
     */
    public function show(string $key): JsonResponse
    {
        $setting = MerOrderSetting::query()->where('key', $key)->first();

        if (! $setting) {
            return $this->apiNotFoundResponse('Setting not found');
        }

        return $this->apiSuccessResponse([
            'key' => $setting->key,
            'value' => $setting->value,
            'description' => $setting->description,
        ], 'Setting retrieved successfully');
    }

    /**
     * Update setting
     *
     * @authenticated
     * @bodyParam key string required Setting key. Example: shipping_config
     * @bodyParam value object required Setting value (JSON object). Example: {"default_fee": 20000, "free_shipping_threshold": 500000, "store_address": "Số 171 Hoàng Hoa Thám, Ba Đình, Hà Nội"}
     * @bodyParam description string Description. Example: Shipping configuration
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'key' => 'required|string|max:100',
            'value' => 'required|array',
            'description' => 'nullable|string',
        ]);

        MerOrderSetting::set($validated['key'], $validated['value'], $validated['description'] ?? null);
        MerOrderLog::log(null, 'setting_updated', 'success', 'Setting updated: ' . $validated['key']);

        return $this->apiSuccessResponse([
            'key' => $validated['key'],
            'value' => $validated['value'],
            'description' => $validated['description'] ?? null,
        ], 'Setting updated successfully');
    }

    /**
     * Delete setting by key
     *
     * @authenticated
     * @urlParam key string required Setting key. Example: shipping_config
     */
    public function destroy(string $key): JsonResponse
    {
        $setting = MerOrderSetting::query()->where('key', $key)->first();

        if (! $setting) {
            return $this->apiNotFoundResponse('Setting not found');
        }

        $setting->delete();

        MerOrderLog::log(null, 'setting_deleted', 'warning', 'Setting deleted: ' . $key);

        return $this->apiSuccessResponse(null, 'Setting deleted successfully');
    }
}
