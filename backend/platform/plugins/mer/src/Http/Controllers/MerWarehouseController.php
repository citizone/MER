<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Services\MerWarehouseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MerWarehouseController extends BaseController
{
    public function data(Request $request): JsonResponse
    {
        try {
            $tab = $request->input('tab', 'warehouses');
            $stats = MerWarehouseService::getSummaryStats();

            if ($tab === 'inventory') {
                $warehouseId = (int) $request->input('warehouse_id', 0);
                if ($warehouseId <= 0) {
                    $warehouses = MerWarehouseService::getWarehousesList();
                    $warehouseId = ! empty($warehouses) ? $warehouses[0]['id'] : 0;
                }
                $keyword = $request->input('keyword');
                $page = max(1, (int) $request->input('page', 1));
                $inventory = MerWarehouseService::getInventory($warehouseId, $keyword, 20, $page);

                return response()->json([
                    'error' => false,
                    'data' => [
                        'stats' => $stats,
                        'current_warehouse_id' => $warehouseId,
                        'inventory' => $inventory,
                    ],
                ]);
            }

            if ($tab === 'transfers') {
                $page = max(1, (int) $request->input('page', 1));
                $transfers = MerWarehouseService::getTransfers(20, $page);

                return response()->json([
                    'error' => false,
                    'data' => [
                        'stats' => $stats,
                        'transfers' => $transfers,
                    ],
                ]);
            }

            // Default: Danh sách kho
            $warehouses = MerWarehouseService::getWarehousesList();

            return response()->json([
                'error' => false,
                'data' => [
                    'stats' => $stats,
                    'warehouses' => $warehouses,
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
                'code' => 'nullable|string|max:50',
                'phone' => 'nullable|string|max:50',
                'email' => 'nullable|string|max:100',
                'manager_name' => 'nullable|string|max:100',
                'address' => 'nullable|string|max:255',
                'city' => 'nullable|string|max:100',
                'state' => 'nullable|string|max:100',
                'country' => 'nullable|string|max:50',
                'type' => 'nullable|string|max:50',
                'is_default' => 'nullable|boolean',
                'status' => 'nullable|string|max:20',
                'notes' => 'nullable|string',
            ]);

            $res = MerWarehouseService::saveWarehouse($validated);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.warehouse_created_success'),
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
                'code' => 'nullable|string|max:50',
                'phone' => 'nullable|string|max:50',
                'email' => 'nullable|string|max:100',
                'manager_name' => 'nullable|string|max:100',
                'address' => 'nullable|string|max:255',
                'city' => 'nullable|string|max:100',
                'state' => 'nullable|string|max:100',
                'country' => 'nullable|string|max:50',
                'type' => 'nullable|string|max:50',
                'is_default' => 'nullable|boolean',
                'status' => 'nullable|string|max:20',
                'notes' => 'nullable|string',
            ]);

            $res = MerWarehouseService::saveWarehouse($validated, $id);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.warehouse_updated_success'),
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
            MerWarehouseService::deleteWarehouse($id);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.warehouse_deleted_success'),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function updateInventory(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'warehouse_id' => 'required|integer',
                'product_id' => 'required|integer',
                'quantity' => 'nullable|integer|min:0',
                'min_stock' => 'nullable|integer|min:0',
                'shelf_location' => 'nullable|string|max:100',
            ]);

            MerWarehouseService::updateInventoryItem(
                (int) $validated['warehouse_id'],
                (int) $validated['product_id'],
                $validated
            );

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.warehouse_stock_updated_success'),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function transfer(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'from_warehouse_id' => 'required|integer',
                'to_warehouse_id' => 'required|integer',
                'items' => 'required|array|min:1',
                'notes' => 'nullable|string',
            ]);

            $res = MerWarehouseService::createTransfer($validated);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.warehouse_transfer_created_success'),
                'data' => $res,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function updateTransferStatus(Request $request, int $id): JsonResponse
    {
        try {
            $status = (string) $request->input('status');
            MerWarehouseService::updateTransferStatus($id, $status);

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.warehouse_transfer_updated_success'),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
