<?php

namespace Botble\Mer\Services;

use Botble\Ecommerce\Models\Product;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerWarehouseService
{
    /**
     * Tự động khởi tạo cấu trúc bảng Đa kho nếu chưa tồn tại
     */
    public static function ensureTables(): void
    {
        if (! Schema::hasTable('mer_warehouses')) {
            Schema::create('mer_warehouses', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 191);
                $table->string('code', 50)->unique();
                $table->string('phone', 50)->nullable();
                $table->string('email', 100)->nullable();
                $table->string('manager_name', 100)->nullable();
                $table->string('address', 255)->nullable();
                $table->string('city', 100)->nullable();
                $table->string('state', 100)->nullable();
                $table->string('country', 50)->default('VN');
                $table->string('type', 50)->default('standard');
                $table->boolean('is_default')->default(false);
                $table->string('status', 20)->default('active');
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('mer_warehouse_inventory')) {
            Schema::create('mer_warehouse_inventory', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('warehouse_id');
                $table->unsignedBigInteger('product_id');
                $table->integer('quantity')->default(0);
                $table->integer('reserved_quantity')->default(0);
                $table->integer('min_stock')->default(0);
                $table->integer('max_stock')->nullable();
                $table->string('shelf_location', 100)->nullable();
                $table->timestamps();

                $table->unique(['warehouse_id', 'product_id'], 'uq_mer_wh_inv_warehouse_product');
                $table->index('warehouse_id', 'idx_mer_wh_inv_warehouse');
                $table->index('product_id', 'idx_mer_wh_inv_product');
            });
        }

        if (! Schema::hasTable('mer_warehouse_transfers')) {
            Schema::create('mer_warehouse_transfers', function (Blueprint $table): void {
                $table->id();
                $table->string('code', 60)->unique();
                $table->unsignedBigInteger('from_warehouse_id');
                $table->unsignedBigInteger('to_warehouse_id');
                $table->string('status', 30)->default('draft');
                $table->integer('total_items')->default(0);
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamp('shipped_at')->nullable();
                $table->timestamp('received_at')->nullable();
                $table->timestamps();

                $table->index('from_warehouse_id', 'idx_mer_wh_trf_from');
                $table->index('to_warehouse_id', 'idx_mer_wh_trf_to');
                $table->index('status', 'idx_mer_wh_trf_status');
            });
        }

        if (! Schema::hasTable('mer_warehouse_transfer_items')) {
            Schema::create('mer_warehouse_transfer_items', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('transfer_id');
                $table->unsignedBigInteger('product_id');
                $table->integer('quantity')->default(1);
                $table->integer('received_quantity')->default(0);
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->index('transfer_id', 'idx_mer_wh_trf_item_transfer');
                $table->index('product_id', 'idx_mer_wh_trf_item_product');
            });
        }

        // Tự động seed kho mẫu nếu rỗng
        if (DB::table('mer_warehouses')->count() === 0) {
            $now = now();
            $defaultId = DB::table('mer_warehouses')->insertGetId([
                'name' => 'Kho Tổng Trung Tâm (TP.HCM)',
                'code' => 'WH-HCM-01',
                'phone' => '0901234567',
                'email' => 'kho-hcm@mer.local',
                'manager_name' => 'Nguyễn Văn An',
                'address' => 'KCN Tân Bình, Tây Thạnh',
                'city' => 'Hồ Chí Minh',
                'state' => 'Tân Phú',
                'country' => 'VN',
                'type' => 'standard',
                'is_default' => 1,
                'status' => 'active',
                'notes' => 'Kho phân phối chính cho toàn bộ khu vực miền Nam & kênh Online.',
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('mer_warehouses')->insert([
                [
                    'name' => 'Kho Phân Phối Miền Bắc (Hà Nội)',
                    'code' => 'WH-HN-02',
                    'phone' => '0912345678',
                    'email' => 'kho-hn@mer.local',
                    'manager_name' => 'Trần Thị Bích',
                    'address' => 'Cụm Công Nghiệp Từ Liêm',
                    'city' => 'Hà Nội',
                    'state' => 'Bắc Từ Liêm',
                    'country' => 'VN',
                    'type' => 'fulfillment',
                    'is_default' => 0,
                    'status' => 'active',
                    'notes' => 'Kho fulfillment đáp ứng giao hỏa tốc nội thành Hà Nội & các tỉnh lân cận.',
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'name' => 'Kho Trung Chuyển Miền Trung (Đà Nẵng)',
                    'code' => 'WH-DN-03',
                    'phone' => '0923456789',
                    'email' => 'kho-danang@mer.local',
                    'manager_name' => 'Lê Hoàng Long',
                    'address' => 'KCN Hòa Khánh, Liên Chiểu',
                    'city' => 'Đà Nẵng',
                    'state' => 'Liên Chiểu',
                    'country' => 'VN',
                    'type' => 'transit',
                    'is_default' => 0,
                    'status' => 'active',
                    'notes' => 'Kho luân chuyển hàng hóa miền Trung và điều phối hoàn hàng.',
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);

            // Seed tồn kho ban đầu từ ec_products vào kho chính
            if (Schema::hasTable('ec_products')) {
                $products = DB::table('ec_products')
                    ->where('is_variation', 0)
                    ->select('id', 'quantity')
                    ->limit(100)
                    ->get();

                $invRows = [];
                foreach ($products as $p) {
                    $invRows[] = [
                        'warehouse_id' => $defaultId,
                        'product_id' => $p->id,
                        'quantity' => max((int) $p->quantity, 10),
                        'reserved_quantity' => 0,
                        'min_stock' => 5,
                        'max_stock' => 500,
                        'shelf_location' => 'KHE-' . rand(1, 10) . '-' . rand(1, 5),
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }

                if (! empty($invRows)) {
                    DB::table('mer_warehouse_inventory')->insertOrIgnore($invRows);
                }
            }
        }
    }

    /**
     * Lấy danh sách toàn bộ các kho
     */
    public static function getWarehousesList(): array
    {
        self::ensureTables();

        $warehouses = DB::table('mer_warehouses')
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get();

        // Đếm tổng số SKU tồn và tổng lượng hàng theo từng kho
        $stats = DB::table('mer_warehouse_inventory')
            ->select('warehouse_id', DB::raw('COUNT(product_id) as total_skus'), DB::raw('SUM(quantity) as total_qty'))
            ->groupBy('warehouse_id')
            ->get()
            ->keyBy('warehouse_id');

        return $warehouses->map(function ($wh) use ($stats) {
            $st = $stats->get($wh->id);
            return [
                'id' => (int) $wh->id,
                'name' => (string) $wh->name,
                'code' => (string) $wh->code,
                'phone' => (string) ($wh->phone ?? ''),
                'email' => (string) ($wh->email ?? ''),
                'manager_name' => (string) ($wh->manager_name ?? ''),
                'address' => (string) ($wh->address ?? ''),
                'city' => (string) ($wh->city ?? ''),
                'state' => (string) ($wh->state ?? ''),
                'country' => (string) ($wh->country ?? 'VN'),
                'type' => (string) $wh->type,
                'is_default' => (bool) $wh->is_default,
                'status' => (string) $wh->status,
                'notes' => (string) ($wh->notes ?? ''),
                'total_skus' => (int) ($st->total_skus ?? 0),
                'total_qty' => (int) ($st->total_qty ?? 0),
                'created_at' => (string) $wh->created_at,
            ];
        })->toArray();
    }

    /**
     * Tạo mới hoặc cập nhật kho
     */
    public static function saveWarehouse(array $data, ?int $id = null): array
    {
        self::ensureTables();

        $code = strtoupper(trim((string) ($data['code'] ?? '')));
        if (empty($code)) {
            $code = 'WH-' . strtoupper(Str::random(5));
        }

        $isDefault = ! empty($data['is_default']);

        // Nếu đặt làm mặc định thì bỏ mặc định của các kho khác
        if ($isDefault) {
            DB::table('mer_warehouses')->update(['is_default' => 0]);
        }

        $payload = [
            'name' => trim((string) ($data['name'] ?? 'Kho Mới')),
            'code' => $code,
            'phone' => trim((string) ($data['phone'] ?? '')),
            'email' => trim((string) ($data['email'] ?? '')),
            'manager_name' => trim((string) ($data['manager_name'] ?? '')),
            'address' => trim((string) ($data['address'] ?? '')),
            'city' => trim((string) ($data['city'] ?? '')),
            'state' => trim((string) ($data['state'] ?? '')),
            'country' => trim((string) ($data['country'] ?? 'VN')),
            'type' => trim((string) ($data['type'] ?? 'standard')),
            'is_default' => $isDefault ? 1 : 0,
            'status' => trim((string) ($data['status'] ?? 'active')),
            'notes' => trim((string) ($data['notes'] ?? '')),
            'updated_at' => now(),
        ];

        if ($id && $id > 0) {
            DB::table('mer_warehouses')->where('id', $id)->update($payload);
            $warehouseId = $id;
        } else {
            $payload['created_at'] = now();
            $warehouseId = DB::table('mer_warehouses')->insertGetId($payload);
        }

        return ['id' => $warehouseId, 'code' => $code];
    }

    /**
     * Xóa kho
     */
    public static function deleteWarehouse(int $id): bool
    {
        self::ensureTables();

        $wh = DB::table('mer_warehouses')->where('id', $id)->first();
        if (! $wh) {
            return false;
        }

        if ($wh->is_default) {
            throw new \Exception(trans('plugins/mer::mer.cannot_delete_default_warehouse'));
        }

        // Xóa tồn kho và điều chuyển liên quan
        DB::table('mer_warehouse_inventory')->where('warehouse_id', $id)->delete();
        DB::table('mer_warehouses')->where('id', $id)->delete();

        return true;
    }

    /**
     * Lấy danh sách tồn kho theo từng kho
     */
    public static function getInventory(int $warehouseId, ?string $keyword = null, int $perPage = 20, int $page = 1): array
    {
        self::ensureTables();

        $query = DB::table('mer_warehouse_inventory as inv')
            ->join('ec_products as p', 'inv.product_id', '=', 'p.id')
            ->where('inv.warehouse_id', $warehouseId)
            ->where('p.is_variation', 0)
            ->select([
                'inv.id',
                'inv.warehouse_id',
                'inv.product_id',
                'inv.quantity',
                'inv.reserved_quantity',
                'inv.min_stock',
                'inv.max_stock',
                'inv.shelf_location',
                'p.name as product_name',
                'p.sku as product_sku',
                'p.image as product_image',
                'p.price as product_price',
            ]);

        if (! empty($keyword)) {
            $k = '%' . trim($keyword) . '%';
            $query->where(function ($q) use ($k) {
                $q->where('p.name', 'like', $k)
                    ->orWhere('p.sku', 'like', $k)
                    ->orWhere('inv.shelf_location', 'like', $k);
            });
        }

        $total = $query->count();
        $offset = max(0, ($page - 1) * $perPage);
        $items = $query->orderBy('inv.quantity', 'asc')->offset($offset)->limit($perPage)->get();

        return [
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
            'items' => $items->map(function ($it) {
                $avail = max(0, (int) $it->quantity - (int) $it->reserved_quantity);
                $isLowStock = (int) $it->quantity <= (int) $it->min_stock;
                return [
                    'id' => (int) $it->id,
                    'warehouse_id' => (int) $it->warehouse_id,
                    'product_id' => (int) $it->product_id,
                    'product_name' => (string) $it->product_name,
                    'product_sku' => (string) ($it->product_sku ?? 'N/A'),
                    'product_image' => $it->product_image,
                    'product_price' => (float) ($it->product_price ?? 0),
                    'quantity' => (int) $it->quantity,
                    'reserved_quantity' => (int) $it->reserved_quantity,
                    'available_quantity' => $avail,
                    'min_stock' => (int) $it->min_stock,
                    'max_stock' => $it->max_stock !== null ? (int) $it->max_stock : null,
                    'shelf_location' => (string) ($it->shelf_location ?? ''),
                    'is_low_stock' => $isLowStock,
                ];
            })->toArray(),
        ];
    }

    /**
     * Cập nhật số lượng tồn hoặc vị trí kệ của sản phẩm trong kho
     */
    public static function updateInventoryItem(int $warehouseId, int $productId, array $data): bool
    {
        self::ensureTables();

        $update = [];
        if (isset($data['quantity'])) {
            $update['quantity'] = max(0, (int) $data['quantity']);
        }
        if (isset($data['min_stock'])) {
            $update['min_stock'] = max(0, (int) $data['min_stock']);
        }
        if (isset($data['shelf_location'])) {
            $update['shelf_location'] = trim((string) $data['shelf_location']);
        }
        $update['updated_at'] = now();

        $exists = DB::table('mer_warehouse_inventory')
            ->where('warehouse_id', $warehouseId)
            ->where('product_id', $productId)
            ->exists();

        if ($exists) {
            DB::table('mer_warehouse_inventory')
                ->where('warehouse_id', $warehouseId)
                ->where('product_id', $productId)
                ->update($update);
        } else {
            $update['warehouse_id'] = $warehouseId;
            $update['product_id'] = $productId;
            $update['reserved_quantity'] = 0;
            $update['created_at'] = now();
            DB::table('mer_warehouse_inventory')->insert($update);
        }

        // Đồng bộ tổng tồn kho sang ec_products
        $totalStock = (int) DB::table('mer_warehouse_inventory')
            ->where('product_id', $productId)
            ->sum('quantity');

        DB::table('ec_products')->where('id', $productId)->update([
            'quantity' => $totalStock,
            'with_storehouse_management' => 1,
            'stock_status' => $totalStock > 0 ? 'in_stock' : 'out_of_stock',
        ]);

        return true;
    }

    /**
     * Lấy danh sách phiếu điều chuyển kho
     */
    public static function getTransfers(int $perPage = 20, int $page = 1): array
    {
        self::ensureTables();

        $query = DB::table('mer_warehouse_transfers as t')
            ->join('mer_warehouses as w1', 't.from_warehouse_id', '=', 'w1.id')
            ->join('mer_warehouses as w2', 't.to_warehouse_id', '=', 'w2.id')
            ->select([
                't.id',
                't.code',
                't.from_warehouse_id',
                't.to_warehouse_id',
                'w1.name as from_warehouse_name',
                'w2.name as to_warehouse_name',
                't.status',
                't.total_items',
                't.notes',
                't.shipped_at',
                't.received_at',
                't.created_at',
            ]);

        $total = $query->count();
        $offset = max(0, ($page - 1) * $perPage);
        $items = $query->orderByDesc('t.id')->offset($offset)->limit($perPage)->get();

        return [
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
            'items' => $items->map(function ($it) {
                return [
                    'id' => (int) $it->id,
                    'code' => (string) $it->code,
                    'from_warehouse_id' => (int) $it->from_warehouse_id,
                    'from_warehouse_name' => (string) $it->from_warehouse_name,
                    'to_warehouse_id' => (int) $it->to_warehouse_id,
                    'to_warehouse_name' => (string) $it->to_warehouse_name,
                    'status' => (string) $it->status,
                    'total_items' => (int) $it->total_items,
                    'notes' => (string) ($it->notes ?? ''),
                    'shipped_at' => $it->shipped_at,
                    'received_at' => $it->received_at,
                    'created_at' => (string) $it->created_at,
                ];
            })->toArray(),
        ];
    }

    /**
     * Tạo phiếu điều chuyển kho
     */
    public static function createTransfer(array $data): array
    {
        self::ensureTables();

        $fromId = (int) ($data['from_warehouse_id'] ?? 0);
        $toId = (int) ($data['to_warehouse_id'] ?? 0);
        $items = (array) ($data['items'] ?? []);

        if ($fromId <= 0 || $toId <= 0 || $fromId === $toId) {
            throw new \Exception(trans('plugins/mer::mer.warehouse_transfer_same_warehouse_error'));
        }

        if (empty($items)) {
            throw new \Exception(trans('plugins/mer::mer.warehouse_transfer_no_products_error'));
        }

        $code = 'TRF-' . date('Ymd') . '-' . strtoupper(Str::random(4));
        $now = now();
        $totalQuantity = 0;

        foreach ($items as $it) {
            $totalQuantity += max(1, (int) ($it['quantity'] ?? 1));
        }

        $transferId = DB::table('mer_warehouse_transfers')->insertGetId([
            'code' => $code,
            'from_warehouse_id' => $fromId,
            'to_warehouse_id' => $toId,
            'status' => 'draft',
            'total_items' => $totalQuantity,
            'notes' => trim((string) ($data['notes'] ?? '')),
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach ($items as $it) {
            $pId = (int) ($it['product_id'] ?? 0);
            $qty = max(1, (int) ($it['quantity'] ?? 1));
            if ($pId > 0) {
                DB::table('mer_warehouse_transfer_items')->insert([
                    'transfer_id' => $transferId,
                    'product_id' => $pId,
                    'quantity' => $qty,
                    'received_quantity' => 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        return ['id' => $transferId, 'code' => $code];
    }

    /**
     * Cập nhật trạng thái phiếu điều chuyển (vd: draft -> in_transit -> completed)
     */
    public static function updateTransferStatus(int $transferId, string $status): bool
    {
        self::ensureTables();

        $transfer = DB::table('mer_warehouse_transfers')->where('id', $transferId)->first();
        if (! $transfer) {
            return false;
        }

        $now = now();
        $update = ['status' => $status, 'updated_at' => $now];

        if ($status === 'in_transit' && ! $transfer->shipped_at) {
            $update['shipped_at'] = $now;
            // Trừ tồn kho từ kho xuất
            $items = DB::table('mer_warehouse_transfer_items')->where('transfer_id', $transferId)->get();
            foreach ($items as $it) {
                DB::table('mer_warehouse_inventory')
                    ->where('warehouse_id', $transfer->from_warehouse_id)
                    ->where('product_id', $it->product_id)
                    ->decrement('quantity', $it->quantity);
            }
        }

        if ($status === 'completed' && ! $transfer->received_at) {
            $update['received_at'] = $now;
            // Cộng tồn kho vào kho nhận
            $items = DB::table('mer_warehouse_transfer_items')->where('transfer_id', $transferId)->get();
            foreach ($items as $it) {
                DB::table('mer_warehouse_transfer_items')
                    ->where('id', $it->id)
                    ->update(['received_quantity' => $it->quantity]);

                $exists = DB::table('mer_warehouse_inventory')
                    ->where('warehouse_id', $transfer->to_warehouse_id)
                    ->where('product_id', $it->product_id)
                    ->exists();

                if ($exists) {
                    DB::table('mer_warehouse_inventory')
                        ->where('warehouse_id', $transfer->to_warehouse_id)
                        ->where('product_id', $it->product_id)
                        ->increment('quantity', $it->quantity);
                } else {
                    DB::table('mer_warehouse_inventory')->insert([
                        'warehouse_id' => $transfer->to_warehouse_id,
                        'product_id' => $it->product_id,
                        'quantity' => $it->quantity,
                        'reserved_quantity' => 0,
                        'min_stock' => 5,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            }
        }

        DB::table('mer_warehouse_transfers')->where('id', $transferId)->update($update);
        return true;
    }

    /**
     * Thống kê tổng quan Đa kho
     */
    public static function getSummaryStats(): array
    {
        self::ensureTables();

        $totalWarehouses = DB::table('mer_warehouses')->count();
        $activeWarehouses = DB::table('mer_warehouses')->where('status', 'active')->count();
        $totalItemsInStock = (int) DB::table('mer_warehouse_inventory')->sum('quantity');
        $lowStockCount = DB::table('mer_warehouse_inventory')
            ->whereRaw('quantity <= min_stock AND quantity > 0')
            ->count();
        $outOfStockCount = DB::table('mer_warehouse_inventory')
            ->where('quantity', '<=', 0)
            ->count();
        $pendingTransfers = DB::table('mer_warehouse_transfers')
            ->whereIn('status', ['draft', 'in_transit'])
            ->count();

        return [
            'totalWarehouses' => $totalWarehouses,
            'activeWarehouses' => $activeWarehouses,
            'totalItemsInStock' => $totalItemsInStock,
            'lowStockCount' => $lowStockCount,
            'outOfStockCount' => $outOfStockCount,
            'pendingTransfers' => $pendingTransfers,
        ];
    }
}
