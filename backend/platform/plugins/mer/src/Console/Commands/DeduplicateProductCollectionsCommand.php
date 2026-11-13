<?php

namespace Botble\Mer\Console\Commands;

use Botble\Base\Facades\BaseHelper;
use Botble\Ecommerce\Models\ProductCollection;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class DeduplicateProductCollectionsCommand extends Command
{
    protected $signature = 'mer:deduplicate-collections {--dry-run : Chỉ hiển thị các bộ sưu tập trùng lặp mà không thực hiện xóa}';

    protected $description = 'Quét và hợp nhất các Bộ sưu tập sản phẩm (Product Collections) trùng lặp về duy nhất 1 bản ghi chuẩn';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_deduplicate_collections');
        parent::__construct();
    }

    public function handle(): int
    {
        $this->info('🔍 Bắt đầu quét các Bộ sưu tập sản phẩm (Product Collections) trùng lặp...');

        $dryRun = (bool) $this->option('dry-run');
        if ($dryRun) {
            $this->warn('⚠️ Chế độ Dry-run: Không thực hiện thay đổi vào CSDL.');
        }

        $allCollections = ProductCollection::all();

        if ($allCollections->isEmpty()) {
            $this->info('✓ Không có bộ sưu tập nào trong hệ thống.');
            return self::SUCCESS;
        }

        $this->line("📦 Tìm thấy tổng cộng {$allCollections->count()} bộ sưu tập.");

        // Nhóm các collection theo baseSlug và tên chuẩn hóa
        $grouped = [];

        foreach ($allCollections as $col) {
            $rawName = (string) $col->name;
            $decodedName = trim(html_entity_decode(strip_tags($rawName), ENT_QUOTES, 'UTF-8'));
            $cleanName = mb_strtolower($decodedName, 'UTF-8');

            $rawSlug = (string) $col->slug;
            // Bỏ hậu tố số tự tăng do Botble tự sinh (ví dụ: thiet-bi-mang-wifi-ban-chay-38 -> thiet-bi-mang-wifi-ban-chay)
            $baseSlug = preg_replace('/-\d+$/', '', $rawSlug);
            $slugFromName = Str::slug($decodedName);

            // Group key ưu tiên baseSlug nếu có hoặc slug sinh từ tên
            $groupKey = $baseSlug ?: $slugFromName ?: $cleanName;

            $grouped[$groupKey][] = [
                'model' => $col,
                'raw_name' => $rawName,
                'decoded_name' => $decodedName,
                'raw_slug' => $rawSlug,
                'base_slug' => $baseSlug ?: $slugFromName,
                'has_numeric_suffix' => (bool) preg_match('/-\d+$/', $rawSlug),
            ];
        }

        $totalGroups = 0;
        $totalMerged = 0;
        $totalDeleted = 0;
        $totalProductsMigrated = 0;

        foreach ($grouped as $groupKey => $items) {
            if (count($items) <= 1) {
                continue;
            }

            $totalGroups++;
            $this->warn("\n------------------------------------------------------------");
            $this->warn("⚠️ Phát hiện nhóm trùng lặp [{$groupKey}]: " . count($items) . " bản ghi");

            // Chọn bản ghi Master (Ưu tiên: không có hậu tố số, ID nhỏ nhất / tạo sớm nhất)
            usort($items, function ($a, $b) {
                if ($a['has_numeric_suffix'] !== $b['has_numeric_suffix']) {
                    return $a['has_numeric_suffix'] ? 1 : -1;
                }
                return $a['model']->id <=> $b['model']->id;
            });

            $master = $items[0]['model'];
            $targetBaseSlug = $items[0]['base_slug'] ?: Str::slug($items[0]['decoded_name']);
            $targetCleanName = $items[0]['decoded_name'];

            $this->info("🌟 Bản ghi Master được chọn: ID {$master->id} | Tên: \"{$master->name}\" | Slug: \"{$master->slug}\"");

            $duplicateItems = array_slice($items, 1);
            $duplicateIds = array_map(fn ($item) => $item['model']->id, $duplicateItems);

            $this->line("🗑️ Các bản ghi trùng lặp cần dọn dẹp: ID " . implode(', ', $duplicateIds));

            if ($dryRun) {
                $totalDeleted += count($duplicateIds);
                continue;
            }

            // 1. Gom tất cả Product IDs từ các bản ghi trùng lặp
            $productIdsFromDuplicates = DB::table('ec_product_collection_products')
                ->whereIn('product_collection_id', $duplicateIds)
                ->pluck('product_id')
                ->unique()
                ->toArray();

            // Lấy các sản phẩm đã có sẵn ở Master
            $existingMasterProductIds = DB::table('ec_product_collection_products')
                ->where('product_collection_id', $master->id)
                ->pluck('product_id')
                ->toArray();

            $productsToAttach = array_diff($productIdsFromDuplicates, $existingMasterProductIds);

            if (!empty($productsToAttach)) {
                $insertData = [];
                foreach ($productsToAttach as $prodId) {
                    $insertData[] = [
                        'product_collection_id' => $master->id,
                        'product_id' => $prodId,
                    ];
                }
                DB::table('ec_product_collection_products')->insert($insertData);
                $this->info("✓ Đã chuyển " . count($productsToAttach) . " sản phẩm sang bộ sưu tập Master (ID: {$master->id}).");
                $totalProductsMigrated += count($productsToAttach);
            }

            // 2. Chuyển liên kết Giảm giá (Discounts) nếu có
            if (Schema::hasTable('ec_discount_customers')) {
                DB::table('ec_discount_customers')
                    ->whereIn('customer_id', $duplicateIds)
                    ->update(['customer_id' => $master->id]);
            }

            // 3. Xóa liên kết sản phẩm của các bản ghi trùng
            DB::table('ec_product_collection_products')
                ->whereIn('product_collection_id', $duplicateIds)
                ->delete();

            // 4. Xóa các bản ghi Slug trong bảng slugs nếu có
            if (Schema::hasTable('slugs')) {
                DB::table('slugs')
                    ->where('reference_type', ProductCollection::class)
                    ->whereIn('reference_id', $duplicateIds)
                    ->delete();
            }

            // 5. Xóa các bản ghi Bộ sưu tập trùng lặp
            $deletedCount = ProductCollection::whereIn('id', $duplicateIds)->delete();
            $totalDeleted += $deletedCount;
            $totalMerged += count($duplicateIds);

            // 6. Cập nhật bản ghi Master về tên sạch và slug chuẩn (không hậu tố số)
            DB::table('ec_product_collections')
                ->where('id', $master->id)
                ->update([
                    'name' => $targetCleanName,
                    'slug' => $targetBaseSlug,
                    'status' => 'published',
                ]);

            if (Schema::hasTable('slugs')) {
                DB::table('slugs')
                    ->where('reference_type', ProductCollection::class)
                    ->where('reference_id', $master->id)
                    ->update(['key' => $targetBaseSlug]);
            }

            $this->info("✓ Đã chuẩn hóa Master ID {$master->id}: Name=\"{$targetCleanName}\", Slug=\"{$targetBaseSlug}\"");
        }

        // Dọn dẹp các liên kết mồ côi trong ec_product_collection_products
        if (!$dryRun) {
            $validCollectionIds = DB::table('ec_product_collections')->pluck('id')->toArray();
            $orphanCount = DB::table('ec_product_collection_products')
                ->whereNotIn('product_collection_id', $validCollectionIds)
                ->delete();

            if ($orphanCount > 0) {
                $this->info("✓ Đã dọn dẹp {$orphanCount} liên kết sản phẩm mồ côi.");
            }
        }

        $this->newLine();
        $this->info('============================================================');
        $this->info("🎉 HOÀN THÀNH DỌN DẸP BỘ SƯU TẬP TRÙNG LẶP:");
        $this->info(" - Số nhóm bị trùng lặp: {$totalGroups}");
        $this->info(" - Tổng số bộ sưu tập trùng lặp đã xóa: {$totalDeleted}");
        $this->info(" - Tổng số sản phẩm đã hợp nhất về bộ sưu tập chính: {$totalProductsMigrated}");
        $this->info('============================================================');

        return self::SUCCESS;
    }
}
