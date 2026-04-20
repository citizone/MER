<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerPaymentLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Payment Logs
     * @authenticated
 */
class MerPaymentLogApiController extends BaseApiController
{
    /**
     * Get payment logs
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam action string Filter by action. Example: payment_info_viewed
     * @queryParam status string Filter by status. Example: success
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerPaymentLog::query()->orderByDesc('created_at');

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', $action);
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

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
     * @urlParam id integer required Log ID. Example: 5
     */
    public function destroy(int $id): JsonResponse
    {
        $log = MerPaymentLog::query()->find($id);

        if (! $log) {
            return $this->apiNotFoundResponse('Log not found');
        }

        $log->delete();

        return $this->apiSuccessResponse(null, 'Log deleted successfully');
    }
}
