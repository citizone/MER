<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Payment Settings
     * @authenticated
 */
class MerPaymentSettingApiController extends BaseApiController
{
    /**
     * Get all settings
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     */
    public function index(Request $request): JsonResponse
    {
        $paginator = MerPaymentSetting::query()
            ->orderBy('key')
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        $items = $paginator->getCollection()->map(fn (MerPaymentSetting $item): array => [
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
     * @urlParam key string required Setting key. Example: bank_info
     */
    public function show(string $key): JsonResponse
    {
        $setting = MerPaymentSetting::query()->where('key', $key)->first();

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
     * @bodyParam key string required Setting key. Example: bank_info
     * @bodyParam value object required Setting value. Example: {"bank_name": "Techcombank"}
     * @bodyParam description string Description. Example: Bank account information
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'key' => 'required|string|max:255',
            'value' => 'required|array',
            'description' => 'nullable|string',
        ]);

        MerPaymentSetting::set($validated['key'], $validated['value'], $validated['description'] ?? null);
        MerPaymentLog::log(null, 'setting_updated', 'success', 'Setting updated: ' . $validated['key']);

        return $this->apiSuccessResponse([
            'key' => $validated['key'],
            'value' => $validated['value'],
            'description' => $validated['description'] ?? null,
        ], 'Setting updated successfully');
    }
}
