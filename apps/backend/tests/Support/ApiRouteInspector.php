<?php

namespace Tests\Support;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Route;

trait ApiRouteInspector
{
    protected function apiRouteDefinitions(): Collection
    {
        return collect(Route::getRoutes())
            ->filter(function ($route): bool {
                return str_starts_with($route->uri(), 'api/v1')
                    && in_array('api', $route->middleware(), true);
            })
            ->values();
    }

    protected function apiOperationKeys(): Collection
    {
        return $this->apiRouteDefinitions()
            ->flatMap(function ($route): array {
                return collect($route->methods())
                    ->reject(fn (string $method): bool => $method === 'HEAD')
                    ->map(fn (string $method): string => $this->toOperationKey($method, $route->uri()))
                    ->all();
            })
            ->unique()
            ->values();
    }

    protected function apiRequestTargets(): Collection
    {
        return $this->apiRouteDefinitions()
            ->flatMap(function ($route): array {
                $requestUri = $this->withSampleRouteParameters($route->uri());

                return collect($route->methods())
                    ->reject(fn (string $method): bool => $method === 'HEAD')
                    ->map(fn (string $method): array => [
                        'method' => strtoupper($method),
                        'uri' => '/' . ltrim($requestUri, '/'),
                    ])
                    ->all();
            })
            ->values();
    }

    protected function toOperationKey(string $method, string $uri): string
    {
        return strtoupper($method) . ' ' . ltrim($uri, '/');
    }

    protected function withSampleRouteParameters(string $uri): string
    {
        return (string) preg_replace_callback('/\{([^}]+)\}/', function (array $matches): string {
            $parameterName = strtolower(str_replace('?', '', $matches[1]));

            if (str_contains($parameterName, 'id') || str_contains($parameterName, 'page') || str_contains($parameterName, 'number')) {
                return '1';
            }

            if (str_contains($parameterName, 'uuid')) {
                return '11111111-1111-1111-1111-111111111111';
            }

            if (str_contains($parameterName, 'lang') || str_contains($parameterName, 'locale')) {
                return 'en';
            }

            return 'sample-value';
        }, $uri);
    }
}
