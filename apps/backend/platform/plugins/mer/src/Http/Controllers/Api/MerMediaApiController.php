<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerMediaAlbum;
use Botble\Mer\Models\MerMediaAlbumItem;
use Botble\Mer\Support\MerMediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
     * @group MER
     * @subgroup Media
 */
class MerMediaApiController extends BaseApiController
{
    /**
     * List MER media albums.
     *
     * @authenticated
     */
    public function albums(Request $request): JsonResponse
    {
        $perPage = $this->resolvePerPage($request, 20, 100);
        $search = trim((string) $request->input('q', ''));

        $query = MerMediaAlbum::query()
            ->withCount('items')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('slug', 'like', '%' . $search . '%');
            });
        }

        $paginator = $query->paginate($perPage);
        $items = collect($paginator->items())
            ->map(fn (MerMediaAlbum $album): array => $this->formatAlbum($album))
            ->values()
            ->all();

        return $this->apiSuccessResponse([
            'items' => $items,
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ], 'MER media albums retrieved successfully');
    }

    /**
     * Create a MER media album.
     *
     * @authenticated
     */
    public function storeAlbum(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:191'],
            'slug' => ['nullable', 'string', 'max:191'],
            'description' => ['nullable', 'string', 'max:5000'],
            'entity_type' => ['nullable', 'string', 'max:120'],
            'entity_id' => ['nullable', 'integer', 'min:1'],
        ]);

        $baseSlug = Str::slug((string) ($validated['slug'] ?? ''))
            ?: Str::slug((string) $validated['name'])
            ?: 'album';
        $slug = $this->resolveUniqueAlbumSlug($baseSlug);

        $album = MerMediaAlbum::query()->create([
            'name' => (string) $validated['name'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'media_folder_id' => null,
            'entity_type' => $validated['entity_type'] ?? null,
            'entity_id' => $validated['entity_id'] ?? null,
            'created_by' => auth()->id(),
        ]);

        return $this->apiSuccessResponse(
            $this->formatAlbum($album->loadCount('items')),
            'MER media album created successfully',
            201
        );
    }

    /**
     * List uploaded media files in MER media library.
     *
     * @authenticated
     */
    public function files(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'album_id' => ['nullable', 'integer', 'exists:mer_media_albums,id'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = $this->resolvePerPage($request, 24, 100);
        $search = trim((string) ($validated['q'] ?? ''));
        $albumId = isset($validated['album_id']) ? (int) $validated['album_id'] : null;

        $query = MerMediaAlbumItem::query()
            ->with('album:id,name,slug')
            ->whereNotNull('path');

        if ($albumId) {
            $query
                ->where('album_id', $albumId)
                ->orderBy('position');
        } else {
            $query->orderByDesc('id');
        }

        if ($search !== '') {
            $query->where('path', 'like', '%' . $search . '%');
        }

        $paginator = $query->paginate($perPage);
        $items = collect($paginator->items())
            ->map(fn (MerMediaAlbumItem $item): array => $this->formatAlbumItem($item))
            ->values()
            ->all();

        return $this->apiSuccessResponse([
            'items' => $items,
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ], 'MER media files retrieved successfully');
    }

    /**
     * Upload one or multiple images into MER media library.
     *
     * @authenticated
     * @bodyParam album_id integer optional Existing album ID. If omitted, files are saved into auto album `general-uploads`.
     * @bodyParam file file optional Single image file (jpg,jpeg,png,webp,gif, max 10MB).
     * @bodyParam files[] file optional Multiple image files (jpg,jpeg,png,webp,gif, max 10MB each).
     */
    public function upload(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'album_id' => ['nullable', 'integer', 'exists:mer_media_albums,id'],
            'files' => ['nullable', 'array', 'min:1'],
            'files.*' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
            'file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
        ]);

        $files = $request->file('files', []);
        if (! is_array($files)) {
            $files = [$files];
        }
        if ($request->hasFile('file')) {
            $files[] = $request->file('file');
        }

        $files = array_values(array_filter($files, fn ($file): bool => $file instanceof UploadedFile));

        if ($files === []) {
            throw ValidationException::withMessages([
                'files' => ['Please upload at least one valid image file.'],
            ]);
        }

        $album = isset($validated['album_id'])
            ? MerMediaAlbum::query()->find((int) $validated['album_id'])
            : null;
        $album = $album ?: $this->resolveDefaultUploadAlbum();

        $position = 0;
        $position = (int) MerMediaAlbumItem::query()
            ->where('album_id', $album->id)
            ->max('position');

        $uploaded = [];

        foreach ($files as $file) {
            if (! $file instanceof UploadedFile) {
                continue;
            }

            $originalName = $file->getClientOriginalName();
            $fileSize = $file->getSize();
            $mimeType = $file->getClientMimeType() ?: $file->getMimeType();

            $path = MerMediaStorage::storeUploadedFile($file, $album->slug ?: 'uploads');

            $item = MerMediaAlbumItem::query()->create([
                'album_id' => (int) $album->id,
                'media_file_id' => null,
                'path' => $path,
                'position' => ++$position,
                'metadata' => [
                    'original_name' => $originalName,
                    'size' => $fileSize,
                    'mime_type' => $mimeType,
                ],
            ]);

            $uploaded[] = $this->formatUploadedPath(
                $path,
                $item,
                $originalName,
                $mimeType,
                $fileSize
            );
        }

        return $this->apiSuccessResponse([
            'items' => $uploaded,
            'album' => $this->formatAlbum($album->fresh('items')),
        ], 'MER media files uploaded successfully', 201);
    }

    /**
     * Attach existing media paths/items into an album.
     *
     * @authenticated
     * @bodyParam paths array optional Image paths to attach.
     * @bodyParam paths[] string optional Image path item.
     * @bodyParam item_ids array optional Existing album item IDs to clone into this album.
     * @bodyParam media_file_ids array optional Backward-compatible alias of item IDs.
     */
    public function attachAlbumItems(Request $request, int $albumId): JsonResponse
    {
        $album = MerMediaAlbum::query()->find($albumId);

        if (! $album) {
            return $this->apiNotFoundResponse('MER media album not found');
        }

        $validated = $request->validate([
            'paths' => ['nullable', 'array', 'min:1'],
            'paths.*' => ['nullable', 'string', 'max:2048'],
            'item_ids' => ['nullable', 'array', 'min:1'],
            'item_ids.*' => ['nullable', 'integer', 'min:1'],
            'media_file_ids' => ['nullable', 'array', 'min:1'],
            'media_file_ids.*' => ['nullable', 'integer', 'min:1'],
        ]);

        $requestedPaths = collect((array) ($validated['paths'] ?? []))
            ->map(fn ($rawPath): ?string => MerMediaStorage::normalizePath((string) $rawPath))
            ->filter()
            ->values();

        $itemIds = collect((array) ($validated['item_ids'] ?? []))
            ->merge((array) ($validated['media_file_ids'] ?? []))
            ->map(fn ($id): int => (int) $id)
            ->filter(fn (int $id): bool => $id > 0)
            ->unique()
            ->values();

        if ($requestedPaths->isEmpty() && $itemIds->isEmpty()) {
            throw ValidationException::withMessages([
                'paths' => ['Please provide at least one image path or item id.'],
            ]);
        }

        $itemPaths = $itemIds->isEmpty()
            ? collect()
            : MerMediaAlbumItem::query()
                ->whereIn('id', $itemIds->all())
                ->orWhereIn('media_file_id', $itemIds->all())
                ->pluck('path')
                ->map(fn ($path): ?string => MerMediaStorage::normalizePath((string) $path))
                ->filter()
                ->values();

        $paths = $requestedPaths
            ->merge($itemPaths)
            ->unique()
            ->values()
            ->all();

        $position = (int) MerMediaAlbumItem::query()
            ->where('album_id', $album->id)
            ->max('position');

        $items = [];

        foreach ($paths as $path) {
            $item = MerMediaAlbumItem::query()->updateOrCreate(
                [
                    'album_id' => $album->id,
                    'path' => $path,
                ],
                [
                    'media_file_id' => null,
                    'position' => ++$position,
                ]
            );

            $items[] = [
                'id' => (int) $item->id,
                'position' => (int) $item->position,
                'media' => $this->formatAlbumItem($item),
            ];
        }

        return $this->apiSuccessResponse([
            'items' => $items,
            'album' => $this->formatAlbum($album->fresh('items')),
        ], 'MER media album items attached successfully');
    }

    protected function resolveUniqueAlbumSlug(string $baseSlug): string
    {
        $candidate = $baseSlug;
        $index = 1;

        while (MerMediaAlbum::query()->where('slug', $candidate)->exists()) {
            $candidate = $baseSlug . '-' . $index++;
        }

        return $candidate;
    }

    protected function resolveDefaultUploadAlbum(): MerMediaAlbum
    {
        $defaultSlug = 'general-uploads';

        $album = MerMediaAlbum::query()
            ->where('slug', $defaultSlug)
            ->first();

        if ($album) {
            return $album;
        }

        return MerMediaAlbum::query()->create([
            'name' => 'General Uploads',
            'slug' => $this->resolveUniqueAlbumSlug($defaultSlug),
            'description' => 'Auto-created album for uploads without explicit album selection.',
            'media_folder_id' => null,
            'entity_type' => null,
            'entity_id' => null,
            'created_by' => auth()->id(),
        ]);
    }

    protected function formatAlbum(MerMediaAlbum $album): array
    {
        return [
            'id' => (int) $album->id,
            'name' => (string) $album->name,
            'slug' => (string) $album->slug,
            'description' => $album->description,
            'media_folder_id' => $album->media_folder_id ? (int) $album->media_folder_id : null,
            'entity_type' => $album->entity_type,
            'entity_id' => $album->entity_id ? (int) $album->entity_id : null,
            'items_count' => (int) ($album->items_count ?? $album->items()->count()),
            'created_at' => $album->created_at?->toIso8601String(),
            'updated_at' => $album->updated_at?->toIso8601String(),
        ];
    }

    protected function formatAlbumItem(MerMediaAlbumItem $item): array
    {
        $path = MerMediaStorage::normalizePath($item->path);
        $name = $path ? basename($path) : ('item-' . $item->id);

        return [
            'id' => (int) $item->id,
            'item_id' => (int) $item->id,
            'media_file_id' => $item->media_file_id ? (int) $item->media_file_id : null,
            'name' => $name,
            'path' => $path,
            'url' => MerMediaStorage::toPublicUrl($path),
            'thumb' => MerMediaStorage::toPublicUrl($path),
            'mime_type' => data_get($item->metadata, 'mime_type'),
            'size' => data_get($item->metadata, 'size'),
            'position' => (int) $item->position,
            'album_id' => (int) $item->album_id,
            'album' => $item->relationLoaded('album') && $item->album
                ? [
                    'id' => (int) $item->album->id,
                    'name' => (string) $item->album->name,
                    'slug' => (string) $item->album->slug,
                ]
                : null,
            'created_at' => $item->created_at?->toIso8601String(),
            'updated_at' => $item->updated_at?->toIso8601String(),
        ];
    }

    protected function formatUploadedPath(
        string $path,
        ?MerMediaAlbumItem $item,
        string $originalName,
        ?string $mimeType,
        ?int $fileSize
    ): array {
        $normalizedPath = MerMediaStorage::normalizePath($path);

        return [
            'id' => $item?->id ? (int) $item->id : null,
            'item_id' => $item?->id ? (int) $item->id : null,
            'media_file_id' => null,
            'name' => basename((string) $normalizedPath) ?: $originalName,
            'path' => $normalizedPath,
            'url' => MerMediaStorage::toPublicUrl($normalizedPath),
            'thumb' => MerMediaStorage::toPublicUrl($normalizedPath),
            'mime_type' => $mimeType,
            'size' => $fileSize,
            'position' => $item ? (int) $item->position : null,
            'album_id' => $item ? (int) $item->album_id : null,
        ];
    }
}
