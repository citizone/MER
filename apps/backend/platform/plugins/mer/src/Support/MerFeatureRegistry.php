<?php

namespace Botble\Mer\Support;

use Illuminate\Support\Collection;

class MerFeatureRegistry
{
    public static function definitions(): Collection
    {
        $raw = config('plugins.mer.features.definitions', []);

        return collect(is_array($raw) ? $raw : [])
            ->map(function (mixed $item): ?array {
                if (! is_array($item)) {
                    return null;
                }

                $key = self::normalizeKey((string) ($item['key'] ?? ''));
                if ($key === '') {
                    return null;
                }

                return [
                    'key' => $key,
                    'name' => trim((string) ($item['name'] ?? $key)),
                    'module' => trim((string) ($item['module'] ?? 'general')),
                    'description' => trim((string) ($item['description'] ?? '')),
                    'default_enabled' => (bool) ($item['default_enabled'] ?? true),
                ];
            })
            ->filter()
            ->values()
            ->keyBy('key');
    }

    public static function keys(): array
    {
        return self::definitions()->keys()->all();
    }

    public static function isKnown(string $key): bool
    {
        return self::definitions()->has(self::normalizeKey($key));
    }

    public static function defaultEnabled(string $key): bool
    {
        $definition = self::definitions()->get(self::normalizeKey($key));

        if (! is_array($definition)) {
            return true;
        }

        return (bool) ($definition['default_enabled'] ?? true);
    }

    public static function normalizeKey(string $key): string
    {
        return strtolower(trim($key));
    }
}
