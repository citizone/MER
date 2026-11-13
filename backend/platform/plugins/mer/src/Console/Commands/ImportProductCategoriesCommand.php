<?php

namespace Botble\Mer\Console\Commands;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Base\Facades\MetaBox;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Botble\Mer\Services\MerDataService;

class ImportProductCategoriesCommand extends Command
{
    protected $signature = 'mer:import-categories {--dump-db : Xuất danh sách danh mục trong database}';

    protected $description = 'Rà soát, tối ưu SEO toàn bộ danh mục CSDL và nhập cây danh mục chuẩn SEO cho linhkienanhmap.shop';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_import_categories');
        parent::__construct();
    }

    public function handle(): int
    {
        $this->info('🚀 Bắt đầu quá trình quét, tối ưu SEO và đồng bộ danh mục sản phẩm...');

        // 1. Quét tất cả category hiện có trong CSDL, tự động tối ưu hóa SEO và chuẩn hóa Slug
        $this->line('🔍 Bước 1: Rà soát tất cả danh mục hiện có trong database và tối ưu SEO...');
        $preOptimizedCount = $this->optimizeSeoForExistingCategories();
        if ($preOptimizedCount > 0) {
            $this->info("✓ Đã tối ưu hóa SEO cho {$preOptimizedCount} danh mục hiện có trong database.");
        } else {
            $this->info('✓ Các danh mục hiện có trong database đều đã có dữ liệu SEO.');
        }

        // 2. Dọn dẹp và gộp các bản ghi danh mục bị trùng lặp
        $this->line('🧹 Bước 2: Kiểm tra và loại bỏ các bản ghi danh mục bị trùng lặp...');
        $cleanedDuplicates = $this->cleanExistingDuplicates();
        if ($cleanedDuplicates > 0) {
            $this->info("✓ Đã dọn dẹp & gộp {$cleanedDuplicates} bản ghi danh mục bị trùng lặp.");
        } else {
            $this->info('✓ Không phát hiện bản ghi trùng lặp.');
        }

        // 3. Nhập và cập nhật toàn bộ cây danh mục chuẩn SEO
        $this->line('📥 Bước 3: Đồng bộ và nhập toàn bộ cây danh mục chuẩn SEO...');
        $data = $this->getCategoriesData();
        $importedCount = 0;
        $createdCount = 0;
        $skippedCount = 0;

        DB::beginTransaction();
        try {
            foreach ($data as $order => $rootItem) {
                $importedCount += $this->importTree($rootItem, 0, $order + 1, 1, $createdCount, $skippedCount);
            }

            // Đảm bảo các danh mục con linh kiện cũ ở cấp 0 được chuyển đúng vào Linh kiện máy tính
            $linhKienParent = ProductCategory::query()->where('slug', 'linh-kien-may-tinh')->first();
            if ($linhKienParent) {
                ProductCategory::query()
                    ->where('parent_id', 0)
                    ->whereIn('slug', [
                        'cpu-bo-vi-mach-xu-ly',
                        'mainboard-bo-mach-chu',
                        'case-thung-may',
                        'psu-nguon-may-tinh',
                        'tan-nhiet-pc',
                        'vga-card-man-hinh',
                        'bo-nho-ram',
                    ])
                    ->update(['parent_id' => $linhKienParent->id]);
            }

            // 4. Quét hậu kiểm: bảo đảm 100% danh mục trong database đều có SEO Title, SEO Description, Slug chuẩn
            $postOptimizedCount = $this->optimizeSeoForExistingCategories();

            DB::commit();
            $this->info("✓ Hoàn thành: {$importedCount} danh mục chuẩn SEO ({$createdCount} tạo mới, {$skippedCount} đã có sẵn/giữ nguyên).");
            if ($postOptimizedCount > 0) {
                $this->info("✓ Đã rà soát & cập nhật SEO cho thêm {$postOptimizedCount} danh mục phụ.");
            }
        } catch (\Throwable $e) {
            DB::rollBack();
            $this->error('! Lỗi trong quá trình nhập danh mục: ' . $e->getMessage());
            return self::FAILURE;
        }

        // Xóa cache hệ thống & dropdown
        $this->line('Dọn dẹp bộ nhớ đệm danh mục...');
        try {
            Cache::flush();
            Cache::forget('mer_header_categories_dropdown_vi');
            Cache::forget('mer_header_categories_dropdown_en');
            $this->info('✓ Cache hệ thống đã được làm sạch.');
        } catch (\Throwable $e) {
            $this->warn('! Không thể flush cache: ' . $e->getMessage());
        }

        $this->newLine();
        $this->info('================================================================');
        $this->info('🎉 HOÀN TẤT NHẬP DANH MỤC SẢN PHẨM!');
        $this->info('Vào https://linhkienanhmap.shop/admin/ecommerce/product-categories để kiểm tra.');
        $this->info('================================================================');

        return self::SUCCESS;
    }

    protected function importTree(array $item, int $parentId, int $order, int $depth, int &$createdCount, int &$skippedCount): int
    {
        $count = 1;
        [$category, $isNew] = $this->saveCategory($item, $parentId, $order);
        if ($isNew) {
            $createdCount++;
        } else {
            $skippedCount++;
        }

        $indent = str_repeat('   ', $depth - 1);
        $tag = $depth === 1 ? '[Cha]' : ($depth === 2 ? '[Con]' : '[Cháu]');
        $statusLabel = $isNew ? '<info>[Tạo mới]</info>' : '<comment>[Đã có - Giữ nguyên]</comment>';
        $this->line("{$indent} ↳ {$tag} {$statusLabel} {$category->name} (Slug: {$item['slug']})");

        if (! empty($item['children'])) {
            foreach ($item['children'] as $childOrder => $childItem) {
                $count += $this->importTree($childItem, $category->id, $childOrder + 1, $depth + 1, $createdCount, $skippedCount);
            }
        }

        return $count;
    }

    protected function saveCategory(array $item, int $parentId, int $order): array
    {
        // Xử lý chuyển đổi slug cũ ssd-hdd-o-cung-luu-tru sang ssd-hdd-usb nếu có
        if ($item['slug'] === 'ssd-hdd-usb') {
            $existingOld = ProductCategory::query()->where('slug', 'ssd-hdd-o-cung-luu-tru')->first();
            $existingNew = ProductCategory::query()->where('slug', 'ssd-hdd-usb')->first();
            if ($existingOld && $existingNew && $existingOld->id !== $existingNew->id) {
                $this->mergeDuplicateRecord($existingNew, $existingOld);
            } elseif ($existingOld) {
                $existingOld->slug = 'ssd-hdd-usb';
                $existingOld->name = $item['name'];
                $existingOld->save();
            }
        }

        // Tìm danh mục đã tồn tại theo các tiêu chí chặt chẽ:
        $category = null;

        // 1. Tìm theo slug trong bảng ec_product_categories
        if (! empty($item['slug'])) {
            $category = ProductCategory::query()
                ->where('slug', $item['slug'])
                ->first();
        }

        // 2. Tìm qua bảng slugs của Botble
        if (! $category && ! empty($item['slug'])) {
            $slugRecord = Slug::query()
                ->where('key', $item['slug'])
                ->where('reference_type', ProductCategory::class)
                ->first();

            if ($slugRecord && $slugRecord->reference_id) {
                $category = ProductCategory::query()->find($slugRecord->reference_id);
            }
        }

        // 3. Tìm theo tên + parent_id (chuẩn hóa khoảng trắng & không phân biệt hoa thường)
        if (! $category) {
            $category = ProductCategory::query()
                ->where('parent_id', $parentId)
                ->where(function ($q) use ($item) {
                    $q->where('name', $item['name'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($item['name']))]);
                })
                ->first();
        }

        // 4. Nếu là danh mục gốc (parent_id = 0), tìm theo tên ở cấp root
        if (! $category && $parentId === 0) {
            $category = ProductCategory::query()
                ->where(function ($q) use ($item) {
                    $q->where('name', $item['name'])
                        ->orWhereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($item['name']))]);
                })
                ->where(function ($q) {
                    $q->where('parent_id', 0)->orWhereNull('parent_id');
                })
                ->first();
        }

        $isNew = false;

        if (! $category) {
            // Không tồn tại: Tạo mới
            $category = new ProductCategory();
            $category->name = $item['name'];
            $category->parent_id = $parentId;
            $category->slug = $item['slug'];
            $category->order = $order;
            $category->status = BaseStatusEnum::PUBLISHED;
            $category->is_featured = ($parentId === 0);
            if (! empty($item['icon'])) {
                $category->icon = $item['icon'];
            }
            if (! empty($item['image'])) {
                $category->image = $item['image'];
            } else {
                $category->image = theme_option('logo') ?: 'logo/1788964562710-1923114524306587197-8023644459655897812-889c1f933c05e341654574f8661c54aa.jpg';
            }
            $category->save();
            $isNew = true;
        } else {
            // ĐÃ TỒN TẠI: Gộp và xóa bất kỳ bản ghi trùng lặp nào khác đang tồn tại
            $this->mergeDuplicatesForCategory($category, $item, $parentId);

            // Cập nhật thuộc tính nếu có thay đổi, giữ nguyên ID để không bị nhân bản
            $needsSave = false;
            if ($category->parent_id != $parentId) {
                $category->parent_id = $parentId;
                $needsSave = true;
            }
            if ($category->slug !== $item['slug']) {
                $category->slug = $item['slug'];
                $needsSave = true;
            }
            if ($category->name !== $item['name']) {
                $category->name = $item['name'];
                $needsSave = true;
            }
            if ($category->order != $order) {
                $category->order = $order;
                $needsSave = true;
            }
            if (isset($item['icon']) && $category->icon !== $item['icon']) {
                $category->icon = $item['icon'];
                $needsSave = true;
            }
            if (empty($category->image)) {
                $category->image = $item['image'] ?? (theme_option('logo') ?: 'logo/1788964562710-1923114524306587197-8023644459655897812-889c1f933c05e341654574f8661c54aa.jpg');
                $needsSave = true;
            }
            if ($category->status != BaseStatusEnum::PUBLISHED) {
                $category->status = BaseStatusEnum::PUBLISHED;
                $needsSave = true;
            }

            if ($needsSave) {
                $category->save();
            }
        }

        // Nếu là danh mục gốc không có menu con, bảo đảm không có danh mục con rác bám vào
        if ($parentId === 0 && empty($item['children'])) {
            $oldChildren = ProductCategory::query()->where('parent_id', $category->id)->get();
            foreach ($oldChildren as $child) {
                if (Schema::hasTable('ec_product_category_product')) {
                    DB::table('ec_product_category_product')
                        ->where('category_id', $child->id)
                        ->update(['category_id' => $category->id]);
                }
                $child->delete();
            }
        }

        // Đồng bộ bảng slugs (1 slug duy nhất cho reference_id này)
        $slugPrefix = SlugHelper::getPrefix(ProductCategory::class);
        $slug = Slug::query()->firstOrNew([
            'reference_type' => ProductCategory::class,
            'reference_id' => $category->id,
        ]);
        if ($slug->key !== $item['slug'] || $slug->prefix !== ($slugPrefix ?: 'product-categories')) {
            $slug->key = $item['slug'];
            $slug->prefix = $slugPrefix ?: 'product-categories';
            $slug->saveQuietly();
        }

        // Cập nhật MetaBox SEO
        MetaBox::saveMetaBoxData($category, 'seo_meta', [
            'seo_title' => $item['seo_title'] ?? $item['name'],
            'seo_description' => $item['seo_description'] ?? '',
            'index' => 'index',
        ]);

        return [$category, $isNew];
    }

    protected function optimizeSeoForExistingCategories(): int
    {
        $categories = ProductCategory::query()->get();
        $updatedCount = 0;

        foreach ($categories as $category) {
            $meta = MetaBox::getMetaData($category, 'seo_meta', true);
            $hasSeoTitle = ! empty($meta['seo_title'] ?? null);
            $hasSeoDescription = ! empty($meta['seo_description'] ?? null);
            $needsSlug = empty($category->slug);
            $needsSave = false;

            // 1. Tự động sinh Slug nếu thiếu
            if ($needsSlug) {
                $categorySlug = Str::slug($category->name);
                if (empty($categorySlug)) {
                    $categorySlug = 'category-' . $category->id;
                }
                $category->slug = $categorySlug;
                $needsSave = true;

                $slugPrefix = SlugHelper::getPrefix(ProductCategory::class);
                $slug = Slug::query()->firstOrNew([
                    'reference_type' => ProductCategory::class,
                    'reference_id' => $category->id,
                ]);
                $slug->key = $categorySlug;
                $slug->prefix = $slugPrefix ?: 'product-categories';
                $slug->saveQuietly();
            }

            // 2. Tự động tối ưu SEO nếu danh mục chưa có SEO Title hoặc Description
            if (! $hasSeoTitle || ! $hasSeoDescription) {
                $seoTitle = $meta['seo_title'] ?? "{$category->name} Chính Hãng, Giá Tốt | Linh Kiện Anh Mập";
                $seoDescription = $meta['seo_description'] ?? "Cung cấp {$category->name} chính hãng đa dạng mẫu mã, bảo hành uy tín, giá tốt nhất tại Linh Kiện Anh Mập!";

                MetaBox::saveMetaBoxData($category, 'seo_meta', [
                    'seo_title' => $seoTitle,
                    'seo_description' => $seoDescription,
                    'index' => 'index',
                ]);

                $updatedCount++;
            }

            // 3. Tự động gán ảnh đại diện Logo Anh Mập nếu danh mục chưa có ảnh
            if (empty($category->image)) {
                $category->image = theme_option('logo') ?: 'logo/1788964562710-1923114524306587197-8023644459655897812-889c1f933c05e341654574f8661c54aa.jpg';
                $needsSave = true;
            }

            if ($needsSave) {
                $category->save();
            }
        }

        return $updatedCount;
    }

    protected function cleanExistingDuplicates(): int
    {
        $removed = 0;

        // 1. Quét các category có cùng slug (loại trừ slug null hoặc rỗng)
        $duplicateSlugs = ProductCategory::query()
            ->whereNotNull('slug')
            ->where('slug', '!=', '')
            ->select('slug')
            ->groupBy('slug')
            ->havingRaw('COUNT(*) > 1')
            ->pluck('slug');

        foreach ($duplicateSlugs as $slug) {
            $items = ProductCategory::query()->where('slug', $slug)->orderBy('id')->get();
            if ($items->count() > 1) {
                $primary = $items->first();
                foreach ($items->slice(1) as $dup) {
                    $this->mergeDuplicateRecord($primary, $dup);
                    $removed++;
                }
            }
        }

        // 2. Quét các category có cùng (LOWER(TRIM(name)), parent_id)
        $duplicateNames = ProductCategory::query()
            ->selectRaw('LOWER(TRIM(name)) as trimmed_name, parent_id')
            ->groupBy('trimmed_name', 'parent_id')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        foreach ($duplicateNames as $dupItem) {
            $items = ProductCategory::query()
                ->where('parent_id', $dupItem->parent_id)
                ->whereRaw('LOWER(TRIM(name)) = ?', [$dupItem->trimmed_name])
                ->orderBy('id')
                ->get();

            if ($items->count() > 1) {
                $primary = $items->first();
                foreach ($items->slice(1) as $dup) {
                    $this->mergeDuplicateRecord($primary, $dup);
                    $removed++;
                }
            }
        }

        return $removed;
    }

    protected function mergeDuplicatesForCategory(ProductCategory $primaryCategory, array $item, int $parentId): void
    {
        $duplicates = ProductCategory::query()
            ->where('id', '!=', $primaryCategory->id)
            ->where(function ($q) use ($item, $parentId) {
                if (! empty($item['slug'])) {
                    $q->where('slug', $item['slug']);
                }
                $q->orWhere(function ($sub) use ($item, $parentId) {
                    $sub->where('parent_id', $parentId)
                        ->whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($item['name']))]);
                });
            })
            ->get();

        foreach ($duplicates as $duplicate) {
            $this->mergeDuplicateRecord($primaryCategory, $duplicate);
        }
    }

    protected function mergeDuplicateRecord(ProductCategory $primary, ProductCategory $duplicate): void
    {
        if ($primary->id === $duplicate->id) {
            return;
        }

        // Chuyển toàn bộ danh mục con sang danh mục chính
        ProductCategory::query()
            ->where('parent_id', $duplicate->id)
            ->update(['parent_id' => $primary->id]);

        // Chuyển toàn bộ liên kết sản phẩm sang danh mục chính (tránh lỗi duplicate key trong bảng pivot)
        if (Schema::hasTable('ec_product_category_product')) {
            $existingProductIds = DB::table('ec_product_category_product')
                ->where('category_id', $primary->id)
                ->pluck('product_id')
                ->all();

            if (! empty($existingProductIds)) {
                DB::table('ec_product_category_product')
                    ->where('category_id', $duplicate->id)
                    ->whereIn('product_id', $existingProductIds)
                    ->delete();
            }

            DB::table('ec_product_category_product')
                ->where('category_id', $duplicate->id)
                ->update(['category_id' => $primary->id]);
        }

        // Xóa bản dịch nếu có
        if (Schema::hasTable('ec_product_categories_translations')) {
            DB::table('ec_product_categories_translations')
                ->where('ec_product_categories_id', $duplicate->id)
                ->delete();
        }

        // Xóa MetaBox & Slugs của bản ghi trùng
        DB::table('meta_boxes')
            ->where('reference_type', ProductCategory::class)
            ->where('reference_id', $duplicate->id)
            ->delete();

        Slug::query()
            ->where('reference_type', ProductCategory::class)
            ->where('reference_id', $duplicate->id)
            ->delete();

        // Xóa bản ghi danh mục trùng lặp
        $duplicate->delete();
    }

    protected function getCategoriesData(): array
    {
        return MerDataService::getCategoriesData();
    }
}

