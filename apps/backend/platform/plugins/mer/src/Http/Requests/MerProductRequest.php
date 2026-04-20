<?php

namespace Botble\Mer\Http\Requests;

use Botble\Mer\Models\MerProduct;
use Botble\Support\Http\Requests\Request;
use Illuminate\Validation\Rule;

class MerProductRequest extends Request
{
    protected function prepareForValidation(): void
    {
        if ($this->exists('images')) {
            $images = $this->input('images');

            if (is_array($images)) {
                $this->merge(['images' => $this->normalizeRawImageValues($images)]);
            } elseif (is_string($images)) {
                $this->merge(['images' => $this->parseImagesFromString($images)]);
            } elseif ($images !== null) {
                $this->merge(['images' => []]);
            }
        }

        $this->normalizeImageMediaIdsInput();
    }

    public function rules(): array
    {
        $routeProduct = $this->route('product_category');
        $productId = match (true) {
            $routeProduct instanceof MerProduct => (int) $routeProduct->getKey(),
            is_numeric($routeProduct) => (int) $routeProduct,
            default => null,
        };

        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('mer_products', 'slug')->ignore($productId)],
            'description' => ['nullable', 'string', 'max:5000'],
            'content' => ['nullable', 'string'],
            'sku' => ['nullable', 'string', 'max:255', Rule::unique('mer_products', 'sku')->ignore($productId)],
            'price' => ['required', 'numeric', 'min:0'],
            'sale_price' => ['nullable', 'numeric', 'min:0', 'lt:price'],
            'quantity' => ['nullable', 'integer', 'min:0'],
            'status' => ['required', Rule::in(['published', 'draft', 'pending'])],
            'is_featured' => ['nullable', 'boolean'],
            'category_id' => ['nullable', 'integer', Rule::exists('mer_categories', 'id')],
            'image' => ['nullable', 'string', 'max:500'],
            'image_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
            'image_media_file_id' => ['nullable', 'integer'],
            'image_media_file_ids' => ['nullable', 'array'],
            'image_media_file_ids.*' => ['nullable', 'integer'],
            'images' => ['nullable', 'array'],
            'images.*' => ['nullable', 'string', 'max:500'],
            'gallery_files' => ['nullable', 'array'],
            'gallery_files.*' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
            'order' => ['nullable', 'integer', 'min:0'],
        ];
    }

    protected function normalizeImageMediaIdsInput(): void
    {
        if (! $this->exists('image_media_file_ids')) {
            return;
        }

        $mediaFileIds = $this->input('image_media_file_ids');

        if (is_array($mediaFileIds)) {
            $this->merge([
                'image_media_file_ids' => $this->normalizeRawMediaFileIds($mediaFileIds),
            ]);

            return;
        }

        if (is_string($mediaFileIds)) {
            $decoded = json_decode($mediaFileIds, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $this->merge([
                    'image_media_file_ids' => $this->normalizeRawMediaFileIds($decoded),
                ]);

                return;
            }

            $parts = preg_split('/[\r\n,;]+/', trim($mediaFileIds)) ?: [];
            $this->merge([
                'image_media_file_ids' => $this->normalizeRawMediaFileIds($parts),
            ]);

            return;
        }

        if ($mediaFileIds === null) {
            return;
        }

        $this->merge(['image_media_file_ids' => []]);
    }

    protected function parseImagesFromString(string $raw): array
    {
        $normalized = trim($raw);

        if ($normalized === '') {
            return [];
        }

        $decoded = json_decode($normalized, true);

        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            if (array_is_list($decoded)) {
                return $this->normalizeRawImageValues($decoded);
            }

            if (isset($decoded['images']) && is_array($decoded['images'])) {
                return $this->normalizeRawImageValues($decoded['images']);
            }

            return $this->normalizeRawImageValues(array_values($decoded));
        }

        $parts = preg_split('/[\r\n,;]+/', $normalized) ?: [];

        return $this->normalizeRawImageValues($parts);
    }

    protected function normalizeRawImageValues(array $images): array
    {
        return array_values(array_filter(array_map(function ($path): ?string {
            if (! is_string($path)) {
                return null;
            }

            $trimmed = trim($path);

            return $trimmed !== '' ? $trimmed : null;
        }, $images)));
    }

    protected function normalizeRawMediaFileIds(array $mediaFileIds): array
    {
        return array_values(array_unique(array_filter(array_map(function ($mediaFileId): ?int {
            if ($mediaFileId === null || $mediaFileId === '') {
                return null;
            }

            $parsed = (int) $mediaFileId;

            return $parsed > 0 ? $parsed : null;
        }, $mediaFileIds))));
    }
}
