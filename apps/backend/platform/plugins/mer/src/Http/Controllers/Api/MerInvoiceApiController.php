<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerOrderSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;

/**
 * @group MER
 * @subgroup Orders
 * @authenticated
 */
class MerInvoiceApiController extends BaseApiController
{
    protected const KEY_PREFIX = 'invoice:';

    /**
     * Get invoices list
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam search string Search by invoice number, order code, buyer name. No-example
     * @queryParam status string Filter by status (draft, issued, canceled, paid). No-example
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

                return $this->toInvoiceResource($setting, $order);
            })
            ->filter(function (array $item) use ($statusFilter, $search): bool {
                if ($statusFilter !== '' && strtolower((string) ($item['status'] ?? '')) !== strtolower($statusFilter)) {
                    return false;
                }

                if ($search === '') {
                    return true;
                }

                $haystack = mb_strtolower(implode(' ', [
                    (string) ($item['invoice_number'] ?? ''),
                    (string) ($item['order_code'] ?? ''),
                    (string) ($item['buyer_name'] ?? ''),
                    (string) ($item['buyer_email'] ?? ''),
                    (string) ($item['tax_code'] ?? ''),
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
            'Invoices retrieved successfully'
        );
    }

    /**
     * Get invoice detail
     *
     * @urlParam id integer required Invoice setting ID from database. Example: 21
     */
    public function show(int $id): JsonResponse
    {
        $setting = MerOrderSetting::query()->find($id);

        if (! $this->isInvoiceSetting($setting)) {
            return $this->apiNotFoundResponse('Invoice not found');
        }

        $orderId = $this->resolveOrderIdFromSetting($setting);
        $order = $orderId ? MerOrder::query()->find($orderId) : null;

        return $this->apiSuccessResponse(
            $this->toInvoiceResource($setting, $order),
            'Invoice retrieved successfully'
        );
    }

