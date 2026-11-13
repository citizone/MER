<?php

namespace Botble\Mer\Console\Commands;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Base\Facades\MetaBox;
use Botble\Ecommerce\Models\Brand;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Ecommerce\Models\ProductCollection;
use Botble\Ecommerce\Models\ProductTag;
use Botble\Mer\Services\CategoryHierarchyService;
use Botble\Mer\Services\MerDataService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Throwable;

class ComprehensiveOrganizeCommand extends Command
{
    protected $signature = 'mer:comprehensive-organize {--force : Cưỡng chế cập nhật toàn bộ} {--limit=0 : Giới hạn số lượng SP}';

    protected $description = 'Chuẩn hóa thông minh toàn diện Sản phẩm & Danh mục: Đọc toàn bộ CSDL, phân cấp Cha-Con, đảm bảo mọi danh mục đều có SP, Brand, Tags, SEO Meta & SP liên quan';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_comprehensive_organize');
        parent::__construct();
    }

    protected array $collectionCache = [];

    public function handle(): int
    {
        @set_time_limit(0);
        @ini_set('memory_limit', '-1');

        $force = (bool) $this->option('force');
        $limit = (int) $this->option('limit');

        $this->info('🚀 Bắt đầu Chuẩn hóa THÔNG MINH TOÀN DIỆN Sản phẩm & Danh mục...');

        // 1. Đọc và phân tích toàn bộ Danh mục thực tế trong CSDL
        $allCategories = ProductCategory::all();
        $this->info("✓ Đã tải {$allCategories->count()} danh mục thực tế từ hệ thống.");

        // Chuẩn bị từ khóa thông minh cho từng danh mục
        $categoryKeywords = [];
        foreach ($allCategories as $cat) {
            $name = trim((string) $cat->name);
            $cleanName = mb_strtolower(preg_replace('/[^\p{L}\p{N}\s]/u', ' ', $name), 'UTF-8');
            $words = array_filter(explode(' ', $cleanName), fn ($w) => mb_strlen($w) >= 2 && ! in_array($w, ['va', 'và', 'cho', 'cac', 'các', 'tai', 'tại', 'o', 'ở']));
            $categoryKeywords[$cat->id] = [
                'name' => $name,
                'words' => array_values($words),
                'is_child' => (int) $cat->parent_id > 0,
                'parent_id' => (int) $cat->parent_id,
            ];
        }

        // 2. Cập nhật SEO Meta & Ảnh mặc định cho TOÀN BỘ Danh mục sản phẩm
        $catSeoUpdated = 0;
        $defaultImage = MerDataService::getDefaultImage();
        foreach ($allCategories as $cat) {
            $catUpdated = false;
            $catName = trim((string) $cat->name);
            $catSlug = $cat->slug ?: Str::slug($catName);

            if (empty($cat->image) || ! $this->imageFileExists((string) $cat->image)) {
                $cat->image = $defaultImage;
                $catUpdated = true;
            }

            $existingCatMeta = $cat->getMetaData('seo_meta', true);
            $catMeta = is_array($existingCatMeta) ? $existingCatMeta : [];

            if (empty($catMeta['seo_title']) || $force) {
                $catMeta['seo_title'] = MerDataService::getCategorySeoTitle($catName);
                $catMeta['seo_description'] = MerDataService::getCategorySeoDescription($catName);
                $catMeta['seo_keywords'] = MerDataService::getCategorySeoKeywords($catName, $catSlug);
                $catMeta['index'] = 'index';

                try {
                    MetaBox::saveMetaBoxData($cat, 'seo_meta', $catMeta);
                    $catSeoUpdated++;
                } catch (Throwable) {
                }
            }

            if ($catUpdated) {
                $cat->saveQuietly();
            }
        }
        $this->info("✓ Đã cập nhật SEO Meta & Index cho {$catSeoUpdated} danh mục.");

        // 3. Tải trước Brand, Tag, Collection và các bảng liên kết
        $brandMap = Brand::pluck('id', 'name')->mapWithKeys(fn ($id, $name) => [mb_strtolower(trim($name), 'UTF-8') => $id])->all();
        $tagMap = ProductTag::pluck('id', 'name')->mapWithKeys(fn ($id, $name) => [mb_strtolower(trim($name), 'UTF-8') => $id])->all();

        $productCategoryMap = DB::table('ec_product_category_product')
            ->get()
            ->groupBy('product_id')
            ->map(fn ($rows) => $rows->pluck('category_id')->all())
            ->all();

        $productCollectionMap = DB::table('ec_product_collection_products')
            ->get()
            ->groupBy('product_id')
            ->map(fn ($rows) => $rows->pluck('product_collection_id')->all())
            ->all();

        $productTagMap = DB::table('ec_product_tag_product')
            ->get()
            ->groupBy('product_id')
            ->map(fn ($rows) => $rows->pluck('tag_id')->all())
            ->all();

        $existingRelatedMap = DB::table('ec_product_related_relations')
            ->get()
            ->groupBy('from_product_id')
            ->map(fn ($rows) => $rows->pluck('to_product_id')->all())
            ->all();

        // 4. Lấy danh sách sản phẩm
        $query = Product::query()->where('is_variation', 0)->orderBy('id', 'asc');
        if ($limit > 0) {
            $query->limit($limit);
        }
        $products = $query->get();
        $totalProducts = $products->count();

        $this->info("📦 Bắt đầu chuẩn hóa {$totalProducts} sản phẩm...");

        $catFixed = $colFixed = $tagFixed = $brandFixed = $imgFixed = $seoFixed = 0;
        $categoryProductsIndex = [];
        $newRelatedRows = [];

        foreach ($products as $index => $product) {
            $name = trim((string) $product->name);
            $nameLower = mb_strtolower($name, 'UTF-8');

            // ── A. TÌM KIẾM DANH MỤC KHỚP TỐT NHẤT TỪ CSDL ──
            $matchedCategoryIds = [];

            // 1. Phân cấp từ CategoryHierarchyService
            $hierarchyIds = CategoryHierarchyService::syncHierarchy([], $name);
            foreach ($hierarchyIds as $hId) {
                $matchedCategoryIds[] = (int) $hId;
            }

            // 2. So khớp từ khóa với tất cả danh mục thực tế
            $bestMatchCatId = null;
            $bestMatchScore = 0;

            foreach ($categoryKeywords as $catId => $catInfo) {
                $score = 0;
                foreach ($catInfo['words'] as $w) {
                    if (str_contains($nameLower, $w)) {
                        $score += $catInfo['is_child'] ? 2 : 1; // Ưu tiên danh mục con
                    }
                }
                if ($score > $bestMatchScore) {
                    $bestMatchScore = $score;
                    $bestMatchCatId = $catId;
                }
            }

            if ($bestMatchCatId && $bestMatchScore >= 2) {
                $matchedCategoryIds[] = (int) $bestMatchCatId;
            }

            // Danh mục hiện có
            $existingCatIds = $productCategoryMap[$product->id] ?? [];
            $allTargetCatIds = array_unique(array_merge($matchedCategoryIds, $existingCatIds));

            // Đệ quy lấy toàn bộ Cha (Ancestors) của tất cả danh mục đã khớp
            $finalCatIds = [];
            foreach ($allTargetCatIds as $catId) {
                foreach ($this->getCategoryWithAncestors((int) $catId, $allCategories) as $aId) {
                    $finalCatIds[] = $aId;
                }
            }
            // Đảm bảo mỗi sản phẩm có ít nhất 2 danh mục trở lên (Cha + Con + Liên quan)
            if (count($finalCatIds) < 2) {
                if (count($finalCatIds) === 1) {
                    $singleCat = $allCategories->firstWhere('id', $finalCatIds[0]);
                    if ($singleCat && (int) $singleCat->parent_id > 0) {
                        $finalCatIds[] = (int) $singleCat->parent_id;
                    } else {
                        $childCat = $allCategories->firstWhere('parent_id', $finalCatIds[0]);
                        if ($childCat) {
                            $finalCatIds[] = (int) $childCat->id;
                        }
                    }
                }

                if (count($finalCatIds) < 2) {
                    $fallbackCatIds = CategoryHierarchyService::syncHierarchy([], $name);
                    foreach ($fallbackCatIds as $fbId) {
                        if (! in_array($fbId, $finalCatIds, true)) {
                            $finalCatIds[] = (int) $fbId;
                        }
                        if (count($finalCatIds) >= 2) {
                            break;
                        }
                    }
                }

                if (count($finalCatIds) < 2) {
                    foreach ($allCategories as $c) {
                        if (in_array($c->id, $finalCatIds, true)) {
                            continue;
                        }
                        $cWords = array_filter(
                            explode(' ', mb_strtolower(trim($c->name), 'UTF-8')),
                            fn ($w) => mb_strlen($w) >= 3
                        );
                        foreach ($cWords as $cw) {
                            if (str_contains($nameLower, $cw)) {
                                $finalCatIds[] = (int) $c->id;
                                break;
                            }
                        }
                        if (count($finalCatIds) >= 2) {
                            break;
                        }
                    }
                }

                if (count($finalCatIds) < 2) {
                    $defaultParent = $allCategories->first(fn ($c) => $c->parent_id == 0) ?: $allCategories->first();
                    if ($defaultParent && ! in_array($defaultParent->id, $finalCatIds, true)) {
                        $finalCatIds[] = (int) $defaultParent->id;
                    }
                }
            }
            $finalCatIds = array_values(array_unique($finalCatIds));

            if (! empty($finalCatIds)) {
                $diff1 = array_diff($finalCatIds, $existingCatIds);
                $diff2 = array_diff($existingCatIds, $finalCatIds);
                if ($diff1 || $diff2) {
                    $product->categories()->sync($finalCatIds);
                    $productCategoryMap[$product->id] = $finalCatIds;
                    $catFixed++;
                }
            }

            // Index sản phẩm theo danh mục để tính SP liên quan
            foreach ($finalCatIds as $cId) {
                $categoryProductsIndex[$cId][] = $product->id;
            }

            // ── B. GÁN BỘ SƯU TẬP (PRODUCT COLLECTION) ──
            $collectionConfig = MerDataService::getCollectionConfig();
            $isNetworkOrWifi = false;
            foreach ($finalCatIds as $cId) {
                $cat = $allCategories->firstWhere('id', $cId);
                if ($cat) {
                    $catNameLower = mb_strtolower($cat->name, 'UTF-8');
                    foreach ($collectionConfig['network_keywords'] as $nkw) {
                        if (str_contains($catNameLower, $nkw)) {
                            $isNetworkOrWifi = true;
                            break 2;
                        }
                    }
                }
            }

            if (! $isNetworkOrWifi) {
                foreach ($collectionConfig['network_keywords'] as $nkw) {
                    if (str_contains($nameLower, $nkw)) {
                        $isNetworkOrWifi = true;
                        break;
                    }
                }
            }

            $mainColName = $isNetworkOrWifi ? $collectionConfig['network_collection'] : $collectionConfig['default_collection'];
            $mainCollection = $this->findOrCreateSafeCollection($mainColName);

            $collectionIds = [];
            if ($mainCollection) {
                $collectionIds[] = $mainCollection->id;
            }

            $deepestCat = null;
            if (! empty($finalCatIds)) {
                $deepestCatId = end($finalCatIds);
                $deepestCat = $allCategories->firstWhere('id', $deepestCatId);
                if ($deepestCat && $deepestCat->parent_id > 0) {
                    $catCol = $this->findOrCreateSafeCollection('Bộ sưu tập ' . $deepestCat->name);
                    if ($catCol) {
                        $collectionIds[] = $catCol->id;
                    }
                }
            }

            $currentColIds = $productCollectionMap[$product->id] ?? [];
            $uniqueColIds = array_values(array_unique($collectionIds));
            if (array_diff($uniqueColIds, $currentColIds) || array_diff($currentColIds, $uniqueColIds)) {
                $product->productCollections()->sync($uniqueColIds);
                $productCollectionMap[$product->id] = $uniqueColIds;
                $colFixed++;
            }

            // ── C. TỰ NHẬN DIỆN BRAND ──
            $detectedBrandName = null;
            $brandRules = MerDataService::getBrandRules();
            foreach ($brandRules as $brandName => $keywords) {
                foreach ($keywords as $kw) {
                    if (str_contains($nameLower, mb_strtolower($kw, 'UTF-8'))) {
                        $detectedBrandName = $brandName;
                        break 2;
                    }
                }
            }

            if ($detectedBrandName) {
                $brandKey = mb_strtolower($detectedBrandName, 'UTF-8');
                if (! isset($brandMap[$brandKey])) {
                    $brand = Brand::query()->create([
                        'name' => $detectedBrandName,
                        'slug' => Str::slug($detectedBrandName),
                        'status' => BaseStatusEnum::PUBLISHED,
                        'is_featured' => false,
                    ]);
                    $brandMap[$brandKey] = $brand->id;
                }

                $newBrandId = $brandMap[$brandKey];
                if ((int) $product->brand_id !== (int) $newBrandId) {
                    $product->brand_id = $newBrandId;
                    $brandFixed++;
                }
            }

            // ── D. GÁN TAGS CHUẨN & DỌN TAG RÁC ──
            $currentTagIds = $productTagMap[$product->id] ?? [];
            $cleanTagNames = [];
            if (! empty($detectedBrandName)) {
                $cleanTagNames[] = $detectedBrandName;
            }
            if ($deepestCat) {
                $cleanTagNames[] = $deepestCat->name;
            }
            $techKeywords = [
                'Wifi 6', 'Wifi 7', 'PoE', 'Gigabit', 'SFP', 'Router', 'Switch',
                'Camera', 'DDR4', 'DDR5', 'NVMe', 'SSD', 'RAM', 'Mainboard',
                'VGA', 'Core i5', 'Core i7', 'Ryzen 5', 'Ryzen 7', 'Chính Hãng',
            ];
            foreach ($techKeywords as $kw) {
                if (str_contains($nameLower, mb_strtolower($kw, 'UTF-8'))) {
                    $cleanTagNames[] = $kw;
                }
            }

            $targetTagIds = [];
            foreach (array_unique($cleanTagNames) as $tagName) {
                $tKey = mb_strtolower(trim($tagName), 'UTF-8');
                if (! isset($tagMap[$tKey])) {
                    $newTag = ProductTag::query()->firstOrCreate(
                        ['name' => $tagName],
                        ['status' => BaseStatusEnum::PUBLISHED]
                    );
                    $tagMap[$tKey] = $newTag->id;
                }
                $targetTagIds[] = $tagMap[$tKey];
            }

            $uniqueTargetTagIds = array_values(array_unique($targetTagIds));
            if (array_diff($uniqueTargetTagIds, $currentTagIds) || array_diff($currentTagIds, $uniqueTargetTagIds)) {
                $product->tags()->sync($uniqueTargetTagIds);
                $productTagMap[$product->id] = $uniqueTargetTagIds;
                $tagFixed++;
            }

            // ── E. ẢNH MẶC ĐỊNH NẾU THIẾU ──
            $defaultImage = MerDataService::getDefaultImage();
            $imgChanged = false;
            if (empty($product->image) || ! $this->imageFileExists((string) $product->image)) {
                $product->image = $defaultImage;
                $imgChanged = true;
                $imgFixed++;
            }

            $images = $product->images;
            if (is_string($images)) {
                $images = json_decode((string) $images, true) ?: [];
            }
            if (empty($images) || collect($images)->every(fn ($img) => ! $this->imageFileExists((string) $img))) {
                $product->images = [$defaultImage];
                $imgChanged = true;
            }

            if ($imgChanged || $product->isDirty()) {
                $product->saveQuietly();
            }

            // ── F. CẬP NHẬT SEO META (TITLE, DESCRIPTION, KEYWORDS, INDEX) ──
            $existingMeta = $product->getMetaData('seo_meta', true);
            $seoMeta = is_array($existingMeta) ? $existingMeta : [];

            if (empty($seoMeta['seo_title']) || $force) {
                $slug = $product->slug ?: Str::slug($name);

                $newMeta = [
                    'seo_title' => MerDataService::getProductSeoTitle($name),
                    'seo_description' => MerDataService::getProductSeoDescription($name),
                    'seo_keywords' => MerDataService::getProductSeoKeywords($name, $slug),
                    'index' => 'index',
                ];

                try {
                    MetaBox::saveMetaBoxData($product, 'seo_meta', array_merge($seoMeta, $newMeta));
                    $seoFixed++;
                } catch (Throwable) {
                }
            }

            if (($index + 1) % 50 === 0 || ($index + 1) === $totalProducts) {
                $this->line(" ⟳ Đã chuẩn hóa " . ($index + 1) . "/{$totalProducts} sản phẩm...");
            }
        }

        // ── G. GHÉP NỐI SẢN PHẨM LIÊN QUAN CÙNG DANH MỤC (RAM INDEX) ──
        $this->info('🔗 Đang ghép nối sản phẩm liên quan cùng danh mục...');
        $relatedFixed = 0;
        foreach ($products as $product) {
            $catIds = $productCategoryMap[$product->id] ?? [];
            if (empty($catIds)) {
                continue;
            }

            $alreadyRelated = $existingRelatedMap[$product->id] ?? [];
            $candidates = [];

            foreach ($catIds as $cId) {
                if (! empty($categoryProductsIndex[$cId])) {
                    foreach ($categoryProductsIndex[$cId] as $candId) {
                        if ($candId !== $product->id && ! in_array($candId, $alreadyRelated, true)) {
                            $candidates[$candId] = true;
                        }
                    }
                }
            }

            $candidateIds = array_slice(array_keys($candidates), 0, 8);
            foreach ($candidateIds as $cId) {
                $newRelatedRows[] = [
                    'from_product_id' => $product->id,
                    'to_product_id' => $cId,
                ];
                $existingRelatedMap[$product->id][] = $cId;
                $relatedFixed++;
            }
        }

        if (! empty($newRelatedRows)) {
            foreach (array_chunk($newRelatedRows, 500) as $chunk) {
                DB::table('ec_product_related_relations')->insertOrIgnore($chunk);
            }
        }

        // ── H. ĐẢM BẢO TẤT CẢ DANH MỤC CÓ TỐI THIỂU 2 SẢN PHẨM HOẶC XÓA DANH MỤC KHÔNG LIÊN QUAN ──
        [$filledCategories, $deletedCategories] = $this->ensureAllCategoriesHaveProducts($allCategories, $products);

        // ── I. KIỂM TRA LẠI SẢN PHẨM: ĐẢM BẢO MỖI SẢN PHẨM CÓ TRÊN 2 DANH MỤC ──
        $prodCatEnforced = $this->ensureAllProductsHaveMinCategories($products);

        try {
            Cache::flush();
        } catch (Throwable) {
        }

        $this->newLine();
        $this->info('=================================================');
        $this->info('🎉 HOÀN THÀNH CHUẨN HÓA THÔNG MINH TOÀN DIỆN:');
        $this->info("- Chuẩn hóa Danh mục Cha - Con: {$catFixed} sản phẩm");
        $this->info("- Bổ sung sản phẩm vào danh mục: {$filledCategories} lượt");
        $this->info("- Xóa danh mục không liên quan (< 2 SP): {$deletedCategories} danh mục");
        $this->info("- Đảm bảo sản phẩm có trên 2 danh mục: {$prodCatEnforced} sản phẩm");
        $this->info("- Gán Bộ sưu tập phù hợp: {$colFixed} sản phẩm");
        $this->info("- Chuẩn hóa Thẻ (Tags): {$tagFixed} sản phẩm");
        $this->info("- Nhận diện Thương hiệu (Brand): {$brandFixed} sản phẩm");
        $this->info("- Bù ảnh đại diện mặc định: {$imgFixed} sản phẩm");
        $this->info("- Cập nhật SEO Title, Description, Index: {$seoFixed} sản phẩm");
        $this->info("- Cập nhật SEO Meta toàn bộ Danh mục: {$catSeoUpdated} danh mục");
        $this->info("- Tạo liên kết Sản phẩm liên quan: {$relatedFixed} liên kết");
        $this->info('=================================================');

        return self::SUCCESS;
    }

    /**
     * Đảm bảo mọi danh mục (Cha & Con) đều có ít nhất 2 sản phẩm trở lên.
     * Nếu Danh mục và tất cả Sản phẩm không liên quan (không đủ 2 sản phẩm), xóa danh mục đó đi.
     *
     * @return array{0: int, 1: int} [filledCount, deletedCount]
     */
    protected function ensureAllCategoriesHaveProducts($allCategories, $allProducts): array
    {
        $this->info('🔍 Đang kiểm tra danh mục: tối thiểu 2 sản phẩm / xóa danh mục không liên quan...');
        $filledCount = 0;
        $deletedCount = 0;

        // 1. Rollup từ Con lên Cha
        $categoryProducts = DB::table('ec_product_category_product')
            ->get()
            ->groupBy('category_id')
            ->map(fn ($rows) => $rows->pluck('product_id')->all())
            ->all();

        foreach ($allCategories as $cat) {
            if ($cat->parent_id == 0) {
                $descendantIds = $allCategories->where('parent_id', $cat->id)->pluck('id')->all();
                $childProductIds = [];
                foreach ($descendantIds as $dId) {
                    if (! empty($categoryProducts[$dId])) {
                        $childProductIds = array_merge($childProductIds, $categoryProducts[$dId]);
                    }
                }
                if (! empty($childProductIds)) {
                    $existing = $categoryProducts[$cat->id] ?? [];
                    $toAttach = array_diff(array_unique($childProductIds), $existing);
                    if (! empty($toAttach)) {
                        $insertData = [];
                        foreach ($toAttach as $pId) {
                            $insertData[] = [
                                'category_id' => $cat->id,
                                'product_id' => $pId,
                            ];
                        }
                        foreach (array_chunk($insertData, 500) as $chunk) {
                            DB::table('ec_product_category_product')->insertOrIgnore($chunk);
                        }
                        $categoryProducts[$cat->id] = array_merge($existing, $toAttach);
                        $filledCount += count($toAttach);
                    }
                }
            }
        }

        // 2. Lấy lại danh sách phân bổ sản phẩm hiện tại
        $updatedCategoryProducts = DB::table('ec_product_category_product')
            ->get()
            ->groupBy('category_id')
            ->map(fn ($rows) => $rows->pluck('product_id')->all())
            ->all();

        $activeCategories = ProductCategory::query()->get();

        foreach ($activeCategories as $cat) {
            $currentProductIds = $updatedCategoryProducts[$cat->id] ?? [];

            // Nếu đã có từ 2 sản phẩm trở lên, đạt yêu cầu!
            if (count($currentProductIds) >= 2) {
                continue;
            }

            // Tìm kiếm sản phẩm thực sự liên quan đến danh mục này
            $catName = trim((string) $cat->name);
            $stopwords = MerDataService::getStopwords();
            $cleanWords = array_filter(
                explode(' ', mb_strtolower(preg_replace('/[^\p{L}\p{N}\s]/u', ' ', $catName), 'UTF-8')),
                fn ($w) => mb_strlen($w) >= 3 && ! in_array($w, $stopwords, true)
            );

            $matchedProductIds = $currentProductIds;

            if (! empty($cleanWords)) {
                foreach ($allProducts as $p) {
                    if (in_array($p->id, $matchedProductIds, true)) {
                        continue;
                    }
                    $pNameLower = mb_strtolower($p->name, 'UTF-8');
                    $matchScore = 0;
                    foreach ($cleanWords as $word) {
                        if (str_contains($pNameLower, $word)) {
                            $matchScore++;
                        }
                    }
                    // Có từ khóa liên quan
                    if ($matchScore >= 1) {
                        $matchedProductIds[] = $p->id;
                    }
                    if (count($matchedProductIds) >= 8) {
                        break;
                    }
                }
            }

            // Nếu vẫn < 2 sản phẩm và là danh mục con: thử lấy từ danh mục cha nếu cha có sản phẩm liên quan
            if (count($matchedProductIds) < 2 && (int) $cat->parent_id > 0) {
                $parentProds = $updatedCategoryProducts[$cat->parent_id] ?? [];
                foreach ($parentProds as $pId) {
                    if (! in_array($pId, $matchedProductIds, true)) {
                        $matchedProductIds[] = $pId;
                    }
                    if (count($matchedProductIds) >= 2) {
                        break;
                    }
                }
            }

            // NẾU VẪN < 2 SẢN PHẨM: Danh mục và tất cả sản phẩm hoàn toàn không liên quan -> XÓA DANH MỤC!
            if (count($matchedProductIds) < 2) {
                $this->warn(" 🗑️ [XÓA DANH MỤC] Danh mục [{$cat->name}] (ID: {$cat->id}) có ít hơn 2 sản phẩm và không liên quan đến sản phẩm nào -> Đang xóa...");

                // 1. Chuyển các con trực thuộc lên cha (nếu có)
                DB::table('ec_product_categories')
                    ->where('parent_id', $cat->id)
                    ->update(['parent_id' => $cat->parent_id ?: 0]);

                // 2. Xóa các quan hệ pivot
                DB::table('ec_product_category_product')->where('category_id', $cat->id)->delete();
                if (Schema::hasTable('ec_product_categorizables')) {
                    DB::table('ec_product_categorizables')->where('category_id', $cat->id)->delete();
                }

                // 3. Xóa slug & meta SEO
                DB::table('slugs')
                    ->where('reference_type', ProductCategory::class)
                    ->where('reference_id', $cat->id)
                    ->delete();

                DB::table('meta_boxes')
                    ->where('reference_type', ProductCategory::class)
                    ->where('reference_id', $cat->id)
                    ->delete();

                // 4. Xóa record danh mục
                $cat->delete();
                $deletedCount++;
                unset($updatedCategoryProducts[$cat->id]);
            } else {
                // Đủ từ 2 sản phẩm liên quan trở lên: bổ sung các sản phẩm mới tìm được vào danh mục
                $newToInsert = array_diff($matchedProductIds, $currentProductIds);
                if (! empty($newToInsert)) {
                    $insertData = [];
                    foreach ($newToInsert as $pId) {
                        $insertData[] = [
                            'category_id' => $cat->id,
                            'product_id' => $pId,
                        ];
                    }
                    DB::table('ec_product_category_product')->insertOrIgnore($insertData);
                    $updatedCategoryProducts[$cat->id] = $matchedProductIds;
                    $filledCount += count($newToInsert);
                    $this->info("  ✓ Đã bổ sung " . count($newToInsert) . " sản phẩm liên quan vào [{$cat->name}]. Tổng: " . count($matchedProductIds) . " SP.");
                }
            }
        }

        return [$filledCount, $deletedCount];
    }

    /**
     * Đảm bảo mọi sản phẩm đều có ít nhất 2 danh mục trở lên
     */
    protected function ensureAllProductsHaveMinCategories($allProducts): int
    {
        $this->info('🔍 Đang kiểm tra đảm bảo mọi sản phẩm đều có từ 2 danh mục trở lên...');
        $fixedCount = 0;

        $categoryProducts = DB::table('ec_product_category_product')
            ->get()
            ->groupBy('product_id')
            ->map(fn ($rows) => $rows->pluck('category_id')->all())
            ->all();

        $validCategories = ProductCategory::query()->where('status', BaseStatusEnum::PUBLISHED)->get();
        if ($validCategories->isEmpty()) {
            return 0;
        }

        $defaultParentCat = $validCategories->firstWhere('parent_id', 0) ?: $validCategories->first();

        foreach ($allProducts as $product) {
            $catIds = $categoryProducts[$product->id] ?? [];
            $catIds = array_values(array_filter($catIds, fn ($id) => $validCategories->contains('id', $id)));

            if (count($catIds) >= 2) {
                continue;
            }

            $nameLower = mb_strtolower($product->name, 'UTF-8');

            // 1. Lấy thêm cha hoặc con của danh mục hiện tại nếu có
            if (count($catIds) === 1) {
                $curCat = $validCategories->firstWhere('id', $catIds[0]);
                if ($curCat && $curCat->parent_id > 0 && $validCategories->contains('id', $curCat->parent_id)) {
                    $catIds[] = (int) $curCat->parent_id;
                } else {
                    $childCat = $validCategories->firstWhere('parent_id', $catIds[0]);
                    if ($childCat) {
                        $catIds[] = (int) $childCat->id;
                    }
                }
            }

            // 2. Tìm danh mục khớp từ khóa
            if (count($catIds) < 2) {
                foreach ($validCategories as $vc) {
                    if (in_array($vc->id, $catIds, true)) {
                        continue;
                    }
                    $vcWords = array_filter(
                        explode(' ', mb_strtolower(trim($vc->name), 'UTF-8')),
                        fn ($w) => mb_strlen($w) >= 3
                    );
                    foreach ($vcWords as $vcw) {
                        if (str_contains($nameLower, $vcw)) {
                            $catIds[] = (int) $vc->id;
                            break;
                        }
                    }
                    if (count($catIds) >= 2) {
                        break;
                    }
                }
            }

            // 3. Fallback danh mục mặc định
            if (count($catIds) < 2 && $defaultParentCat && ! in_array($defaultParentCat->id, $catIds, true)) {
                $catIds[] = (int) $defaultParentCat->id;
            }

            $catIds = array_values(array_unique($catIds));
            if (count($catIds) >= 2) {
                $product->categories()->sync($catIds);
                $fixedCount++;
            }
        }

        return $fixedCount;
    }

    /**
     * Tìm hoặc tạo Bộ sưu tập an toàn tuyệt đối, chống tạo trùng lặp
     */
    protected function findOrCreateSafeCollection(string $name): ?ProductCollection
    {
        $cleanName = trim($name);
        $decodedName = html_entity_decode($cleanName, ENT_QUOTES, 'UTF-8');
        $slug = Str::slug($decodedName);

        if (isset($this->collectionCache[$slug])) {
            return $this->collectionCache[$slug];
        }

        $collection = ProductCollection::query()
            ->where('name', $cleanName)
            ->orWhere('name', $decodedName)
            ->orWhere('slug', $slug)
            ->orWhere('slug', 'LIKE', $slug . '-%')
            ->first();

        if (! $collection) {
            $collection = ProductCollection::query()->create([
                'name' => $decodedName,
                'slug' => $slug,
                'status' => BaseStatusEnum::PUBLISHED,
                'is_featured' => true,
            ]);
        }

        $this->collectionCache[$slug] = $collection;

        return $collection;
    }

    /**
     * Lấy danh mục cùng toàn bộ chuỗi Cha (Ancestors) của nó
     */
    protected function getCategoryWithAncestors(int $categoryId, $allCategories): array
    {
        $ids = [];
        $currId = $categoryId;
        $visited = [];

        while ($currId > 0 && ! in_array($currId, $visited, true)) {
            $visited[] = $currId;
            $ids[] = $currId;
            $cat = $allCategories->firstWhere('id', $currId);
            $currId = ($cat && (int) $cat->parent_id > 0 && (int) $cat->parent_id !== $currId)
                ? (int) $cat->parent_id
                : 0;
        }

        return array_reverse($ids);
    }

    /**
     * Kiểm tra ảnh hợp lệ
     */
    protected function imageFileExists(string $path): bool
    {
        if ($path === '') {
            return false;
        }

        if (Str::startsWith($path, ['http://', 'https://', '//'])) {
            return true;
        }

        return file_exists(public_path($path)) || file_exists(public_path('storage/' . $path));
    }
}
