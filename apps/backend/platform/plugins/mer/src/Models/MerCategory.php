<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Support\Str;

class MerCategory extends BaseModel
{
    protected $table = 'mer_categories';

    protected $fillable = [
        'name',
        'slug',
        'image_url',
        'content',
        'note',
        'status',
        'order',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function activityLogs()
    {
        return $this->hasMany(MerCategoryActivityLog::class, 'category_id');
    }

    protected static function boot(): void
    {
        parent::boot();

        static::creating(function ($model) {
            if (empty($model->slug)) {
                $model->slug = static::makeUniqueSlug(Str::slug($model->name));
            }
        });
    }

    public static function makeUniqueSlug(string $slug, ?int $ignoreId = null): string
    {
        $base = $slug ?: 'category';
        $candidate = $base;
        $i = 1;

        while (
            static::query()
                ->where('slug', $candidate)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $candidate = $base . '-' . (++$i);
        }

        return $candidate;
    }

    public static function syncAllProductCategoryMirrors(): void
    {
        $categories = static::query()
            ->select(['id', 'name', 'slug', 'image_url', 'content', 'status', 'order'])
            ->get();

        foreach ($categories as $category) {
            static::syncProductCategoryMirror((int) $category->id);
        }
    }

    public static function syncProductCategoryMirror(?int $categoryId): void
    {
        if (! $categoryId) {
            return;
        }

        $category = static::query()
            ->select(['id', 'name', 'slug', 'image_url', 'content', 'status', 'order'])
            ->find($categoryId);

        if (! $category) {
            return;
        }

        $payload = [
            'name' => (string) $category->name,
            'slug' => static::resolveProductCategoryMirrorSlug($category),
            'description' => (string) ($category->content ?? ''),
            'parent_id' => null,
            'image_url' => $category->image_url,
            'is_featured' => false,
            'status' => static::mapStatusToProductCategory((string) $category->status),
            'order' => (int) ($category->order ?? 0),
        ];

        $productCategory = MerProductCategory::query()
            ->withTrashed()
            ->find((int) $category->id);

        if (! $productCategory) {
            $productCategory = new MerProductCategory();
            $productCategory->forceFill(['id' => (int) $category->id] + $payload);
            $productCategory->save();

            return;
        }

        $productCategory->fill($payload);
        $productCategory->save();

        if ($productCategory->trashed()) {
            $productCategory->restore();
        }
    }

    public static function deleteProductCategoryMirror(int $categoryId): void
    {
        $productCategory = MerProductCategory::query()->withTrashed()->find($categoryId);

        if (! $productCategory || $productCategory->trashed()) {
            return;
        }

        $productCategory->delete();
    }

    protected static function mapStatusToProductCategory(string $status): string
    {
        return strtolower($status) === 'active' ? 'published' : 'draft';
    }

    protected static function resolveProductCategoryMirrorSlug(self $category): string
    {
        $baseSlug = trim((string) $category->slug) !== ''
            ? (string) $category->slug
            : Str::slug((string) $category->name);

        if ($baseSlug === '') {
            $baseSlug = 'category-' . (int) $category->id;
        }

        $slug = $baseSlug;
        $counter = 1;

        while (MerProductCategory::query()
            ->withTrashed()
            ->where('slug', $slug)
            ->where('id', '!=', (int) $category->id)
            ->exists()) {
            $slug = $baseSlug . '-' . $counter++;
        }

        return $slug;
    }
}
