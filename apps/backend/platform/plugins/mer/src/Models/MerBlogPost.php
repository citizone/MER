<?php

namespace Botble\Mer\Models;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class MerBlogPost extends BaseModel
{
    protected $table = 'mer_blog_posts';

    protected $fillable = [
        'public_id',
        'title',
        'slug',
        'excerpt',
        'content',
        'thumbnail',
        'author_name',
        'is_featured',
        'status',
        'published_at',
        'views',
    ];

    protected $casts = [
        'is_featured' => 'boolean',
        'status' => BaseStatusEnum::class,
        'published_at' => 'datetime',
        'views' => 'integer',
    ];

    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(
            MerBlogCategory::class,
            'mer_blog_post_category',
            'post_id',
            'category_id'
        );
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(
            MerBlogTag::class,
            'mer_blog_post_tag',
            'post_id',
            'tag_id'
        );
    }
}
