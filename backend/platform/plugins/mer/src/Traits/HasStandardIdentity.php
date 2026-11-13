<?php

namespace Botble\Mer\Traits;

use Botble\Slug\Models\Slug;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

trait HasStandardIdentity
{
    /**
     * Boot the standard identity trait.
     */
    public static function bootHasStandardIdentity(): void
    {
        static::creating(function ($model) {
            if (empty($model->uuid)) {
                $model->uuid = (string) Str::uuid();
            }
        });
    }

    /**
     * Accessor cho reference_id (UUID duy nhất chống lộ số lượng đơn hàng / sản phẩm).
     */
    public function getReferenceIdAttribute(): string
    {
        return ! empty($this->attributes['uuid']) ? (string) $this->attributes['uuid'] : (string) $this->getKey();
    }

    /**
     * Scope tìm kiếm bản ghi linh hoạt theo: ID số tự nhiên, UUID v4, hoặc Slug.
     */
    public function scopeFindByIdentifier(Builder $query, string|int $identifier): Builder
    {
        if (is_numeric($identifier)) {
            return $query->where('id', (int) $identifier);
        }

        if (Str::isUuid($identifier)) {
            return $query->where('uuid', (string) $identifier);
        }

        // Tìm theo slug trực tiếp hoặc qua bảng slugs
        return $query->where(function ($q) use ($identifier) {
            $q->where('slug', $identifier);

            if (class_exists(Slug::class)) {
                $q->orWhereHas('slugable', fn ($sq) => $sq->where('key', $identifier));
            }
        });
    }

    /**
     * Tra cứu một bản ghi duy nhất bằng ID / UUID / Slug.
     */
    public static function resolveByIdentifier(string|int $identifier, array $with = [])
    {
        $query = static::query();
        if (! empty($with)) {
            $query->with($with);
        }

        if (is_numeric($identifier)) {
            $result = (clone $query)->where('id', (int) $identifier)->first();
            if ($result) {
                return $result;
            }
        }

        if (Str::isUuid($identifier)) {
            $result = (clone $query)->where('uuid', (string) $identifier)->first();
            if ($result) {
                return $result;
            }
        }

        $result = (clone $query)->where('slug', $identifier)->first();
        if ($result) {
            return $result;
        }

        if (class_exists(Slug::class)) {
            $slugRow = Slug::query()
                ->where('key', $identifier)
                ->where('reference_type', static::class)
                ->first();

            if ($slugRow) {
                return (clone $query)->where('id', $slugRow->reference_id)->first();
            }
        }

        return null;
    }
}