    /**
     * Create invoice
     *
     * @bodyParam order_id integer required Order ID. Example: 112
     * @bodyParam invoice_number string optional Invoice code. Example: INV-202604-00112
     * @bodyParam buyer_name string optional Buyer name. Example: Công ty TNHH Victor
     * @bodyParam buyer_email string optional Buyer email. Example: accounting@victormer.com
     * @bodyParam buyer_address string optional Buyer address. Example: 12 Nguyen Hue, HCMC
     * @bodyParam tax_code string optional Tax code. Example: 0312345678
     * @bodyParam note string optional Invoice note. Example: Xuất VAT 8%
     * @bodyParam status string optional Status (draft, issued, canceled, paid). Example: issued
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => 'required|integer|exists:mer_orders,id',
            'invoice_number' => 'nullable|string|max:120',
            'buyer_name' => 'nullable|string|max:255',
            'buyer_email' => 'nullable|email|max:255',
            'buyer_address' => 'nullable|string|max:500',
            'tax_code' => 'nullable|string|max:64',
            'note' => 'nullable|string|max:2000',
            'status' => 'nullable|in:draft,issued,canceled,paid',
            'issued_at' => 'nullable|date',
        ]);

        $order = MerOrder::query()->find($validated['order_id']);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        $key = self::KEY_PREFIX . $order->id;

        if (MerOrderSetting::query()->where('key', $key)->exists()) {
            return $this->apiErrorResponse('Invoice already exists for this order.', 422);
        }

        $invoiceNumber = trim((string) ($validated['invoice_number'] ?? ''));

        if ($invoiceNumber === '') {
            $invoiceNumber = $this->generateInvoiceNumber($order->id);
        }

        $now = now()->toIso8601String();

        $payload = [
            'order_id' => (int) $order->id,
            'order_code' => (string) $order->order_code,
            'invoice_number' => $invoiceNumber,
            'status' => (string) ($validated['status'] ?? 'issued'),
            'buyer_name' => (string) ($validated['buyer_name'] ?? $order->customer_name),
            'buyer_email' => (string) ($validated['buyer_email'] ?? $order->customer_email),
            'buyer_address' => (string) ($validated['buyer_address'] ?? $order->shipping_address),
            'tax_code' => (string) ($validated['tax_code'] ?? ''),
            'note' => (string) ($validated['note'] ?? ''),
            'issued_at' => isset($validated['issued_at'])
                ? Carbon::parse((string) $validated['issued_at'])->toIso8601String()
                : $now,
            'updated_at' => $now,
            'updated_by' => auth()->id(),
            'total' => (float) $order->total,
            'payment_status' => (string) $order->payment_status,
        ];

        MerOrderSetting::set($key, $payload, 'Invoice for ' . $order->order_code);

        $setting = MerOrderSetting::query()->where('key', $key)->first();

        if (! $setting) {
            return $this->apiErrorResponse('Unable to create invoice.', 500);
        }

        MerOrderLog::log(
            (int) $order->id,
            'invoice_created',
            'success',
            'Invoice created by admin',
            [
                'invoice_setting_id' => (int) $setting->id,
                'invoice_number' => $invoiceNumber,
                'status' => $payload['status'],
            ]
        );

        return $this->apiSuccessResponse(
            $this->toInvoiceResource($setting, $order),
            'Invoice created successfully',
            201
        );
    }

    /**
     * Update invoice
     *
     * @urlParam id integer required Invoice setting ID from database. Example: 21
     */
    public function update(int $id, Request $request): JsonResponse
    {
        $setting = MerOrderSetting::query()->find($id);

        if (! $this->isInvoiceSetting($setting)) {
            return $this->apiNotFoundResponse('Invoice not found');
        }

        $validated = $request->validate([
            'invoice_number' => 'nullable|string|max:120',
            'buyer_name' => 'nullable|string|max:255',
            'buyer_email' => 'nullable|email|max:255',
            'buyer_address' => 'nullable|string|max:500',
            'tax_code' => 'nullable|string|max:64',
            'note' => 'nullable|string|max:2000',
            'status' => 'nullable|in:draft,issued,canceled,paid',
            'issued_at' => 'nullable|date',
        ]);

        $orderId = $this->resolveOrderIdFromSetting($setting);
        $order = $orderId ? MerOrder::query()->find($orderId) : null;

        $payload = (array) ($setting->value ?? []);
        $payload['order_id'] = $orderId;
        $payload['order_code'] = $order?->order_code ?: (string) ($payload['order_code'] ?? '');
        $payload['invoice_number'] = array_key_exists('invoice_number', $validated)
            ? trim((string) ($validated['invoice_number'] ?? ''))
            : (string) ($payload['invoice_number'] ?? '');
        $payload['status'] = (string) ($validated['status'] ?? ($payload['status'] ?? 'issued'));
        $payload['buyer_name'] = array_key_exists('buyer_name', $validated)
            ? (string) ($validated['buyer_name'] ?? '')
            : (string) ($payload['buyer_name'] ?? ($order?->customer_name ?? ''));
        $payload['buyer_email'] = array_key_exists('buyer_email', $validated)
            ? (string) ($validated['buyer_email'] ?? '')
            : (string) ($payload['buyer_email'] ?? ($order?->customer_email ?? ''));
        $payload['buyer_address'] = array_key_exists('buyer_address', $validated)
            ? (string) ($validated['buyer_address'] ?? '')
            : (string) ($payload['buyer_address'] ?? ($order?->shipping_address ?? ''));
        $payload['tax_code'] = array_key_exists('tax_code', $validated)
            ? (string) ($validated['tax_code'] ?? '')
            : (string) ($payload['tax_code'] ?? '');
        $payload['note'] = array_key_exists('note', $validated)
            ? (string) ($validated['note'] ?? '')
            : (string) ($payload['note'] ?? '');
        $payload['issued_at'] = array_key_exists('issued_at', $validated)
            ? Carbon::parse((string) ($validated['issued_at'] ?? now()->toIso8601String()))->toIso8601String()
            : (string) ($payload['issued_at'] ?? now()->toIso8601String());
        $payload['updated_at'] = now()->toIso8601String();
        $payload['updated_by'] = auth()->id();
        $payload['total'] = (float) ($order?->total ?? ($payload['total'] ?? 0));
        $payload['payment_status'] = (string) ($order?->payment_status ?? ($payload['payment_status'] ?? ''));

        if ($payload['invoice_number'] === '') {
            $payload['invoice_number'] = $this->generateInvoiceNumber($orderId);
        }

        $setting->update([
            'value' => $payload,
        ]);

        MerOrderLog::log(
            $orderId,
            'invoice_updated',
            'success',
            'Invoice updated by admin',
            [
                'invoice_setting_id' => (int) $setting->id,
                'invoice_number' => $payload['invoice_number'],
                'status' => $payload['status'],
            ]
        );

        return $this->apiSuccessResponse(
            $this->toInvoiceResource($setting->fresh(), $order),
            'Invoice updated successfully'
        );
    }

