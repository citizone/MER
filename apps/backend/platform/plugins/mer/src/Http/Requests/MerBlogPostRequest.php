<?php

namespace Botble\Mer\Http\Requests;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Support\Http\Requests\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class MerBlogPostRequest extends Request
{
    public function rules(): array
    {
        $post = $this->route('post');
        $postId = is_object($post) ? $post->getKey() : $post;
        $title = (string) $this->input('title');
        $slugInput = (string) $this->input('slug');
        $slug = $slugInput !== '' ? Str::slug($slugInput) : Str::slug($title);

        return [
            'title' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('mer_blog_posts', 'slug')->ignore($postId),
                function ($attribute, $value, $fail) use ($slug): void {
                    if ($slug === '') {
                        $fail('Slug không hợp lệ. Vui lòng nhập slug hoặc title có thể sinh slug.');
                    }
                },
            ],
            'excerpt' => ['nullable', 'string', 'max:3000'],
            'content' => ['nullable', 'string', 'max:300000'],
            'thumbnail' => ['nullable', 'string', 'max:500'],
            'author_name' => ['nullable', 'string', 'max:255'],
            'featured' => ['nullable', 'boolean'],
            'status' => ['required', Rule::in(BaseStatusEnum::values())],
            'published_at' => ['nullable', 'date'],
            'category_alias' => ['required', Rule::in(['event', 'health'])],
            'category_ids' => ['nullable', 'array'],
            'category_ids.*' => ['integer', Rule::exists('mer_blog_categories', 'id')],
            'tag_ids' => ['nullable', 'array'],
            'tag_ids.*' => ['integer', Rule::exists('mer_blog_tags', 'id')],
            'new_tags' => ['nullable', 'string', 'max:3000'],
        ];
    }
}
