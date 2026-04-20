<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerPaymentTransactionResource;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentSetting;
use Botble\Mer\Models\MerPaymentTransaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Payment Transactions
 */
class MerPaymentTransactionApiController extends BaseApiController
{
    /**
     * Get transactions list
     *
     * @authenticated
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam status string Filter by status. Example: completed
     * @queryParam order_code string Filter by order code. Example: MER-ODR-00001
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerPaymentTransaction::query()
            ->with('paymentMethod')
            ->orderByDesc('created_at');

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($orderCode = trim((string) $request->input('order_code', ''))) {
            $query->where('order_code', 'like', "%{$orderCode}%");
        }

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            MerPaymentTransactionResource::collection($paginator->getCollection())->resolve(),
            'Transactions retrieved successfully'
        );
    }

    /**
     * Get transaction detail
     *
     * @authenticated
     * @urlParam id integer required Transaction ID. Example: 6
     */
    public function show(int $id): JsonResponse
    {
        $transaction = MerPaymentTransaction::query()
            ->with('paymentMethod')
            ->find($id);

        if (! $transaction) {
            return $this->apiNotFoundResponse('Transaction not found');
        }

        return $this->apiSuccessResponse(
            new MerPaymentTransactionResource($transaction),
            'Transaction retrieved successfully'
        );
    }

    /**
     * Get payment info for order
     *
     * @urlParam order_code string required Order code. Example: MER-ODR-00001
     */
    public function getPaymentInfo(string $orderCode): JsonResponse
    {
        $transaction = MerPaymentTransaction::query()
            ->with('paymentMethod')
            ->where('order_code', $orderCode)
            ->latest()
            ->first();

        if (! $transaction) {
            return $this->apiNotFoundResponse('Payment information not found');
        }

        $bankSettings = MerPaymentSetting::get('bank_info', []);
        $transferContent = 'Thanh toan don hang ' . str_replace('ORD-', '', $orderCode);
        $qrImageUrl = null;

        if (! empty($bankSettings['bank_id']) && ! empty($bankSettings['account_number'])) {
            $qrImageUrl = sprintf(
                'https://img.vietqr.io/image/%s-%s-compact2.png?amount=%s&addInfo=%s&accountName=%s',
                $bankSettings['bank_id'] ?? 'TCB',
                $bankSettings['account_number'] ?? '',
                (int) $transaction->amount,
                urlencode($transferContent),
                urlencode($bankSettings['account_name'] ?? '')
            );
        }

        MerPaymentLog::log(
            (int) $transaction->id,
            'payment_info_viewed',
            'success',
            'Payment info viewed for order: ' . $orderCode
        );

        return $this->apiSuccessResponse([
            'order_id' => $orderCode,
            'amount' => (float) $transaction->amount,
            'currency' => $transaction->currency,
            'status' => $transaction->status,
            'bank_info' => [
                'bank_name' => $bankSettings['bank_name'] ?? 'Ngân hàng Techcombank',
                'bank_logo' => $bankSettings['bank_logo'] ?? null,
                'account_name' => $bankSettings['account_name'] ?? 'TRAN NGOC LAN',
                'account_number' => $bankSettings['account_number'] ?? '1125449999',
                'transfer_content' => $transferContent,
            ],
            'qr_code' => [
                'qr_image_url' => $qrImageUrl,
                'qr_data_string' => null,
            ],
        ], 'Payment information retrieved successfully');
    }

    /**
     * Create transaction
     *
     * @authenticated
     * @bodyParam order_code string required Order code. Example: MER-ODR-00001
     * @bodyParam payment_method_id integer required Payment method ID. Example: 20
     * @bodyParam amount number required Amount. Example: 500000
     * @bodyParam currency string Currency code. Example: VND
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_code' => 'required|string|max:255',
            'payment_method_id' => 'required|integer|exists:mer_payment_methods,id',
            'amount' => 'required|numeric|min:0',
            'currency' => 'nullable|string|max:10',
            'metadata' => 'nullable|array',
        ]);

        $validated['currency'] = $validated['currency'] ?? 'VND';
        $validated['status'] = 'pending';
        $validated['transaction_id'] = 'TXN-' . strtoupper(uniqid());

        $transaction = MerPaymentTransaction::query()->create($validated);

        MerPaymentLog::log(
            (int) $transaction->id,
            'transaction_created',
            'success',
            'Transaction created for order: ' . $validated['order_code']
        );

        return $this->apiSuccessResponse(
            new MerPaymentTransactionResource($transaction->load('paymentMethod')),
            'Transaction created successfully',
            201
        );
    }

    /**
     * Update transaction status
     *
     * @authenticated
     * @urlParam id integer required Transaction ID. Example: 6
     * @bodyParam status string required Status. Example: completed
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $transaction = MerPaymentTransaction::query()->find($id);

        if (! $transaction) {
            return $this->apiNotFoundResponse('Transaction not found');
        }

        $validated = $request->validate([
            'status' => 'required|string|in:pending,processing,completed,paid,failed,cancelled',
        ]);

        $oldStatus = $transaction->status;
        $newStatus = $validated['status'];
        $isPaidStatus = in_array($newStatus, ['completed', 'paid'], true);

        $transaction->update([
            'status' => $newStatus,
            'paid_at' => $isPaidStatus ? ($transaction->paid_at ?? now()) : null,
        ]);

        MerPaymentLog::log(
            (int) $transaction->id,
            'status_updated',
            'success',
            "Status changed from {$oldStatus} to {$newStatus}"
        );

        return $this->apiSuccessResponse(
            new MerPaymentTransactionResource($transaction->fresh(['paymentMethod'])),
            'Transaction status updated successfully'
        );
    }
}
