<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScrapeLog extends BaseModel
{
    protected $table = 'mer_scrape_logs';

    public $timestamps = false;

    protected $fillable = [
        'source_id',
        'url_scraped',
        'status',
        'post_id',
        'message',
        'scraped_at',
    ];

    protected $casts = [
        'scraped_at' => 'datetime',
    ];

    public function source(): BelongsTo
    {
        return $this->belongsTo(ScrapeSource::class, 'source_id');
    }
}
