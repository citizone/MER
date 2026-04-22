<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerOrderSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * @group MER
 * @subgroup Orders
 * @authenticated
 */
class MerOrderReturnApiController extends BaseApiController
{
    protected const KEY_PREFIX = 'order_return:';

    /**
     * Get order returns list
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam search string Search by order code, customer name, reason. No-example
     * @queryParam status string Filter by status (requested, reviewing, approved, rejected, refunded, resolved, canceled). No-example
     */
    public function index(Request $request): JsonResponse
    {
        $settings = MerOrderSetting::query()
            ->where('key', 'like', self::KEY_PREFIX . '%')
            ->orderByDesc('updated_at')
            ->get();

        $orderIds = $settings
            ->map(fn (MerOrderSetting $setting): ?int => $this->resolveOrderIdFromSetting($setting))
            ->filter()
            ->unique()
            ->values();

        $orders = MerOrder::query()
            ->whereIn('id', $orderIds)
            ->get()
            ->keyBy('id');

        $statusFilter = trim((string) $request->input('status', ''));
        $search = mb_strtolower(trim((string) $request->input('search', '')));

        $items = $settings
            ->map(function (MerOrderSetting $setting) use ($orders): array {
                $orderId = $this->resolveOrderIdFromSetting($setting);
                $order = $orderId ? $orders->get($orderId) : null;

                return $this->toReturnResource($setting, $order);
            })
            ->filter(function (array $item) use ($statusFilter, $search): bool {
                if ($statusFilter !== '' && strtolower((string) ($item['status'] ?? '')) !== strtolower($statusFilter)) {
                    return false;
                }

                if ($search === '') {
                    return true;
                }

                $haystack = mb_strtolower(implode(' ', [
                    (string) ($item['order_code'] ?? ''),
                    (string) ($item['customer_name'] ?? ''),
                    (string) ($item['reason'] ?? ''),
                    (string) ($item['note'] ?? ''),
                ]));

                return str_contains($haystack, $search);
            })
            ->values();

        $perPage = $this->resolvePerPage($request);
        $page = max(1, (int) $request->input('page', 1));
        $offset = ($page - 1) * $perPage;

        $paginator = new LengthAwarePaginator(
            $items->slice($offset, $perPage)->values()->all(),
            $items->count(),
            $perPage,
            $page,
            [
                'path' => $request->url(),
                'query' => $request->query(),
            ]
        );

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->items(),
            'Order returns retrieved successfully'
        );
    }

    /**
     * Get order return detail
     *
     * @urlParam id integer required Order return setting ID from database. Example: 12
     */
    public function show(int $id): JsonResponse
    {
        $setting = MerOrderSetting::query()->find($id);

        if (! $this->isReturnSetting($setting)) {
            return $this->apiNotFoundResponse('Order return not found');
        }

        $orderId = $this->resolveOrderIdFromSetting($setting);
        $order = $orderId ? MerOrder::query()->find($orderId) : null;

        return $this->apiSuccessResponse(
            $this->toReturnResource($setting, $order),
            'Order return retrieved successfully'
        );
    }

    /**
     * Create order return request
     *
     * @bodyParam order_id integer required Order ID from database. Example: 125
     * @bodyParam reason string required Return reason. Example: Sản phẩm giao sai mẫu
     * @bodyParam note string optional Return note. Example: Mong đổi sang màu xanh
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => 'required|integer|exists:mer_orders,id',
            'reason' => 'required|string|max:500',
            'note' => 'nullable|string|max:2000',
            'status' => 'nullable|in:requested,reviewing,approved,rejected,refunded,resolved,canceled',
        ]);

        $order = MerOrder::query()->find($validated['order_id']);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        $key = self::KEY_PREFIX . $order->id;

        if (MerOrderSetting::query()->where('key', $key)->exists()) {
            return $this->apiErrorResponse('Order return already exists for this order.', 422);
        }

        $now = now()->toIso8601String();
        $payload = [
            'order_id' => (int) $order->id,
            'order_code' => (string) $order->order_code,
            'status' => (string) ($validated['status'] ?? 'requested'),
            'reason' => (string) $validated['reason'],
            'note' => (string) ($validated['note'] ?? ''),
            'requested_at' => $now,
            'updated_at' => $now,
            'updated_by' => auth()->id(),
        ];

        MerOrderSetting::set($key, $payload, 'Order return request for ' . $order->order_code);

        $setting = MerOrderSetting::query()->where('key', $key)->first();

        if (! $setting) {
            return $this->apiErrorResponse('Unable to create order return.', 500);
        }

        MerOrderLog::log(
            (int) $order->id,
            'order_return_requested',
            'warning',
            'Order return requested by admin',
            [
                'return_setting_id' => (int) $setting->id,
                'status' => $payload['status'],
                'reason' => $payload['reason'],
            ]
        );

        return $this->apiSuccessResponse(
            $this->toReturnResource($setting, $order),
            'Order return created successfully',
            201
        );
    }

    /**
     * Update order return
     *
     * @urlParam id integer required Order return setting ID from database. Example: 12
     * @bodyParam status string optional Return status (requested, reviewing, approved, rejected, refunded, resolved, canceled). Example: approved
     * @bodyParam reason string optional Return reason. Example: Sản phẩm giao sai mẫu
     * @bodyParam note string optional Return note. Example: Đã xác nhận đổi hàng
     * @bodyParam resolution_note string optional Resolution note. Example: Hoàn tiền 100%
     */
    public function update(int $id, Request $request): JsonResponse
    {
        $setting = MerOrderSetting::query()->find($id);

        if (! $this->isReturnSetting($setting)) {
            return $this->apiNotFoundResponse('Order return not found');
        }

        $validated = $request->validate([
            'status' => 'nullable|in:requested,reviewing,approved,rejected,refunded,resolved,canceled',
            'reason' => 'nullable|string|max:500',
            'note' => 'nullable|string|max:2000',
            'resolution_note' => 'nullable|string|max:2000',
        ]);

        $orderId = $this->resolveOrderIdFromSetting($setting);
        $order = $orderId ? MerOrder::query()->find($orderId) : null;

        $payload = (array) ($setting->value ?? []);
        $payload['order_id'] = $orderId;
        $payload['order_code'] = $order?->order_code ?: (string) ($payload['order_code'] ?? '');
        $payload['status'] = (string) ($validated['status'] ?? ($payload['status'] ?? 'requested'));
        $payload['reason'] = array_key_exists('reason', $validated)
            ? (string) ($validated['reason'] ?? '')
            : (string) ($payload['reason'] ?? '');
        $payload['note'] = array_key_exists('note', $validated)
            ? (string) ($validated['note'] ?? '')
            : (string) ($payload['note'] ?? '');
        $payload['resolution_note'] = array_key_exists('resolution_note', $validated)
            ? (string) ($validated['resolution_note'] ?? '')
            : (string) ($payload['resolution_note'] ?? '');
        $payload['requested_at'] = (string) ($payload['requested_at'] ?? now()->toIso8601String());
        $payload['updated_at'] = now()->toIso8601String();
        $payload['updated_by'] = auth()->id();

        $setting->update([
            'value' => $payload,
        ]);

        MerOrderLog::log(
            $orderId,
            'order_return_updated',
            'warning',
            'Order return updated by admin',
            [
                'return_setting_id' => (int) $setting->id,
                'status' => $payload['status'],
            ]
        );

        return $this->apiSuccessResponse(
            $this->toReturnResource($setting->fresh(), $order),
            'Order return updated successfully'
        );
    }

    /**
     * Delete order return
     *
     * @urlParam id integer required Order return setting ID from database. Example: 12
     */
    public function destroy(int $id): JsonResponse
    {
        $setting = MerOrderSetting::query()->find($id);

        if (! $this->isReturnSetting($setting)) {
            return $this->apiNotFoundResponse('Order return not found');
        }

        $orderId = $this->resolveOrderIdFromSetting($setting);
        $setting->delete();

        MerOrderLog::log(
            $orderId,
            'order_return_deleted',
            'warning',
            'Order return deleted by admin',
            [
                'return_setting_id' => $id,
            ]
        );

        return $this->apiSuccessResponse(null, 'Order return deleted successfully');
    }

    /**
     * Get order return by order identifier
     *
     * @urlParam id string required Order ID or order code. Example: 125
     */
    public function byOrder(string $id): JsonResponse
    {
        $order = $this->resolveOrderByIdentifier($id);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        $setting = MerOrderSetting::query()
            ->where('key', self::KEY_PREFIX . $order->id)
            ->first();

        if (! $this->isReturnSetting($setting)) {
            return $this->apiSuccessResponse(null, 'Order return not found for this order');
        }

        return $this->apiSuccessResponse(
            $this->toReturnResource($setting, $order),
            'Order return retrieved successfully'
        );
    }

    protected function toReturnResource(MerOrderSetting $setting, ?MerOrder $order): array
    {
        $payload = (array) ($setting->value ?? []);
        $orderId = $this->resolveOrderIdFromSetting($setting);

        return [
            'id' => (int) $setting->id,
            'key' => $setting->key,
            'order_id' => $orderId,
            'order_code' => (string) ($order?->order_code ?: ($payload['order_code'] ?? '')),
            'customer_name' => (string) ($order?->customer_name ?: ($payload['customer_name'] ?? '')),
            'customer_phone' => (string) ($order?->customer_phone ?: ($payload['customer_phone'] ?? '')),
            'status' => (string) ($payload['status'] ?? 'requested'),
            'reason' => (string) ($payload['reason'] ?? ''),
            'note' => (string) ($payload['note'] ?? ''),
            'resolution_note' => (string) ($payload['resolution_note'] ?? ''),
            'requested_at' => (string) ($payload['requested_at'] ?? $setting->created_at?->toIso8601String()),
            'updated_at' => (string) ($payload['updated_at'] ?? $setting->updated_at?->toIso8601String()),
            'updated_by' => $payload['updated_by'] ?? null,
            'total' => (float) ($order?->total ?? ($payload['total'] ?? 0)),
            'payment_status' => (string) ($order?->payment_status ?? ''),
            'order_status' => (string) ($order?->status ?? ''),
        ];
    }

    protected function resolveOrderIdFromSetting(MerOrderSetting $setting): ?int
    {
        $valueOrderId = (int) (($setting->value['order_id'] ?? 0));

        if ($valueOrderId > 0) {
            return $valueOrderId;
        }

        if (str_starts_with($setting->key, self::KEY_PREFIX)) {
            $parsed = (int) str_replace(self::KEY_PREFIX, '', $setting->key);

            return $parsed > 0 ? $parsed : null;
        }

        return null;
    }

    protected function isReturnSetting(?MerOrderSetting $setting): bool
    {
        return $setting instanceof MerOrderSetting && str_starts_with((string) $setting->key, self::KEY_PREFIX);
    }

    protected function resolveOrderByIdentifier(string $identifier): ?MerOrder
    {
        $identifier = trim($identifier);

        if ($identifier === '') {
            return null;
        }

        if (ctype_digit($identifier)) {
            $orderById = MerOrder::query()->find((int) $identifier);

            if ($orderById) {
                return $orderById;
            }
        }

        return MerOrder::query()->where('order_code', $identifier)->first();
    }
}

