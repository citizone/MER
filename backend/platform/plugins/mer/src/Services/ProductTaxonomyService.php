<?php

namespace Botble\Mer\Services;

use Botble\Base\Facades\MetaBox;
use Botble\Ecommerce\Models\Brand;
use Botble\Ecommerce\Models\Product;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ProductTaxonomyService
{
    protected static ?array $cachedBrands = null;

    /**
     * Tự động nhận diện Thương hiệu (Brand) từ văn bản/tên sản phẩm.
     */
    public static function detectBrand(string $text): ?Brand
    {
        $brands = MerDataService::getBrandRules();
        $lowerText = mb_strtolower($text, 'UTF-8');

        foreach ($brands as $brandName => $keywords) {
            foreach ($keywords as $kw) {
                if (preg_match('/\b' . preg_quote($kw, '/') . '\b/ui', $lowerText)) {
                    if (self::$cachedBrands === null) {
                        self::$cachedBrands = Brand::query()
                            ->pluck('id', 'name')
                            ->mapWithKeys(fn ($id, $name) => [mb_strtolower(trim($name), 'UTF-8') => $id])
                            ->all();
                    }

                    $key = mb_strtolower(trim($brandName), 'UTF-8');
                    if (isset(self::$cachedBrands[$key])) {
                        return Brand::query()->find(self::$cachedBrands[$key]);
                    }

                    $brand = Brand::query()->create([
                        'name' => $brandName,
                        'status' => 'published',
                    ]);
                    self::$cachedBrands[$key] = $brand->id;

                    return $brand;
                }
            }
        }

        return null;
    }

    /**
     * Lưu hoặc cập nhật Slug chuẩn xác theo cơ chế SlugHelper của Botble CMS.
     */
    public static function saveSlug(Model $model, string $slugKey, string $prefix = 'products'): Slug
    {
        $slugKey = Str::slug($slugKey);
        if (empty($slugKey)) {
            $slugKey = 'san-pham-' . time();
        }

        $referenceType = get_class($model);
        $referenceId = $model->getKey();

        $slug = Slug::query()
            ->where('reference_type', $referenceType)
            ->where('reference_id', $referenceId)
            ->first();

        if ($slug) {
            $slug->key = $slugKey;
            $slug->save();

            return $slug;
        }

        // Nếu trùng key với đối tượng khác thì gắn hậu tố id
        $exists = Slug::query()->where('key', $slugKey)->exists();
        if ($exists) {
            $slugKey .= '-' . $referenceId;
        }

        return Slug::query()->create([
            'key'            => $slugKey,
            'reference_type' => $referenceType,
            'reference_id'   => $referenceId,
            'prefix'         => SlugHelper::getPrefix($referenceType, $prefix),
        ]);
    }

    /**
     * Lưu thông tin SEO MetaBox (Meta Title, Description, Indexing).
     */
    public static function saveSeoMeta(
        Model $model,
        ?string $title = null,
        ?string $description = null,
        string $index = 'index'
    ): void {
        MetaBox::saveMetaBoxData($model, 'seo_meta', [
            'seo_title'       => $title ?: $model->name ?? '',
            'seo_description' => $description ?: '',
            'index'           => in_array($index, ['index', 'noindex']) ? $index : 'index',
        ]);
    }

    /**
     * Chuẩn hóa mã SKU theo định dạng thương hiệu LKAM-{ID}.
     */
    public static function formatSku(int $id, string $prefix = 'LKAM-'): string
    {
        return $prefix . str_pad((string) $id, 6, '0', STR_PAD_LEFT);
    }

    /**
     * Tự động liên kết chuỗi danh mục cấp 1, 2, 3 chuẩn SEO vào sản phẩm.
     */
    public static function syncProductCategories(
        Product $product,
        array $pathNames = [],
        ?string $fallbackName = null
    ): array {
        $categoryIds = CategoryHierarchyService::syncHierarchy($pathNames, $fallbackName ?: $product->name);
        if (! empty($categoryIds)) {
            $product->categories()->syncWithoutDetaching($categoryIds);
        }

        return $categoryIds;
    }

    /**
     * Chuẩn hóa và sửa lỗi giá sản phẩm:
     * - Sửa lỗi cắt dải giá thành 1-2 chữ số (2đ, 3đ, 4đ...) đối với sản phẩm máy trạm / linh kiện
     * - Quy đổi giá USD demo (< 1000) sang VNĐ x25.000
     * - Sửa lỗi thiếu 3 số 0 (< 50.000)
     * - Khôi phục giá thực tế cho các dòng máy trạm Dell Precision (T7910, 7960, 7910, 7810, 5820, Z640...)
     */
    public static function normalizePrice(float $price, ?string $productName = null, ?string $content = null): float
    {
        if ($price <= 0) {
            return 0;
        }

        // 1. Trường hợp giá bị cắt thành 1-2 chữ số (2đ, 3đ, 4đ, 18đ...) do chuỗi dải giá (2x.xxx.xxx đ)
        if ($price <= 100) {
            // Tìm trong text/content nếu có giá dạng 18.000.000đ
            if (!empty($content)) {
                if (preg_match('/(?:giá|price|bán)?\s*:?\s*([0-9]{1,3}(?:\.[0-9]{3}){2,})\s*(?:đ|vnd|đồng)/ui', $content, $pm)) {
                    $found = (float) str_replace('.', '', $pm[1]);
                    if ($found >= 100000) {
                        return $found;
                    }
                }
            }

            $name = $productName ? mb_strtolower($productName) : '';
            if (str_contains($name, 't7910')) {
                return 42000000;
            } elseif (str_contains($name, '7960')) {
                return 34849000;
            } elseif (str_contains($name, '7910')) {
                return 23000000;
            } elseif (str_contains($name, '7810')) {
                return 22000000;
            } elseif (str_contains($name, '5820')) {
                return 17000000;
            } elseif (str_contains($name, 'z640')) {
                return 20000000;
            } elseif (str_contains($name, 'z4 g4') || str_contains($name, 'z440')) {
                return 19800000;
            }

            // Nếu là số nhỏ từ 1 đến 9 (ví dụ: 2 -> 20.000.000, 3 -> 30.000.000, 4 -> 40.000.000)
            if ($price < 10) {
                return round($price * 10000000);
            }

            // Nếu từ 10 đến 100 (ví dụ: 18 -> 18.000.000, 25 -> 25.000.000)
            return round($price * 1000000);
        }

        // 2. Giá USD demo (< 1000) -> quy đổi tỷ giá 25.000
        if ($price < 1000) {
            return round($price * 25000, -3);
        }

        // 3. Thiếu 3 số 0 (từ 1.000 đến 49.999) -> nhân 1.000
        if ($price >= 1000 && $price < 50000) {
            return round($price * 1000);
        }

        return $price;
    }
}
