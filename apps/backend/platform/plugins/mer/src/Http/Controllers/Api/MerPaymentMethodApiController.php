<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerPaymentMethodResource;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentMethod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
     * @group MER
     * @subgroup Payment Methods
 */
class MerPaymentMethodApiController extends BaseApiController
{
    /**
     * Get payment methods list
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam enabled boolean Filter by enabled status. Example: true
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerPaymentMethod::query()->orderBy('order')->orderBy('name');

        if ($request->has('enabled')) {
            $query->where('is_enabled', $request->boolean('enabled'));
        }

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            MerPaymentMethodResource::collection($paginator->getCollection())->resolve(),
            'Payment methods retrieved successfully'
        );
    }

    /**
     * Get payment method detail
     *
     * @urlParam id integer required Payment method ID. Example: 20
     */
    public function show(int $id): JsonResponse
    {
        $method = MerPaymentMethod::query()->find($id);

        if (! $method) {
            return $this->apiNotFoundResponse('Payment method not found');
        }

        return $this->apiSuccessResponse(
            new MerPaymentMethodResource($method),
            'Payment method retrieved successfully'
        );
    }

    /**
     * Create payment method
     *
     * @authenticated
     * @bodyParam name string required Method name. Example: Chuyển khoản ngân hàng
     * @bodyParam code string required Unique code. Example: bank_transfer
     * @bodyParam description string Description. Example: Thanh toán qua chuyển khoản
     * @bodyParam icon string Icon URL. Example: /images/bank-icon.svg
     * @bodyParam is_default boolean Is default method. Example: true
     * @bodyParam is_enabled boolean Is enabled. Example: true
     * @bodyParam settings object Additional settings. Example: {"bank_name": "Techcombank"}
     * @bodyParam order integer Display order. Example: 1
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'required|string|max:100|unique:mer_payment_methods,code',
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:500',
            'is_default' => 'nullable|boolean',
            'is_enabled' => 'nullable|boolean',
            'settings' => 'nullable|array',
            'order' => 'nullable|integer|min:0',
        ]);

        $validated['slug'] = Str::slug($validated['name']);
        $validated['is_default'] = $validated['is_default'] ?? false;
        $validated['is_enabled'] = $validated['is_enabled'] ?? true;
        $validated['order'] = $validated['order'] ?? 0;

        $method = MerPaymentMethod::query()->create($validated);

        MerPaymentLog::log(null, 'payment_method_created', 'success', 'Payment method created: ' . $method->name);

        return $this->apiSuccessResponse(
            new MerPaymentMethodResource($method),
            'Payment method created successfully',
            201
        );
    }

    /**
     * Update payment method
     *
     * @authenticated
     * @urlParam id integer required Payment method ID. Example: 20
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $method = MerPaymentMethod::query()->find($id);

        if (! $method) {
            return $this->apiNotFoundResponse('Payment method not found');
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'code' => 'sometimes|required|string|max:100|unique:mer_payment_methods,code,' . $id,
            'description' => 'nullable|string',
            'icon' => 'nullable|string|max:500',
            'is_default' => 'nullable|boolean',
            'is_enabled' => 'nullable|boolean',
            'settings' => 'nullable|array',
            'order' => 'nullable|integer|min:0',
        ]);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']);
        }

        $method->update($validated);

        MerPaymentLog::log(null, 'payment_method_updated', 'success', 'Payment method updated: ' . $method->name);

        return $this->apiSuccessResponse(
            new MerPaymentMethodResource($method->fresh()),
            'Payment method updated successfully'
        );
    }

    /**
     * Delete payment method
     *
     * @authenticated
     * @urlParam id integer required Payment method ID. Example: 20
     */
    public function destroy(int $id): JsonResponse
    {
        $method = MerPaymentMethod::query()->find($id);

        if (! $method) {
            return $this->apiNotFoundResponse('Payment method not found');
        }

        MerPaymentLog::log(null, 'payment_method_deleted', 'success', 'Payment method deleted: ' . $method->name);
        $method->delete();

        return $this->apiSuccessResponse(null, 'Payment method deleted successfully');
    }
}
