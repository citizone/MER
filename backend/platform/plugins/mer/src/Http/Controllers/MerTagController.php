<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Services\MerTagService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MerTagController extends BaseController
{
    public function data(Request $request): JsonResponse
    {
        try {
            $keyword = $request->input('keyword');
            $page = max(1, (int) $request->input('page', 1));
            $perPage = max(10, min(100, (int) $request->input('per_page', 20)));

            $stats = MerTagService::getSummaryStats();
            $tagsData = MerTagService::getTagsList($keyword, $perPage, $page);

            return response()->json([
                'error' => false,
                'data' => [
                    'stats' => $stats,
                    'tags' => $tagsData,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:191',
                'description' => 'nullable|string',
                'status' => 'nullable|string|max:30',
            ]);

            $res = MerTagService::saveTag($validated);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.tag_created_success'),
                'data' => $res,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function update(Request $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:191',
                'description' => 'nullable|string',
                'status' => 'nullable|string|max:30',
            ]);

            $res = MerTagService::saveTag($validated, $id);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.tag_updated_success'),
                'data' => $res,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function destroy(int $id): JsonResponse
    {
        try {
            MerTagService::deleteTag($id);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.tag_deleted_success'),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function sync(Request $request): JsonResponse
    {
        try {
            $res = MerTagService::syncTagsFromProducts();

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.tag_synced_success', ['created' => $res['created'], 'assigned' => $res['assigned']]),
                'data' => $res,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 500);
        }
    }

    public function batchAssign(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'product_ids' => 'required|array|min:1',
                'tag_ids' => 'required|array|min:1',
                'action' => 'nullable|string|in:attach,detach',
            ]);

            $action = $validated['action'] ?? 'attach';
            $affected = MerTagService::batchAssignTags(
                $validated['product_ids'],
                $validated['tag_ids'],
                $action
            );

            return response()->json([
                'error' => false,
                'message' => ($action === 'detach' ? 'Gỡ' : 'Gán') . " thành công {$affected} liên kết từ khóa cho sản phẩm.",
                'data' => ['affected' => $affected],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
