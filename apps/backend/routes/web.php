<?php

use Illuminate\Support\Facades\Route;
use Symfony\Component\Yaml\Yaml;

$resolveDocsPath = static function (string $fileName): ?string {
    $candidates = [
        public_path('docs/' . $fileName),
        storage_path('app/scribe/' . $fileName),
    ];

    foreach ($candidates as $path) {
        if (is_file($path)) {
            return $path;
        }
    }

    return null;
};

$filterOpenApiPaths = static function (array $spec): array {
    $paths = $spec['paths'] ?? [];

    if (! is_array($paths)) {
        $spec['paths'] = [];

        return $spec;
    }

    $spec['paths'] = collect($paths)
        ->filter(fn (mixed $operations, string $path): bool => str_starts_with($path, '/api/v1/mer'))
        ->all();

    return $spec;
};

$readFilteredOpenApi = static function () use ($resolveDocsPath, $filterOpenApiPaths): ?array {
    $sourcePath = $resolveDocsPath('openapi.yaml');

    if (! $sourcePath) {
        return null;
    }

    $spec = Yaml::parseFile($sourcePath);

    if (! is_array($spec)) {
        return null;
    }

    return $filterOpenApiPaths($spec);
};

Route::get('/docs', function () use ($readFilteredOpenApi) {
    $spec = $readFilteredOpenApi();

    if (! $spec) {
        abort(404);
    }

    $title = (string) ($spec['info']['title'] ?? 'MER API Documentation');
    $description = (string) ($spec['info']['description'] ?? 'RESTful API documentation for MER plugin only.');

    $rows = collect((array) ($spec['paths'] ?? []))
        ->flatMap(function (array $operations, string $path): array {
            return collect($operations)
                ->map(function (array $operation, string $method) use ($path): array {
                    return [
                        'method' => strtoupper($method),
                        'path' => $path,
                        'summary' => (string) ($operation['summary'] ?? ''),
                    ];
                })
                ->all();
        })
        ->sortBy(['path', 'method'])
        ->map(function (array $row): string {
            $summary = trim($row['summary']) !== '' ? htmlspecialchars($row['summary']) : '-';

            return sprintf(
                '<tr><td><code>%s</code></td><td><code>%s</code></td><td>%s</td></tr>',
                htmlspecialchars($row['method']),
                htmlspecialchars($row['path']),
                $summary
            );
        })
        ->implode('');

    $html = <<<HTML
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{$title}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif; margin: 24px; color: #1f2937; }
        h1 { margin-bottom: 8px; }
        p { margin-top: 0; color: #4b5563; }
        table { border-collapse: collapse; width: 100%; margin-top: 16px; }
        th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; vertical-align: top; }
        th { background: #f9fafb; }
        code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
        .links { margin-top: 16px; }
        .links a { margin-right: 16px; }
    </style>
</head>
<body>
    <h1>{$title}</h1>
    <p>{$description}</p>
    <div class="links">
        <a href="/docs.openapi">OpenAPI YAML</a>
        <a href="/docs.postman">Postman Collection</a>
    </div>
    <table>
        <thead>
            <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Summary</th>
            </tr>
        </thead>
        <tbody>
            {$rows}
        </tbody>
    </table>
</body>
</html>
HTML;

    return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
});

Route::get('/docs.openapi', function () use ($readFilteredOpenApi) {
    $spec = $readFilteredOpenApi();

    if (! $spec) {
        abort(404);
    }

    return response(
        Yaml::dump($spec, 20, 2),
        200,
        ['Content-Type' => 'application/yaml; charset=UTF-8']
    );
});

Route::get('/docs.postman', function () use ($resolveDocsPath) {
    $path = $resolveDocsPath('collection.json');

    if (! $path) {
        abort(404);
    }

    $collection = json_decode((string) file_get_contents($path), true);

    if (! is_array($collection)) {
        abort(404);
    }

    $filterItems = function (array $items) use (&$filterItems): array {
        $result = [];

        foreach ($items as $item) {
            if (! is_array($item)) {
                continue;
            }

            if (isset($item['item']) && is_array($item['item'])) {
                $children = $filterItems($item['item']);

                if ($children !== []) {
                    $item['item'] = $children;
                    $result[] = $item;
                }

                continue;
            }

            $request = $item['request'] ?? null;
            if (! is_array($request)) {
                continue;
            }

            $url = $request['url'] ?? null;
            $raw = '';

            if (is_string($url)) {
                $raw = $url;
            } elseif (is_array($url)) {
                $raw = (string) ($url['raw'] ?? '');

                if ($raw === '' && isset($url['path']) && is_array($url['path'])) {
                    $raw = '/' . implode('/', $url['path']);
                }
            }

            if ($raw !== '' && str_contains($raw, '/api/v1/mer')) {
                $result[] = $item;
            }
        }

        return $result;
    };

    $collection['item'] = $filterItems((array) ($collection['item'] ?? []));

    return response(
        json_encode($collection, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        200,
        ['Content-Type' => 'application/json; charset=UTF-8']
    );
});
