<?php

namespace Botble\Mer\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class MerMediaStorage
{
    public const BASE_DIRECTORY = 'mer-media';

    public static function storeUploadedFile(UploadedFile $file, string $scope = 'uploads'): string
    {
        $safeScope = Str::slug($scope) ?: 'uploads';
        $directory = self::ensureDirectory($safeScope);

        $baseName = pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME);
        $baseName = Str::slug($baseName) ?: 'image';
        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'jpg');

        $fileName = sprintf(
            '%s-%s-%s.%s',
            $baseName,
            now()->format('YmdHis'),
            Str::lower(Str::random(10)),
            $extension
        );

        $file->move($directory, $fileName);
        @chmod($directory . DIRECTORY_SEPARATOR . $fileName, 0644);

        return self::BASE_DIRECTORY . '/' . $safeScope . '/' . $fileName;
    }

    public static function normalizePath(?string $path): ?string
    {
        $value = trim((string) $path);

        if ($value === '') {
            return null;
        }

        if (Str::startsWith($value, ['http://', 'https://'])) {
            $parsedPath = parse_url($value, PHP_URL_PATH);

            if (is_string($parsedPath) && $parsedPath !== '') {
                $value = $parsedPath;
            }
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

        if (Str::startsWith($normalized, self::BASE_DIRECTORY . '/')) {
            return url('/storage/' . $normalized);
        }

        return url('/' . ltrim($normalized, '/'));
    }

    public static function deleteFile(?string $path): bool
    {
        $normalized = self::normalizePath($path);

        if (! $normalized || ! Str::startsWith($normalized, self::BASE_DIRECTORY . '/')) {
            return false;
        }

        $absolutePath = public_path('storage/' . $normalized);

        if (! is_file($absolutePath)) {
            return false;
        }

        return @unlink($absolutePath);
    }

    protected static function ensureDirectory(string $scope): string
    {
        $directory = public_path('storage/' . self::BASE_DIRECTORY . '/' . $scope);

        File::ensureDirectoryExists($directory, 0777, true);
        @chmod($directory, 0777);

        return $directory;
    }
}

