<?php

namespace Botble\Mer\Services;

class MerDataService
{
    protected static ?array $brandRules = null;

    protected static ?array $categoryHierarchyRules = null;

    protected static ?array $seoTemplates = null;

    protected static ?array $categoriesData = null;

    protected static ?array $defaultEndpoints = null;

    /**
     * Lấy cây danh mục sản phẩm chuẩn SEO từ categories.json
     */
    public static function getCategoriesData(): array
    {
        if (self::$categoriesData === null) {
            $path = __DIR__ . '/../../resources/data/categories.json';
            if (file_exists($path)) {
                self::$categoriesData = json_decode((string) file_get_contents($path), true) ?: [];
            } else {
                self::$categoriesData = [];
            }
        }

        return self::$categoriesData;
    }

    /**
     * Lấy danh sách RESTful API endpoints mặc định từ default_endpoints.json
     */
    public static function getDefaultEndpoints(): array
    {
        if (self::$defaultEndpoints === null) {
            $path = __DIR__ . '/../../resources/data/default_endpoints.json';
            if (file_exists($path)) {
                self::$defaultEndpoints = json_decode((string) file_get_contents($path), true) ?: [];
            } else {
                self::$defaultEndpoints = [];
            }
        }

        return self::$defaultEndpoints;
    }

    /**
     * Lấy quy tắc nhận diện thương hiệu từ brands.json
     */
    public static function getBrandRules(): array
    {
        if (self::$brandRules === null) {
            $path = __DIR__ . '/../../resources/data/brands.json';
            if (file_exists($path)) {
                self::$brandRules = json_decode((string) file_get_contents($path), true) ?: [];
            } else {
                self::$brandRules = [];
            }
        }

        return self::$brandRules;
    }

    /**
     * Lấy quy tắc phân cấp danh mục Cha - Con từ category_hierarchy.json
     */
    public static function getCategoryHierarchyRules(): array
    {
        if (self::$categoryHierarchyRules === null) {
            $path = __DIR__ . '/../../resources/data/category_hierarchy.json';
            if (file_exists($path)) {
                self::$categoryHierarchyRules = json_decode((string) file_get_contents($path), true) ?: [];
            } else {
                self::$categoryHierarchyRules = [];
            }
        }

        return self::$categoryHierarchyRules;
    }

    /**
     * Lấy cấu hình và mẫu SEO từ seo_templates.json
     */
    public static function getSeoTemplates(): array
    {
        if (self::$seoTemplates === null) {
            $path = __DIR__ . '/../../resources/data/seo_templates.json';
            if (file_exists($path)) {
                self::$seoTemplates = json_decode((string) file_get_contents($path), true) ?: [];
            } else {
                self::$seoTemplates = [];
            }
        }

        return self::$seoTemplates;
    }

    /**
     * Sinh SEO Title cho Sản phẩm
     */
    public static function getProductSeoTitle(string $name): string
    {
        $template = self::getSeoTemplates()['product']['seo_title'] ?? ':name Chính Hãng, Giá Tốt Nhất | Linh Kiện Anh Mập';

        return str_replace(':name', $name, __($template));
    }

    /**
     * Sinh SEO Description cho Sản phẩm
     */
    public static function getProductSeoDescription(string $name): string
    {
        $template = self::getSeoTemplates()['product']['seo_description'] ?? 'Mua :name chính hãng, giá cạnh tranh, bảo hành uy tín 1 đổi 1, giao nhanh toàn quốc tại Linh Kiện Anh Mập. Hotline tư vấn 24/7!';

        return str_replace(':name', $name, __($template));
    }

    /**
     * Sinh SEO Keywords cho Sản phẩm
     */
    public static function getProductSeoKeywords(string $name, string $slug): string
    {
        $template = self::getSeoTemplates()['product']['seo_keywords'] ?? ':name, :slug, linh kien anh map, chinh hang, gia tot';

        return str_replace([':name', ':slug'], [$name, $slug], __($template));
    }

    /**
     * Sinh SEO Title cho Danh mục
     */
    public static function getCategorySeoTitle(string $name): string
    {
        $template = self::getSeoTemplates()['category']['seo_title'] ?? ':name Chính Hãng Giá Tốt Nhất | Linh Kiện Anh Mập';

        return str_replace(':name', $name, __($template));
    }

    /**
     * Sinh SEO Description cho Danh mục
     */
    public static function getCategorySeoDescription(string $name): string
    {
        $template = self::getSeoTemplates()['category']['seo_description'] ?? 'Chuyên cung cấp :name chính hãng chất lượng cao, giá tốt nhất, bảo hành uy tín 1 đổi 1 tại Linh Kiện Anh Mập. Giao nhanh toàn quốc!';

        return str_replace(':name', $name, __($template));
    }

    /**
     * Sinh SEO Keywords cho Danh mục
     */
    public static function getCategorySeoKeywords(string $name, string $slug): string
    {
        $template = self::getSeoTemplates()['category']['seo_keywords'] ?? ':name, :slug, linh kien anh map, chinh hang, gia tot';

        return str_replace([':name', ':slug'], [$name, $slug], __($template));
    }

    /**
     * Lấy đường dẫn ảnh mặc định
     */
    public static function getDefaultImage(): string
    {
        return self::getSeoTemplates()['default_image'] ?? 'logo/1788964562710-1923114524306587197-8023644459655897812-889c1f933c05e341654574f8661c54aa.jpg';
    }

    /**
     * Lấy danh sách từ loại bỏ (stopwords)
     */
    public static function getStopwords(): array
    {
        return self::getSeoTemplates()['stopwords'] ?? ['cho', 'cac', 'các', 'va', 'và', 'cua', 'của', 'loai', 'loại', 'mot', 'một', 'tai', 'tại', 'o', 'ở'];
    }

    /**
     * Lấy cấu hình phân loại bộ sưu tập
     */
    public static function getCollectionConfig(): array
    {
        return self::getSeoTemplates()['collections'] ?? [
            'network_keywords' => ['mạng', 'wifi', 'camera', 'an ninh', 'router', 'switch', 'access point', 'poe', 'unifi', 'draytek', 'mikrotik'],
            'network_collection' => 'Thiết Bị Mạng & Wifi Bán Chạy',
            'default_collection' => 'Linh Kiện Bán Chạy',
        ];
    }
}
