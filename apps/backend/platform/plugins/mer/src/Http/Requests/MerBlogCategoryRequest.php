<?php

namespace Botble\Mer\Http\Requests;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Support\Http\Requests\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class MerBlogCategoryRequest extends Request
{
    public function rules(): array
    {
        $category = $this->route('category');
        $categoryId = is_object($category) ? $category->getKey() : $category;
        $name = (string) $this->input('name');
        $slugInput = (string) $this->input('slug');
        $slug = $slugInput !== '' ? Str::slug($slugInput) : Str::slug($name);

        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('mer_blog_categories', 'slug')->ignore($categoryId),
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
                Rule::exists('mer_blog_categories', 'id'),
                function ($attribute, $value, $fail) use ($categoryId): void {
                    if ($categoryId && (int) $value === (int) $categoryId) {
                        $fail('Danh mục cha không thể là chính nó.');
                    }
                },
            ],
        ];
    }
}
