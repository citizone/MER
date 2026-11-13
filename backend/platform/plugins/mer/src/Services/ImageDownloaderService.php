<?php

namespace Botble\Mer\Services;

use Botble\Media\Facades\RvMedia;
use Exception;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageDownloaderService
{
    protected string $storagePath = 'scraper';

    /**
     * Download ảnh và trả về đường dẫn tương đối trong storage / media.
     */
    public function download(string $imageUrl): ?string
    {
        try {
            if (! filter_var($imageUrl, FILTER_VALIDATE_URL)) {
                return null;
            }

            $parsed = parse_url($imageUrl);
            $referer = ($parsed['scheme'] ?? 'https') . '://' . ($parsed['host'] ?? '');

            // Extension
            $ext = $this->guessExtension($imageUrl);
            if (! in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'])) {
                $ext = 'jpg';
            }

            // Download với header giả lập trình duyệt và Referer chính xác
            $response = Http::withHeaders([
                'User-Agent'      => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept'          => 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
                'Referer'         => $referer . '/',
                'Accept-Language' => 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
            ])
            ->withoutVerifying()
            ->timeout(20)
            ->get($imageUrl);

            if (! $response->successful()) {
                Log::warning("[MER Scraper] HTTP error {$response->status()} downloading: {$imageUrl}");
                return null;
            }

            $content = $response->body();

            // Kiểm tra kích thước tối thiểu (1KB)
            if (strlen($content) < 1024) {
                Log::warning("[MER Scraper] Image too small (<1KB): {$imageUrl}");
                return null;
            }

            // Kiểm tra chữ ký file ảnh (Binary Magic Bytes)
            if (! $this->isValidImageBinary($content)) {
                Log::warning("[MER Scraper] Invalid image binary signature: {$imageUrl}");
                return null;
            }

            // Tạo file tạm để đưa vào RvMedia
            $tempDir = sys_get_temp_dir() . '/mer_scraper';
            if (! is_dir($tempDir)) {
                @mkdir($tempDir, 0777, true);
            }

            $tempFile = $tempDir . '/' . Str::uuid() . '.' . $ext;
            file_put_contents($tempFile, $content);

            // Ưu tiên 1: Sử dụng RvMedia để tự động tạo Thumbnail và lưu vào thư viện Media của Botble CMS
            if (class_exists(RvMedia::class)) {
                try {
                    $result = RvMedia::uploadFromPath($tempFile, 0, 'posts');
                    @unlink($tempFile);

                    if (! ($result['error'] ?? true) && isset($result['data']->url)) {
                        return $result['data']->url;
                    }
                } catch (Exception $e) {
                    Log::warning('[MER Scraper] RvMedia upload failed, using fallback: ' . $e->getMessage());
                }
            }

            @unlink($tempFile);

            // Fallback 2: Lưu trực tiếp vào public storage
            $year = now()->format('Y');
            $month = now()->format('m');
            $filename = Str::uuid() . '.' . $ext;
            $relativePath = "{$this->storagePath}/{$year}/{$month}/{$filename}";

            Storage::disk('public')->put($relativePath, $content);
            self::ensureThumbnails($relativePath);

            return $relativePath;
        } catch (Exception $e) {
            Log::warning('[MER Scraper] Image download failed: ' . $imageUrl . ' — ' . $e->getMessage());

            return null;
        }
    }

    /**
     * Tự động sinh thumbnail cho ảnh để template không bị lỗi 404 và nén kích thước thực tế với GD/WebP.
     */
    public static function ensureThumbnails(string $relativePath): void
    {
        $cleanPath = ltrim($relativePath, '/');
        $fullPath = storage_path('app/public/' . $cleanPath);

        if (! file_exists($fullPath)) {
            $fullPath = public_path('storage/' . $cleanPath);
        }

        if (! file_exists($fullPath) || ! is_file($fullPath)) {
            return;
        }

        $dir = dirname($fullPath);
        $filename = pathinfo($fullPath, PATHINFO_FILENAME);
        $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));

        $sizes = [
            '150x150' => [150, 150],
            '300x300' => [300, 300],
            '790x510' => [790, 510],
            '500x500' => [500, 500],
            '600x600' => [600, 600],
            'thumb'   => [150, 150],
            'small'   => [300, 300],
            'medium'  => [790, 510],
        ];

        foreach ($sizes as $sizeName => [$targetW, $targetH]) {
            $thumbFile = "{$dir}/{$filename}-{$sizeName}.{$ext}";
            if (file_exists($thumbFile) && filesize($thumbFile) > 0) {
                continue;
            }

            $resized = self::resizeImage($fullPath, $thumbFile, $targetW, $targetH, $ext);
            if (! $resized) {
                @copy($fullPath, $thumbFile);
            }
        }
    }

    /**
     * Nén và resize ảnh về kích thước chuẩn theo tỷ lệ aspect ratio
     */
    protected static function resizeImage(string $src, string $dst, int $targetW, int $targetH, string $ext): bool
    {
        if (! extension_loaded('gd')) {
            return false;
        }

        try {
            $imageInfo = @getimagesize($src);
            if (! $imageInfo) {
                return false;
            }

            [$origW, $origH, $type] = $imageInfo;
            if ($origW <= 0 || $origH <= 0) {
                return false;
            }

            $sourceImage = match ($type) {
                IMAGETYPE_JPEG => @imagecreatefromjpeg($src),
                IMAGETYPE_PNG => @imagecreatefrompng($src),
                IMAGETYPE_WEBP => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($src) : null,
                IMAGETYPE_GIF => @imagecreatefromgif($src),
                default => null,
            };

            if (! $sourceImage) {
                return false;
            }

            $srcRatio = $origW / $origH;
            $dstRatio = $targetW / $targetH;

            if ($srcRatio > $dstRatio) {
                $cropH = $origH;
                $cropW = (int) ($origH * $dstRatio);
                $cropX = (int) (($origW - $cropW) / 2);
                $cropY = 0;
            } else {
                $cropW = $origW;
                $cropH = (int) ($origW / $dstRatio);
                $cropX = 0;
                $cropY = (int) (($origH - $cropH) / 2);
            }

            $destImage = imagecreatetruecolor($targetW, $targetH);

            if ($type === IMAGETYPE_PNG || $type === IMAGETYPE_WEBP) {
                imagealphablending($destImage, false);
                imagesavealpha($destImage, true);
            }

            imagecopyresampled($destImage, $sourceImage, 0, 0, $cropX, $cropY, $targetW, $targetH, $cropW, $cropH);

            $success = match ($type) {
                IMAGETYPE_PNG => @imagepng($destImage, $dst, 6),
                IMAGETYPE_WEBP => function_exists('imagewebp') ? @imagewebp($destImage, $dst, 82) : false,
                IMAGETYPE_GIF => @imagegif($destImage, $dst),
                default => @imagejpeg($destImage, $dst, 82),
            };

            imagedestroy($sourceImage);
            imagedestroy($destImage);

            return (bool) $success;
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Download nhiều ảnh, trả về mảng [url => storagePath].
     */
    public function downloadMultiple(array $imageUrls): array
    {
        $results = [];

        foreach ($imageUrls as $url) {
            $path = $this->download($url);

            if ($path) {
                $results[$url] = $path;
            }
        }

        return $results;
    }

    /**
     * Kiểm tra magic bytes của ảnh.
     */
    protected function isValidImageBinary(string $data): bool
    {
        // JPEG: FF D8 FF
        if (str_starts_with($data, "\xFF\xD8\xFF")) {
            return true;
        }
        // PNG: 89 50 4E 47
        if (str_starts_with($data, "\x89PNG\r\n\x1a\n")) {
            return true;
        }
        // GIF: GIF87a hoặc GIF89a
        if (str_starts_with($data, 'GIF87a') || str_starts_with($data, 'GIF89a')) {
            return true;
        }
        // WebP: RIFF....WEBP
        if (str_starts_with($data, 'RIFF') && str_contains(substr($data, 8, 8), 'WEBP')) {
            return true;
        }

        return false;
    }

    protected function guessExtension(string $url): string
    {
        $path = parse_url($url, PHP_URL_PATH) ?? '';
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));

        // Xóa query string nếu có trong extension
        $ext = preg_replace('/[^a-z0-9].*/', '', $ext);

        return $ext ?: 'jpg';
    }
}
