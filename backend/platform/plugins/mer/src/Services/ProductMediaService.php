<?php

namespace Botble\Mer\Services;

use Botble\Media\Facades\RvMedia;
use Botble\Media\Models\MediaFile;
use Botble\Media\Models\MediaFolder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductMediaService
{
    /**
     * Lấy hoặc tạo mới thư mục 'products' trong Media Library của Botble.
     */
    public static function getOrCreateProductsFolder(): int
    {
        if (! class_exists(MediaFolder::class)) {
            return 0;
        }

        try {
            $folder = MediaFolder::query()->firstOrCreate(
                ['slug' => 'products'],
                ['name' => 'products', 'user_id' => 0]
            );

            return (int) $folder->id;
        } catch (\Throwable) {
            return 0;
        }
    }

    /**
     * Tải lên danh sách file từ form (UploadedFile) vào Media Library.
     *
     * @param array<UploadedFile> $files
     * @return array Danh sách đường dẫn tương đối đã lưu
     */
    public static function uploadFiles(array $files, ?int $folderId = null): array
    {
        if (empty($files)) {
            return [];
        }

        $folderId = $folderId ?? self::getOrCreateProductsFolder();
        $savedPaths = [];

        foreach ($files as $file) {
            if ($file instanceof UploadedFile && $file->isValid()) {
                try {
                    $result = RvMedia::handleUpload($file, $folderId);
                    if (! ($result['error'] ?? true) && isset($result['data']->url)) {
                        $savedPaths[] = $result['data']->url;
                    }
                } catch (\Throwable $e) {
                    Log::warning('[MER ProductMediaService] Upload file error: ' . $e->getMessage());
                }
            }
        }

        return $savedPaths;
    }

    /**
     * Tải nhiều ảnh từ URL về lưu vào Media và đổi tên chuẩn SEO với chất lượng cao nhất.
     */
    public static function downloadImagesFromUrls(
        array $urls,
        string $productName,
        ?int $folderId = null,
        int $maxImages = 10
    ): array {
        $downloadedPaths = [];
        $slugName = Str::slug($productName);
        $folderId = $folderId ?? self::getOrCreateProductsFolder();

        foreach (array_slice($urls, 0, $maxImages) as $index => $rawUrl) {
            if (empty($rawUrl)) {
                continue;
            }

            if (str_starts_with($rawUrl, '//')) {
                $rawUrl = 'https:' . $rawUrl;
            }

            try {
                $extension = pathinfo((string) parse_url($rawUrl, PHP_URL_PATH), PATHINFO_EXTENSION);
                if (empty($extension) || ! in_array(strtolower($extension), ['jpg', 'jpeg', 'png', 'webp', 'gif'])) {
                    $extension = 'jpg';
                }

                // Dùng hash của URL để tái sử dụng ảnh đã tải, tránh tải lại trùng lặp
                $urlHash = substr(md5($rawUrl), 0, 8);
                $fileName = $slugName . '-' . ($index + 1) . '-' . $urlHash . '.' . $extension;
                $storagePath = 'products/' . $fileName;

                if (Storage::disk('public')->exists($storagePath)) {
                    $downloadedPaths[] = $storagePath;
                    continue;
                }

                $binary = self::fetchBinaryFromUrl($rawUrl);
                if (! $binary || strlen($binary) < 500) {
                    continue;
                }

                Storage::disk('public')->put($storagePath, $binary);

                $mimeType = match (strtolower($extension)) {
                    'png' => 'image/png',
                    'webp' => 'image/webp',
                    'gif' => 'image/gif',
                    default => 'image/jpeg',
                };

                if (class_exists(MediaFile::class)) {
                    MediaFile::query()->firstOrCreate(
                        ['url' => $storagePath],
                        [
                            'name'      => pathinfo($fileName, PATHINFO_FILENAME),
                            'folder_id' => $folderId,
                            'mime_type' => $mimeType,
                            'size'      => strlen($binary),
                            'user_id'   => 0,
                        ]
                    );
                }

                self::generateThumbnails($storagePath, $binary);

                $downloadedPaths[] = $storagePath;
            } catch (\Throwable $e) {
                Log::warning("[MER ProductMediaService] Download error for {$rawUrl}: " . $e->getMessage());
            }
        }

        return $downloadedPaths;
    }

    /**
     * Tải nội dung nhị phân của ảnh qua HTTP.
     */
    protected static function fetchBinaryFromUrl(string $url): ?string
    {
        try {
            $response = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept'     => 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
            ])
            ->withoutVerifying()
            ->timeout(20)
            ->get($url);

            if ($response->successful() && strlen($response->body()) > 500) {
                return $response->body();
            }
        } catch (\Throwable) {
            // bỏ qua lỗi
        }

        return null;
    }

    /**
     * Tự động sinh các kích thước thumbnail thông dụng của Botble CMS nếu can thiệp GD / Imagick.
     */
    protected static function generateThumbnails(string $storagePath, string $binary): void
    {
        if (! extension_loaded('gd') || strlen($binary) < 1000) {
            return;
        }

        $fullPath = Storage::disk('public')->path($storagePath);
        $dir = dirname($fullPath);
        $filename = pathinfo($fullPath, PATHINFO_FILENAME);
        $ext = pathinfo($fullPath, PATHINFO_EXTENSION);

        $sizes = [
            '150x150' => [150, 150],
            '300x300' => [300, 300],
            '790x510' => [790, 510],
        ];

        try {
            $src = @imagecreatefromstring($binary);
            if (! $src) {
                return;
            }

            $srcW = imagesx($src);
            $srcH = imagesy($src);

            foreach ($sizes as $suffix => [$targetW, $targetH]) {
                $thumbPath = "{$dir}/{$filename}-{$suffix}.{$ext}";
                if (file_exists($thumbPath)) {
                    continue;
                }

                $thumb = imagecreatetruecolor($targetW, $targetH);
                if (in_array(strtolower($ext), ['png', 'webp', 'gif'])) {
                    imagealphablending($thumb, false);
                    imagesavealpha($thumb, true);
                }

                imagecopyresampled($thumb, $src, 0, 0, 0, 0, $targetW, $targetH, $srcW, $srcH);

                match (strtolower($ext)) {
                    'png'  => imagepng($thumb, $thumbPath, 8),
                    'webp' => function_exists('imagewebp') ? imagewebp($thumb, $thumbPath, 85) : imagejpeg($thumb, $thumbPath, 85),
                    default => imagejpeg($thumb, $thumbPath, 85),
                };

                imagedestroy($thumb);
            }

            imagedestroy($src);
        } catch (\Throwable) {
            // Silent fallback nếu GD gặp lỗi
        }
    }
}
