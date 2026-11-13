<?php

namespace Botble\Translation\Services;

use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Lang;
use Illuminate\Support\Str;

class GetGroupedTranslationsService
{
    public function handle(): Collection
    {
        $translations = [];

        foreach ($this->getGroups() as $group) {
            $path = $this->getSourcePath($group);

            if (! $path || ! File::exists($path)) {
                continue;
            }

            $trans = File::getRequire($path);

            if ($trans && is_array($trans)) {
                foreach (Arr::dot($trans) as $key => $value) {
                    if (empty($value)) {
                        continue;
                    }

                    $translations[$group][$key] = $value;
                }
            }
        }

        $translationsCollection = collect();

        foreach ($translations as $group => $items) {
            foreach (Arr::dot($items) as $key => $value) {
                $translationsCollection->push([
                    'group' => $group,
                    'key' => $key,
                    'value' => $value,
                ]);
            }
        }

        return $translationsCollection;
    }

    public function getSourcePath(string $group): ?string
    {
        if (! str_contains($group, DIRECTORY_SEPARATOR)) {
            return lang_path('en' . DIRECTORY_SEPARATOR . $group . '.php');
        }

        $namespace = Str::beforeLast($group, DIRECTORY_SEPARATOR);
        $file = Str::afterLast($group, DIRECTORY_SEPARATOR);

        $namespacePath = Arr::get(Lang::getLoader()->namespaces(), $namespace);

        if (! $namespacePath) {
            return null;
        }

        return $namespacePath . DIRECTORY_SEPARATOR . 'en' . DIRECTORY_SEPARATOR . $file . '.php';
    }

    public function getGroups(): array
    {
        $groups = [];

        if (File::isDirectory(lang_path('en'))) {
            foreach (File::allFiles(lang_path('en')) as $directory) {
                $group = File::name($directory);

                $groups[$group] = $group;
            }
        }

        foreach (Lang::getLoader()->namespaces() as $namespace => $langPath) {
            $defaultLanguage = $langPath . DIRECTORY_SEPARATOR . 'en';

            if (! File::isDirectory($defaultLanguage)) {
                continue;
            }

            foreach (File::allFiles($defaultLanguage) as $directory) {
                $group =  $namespace . DIRECTORY_SEPARATOR . File::name($directory);

                $groups[$group] = $group;
            }
        }

        ksort($groups);

        return $groups;
    }
}