    /**
     * Delete invoice
     *
     * @urlParam id integer required Invoice setting ID from database. Example: 21
     */
    public function destroy(int $id): JsonResponse
    {
        $setting = MerOrderSetting::query()->find($id);

        if (! $this->isInvoiceSetting($setting)) {
            return $this->apiNotFoundResponse('Invoice not found');
        }

        $orderId = $this->resolveOrderIdFromSetting($setting);
        $invoiceNumber = (string) (($setting->value['invoice_number'] ?? ''));

        $setting->delete();

        MerOrderLog::log(
            $orderId,
            'invoice_deleted',
            'warning',
            'Invoice deleted by admin',
            [
                'invoice_setting_id' => $id,
                'invoice_number' => $invoiceNumber,
            ]
        );

        return $this->apiSuccessResponse(null, 'Invoice deleted successfully');
    }

    /**
     * Get invoice by order identifier
     *
     * @urlParam id string required Order ID or order code. Example: 112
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

        if (! $this->isInvoiceSetting($setting)) {
            return $this->apiSuccessResponse(null, 'Invoice not found for this order');
        }

        return $this->apiSuccessResponse(
            $this->toInvoiceResource($setting, $order),
            'Invoice retrieved successfully'
        );
    }

    protected function toInvoiceResource(MerOrderSetting $setting, ?MerOrder $order): array
    {
        $payload = (array) ($setting->value ?? []);
        $orderId = $this->resolveOrderIdFromSetting($setting);

        return [
            'id' => (int) $setting->id,
            'key' => $setting->key,
            'order_id' => $orderId,
            'order_code' => (string) ($order?->order_code ?: ($payload['order_code'] ?? '')),
            'invoice_number' => (string) ($payload['invoice_number'] ?? $this->generateInvoiceNumber($orderId)),
            'buyer_name' => (string) ($payload['buyer_name'] ?? ($order?->customer_name ?? '')),
            'buyer_email' => (string) ($payload['buyer_email'] ?? ($order?->customer_email ?? '')),
            'buyer_address' => (string) ($payload['buyer_address'] ?? ($order?->shipping_address ?? '')),
            'tax_code' => (string) ($payload['tax_code'] ?? ''),
            'status' => (string) ($payload['status'] ?? 'issued'),
            'note' => (string) ($payload['note'] ?? ''),
            'issued_at' => (string) ($payload['issued_at'] ?? $setting->created_at?->toIso8601String()),
            'updated_at' => (string) ($payload['updated_at'] ?? $setting->updated_at?->toIso8601String()),
            'updated_by' => $payload['updated_by'] ?? null,
            'total' => (float) ($order?->total ?? ($payload['total'] ?? 0)),
            'payment_status' => (string) ($order?->payment_status ?? ($payload['payment_status'] ?? '')),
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

    protected function isInvoiceSetting(?MerOrderSetting $setting): bool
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

    protected function generateInvoiceNumber(?int $orderId): string
    {
        $id = $orderId && $orderId > 0 ? str_pad((string) $orderId, 6, '0', STR_PAD_LEFT) : '000000';

        return sprintf('MER-INV-%s-%s', now()->format('Ymd'), $id);
    }
}
