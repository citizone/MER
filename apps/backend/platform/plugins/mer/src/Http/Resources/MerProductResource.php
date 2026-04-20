<?php

namespace Botble\Mer\Http\Resources;

use Botble\Mer\Models\MerMediaUsage;
use Botble\Mer\Support\MerProductImageHelper;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class MerProductResource extends JsonResource
{
    public function toArray($request): array
    {
        [$mainMedia, $galleryItems] = $this->resolveMediaPayload();
        $gallery = array_values(array_filter(array_map(
            fn (array $item): ?string => $item['url'] ?? null,
            $galleryItems
        )));
        $galleryPaths = array_values(array_filter(array_map(
            fn (array $item): ?string => $item['path'] ?? null,
            $galleryItems
        )));
        $galleryMediaFileIds = array_values(array_filter(array_map(
            fn (array $item): ?int => isset($item['media_file_id']) ? (int) $item['media_file_id'] : null,
            $galleryItems
        )));

        $mainImage = $mainMedia['url'] ?? null;
        $excerptSource = trim((string) ($this->description ?: strip_tags((string) $this->content)));

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'content' => $this->content,
            'excerpt' => Str::limit($excerptSource, 220, '...'),
            'sku' => $this->sku,
            'price' => [
                'original' => (float) $this->price,
                'sale' => $this->sale_price !== null ? (float) $this->sale_price : null,
                'final' => (float) $this->final_price,
                'discount_percent' => $this->discount_percent,
                'updated_at' => $this->last_price_update_at?->toIso8601String(),
            ],
            'stock' => [
                'quantity' => $this->quantity,
                'in_stock' => $this->isInStock(),
            ],
            'status' => $this->status,
            'is_featured' => $this->is_featured,
            'category' => $this->category ? [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ] : null,
            'images' => [
                'main' => $mainImage,
                'main_path' => $mainMedia['path'] ?? null,
                'main_media_file_id' => $mainMedia['media_file_id'] ?? null,
                'main_media' => ($mainMedia['path'] ?? null) || ($mainMedia['media_file_id'] ?? null) ? $mainMedia : null,
                'gallery' => $gallery,
                'gallery_paths' => $galleryPaths,
                'gallery_media_file_ids' => $galleryMediaFileIds,
                'gallery_items' => $galleryItems,
            ],
            'order' => $this->order,
            'last_price_update_at' => $this->last_price_update_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array{0: array<string, mixed>, 1: array<int, array<string, mixed>>}
     */
    protected function resolveMediaPayload(): array
    {
        $usages = $this->relationLoaded('mediaUsages')
            ? ($this->mediaUsages instanceof Collection ? $this->mediaUsages : collect($this->mediaUsages))
            : collect();

        $mainUsage = $usages->first(
            fn ($usage) => $usage instanceof MerMediaUsage && $usage->usage_type === MerMediaUsage::USAGE_MAIN
        );

        $mainMediaFileId = $this->image_media_file_id ? (int) $this->image_media_file_id : null;

        if (! $mainMediaFileId && $mainUsage?->media_file_id) {
            $mainMediaFileId = (int) $mainUsage->media_file_id;
        }

        $mainPath = MerProductImageHelper::normalizePath(
            (string) (
                $this->image
                ?: $mainUsage?->path
                ?: ''
            )
        );

        $mainMedia = $this->formatMediaItem(
            mediaFileId: $mainMediaFileId,
            path: $mainPath,
            position: 0
        );

        $galleryItems = [];
        $seenPaths = [];
        $position = 0;

        $galleryUsages = $usages
            ->filter(fn ($usage) => $usage instanceof MerMediaUsage && $usage->usage_type === MerMediaUsage::USAGE_GALLERY)
            ->sortBy('position')
            ->values();

        foreach ($galleryUsages as $usage) {
            $path = MerProductImageHelper::normalizePath((string) ($usage->path ?: ''));

            if (! $path) {
                continue;
            }

            $seenPaths[] = $path;
            $galleryItems[] = $this->formatMediaItem(
                mediaFileId: $usage->media_file_id ? (int) $usage->media_file_id : null,
                path: $path,
                position: (int) ($usage->position ?? $position++)
            );
        }

        foreach ($this->images ?? [] as $fallbackPath) {
            if (! is_string($fallbackPath)) {
                continue;
            }

            $path = MerProductImageHelper::normalizePath($fallbackPath);

            if (! $path || in_array($path, $seenPaths, true)) {
                continue;
            }

            $seenPaths[] = $path;
            $galleryItems[] = $this->formatMediaItem(
                mediaFileId: null,
                path: $path,
                position: $position++
            );
        }

        return [$mainMedia, array_values($galleryItems)];
    }

    protected function formatMediaItem(
        ?int $mediaFileId,
        ?string $path,
        int $position,
        ?string $name = null,
        ?string $thumb = null
    ): array {
        $normalizedPath = MerProductImageHelper::normalizePath($path);

        return [
            'media_file_id' => $mediaFileId,
            'path' => $normalizedPath,
            'url' => MerProductImageHelper::toPublicUrl($normalizedPath),
            'position' => $position,
            'name' => $name ?: ($normalizedPath ? basename($normalizedPath) : null),
            'thumb' => $thumb ?: MerProductImageHelper::toPublicUrl($normalizedPath),
        ];
    }
}
