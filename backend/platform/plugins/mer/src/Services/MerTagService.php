<?php

namespace Botble\Mer\Services;

use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductTag;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerTagService
{
    /**
     * Lấy danh sách tags kèm đếm số lượng sản phẩm gắn kèm
     */
    public static function getTagsList(?string $keyword = null, int $perPage = 20, int $page = 1): array
    {
        if (! Schema::hasTable('ec_product_tags')) {
            return ['total' => 0, 'page' => 1, 'per_page' => $perPage, 'items' => []];
        }

        $query = DB::table('ec_product_tags as t')
            ->leftJoin('ec_product_tag_product as tp', 't.id', '=', 'tp.tag_id')
            ->select([
                't.id',
                't.name',
                't.description',
                't.status',
                't.created_at',
                DB::raw('COUNT(tp.product_id) as products_count'),
            ])
            ->groupBy(['t.id', 't.name', 't.description', 't.status', 't.created_at']);

        if (! empty($keyword)) {
            $k = '%' . trim($keyword) . '%';
            $query->where('t.name', 'like', $k)
                ->orWhere('t.description', 'like', $k);
        }

        $total = DB::table('ec_product_tags')
            ->when(! empty($keyword), function ($q) use ($keyword) {
                $k = '%' . trim($keyword) . '%';
                $q->where('name', 'like', $k)->orWhere('description', 'like', $k);
            })
            ->count();

        $offset = max(0, ($page - 1) * $perPage);
        $items = $query->orderByDesc('products_count')
            ->orderBy('t.name')
            ->offset($offset)
            ->limit($perPage)
            ->get();

        return [
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
            'items' => $items->map(function ($it) {
                return [
                    'id' => (int) $it->id,
                    'name' => (string) $it->name,
                    'description' => (string) ($it->description ?? ''),
                    'status' => (string) ($it->status ?? 'published'),
                    'products_count' => (int) $it->products_count,
                    'created_at' => (string) $it->created_at,
                ];
            })->toArray(),
        ];
    }

    /**
     * Tạo mới hoặc cập nhật Product Tag
     */
    public static function saveTag(array $data, ?int $id = null): array
    {
        $name = trim((string) ($data['name'] ?? ''));
        if (empty($name)) {
            throw new \Exception('Tên từ khóa (Tag) không được để trống.');
        }

        $status = (string) ($data['status'] ?? 'published');
        $description = trim((string) ($data['description'] ?? ''));

        if ($id && $id > 0) {
            $tag = ProductTag::query()->find($id);
            if (! $tag) {
                throw new \Exception('Không tìm thấy Tag cần cập nhật.');
            }
            $tag->name = $name;
            $tag->description = $description;
            $tag->status = $status;
            $tag->save();
        } else {
            $tag = new ProductTag();
            $tag->name = $name;
            $tag->description = $description;
            $tag->status = $status;
            $tag->save();

            // Tạo slug nếu hệ thống slug có sẵn
            if (class_exists(SlugHelper::class) && Schema::hasTable('slugs')) {
                try {
                    SlugHelper::createSlug($tag);
                } catch (\Throwable $e) {
                    // Fallback
                    $slugStr = Str::slug($name);
                    DB::table('slugs')->insertOrIgnore([
                        'key' => $slugStr,
                        'reference_type' => ProductTag::class,
                        'reference_id' => $tag->id,
                        'prefix' => 'product-tag',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }
        }

        return ['id' => $tag->id, 'name' => $tag->name];
    }

    /**
     * Xóa Tag
     */
    public static function deleteTag(int $id): bool
    {
        if (Schema::hasTable('ec_product_tag_product')) {
            DB::table('ec_product_tag_product')->where('tag_id', $id)->delete();
        }

        if (Schema::hasTable('slugs')) {
            DB::table('slugs')
                ->where('reference_type', ProductTag::class)
                ->where('reference_id', $id)
                ->delete();
        }

        return (bool) DB::table('ec_product_tags')->where('id', $id)->delete();
    }

    /**
     * Đồng bộ Tags tự động từ tên sản phẩm và thương hiệu
     */
    public static function syncTagsFromProducts(): array
    {
        if (! Schema::hasTable('ec_products') || ! Schema::hasTable('ec_product_tags')) {
            return ['created' => 0, 'assigned' => 0];
        }

        $products = DB::table('ec_products')
            ->where('is_variation', 0)
            ->select(['id', 'name'])
            ->limit(300)
            ->get();

        $createdCount = 0;
        $assignedCount = 0;

        foreach ($products as $prod) {
            $words = preg_split('/[\s,\-\/]+/', $prod->name);
            $meaningfulWords = array_filter($words, function ($w) {
                return mb_strlen($w, 'UTF-8') >= 3 && ! is_numeric($w);
            });

            // Lấy 2-3 từ khóa nổi bật đầu tiên
            $candidateTags = array_slice(array_values($meaningfulWords), 0, 3);

            foreach ($candidateTags as $tagName) {
                $tagName = trim($tagName);
                if (empty($tagName)) {
                    continue;
                }

                $existingTag = DB::table('ec_product_tags')
                    ->whereRaw('LOWER(name) = ?', [mb_strtolower($tagName, 'UTF-8')])
                    ->first();

                if (! $existingTag) {
                    $tagId = DB::table('ec_product_tags')->insertGetId([
                        'name' => $tagName,
                        'status' => 'published',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    $createdCount++;
                } else {
                    $tagId = $existingTag->id;
                }

                // Gán vào sản phẩm nếu chưa có
                $hasLink = DB::table('ec_product_tag_product')
                    ->where('product_id', $prod->id)
                    ->where('tag_id', $tagId)
                    ->exists();

                if (! $hasLink) {
                    DB::table('ec_product_tag_product')->insert([
                        'product_id' => $prod->id,
                        'tag_id' => $tagId,
                    ]);
                    $assignedCount++;
                }
            }
        }

        return ['created' => $createdCount, 'assigned' => $assignedCount];
    }

    /**
     * Gán hàng loạt tags cho danh sách sản phẩm
     */
    public static function batchAssignTags(array $productIds, array $tagIds, string $action = 'attach'): int
    {
        if (empty($productIds) || empty($tagIds) || ! Schema::hasTable('ec_product_tag_product')) {
            return 0;
        }

        $affected = 0;
        if ($action === 'detach') {
            $affected = DB::table('ec_product_tag_product')
                ->whereIn('product_id', $productIds)
                ->whereIn('tag_id', $tagIds)
                ->delete();
        } else {
            foreach ($productIds as $pId) {
                foreach ($tagIds as $tId) {
                    $exists = DB::table('ec_product_tag_product')
                        ->where('product_id', $pId)
                        ->where('tag_id', $tId)
                        ->exists();

                    if (! $exists) {
                        DB::table('ec_product_tag_product')->insert([
                            'product_id' => $pId,
                            'tag_id' => $tId,
                        ]);
                        $affected++;
                    }
                }
            }
        }

        return $affected;
    }

    /**
     * Thống kê tổng quan Từ khóa
     */
    public static function getSummaryStats(): array
    {
        if (! Schema::hasTable('ec_product_tags')) {
            return ['totalTags' => 0, 'activeTags' => 0, 'assignedProducts' => 0];
        }

        $totalTags = DB::table('ec_product_tags')->count();
        $activeTags = DB::table('ec_product_tags')->where('status', 'published')->count();
        $assignedProducts = Schema::hasTable('ec_product_tag_product')
            ? DB::table('ec_product_tag_product')->distinct('product_id')->count('product_id')
            : 0;

        return [
            'totalTags' => $totalTags,
            'activeTags' => $activeTags,
            'assignedProducts' => $assignedProducts,
        ];
    }
}
