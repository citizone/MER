<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCustomerActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Customers
     * @authenticated
 */
class LogApiController extends BaseApiController
{
    /**
     * Get customer activity logs
     *
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam action string optional Filter by action. Example: login
     * @queryParam customer_id integer optional Filter by customer ID. Example: 33
     * @queryParam date_from string optional Filter from date (Y-m-d). Example: 2026-03-01
     * @queryParam date_to string optional Filter to date (Y-m-d). Example: 2026-03-20
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerCustomerActivityLog::query()->with('customer');

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', $action);
        }

        if ($customerId = $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        if ($dateFrom = $request->input('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->input('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $logs = $query
            ->orderByDesc('created_at')
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $logs,
            $logs->getCollection()->map(fn (MerCustomerActivityLog $log): array => [
                'id' => (int) $log->id,
                'customer_id' => $log->customer_id ? (int) $log->customer_id : null,
                'customer_name' => $log->customer?->full_name,
                'action' => (string) $log->action,
                'description' => (string) ($log->description ?? ''),
                'ip_address' => (string) ($log->ip_address ?? ''),
                'user_agent' => (string) ($log->user_agent ?? ''),
                'metadata' => $log->metadata ?? [],
                'created_at' => $log->created_at?->toIso8601String(),
            ]),
            'Customer logs retrieved successfully'
        );
    }

    /**
     * Delete a log
     *
     * @urlParam id integer required Log ID. Example: 165
     */
    public function destroy(int $id): JsonResponse
    {
        $log = MerCustomerActivityLog::query()->find($id);

        if (! $log) {
            return $this->apiNotFoundResponse('Log not found');
        }

        $log->delete();

        return $this->apiSuccessResponse(null, 'Log deleted successfully');
    }

    /**
     * Delete all logs
     */
    public function deleteAll(): JsonResponse
    {
        $count = MerCustomerActivityLog::query()->count();
        MerCustomerActivityLog::query()->delete();

        return $this->apiSuccessResponse([
            'deleted_count' => $count,
        ], 'All logs deleted successfully');
    }
}
