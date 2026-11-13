<?php

namespace Botble\Mer\Services;

use InvalidArgumentException;
use RuntimeException;

class TranslationDictionary
{
    public function __construct(private readonly string $directory, private readonly string $fallback = 'vi', private readonly ?string $sourceDirectory = null)
    {
    }

    public function locales(): array
    {
        $locales = [];
        foreach (array_merge(glob($this->directory . '/*.json') ?: [], $this->sourceDirectory ? (glob($this->sourceDirectory . '/*.json') ?: []) : []) as $file) {
            $locale = basename($file, '.json');
            if ($this->validLocale($locale)) {
                $locales[] = $locale;
            }
        }
        $locales = array_values(array_unique($locales));
        sort($locales);

        return $locales;
    }

    public function read(string $locale): array
    {
        $path = $this->path($locale);
        $fallback = array_replace_recursive(
            $this->sourceDirectory ? $this->readFile($this->sourceDirectory . '/' . $this->fallback . '.json') : [],
            $this->readFile($this->path($this->fallback)),
            $this->sourceDirectory ? $this->readFile($this->sourceDirectory . '/' . $locale . '.json') : [],
        );

        return array_replace_recursive($fallback, $this->readFile($path));
    }

    public function registerWith(\Illuminate\Translation\Translator $translator): void
    {
        foreach ($this->locales() as $locale) {
            $translator->addLines(\Illuminate\Support\Arr::dot(['mer' => $this->read($locale)]), $locale, 'plugins/mer');
        }
    }

    public function update(string $locale, array $entries): array
    {
        $path = $this->path($locale);
        if (! $entries || ! $this->validEntries($entries)) {
            throw new InvalidArgumentException('Translations must contain string values or nested dictionaries.');
        }
        if (! is_dir($this->directory) && ! mkdir($this->directory, 0755, true) && ! is_dir($this->directory)) {
            throw new RuntimeException('Translation directory does not exist.');
        }

        // Serialize read/merge/write, then replace atomically so readers never see partial JSON.
        $lock = fopen(sys_get_temp_dir() . '/mer-i18n-' . hash('sha256', $path) . '.lock', 'c');
        if (! $lock || ! flock($lock, LOCK_EX)) {
            throw new RuntimeException('Cannot lock translation dictionary.');
        }
        $temporary = false;
        try {
            $merged = array_replace_recursive($this->readFile($path), $entries);
            ksort($merged);
            $json = json_encode($merged, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
            $temporary = tempnam($this->directory, '.mer-i18n-');
            if ($temporary === false || file_put_contents($temporary, $json . "\n") === false) {
                throw new RuntimeException('Cannot write translation dictionary.');
            }
            chmod($temporary, is_file($path) ? (fileperms($path) & 0777) : 0644);
            if (! rename($temporary, $path)) {
                throw new RuntimeException('Cannot replace translation dictionary.');
            }

            return $merged;
        } finally {
            if ($temporary && is_file($temporary)) {
                unlink($temporary);
            }
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    private function path(string $locale): string
    {
        if (! $this->validLocale($locale)) {
            throw new InvalidArgumentException('Invalid locale.');
        }

        return $this->directory . '/' . $locale . '.json';
    }

    private function validLocale(string $locale): bool
    {
        return preg_match('/^[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/D', $locale) === 1;
    }

    private function readFile(string $path): array
    {
        if (! is_file($path)) {
            return [];
        }
        $entries = json_decode(file_get_contents($path), true, 32, JSON_THROW_ON_ERROR);
        if (! is_array($entries)) {
            throw new RuntimeException('Translation JSON must be an object.');
        }

        return $entries;
    }

    private function validEntries(array $entries, int $depth = 0): bool
    {
        if ($depth > 8) {
            return false;
        }
        foreach ($entries as $key => $value) {
            if (! is_string($key) || $key === '' || (! is_string($value) && (! is_array($value) || ! $this->validEntries($value, $depth + 1)))) {
                return false;
            }
        }

        return true;
    }
}
