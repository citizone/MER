<?php

namespace Botble\Mer\Services;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Base\Facades\MetaBox;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Support\Str;

class CategoryHierarchyService
{
    /**
     * Đồng bộ hoặc tạo mới chuỗi danh mục Cha - Con (Parent - Child)
     * Trả về danh sách ID của tất cả các cấp danh mục liên quan.
     *
     * @param array $pathNames Mảng tên các cấp theo thứ tự từ Cha đến Con: ['Thiết Bị Mạng', 'Switch', 'Switch PoE']
     * @param string|null $productName Tên sản phẩm dùng để nhận diện fallback nếu mảng rỗng
     * @return array Danh sách ID danh mục [parentId, childId, ...]
     */
    public static function syncHierarchy(array $pathNames = [], ?string $productName = null): array
    {
        $cleanNames = [];
        foreach ($pathNames as $name) {
            $name = trim(strip_tags((string) $name));
            if (empty($name) || in_array(mb_strtolower($name), ['trang chủ', 'home', 'san-pham', 'sản phẩm', 'danh mục', 'category'])) {
                continue;
            }
            $cleanNames[] = $name;
        }

        // Nếu không có danh mục từ breadcrumbs, dùng bộ quy tắc nhận diện Cha - Con thông minh
        if (empty($cleanNames) && ! empty($productName)) {
            $cleanNames = self::detectHierarchyFromProductName($productName);
        }

        if (empty($cleanNames)) {
            $cleanNames = ['Linh Kiện Máy Tính', 'Linh Kiện Khác'];
        }

        $categoryIds = [];
        $parentId = 0;

        foreach ($cleanNames as $index => $catName) {
            $category = self::findOrCreateCategory($catName, $parentId, $index === 0);
            if ($category) {
                $categoryIds[] = $category->id;
                $parentId = (int) $category->id;
            }
        }

        return array_values(array_unique($categoryIds));
    }

    /**
     * Tìm hoặc tạo danh mục, đảm bảo parent_id chuẩn xác
     */
    public static function findOrCreateCategory(string $name, int $parentId, bool $isRoot = false): ?ProductCategory
    {
        $name = trim($name);
        if (empty($name)) {
            return null;
        }

        $slug = Str::slug($name);
        if (empty($slug)) {
            $slug = 'danh-muc-' . time();
        }

        // 1. Tìm theo slug
        $category = ProductCategory::query()->where('slug', $slug)->first();

        // 2. Tìm qua bảng slugs của Botble
        if (! $category && class_exists(Slug::class)) {
            $slugRecord = Slug::query()
                ->where('key', $slug)
                ->where('reference_type', ProductCategory::class)
                ->first();
            if ($slugRecord && $slugRecord->reference_id) {
                $category = ProductCategory::query()->find($slugRecord->reference_id);
            }
        }

        // 3. Tìm theo tên
        if (! $category) {
            $category = ProductCategory::query()
                ->whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($name))])
                ->first();
        }

        if ($category) {
            // Đã tồn tại: Nếu chưa có parent_id hoặc parent_id đang sai cấp thì cập nhật
            if ($category->parent_id != $parentId && $category->id != $parentId) {
                // Nếu danh mục hiện tại là con và parentId > 0, cập nhật parent_id
                if ($parentId > 0) {
                    $category->parent_id = $parentId;
                    $category->saveQuietly();
                }
            }
            return $category;
        }

        // 4. Nếu chưa tồn tại: Tạo mới danh mục với parent_id chỉ định
        $category = new ProductCategory();
        $category->name = $name;
        $category->parent_id = $parentId;
        $category->slug = $slug;
        $category->status = BaseStatusEnum::PUBLISHED;
        $category->is_featured = $isRoot;
        $category->description = "Chuyên cung cấp {$name} chính hãng chất lượng cao, giá tốt tại hệ thống Linh Kiện Anh Mập.";

        $logo = function_exists('theme_option') ? theme_option('logo') : null;
        $category->image = $logo ?: 'logo/1788964562710-1923114524306587197-8023644459655897812-889c1f933c05e341654574f8661c54aa.jpg';

        $category->save();

        // Lưu SEO Meta chuẩn Botble
        if (class_exists(MetaBox::class)) {
            try {
                MetaBox::saveMetaBoxData($category, 'seo_meta', [
                    'seo_title' => "{$name} chính hãng giá tốt nhất | Linh Kiện Anh Mập",
                    'seo_description' => "Mua {$name} chính hãng, giá cạnh tranh nhất, bảo hành uy tín tại hệ thống Linh Kiện Anh Mập.",
                    'seo_keywords' => "{$name}, {$slug}, linh kien anh map, chinh hang, gia tot",
                ]);
            } catch (\Throwable $e) {}
        }

        // Tạo slug trong bảng slugs
        if (class_exists(SlugHelper::class)) {
            try {
                SlugHelper::createSlug($category, $name);
            } catch (\Throwable $e) {}
        }

        return $category;
    }

    /**
     * Nhận diện cấu trúc Cha - Con thông minh theo từ khóa sản phẩm
     */
    public static function detectHierarchyFromProductName(string $productName): array
    {
        $nameLower = mb_strtolower($productName, 'UTF-8');
        $rules = MerDataService::getCategoryHierarchyRules();

        foreach ($rules as $rule) {
            foreach ($rule['keywords'] as $kw) {
                if (str_contains($nameLower, mb_strtolower($kw, 'UTF-8'))) {
                    return $rule['path'];
                }
            }
        }

        return ['Linh Kiện Máy Tính', 'Linh Kiện Khác'];
    }
}
