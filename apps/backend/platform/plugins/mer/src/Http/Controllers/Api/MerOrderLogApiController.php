<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerOrderLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Orders
     * @authenticated
 */
class MerOrderLogApiController extends BaseApiController
{
    /**
     * Get order logs
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam action string Filter by action (order_created, status_changed, etc). No-example
     * @queryParam status string Filter by status (success, error, warning). No-example
     * @queryParam order_id integer Filter by order ID from database. No-example
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerOrderLog::query()
            ->with('order');

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('action', 'like', "%{$search}%")
                    ->orWhere('status', 'like', "%{$search}%")
                    ->orWhere('message', 'like', "%{$search}%")
                    ->orWhereHas('order', function ($orderQuery) use ($search): void {
                        $orderQuery->where('order_code', 'like', "%{$search}%");
                    });
            });
        }

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', 'like', "%{$action}%");
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($orderId = $request->input('order_id')) {
            $query->where('order_id', $orderId);
        }

        $allowedSorts = ['id', 'order_id', 'action', 'status', 'created_at', 'updated_at'];
        $sortBy = (string) $request->input('sort_by', 'created_at');

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        $sortOrder = strtolower((string) $request->input('sort_order', $request->input('sort_direction', 'desc')));
        $sortOrder = $sortOrder === 'asc' ? 'asc' : 'desc';

        $query
            ->orderBy($sortBy, $sortOrder)
            ->orderByDesc('id');

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->items(),
            'Logs retrieved successfully'
        );
    }

    /**
     * Delete log
     *
     * @authenticated
     * @urlParam id integer required Log ID from database. Example: 76
     */
    public function destroy(int $id): JsonResponse
    {
        $log = MerOrderLog::query()->find($id);

        if (! $log) {
            return $this->apiNotFoundResponse('Log not found');
        }

        $log->delete();

        return $this->apiSuccessResponse(null, 'Log deleted successfully');
    }
}
