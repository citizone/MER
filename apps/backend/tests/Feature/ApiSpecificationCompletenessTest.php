<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;
use Symfony\Component\Yaml\Yaml;
use Tests\TestCase;

class ApiSpecificationCompletenessTest extends TestCase
{
    public function test_openapi_documents_all_api_routes(): void
    {
        Artisan::call('scribe:generate', ['--no-extraction' => true, '--no-interaction' => true]);

        $specPath = storage_path('app/scribe/openapi.yaml');
        $this->assertFileExists($specPath, 'Không tìm thấy OpenAPI spec được generate.');

        $spec = Yaml::parseFile($specPath);
        $paths = $spec['paths'] ?? [];

        $this->assertNotEmpty($paths, 'OpenAPI spec không có endpoint nào.');

        $documentedOperations = collect($paths)
            ->flatMap(function (array $operations, string $path): array {
                return collect(array_keys($operations))
                    ->map(fn (string $method): string => strtoupper($method) . ' ' . ltrim($path, '/'))
                    ->all();
            })
            ->values()
            ->all();

        $apiOperations = collect(Route::getRoutes())
            ->filter(function ($route): bool {
                return str_starts_with($route->uri(), 'api/v1')
                    && in_array('api', $route->middleware(), true);
            })
            ->flatMap(function ($route): array {
                return collect($route->methods())
                    ->reject(fn (string $method): bool => $method === 'HEAD')
                    ->map(fn (string $method): string => strtoupper($method) . ' ' . ltrim($route->uri(), '/'))
                    ->all();
            })
            ->unique()
            ->values();

        foreach ($apiOperations as $operation) {
            $this->assertContains(
                $operation,
                $documentedOperations,
                "OpenAPI đang thiếu endpoint: {$operation}"
            );
        }
    }
}
