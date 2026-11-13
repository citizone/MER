<?php

namespace Botble\Mer\Console\Commands;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Base\Facades\MetaBox;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Console\Command;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrganizeProductCategoriesCommand extends Command
{
    protected $signature = 'mer:organize-categories {--force : Cưỡng chế cập nhật toàn bộ}';

    protected $description = 'Quét toàn bộ danh mục sản phẩm hiện có, phân cấp Cha - Con hợp lý, cập nhật SEO Title, SEO Description, Index và gán ảnh mặc định nếu thiếu';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_organize_categories');
        parent::__construct();
    }

    public const DEFAULT_IMAGE = 'logo/1788964562710-1923114524306587197-8023644459655897812-889c1f933c05e341654574f8661c54aa.jpg';

    public function handle(): int
    {
        $this->info('🚀 Bắt đầu quét & sắp xếp lại toàn bộ danh mục sản phẩm...');

        // 1. Khởi tạo/đảm bảo các nhóm danh mục GỐC (Root Categories) chuẩn
        $rootCategoriesConfig = [
            'Thiết Bị Mạng & Wifi' => [
                'slug' => 'thiet-bi-mang-wifi',
                'icon' => 'ti ti-wifi',
                'order' => 1,
            ],
            'Linh Kiện Máy Tính' => [
                'slug' => 'linh-kien-may-tinh',
                'icon' => 'ti ti-cpu',
                'order' => 2,
            ],
            'Màn Hình Máy Tính' => [
                'slug' => 'man-hinh-may-tinh',
                'icon' => 'ti ti-device-desktop',
                'order' => 3,
            ],
            'Laptop' => [
                'slug' => 'laptop',
                'icon' => 'ti ti-device-laptop',
                'order' => 4,
            ],
            'Máy Tính Để Bàn' => [
                'slug' => 'may-tinh-de-ban',
                'icon' => 'ti ti-server',
                'order' => 5,
            ],
            'Thiết Bị An Ninh' => [
                'slug' => 'thiet-bi-an-ninh',
                'icon' => 'ti ti-camera',
                'order' => 6,
            ],
            'Gaming Gear & Phụ Kiện' => [
                'slug' => 'gaming-gear-phu-kien',
                'icon' => 'ti ti-headset',
                'order' => 7,
            ],
        ];

        $rootMap = [];
        foreach ($rootCategoriesConfig as $name => $conf) {
            $cat = ProductCategory::query()
                ->where('name', $name)
                ->orWhere(fn ($q) => $q->where('slug', $conf['slug']))
                ->first();

            if (! $cat) {
                $cat = new ProductCategory;
                $cat->name = $name;
                $cat->slug = $conf['slug'];
                $cat->parent_id = 0;
                $cat->order = $conf['order'];
                $cat->icon = $conf['icon'];
                $cat->is_featured = true;
                $cat->status = BaseStatusEnum::PUBLISHED;
                $cat->image = self::DEFAULT_IMAGE;
                $cat->save();
            } else {
                $cat->parent_id = 0;
                $cat->order = $conf['order'];
                $cat->is_featured = true;
                if (empty($cat->image)) {
                    $cat->image = self::DEFAULT_IMAGE;
                }
                $cat->save();
            }

            $this->updateCategorySeoAndSlug($cat);
            $rootMap[$name] = $cat->id;
        }

        // 1.5 Gộp các danh mục GỐC cũ/trùng nghĩa vào nhóm chuẩn, xóa danh mục rác
        $this->mergeLegacyRoots($rootMap);

        // 1.6 Nhóm GỐC đặc thù giữ nguyên cấp Cha (không ép vào 7 nhóm chuẩn)
        $extraRootNames = [
            'APPLE - MacBook & iMac',
            'Phần Mềm',
            'Bàn, Ghế Gaming',
            'Thiết Bị Văn Phòng, Máy In',
        ];

        // 2. Bảng từ khóa nhận diện danh mục Con thuộc về Danh mục Cha nào
        $parentRules = [
            'Thiết Bị Mạng & Wifi' => [
                'router', 'cân bằng tải', 'load balancing', 'draytek', 'mikrotik', 'vigor', 'hex', 'gateway',
                'switch', 'poe', 'chia mạng', 'tl-sg', 'cbs', 'hub',
                'access point', 'wifi chuyên dụng', 'unifi', 'aruba', 'ruijie', 'reyee', 'ap ', 'mesh',
                'module quang', 'sfp', 'converter', 'quang điện',
                'cáp mạng', 'hạt mạng', 'rj45', 'patch cord', 'cat5', 'cat6',
                'nas', 'synology', 'qnap', 'diskstation',
                'firewall', 'fortigate', 'sophos', 'tường lửa',
                'phát wifi', '4g', '5g', 'xirrus', 'cambium', 'ubiquiti',
            ],
            'Linh Kiện Máy Tính' => [
                'mainboard', 'bo mạch chủ', 'main b', 'main h', 'main z', 'b450', 'b550', 'b650', 'b760', 'z690', 'z790', 'h610',
                'cpu', 'core i', 'ryzen', 'xeon', 'pentium', 'bộ vi xử lý', 'lga', 'am4', 'am5',
                'ram', 'ddr3', 'ddr4', 'ddr5', 'bộ nhớ trong', 'ecc', 'fury', 'vengeance',
                'vga', 'card màn hình', 'geforce', 'gtx', 'rtx', 'radeon', 'rx 5', 'rx 6', 'rx 7', 'graphics',
                'ssd', 'hdd', 'ổ cứng', 'nvme', 'm.2', 'sata', 'ổ lưu trữ', 'usb',
                'nguồn', 'psu', 'power supply', '80 plus', 'cooler master', 'corsair', 'xigmatek',
                'case', 'vỏ case', 'thùng máy',
                'tản nhiệt', 'cooler', 'fan led', 'tản nước', 'tản khí', 'aio',
            ],
            'Màn Hình Máy Tính' => [
                'màn hình', 'monitor', 'lcd', 'ips', 'oled', '144hz', '165hz', '240hz', '75hz', '24 inch', '27 inch', '32 inch',
            ],
            'Laptop' => [
                'laptop', 'notebook', 'macbook', 'thinkpad', 'inspiron', 'vostro', 'pavilion', 'tuf', 'legion',
            ],
            'Máy Tính Để Bàn' => [
                'máy trạm', 'workstation', 'precision', 'pc gaming', 'pc đồ họa', 'pc văn phòng', 'máy tính đồng bộ',
            ],
            'Thiết Bị An Ninh' => [
                'camera', 'dahua', 'hikvision', 'ezviz', 'imou', 'đầu ghi', 'nvr', 'dvr', 'an ninh',
            ],
            'Gaming Gear & Phụ Kiện' => [
                'bàn phím', 'keyboard', 'phím cơ', 'chuột', 'mouse', 'tai nghe', 'headphone', 'loa', 'speaker', 'gear', 'lót chuột', 'âm thanh',
            ],
        ];

        // 3. Quét tất cả danh mục hiện có trong CSDL
        $allCategories = ProductCategory::query()->get();
        $this->info("✓ Tìm thấy {$allCategories->count()} danh mục trong hệ thống. Đang xử lý sắp xếp...");

        $organizedCount = 0;
        $seoUpdatedCount = 0;
        $imageUpdatedCount = 0;

        foreach ($allCategories as $category) {
            // Bỏ qua chính danh mục Gốc (đã xử lý ở bước 1)
            if (in_array($category->id, array_values($rootMap))) {
                continue;
            }

            $nameLower = mb_strtolower($category->name, 'UTF-8');

            // Sắp xếp phân cấp Cha - Con:
            // Nếu danh mục đang lạc ở Root (parent_id == 0 hoặc null) nhưng KHÔNG PHẢI là danh mục Gốc
            // (trừ các nhóm GỐC đặc thù được bảo vệ)
            if ((empty($category->parent_id) || $category->parent_id == 0) && ! in_array($category->name, $extraRootNames, true)) {
                $matchedParentName = null;

                foreach ($parentRules as $parentName => $keywords) {
                    foreach ($keywords as $kw) {
                        if (str_contains($nameLower, $kw)) {
                            $matchedParentName = $parentName;
                            break 2;
                        }
                    }
                }

                // Nếu khớp với một nhóm cha, gán parent_id
                if ($matchedParentName && isset($rootMap[$matchedParentName])) {
                    $category->parent_id = $rootMap[$matchedParentName];
                    $organizedCount++;
                }
            }

            // Gán ảnh mặc định nếu chưa có ảnh
            if (empty($category->image)) {
                $category->image = self::DEFAULT_IMAGE;
                $imageUpdatedCount++;
            }

            // Đảm bảo trạng thái xuất bản
            $category->status = BaseStatusEnum::PUBLISHED;
            $category->saveQuietly();

            // Cập nhật SEO Title, SEO Description, Index và Slug
            $this->updateCategorySeoAndSlug($category);
            $seoUpdatedCount++;
        }

        // 4. Xóa cache
        try {
            Cache::flush();
            $this->info('✓ Đã làm sạch toàn bộ cache danh mục.');
        } catch (Throwable) {
        }

        $this->info('=================================================');
        $this->info('🎉 HOÀN TẤT:');
        $this->info("- Đã sắp xếp lại phân cấp Cha - Con: {$organizedCount} danh mục");
        $this->info("- Đã cập nhật ảnh mặc định: {$imageUpdatedCount} danh mục");
        $this->info("- Đã cập nhật SEO & Index: {$seoUpdatedCount} danh mục");
        $this->info('=================================================');

        return self::SUCCESS;
    }

    /**
     * Gộp các danh mục GỐC cũ/trùng nghĩa vào nhóm chuẩn và xóa danh mục rác.
     * Giúp command chạy định kỳ an toàn (idempotent).
     */
    protected function mergeLegacyRoots(array $rootMap): void
    {
        // Bảng gộp: id danh mục gốc cũ => id nhóm chuẩn đích
        $mergeMap = [
            387 => 474, // Thiết Bị Mạng -> Thiết Bị Mạng & Wifi
            201 => 499, // PC Gamming,văn phòng -> Máy Tính Để Bàn
            398 => 476, // Phụ kiện -> Gaming Gear & Phụ Kiện
            47 => 499, // MÁY CHỦ – SERVER -> Máy Tính Để Bàn
            48 => 499, // Máy Tính ALL-IN-ONE -> Máy Tính Để Bàn
            51 => 499, // MÁY TÍNH NHỎ – MINI PC -> Máy Tính Để Bàn
            368 => 476, // Thiết bị âm thanh -> Gaming Gear & Phụ Kiện
        ];

        foreach ($mergeMap as $legacyId => $targetId) {
            $legacy = ProductCategory::query()->find($legacyId);
            $target = ProductCategory::query()->find($targetId);

            if (! $legacy || ! $target || $legacyId === $targetId) {
                continue;
            }

            $alreadyMerged = (int) $legacy->parent_id === (int) $targetId;

            // Chuyển các danh mục CON của node cũ sang node đích
            ProductCategory::query()->where('parent_id', $legacyId)->update(['parent_id' => $targetId]);

            // Chuyển liên kết sản phẩm sang node đích (bảng pivot) và gán category_id chính
            $childIds = ProductCategory::query()
                ->where('parent_id', $targetId)
                ->pluck('id')
                ->push($targetId)
                ->all();

            $legacyProductIds = DB::table('ec_product_category_product')->where('category_id', $legacyId)->pluck('product_id');

            foreach ($legacyProductIds as $pid) {
                $exists = DB::table('ec_product_category_product')
                    ->where('product_id', $pid)
                    ->whereIn('category_id', $childIds)
                    ->exists();

                if (! $exists) {
                    DB::table('ec_product_category_product')->insert([
                        'product_id' => $pid,
                        'category_id' => $targetId,
                    ]);
                }
            }

            DB::table('ec_product_category_product')->where('category_id', $legacyId)->delete();

            // Hạ node cũ xuống làm CON của node đích để giữ URL cũ (redirect tự nhiên)
            $legacy->parent_id = $targetId;
            $legacy->status = BaseStatusEnum::PUBLISHED;
            $legacy->saveQuietly();

            if (! $alreadyMerged) {
                $this->line("  ↪ Đã gộp danh mục [{$legacyId}] {$legacy->name} vào [{$targetId}] {$target->name}");
            }
        }

        // Xóa danh mục rác: root trùng lặp / không còn sản phẩm & con
        $junkIds = [1, 470, 471, 473];
        foreach ($junkIds as $id) {
            $junk = ProductCategory::query()->find($id);

            if (! $junk) {
                continue;
            }

            $hasChildren = ProductCategory::query()->where('parent_id', $id)->exists();
            $hasProducts = DB::table('ec_product_category_product')->where('category_id', $id)->exists();

            if (! $hasChildren && ! $hasProducts) {
                $junk->delete();
                Slug::query()->where([
                    'reference_type' => ProductCategory::class,
                    'reference_id' => $id,
                ])->delete();
                MetaBox::deleteMetaData($junk, 'seo_meta');
                $this->line("  ↪ Đã xóa danh mục rác [{$id}] {$junk->name}");
            }
        }
    }

    /**
     * Cập nhật SEO metadata (SEO Title, SEO Description, Index) và Slug cho danh mục
     */
    protected function updateCategorySeoAndSlug(ProductCategory $category): void
    {
        $name = trim($category->name);

        // Chuẩn hóa Slug + chống trùng lặp
        $slug = $category->slug ?: Str::slug($name);
        $prefix = SlugHelper::getPrefix(ProductCategory::class) ?: 'product-categories';

        if (class_exists(Slug::class)) {
            try {
                $excluded = Slug::query()
                    ->where('prefix', $prefix)
                    ->where('key', $slug)
                    ->where(fn ($q) => $q->where('reference_id', '!=', $category->id)->orWhereNull('reference_id'))
                    ->pluck('reference_id');

                if ($excluded->isNotEmpty()) {
                    $baseSlug = $slug;
                    $i = 1;
                    do {
                        $slug = "{$baseSlug}-".$i++;
                    } while (Slug::query()->where('prefix', $prefix)->where('key', $slug)->where('reference_id', '!=', $category->id)->exists());
                }

                $slugRecord = Slug::query()->firstOrNew([
                    'reference_type' => ProductCategory::class,
                    'reference_id' => $category->id,
                ]);
                $slugRecord->key = $slug;
                $slugRecord->prefix = $prefix;
                $slugRecord->saveQuietly();
            } catch (Throwable) {
            }
        }

        if ($category->slug !== $slug) {
            $category->slug = $slug;
            $category->saveQuietly();
        }

        // Cập nhật SEO Meta qua MetaBox (key 'seo_meta' chuẩn của seo-helper:
        // frontend đọc getMetaData('seo_meta', true) -> seo_title / seo_description / index)
        if (class_exists(MetaBox::class)) {
            try {
                $seoTitle = "{$name} Chính Hãng, Giá Tốt | Linh Kiện Anh Mập";
                $seoDescription = "Mua {$name} chính hãng đa dạng mẫu mã, giá cạnh tranh nhất, bảo hành uy tín 1 đổi 1 tại hệ thống Linh Kiện Anh Mập. Giao hàng nhanh toàn quốc!";

                $existing = $category->getMetaData('seo_meta', true);
                $seoMeta = is_array($existing) ? $existing : [];

                Arr::set($seoMeta, 'seo_title', $seoTitle);
                Arr::set($seoMeta, 'seo_description', $seoDescription);
                Arr::set($seoMeta, 'seo_keywords', "{$name}, {$slug}, linh kien anh map, chinh hang, gia tot");
                Arr::set($seoMeta, 'index', 'index');

                MetaBox::saveMetaBoxData($category, 'seo_meta', $seoMeta);
            } catch (Throwable) {
            }
        }
    }
}
