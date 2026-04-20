<?php

namespace Botble\Mer\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class MerProductImageHelper
{
    public const BASE_DIRECTORY = 'images/mer-products';

    public static function storeUploadedFile(UploadedFile $file, string $prefix = 'product'): string
    {
        $directory = self::ensureWritableDirectory();

        $originalName = pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME);
        $baseName = Str::slug($originalName) ?: Str::slug($prefix) ?: 'image';
        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'jpg');

        $fileName = sprintf(
            '%s-%s-%s.%s',
            $baseName,
            now()->format('YmdHis'),
            Str::lower(Str::random(12)),
            $extension
        );

        $file->move($directory, $fileName);
        @chmod($directory . DIRECTORY_SEPARATOR . $fileName, 0644);

        return self::BASE_DIRECTORY . '/' . $fileName;
    }

    public static function publishFromSource(string $sourceAbsolutePath, string $productSlug, int $position): ?string
    {
        if (! is_file($sourceAbsolutePath)) {
            return null;
        }

        $directory = self::ensureWritableDirectory();

        $extension = strtolower(pathinfo($sourceAbsolutePath, PATHINFO_EXTENSION) ?: 'jpg');
        $safeSlug = Str::slug($productSlug) ?: 'product';
        $hash = substr(sha1($sourceAbsolutePath), 0, 10);

        $fileName = sprintf('%s-%02d-%s.%s', $safeSlug, $position + 1, $hash, $extension);
        $destinationPath = $directory . DIRECTORY_SEPARATOR . $fileName;

        if (! is_file($destinationPath)) {
            File::copy($sourceAbsolutePath, $destinationPath);
            @chmod($destinationPath, 0644);
        }

        return self::BASE_DIRECTORY . '/' . $fileName;
    }

    public static function normalizePath(?string $path): ?string
    {
        $value = trim((string) $path);

        if ($value === '') {
            return null;
        }

        if (Str::startsWith($value, ['http://', 'https://'])) {
            $host = parse_url($value, PHP_URL_HOST);
            $appHost = parse_url(url('/'), PHP_URL_HOST);

            if (
                is_string($host)
                && $host !== ''
                && is_string($appHost)
                && $appHost !== ''
                && strcasecmp($host, $appHost) !== 0
            ) {
                return $value;
            }

            $parsedPath = parse_url($value, PHP_URL_PATH);

            if (! is_string($parsedPath) || trim($parsedPath) === '') {
                return $value;
            }

            $value = $parsedPath;
        }

        $value = str_replace('\\', '/', urldecode($value));
        $value = ltrim($value, '/');

        if (Str::startsWith($value, 'public/storage/')) {
            $value = Str::after($value, 'public/storage/');
        } elseif (Str::startsWith($value, 'storage/')) {
            $value = Str::after($value, 'storage/');
        }

        return $value !== '' ? $value : null;
    }

    public static function toPublicUrl(?string $path): ?string
    {
        $normalized = self::normalizePath($path);

        if (! $normalized) {
            return null;
        }

        if (Str::startsWith($normalized, ['http://', 'https://'])) {
            return $normalized;
        }

        if (Str::startsWith($normalized, MerMediaStorage::BASE_DIRECTORY . '/')) {
            return MerMediaStorage::toPublicUrl($normalized);
        }

        if (Str::startsWith($normalized, 'storage/')) {
            return url('/' . ltrim($normalized, '/'));
        }

        return url('/' . ltrim($normalized, '/'));
    }

    protected static function ensureWritableDirectory(): string
    {
        $directory = public_path(self::BASE_DIRECTORY);

        File::ensureDirectoryExists($directory, 0777, true);
        @chmod($directory, 0777);

        if (! is_writable($directory)) {
            @chmod($directory, 0777);
        }

        return $directory;
    }
}
