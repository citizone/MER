<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerBlogPostCategory extends BaseModel
{
    protected $table = 'mer_blog_post_category';

    protected $fillable = [
        'post_id',
        'category_id',
    ];

    public $timestamps = false;

    public function post(): BelongsTo
    {
        return $this->belongsTo(MerBlogPost::class, 'post_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(MerBlogCategory::class, 'category_id');
    }
}
