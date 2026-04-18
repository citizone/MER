<?php

namespace Botble\Mer\Http\Requests;

use Botble\Support\Http\Requests\Request;
use Illuminate\Validation\Rule;

class MerProductCategoryRequest extends Request
{
    public function rules(): array
    {
        $categoryId = $this->route('product_category');

        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('mer_product_categories', 'slug')->ignore($categoryId)],
            'description' => ['nullable', 'string', 'max:5000'],
            'parent_id' => ['nullable', 'integer', Rule::exists('mer_product_categories', 'id')],
            'image_url' => ['nullable', 'string', 'max:500'],
            'is_featured' => ['nullable', 'boolean'],
            'status' => ['required', 'string', Rule::in(['published', 'draft', 'pending'])],
            'order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
