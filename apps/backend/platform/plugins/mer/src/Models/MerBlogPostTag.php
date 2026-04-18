<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerBlogPostTag extends BaseModel
{
    protected $table = 'mer_blog_post_tag';

    protected $fillable = [
        'post_id',
        'tag_id',
    ];

    public $timestamps = false;

    public function post(): BelongsTo
    {
        return $this->belongsTo(MerBlogPost::class, 'post_id');
    }

    public function tag(): BelongsTo
    {
        return $this->belongsTo(MerBlogTag::class, 'tag_id');
    }
}
