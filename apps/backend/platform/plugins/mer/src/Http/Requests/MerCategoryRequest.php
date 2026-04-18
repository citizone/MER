<?php

namespace Botble\Mer\Http\Requests;

use Botble\Support\Http\Requests\Request;

class MerCategoryRequest extends Request
{
    public function rules(): array
    {
        return [
            'name'    => 'required|string|max:255',
            'slug'    => 'nullable|string|max:255',
            'image_url' => 'nullable|string|max:500',
            'content' => 'nullable|string',
            'note'    => 'nullable|string|max:1000',
            'status'  => 'required|in:active,inactive',
            'order'   => 'nullable|integer|min:0',
        ];
    }
}
