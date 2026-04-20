<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Media\Models\MediaFolder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerMediaAlbum extends BaseModel
{
    protected $table = 'mer_media_albums';

    protected $fillable = [
        'name',
        'slug',
        'description',
        'media_folder_id',
        'entity_type',
        'entity_id',
        'created_by',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(MerMediaAlbumItem::class, 'album_id')->orderBy('position');
    }

    public function mediaFolder(): BelongsTo
    {
        return $this->belongsTo(MediaFolder::class, 'media_folder_id');
    }
}
