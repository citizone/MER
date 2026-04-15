<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use Symfony\Component\Yaml\Yaml;
use Tests\Support\ApiRouteInspector;
use Tests\TestCase;

class ApiSpecificationCompletenessTest extends TestCase
{
    use ApiRouteInspector;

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
                    ->map(fn (string $method): string => $this->toOperationKey($method, $path))
                    ->all();
            })
            ->values()
            ->all();

        $apiOperations = $this->apiOperationKeys();

        foreach ($apiOperations as $operation) {
            $this->assertContains(
                $operation,
                $documentedOperations,
                "OpenAPI đang thiếu endpoint: {$operation}"
            );
        }
    }
}
