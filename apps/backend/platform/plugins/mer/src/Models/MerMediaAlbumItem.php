<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerMediaAlbumItem extends BaseModel
{
    protected $table = 'mer_media_album_items';

    protected $fillable = [
        'album_id',
        'media_file_id',
        'path',
        'position',
        'metadata',
    ];

    protected $casts = [
        'position' => 'integer',
        'metadata' => 'array',
    ];

    public function album(): BelongsTo
    {
        return $this->belongsTo(MerMediaAlbum::class, 'album_id');
    }

}
