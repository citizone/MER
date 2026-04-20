<?php

namespace Botble\Mer\Http\Requests;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Support\Http\Requests\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class MerBlogTagRequest extends Request
{
    public function rules(): array
    {
        $tag = $this->route('tag');
        $tagId = is_object($tag) ? $tag->getKey() : $tag;
        $name = (string) $this->input('name');
        $slugInput = (string) $this->input('slug');
        $slug = $slugInput !== '' ? Str::slug($slugInput) : Str::slug($name);

        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('mer_blog_tags', 'slug')->ignore($tagId),
                function ($attribute, $value, $fail) use ($slug): void {
                    if ($slug === '') {
                        $fail('Slug không hợp lệ. Vui lòng nhập slug hoặc name có thể sinh slug.');
                    }
                },
            ],
            'description' => ['nullable', 'string', 'max:4000'],
            'status' => ['required', Rule::in(BaseStatusEnum::values())],
            'parent_id' => [
                'nullable',
                'integer',
                Rule::exists('mer_blog_tags', 'id'),
                function ($attribute, $value, $fail) use ($tagId): void {
                    if ($tagId && (int) $value === (int) $tagId) {
                        $fail('Tag cha không thể là chính nó.');
                    }
                },
            ],
        ];
    }
}
