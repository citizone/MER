<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ScrapeSource extends BaseModel
{
    protected $table = 'mer_scrape_sources';

    protected $fillable = [
        'name',
        'url',
        'selector_list',
        'selector_title',
        'selector_content',
        'selector_image',
        'selector_description',
        'category_id',
        'is_active',
        'scrape_interval_minutes',
        'scrape_interval_hours',
        'max_posts_per_run',
        'last_scraped_at',
    ];

    protected $casts = [
        'is_active'               => 'boolean',
        'scrape_interval_minutes' => 'integer',
        'scrape_interval_hours'   => 'integer',
        'max_posts_per_run'       => 'integer',
        'last_scraped_at'         => 'datetime',
    ];

    public function logs(): HasMany
    {
        return $this->hasMany(ScrapeLog::class, 'source_id');
    }

    public function isDueForScrape(): bool
    {
        if ($this->last_scraped_at === null) {
            return true;
        }

        $minutes = $this->scrape_interval_minutes ?: (($this->scrape_interval_hours ?: 1) * 60);

        return $this->last_scraped_at->addMinutes($minutes)->isPast();
    }

    public function getTotalPostsScrapedAttribute(): int
    {
        return $this->logs()->where('status', 'success')->count();
    }
}
