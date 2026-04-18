<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Builder;

class MerMediaUsage extends BaseModel
{
    public const ENTITY_MER_PRODUCT = 'MerProduct';

    public const USAGE_MAIN = 'main';

    public const USAGE_GALLERY = 'gallery';

    protected $table = 'mer_media_usages';

    protected $fillable = [
        'entity_type',
        'entity_id',
        'usage_type',
        'media_file_id',
        'path',
        'position',
        'created_by',
    ];

    protected $casts = [
        'entity_id' => 'integer',
        'media_file_id' => 'integer',
        'position' => 'integer',
        'created_by' => 'integer',
    ];

    public function scopeForEntity(Builder $query, string $entityType, int $entityId): Builder
    {
        return $query->where('entity_type', $entityType)->where('entity_id', $entityId);
    }
}
