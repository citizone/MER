<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerMediaAlbum;
use Botble\Mer\Models\MerMediaAlbumItem;
use Botble\Mer\Models\MerMediaUsage;
use Botble\Mer\Support\MerMediaStorage;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MerMediaController extends BaseController
{
    public function index(Request $request): View
    {
        $this->pageTitle('MER Media');

        $selectedAlbumId = max((int) $request->input('album_id', 0), 0);
        $selectedAlbum = null;

        if ($selectedAlbumId > 0) {
            $selectedAlbum = MerMediaAlbum::query()
                ->withCount('items')
                ->with(['items' => fn ($query) => $query->orderBy('position')])
                ->find($selectedAlbumId);
        }

        if (! $selectedAlbum) {
            $selectedAlbum = MerMediaAlbum::query()
                ->withCount('items')
                ->with(['items' => fn ($query) => $query->orderBy('position')])
                ->latest('id')
                ->first();
        }

        $stats = [
            'albums_total' => (int) MerMediaAlbum::query()->count(),
            'album_items_total' => (int) MerMediaAlbumItem::query()->count(),
            'usages_total' => (int) MerMediaUsage::query()->count(),
            'media_files_total' => (int) MerMediaAlbumItem::query()
                ->whereNotNull('path')
                ->distinct('path')
                ->count('path'),
        ];

        $albums = MerMediaAlbum::query()
            ->withCount('items')
            ->latest('id')
            ->get(['id', 'name', 'slug', 'description', 'created_at']);

        $recentUsages = MerMediaUsage::query()
            ->latest('id')
            ->limit(12)
            ->get(['id', 'entity_type', 'entity_id', 'usage_type', 'media_file_id', 'path', 'created_at']);

        $selectedAlbumItems = collect($selectedAlbum?->items ?? [])
            ->map(function (MerMediaAlbumItem $item): array {
                $path = MerMediaStorage::normalizePath($item->path);

                return [
                    'id' => (int) $item->id,
                    'path' => $path,
                    'url' => MerMediaStorage::toPublicUrl($path),
                    'position' => (int) $item->position,
                    'created_at' => $item->created_at?->format('Y-m-d H:i:s'),
                ];
            })
            ->filter(fn (array $item): bool => ! empty($item['path']))
            ->values()
            ->all();

        return view(
            'plugins/mer::media.index',
            compact('stats', 'albums', 'recentUsages', 'selectedAlbum', 'selectedAlbumItems')
        );
    }

    public function storeAlbum(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:191'],
            'slug' => ['nullable', 'string', 'max:191'],
            'description' => ['nullable', 'string', 'max:5000'],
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
            'created_by' => auth()->id(),
        ]);

        return redirect()
            ->route('mer.media.index', ['album_id' => $album->id])
            ->with('success_msg', sprintf('Album "%s" has been created.', $album->name));
    }

    public function updateAlbum(Request $request, MerMediaAlbum $album): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:191'],
            'description' => ['nullable', 'string', 'max:5000'],
        ]);

        $album->fill([
            'name' => (string) $validated['name'],
            'description' => $validated['description'] ?? null,
        ])->save();

        return redirect()
            ->route('mer.media.index', ['album_id' => $album->id])
            ->with('success_msg', sprintf('Album "%s" updated.', $album->name));
    }

    public function uploadAlbumFiles(Request $request, MerMediaAlbum $album): RedirectResponse
    {
        $request->validate([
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

        $position = (int) MerMediaAlbumItem::query()
            ->where('album_id', $album->id)
            ->max('position');

        $uploadedCount = 0;

        foreach ($files as $file) {
            if (! $file instanceof UploadedFile) {
                continue;
            }

            $originalName = $file->getClientOriginalName();
            $fileSize = $file->getSize();
            $mimeType = $file->getClientMimeType() ?: $file->getMimeType();

            $path = MerMediaStorage::storeUploadedFile($file, $album->slug ?: 'uploads');

            MerMediaAlbumItem::query()->create([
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

            $uploadedCount++;
        }

        return redirect()
            ->route('mer.media.index', ['album_id' => $album->id])
            ->with('success_msg', sprintf('Uploaded %d image(s) to album "%s".', $uploadedCount, $album->name));
    }

    public function updateAlbumPositions(Request $request, MerMediaAlbum $album): RedirectResponse
    {
        $validated = $request->validate([
            'positions' => ['required', 'array'],
            'positions.*' => ['required', 'integer', 'min:1'],
        ]);

        $positions = $validated['positions'];
        $itemIds = array_map('intval', array_keys($positions));

        $items = MerMediaAlbumItem::query()
            ->where('album_id', $album->id)
            ->whereIn('id', $itemIds)
            ->get(['id']);

        foreach ($items as $item) {
            $position = (int) ($positions[(string) $item->id] ?? $positions[$item->id] ?? 0);
            if ($position <= 0) {
                continue;
            }

            $item->position = $position;
            $item->save();
        }

        return redirect()
            ->route('mer.media.index', ['album_id' => $album->id])
            ->with('success_msg', 'Album image positions updated.');
    }

    public function updateAlbumItemPosition(
        Request $request,
        MerMediaAlbum $album,
        MerMediaAlbumItem $item
    ): RedirectResponse {
        if ((int) $item->album_id !== (int) $album->id) {
            return redirect()
                ->route('mer.media.index', ['album_id' => $album->id])
                ->with('error_msg', 'Invalid album item.');
        }

        $validated = $request->validate([
            'position' => ['required', 'integer', 'min:1'],
        ]);

        $item->position = (int) $validated['position'];
        $item->save();

        return redirect()
            ->route('mer.media.index', ['album_id' => $album->id])
            ->with('success_msg', 'Image position updated.');
    }

    public function destroyAlbumItem(MerMediaAlbum $album, MerMediaAlbumItem $item): RedirectResponse
    {
        if ((int) $item->album_id !== (int) $album->id) {
            return redirect()
                ->route('mer.media.index', ['album_id' => $album->id])
                ->with('error_msg', 'Invalid album item.');
        }

        MerMediaStorage::deleteFile($item->path);
        $item->delete();

        return redirect()
            ->route('mer.media.index', ['album_id' => $album->id])
            ->with('success_msg', 'Image removed from album.');
    }

    public function destroyAlbum(MerMediaAlbum $album): RedirectResponse
    {
        $albumName = (string) $album->name;

        $items = MerMediaAlbumItem::query()
            ->where('album_id', $album->id)
            ->get(['path']);

        foreach ($items as $item) {
            MerMediaStorage::deleteFile($item->path);
        }

        $album->delete();

        return redirect()
            ->route('mer.media.index')
            ->with('success_msg', sprintf('Album "%s" deleted successfully.', $albumName));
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
}
