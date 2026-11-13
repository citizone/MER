<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerApiEndpoint;
use Illuminate\Support\Facades\Log;

class OpenApiGeneratorService
{
    /**
     * Tạo thông số chuẩn OpenAPI 3.0.0 từ danh sách MerApiEndpoint
     */
    public static function generate(): array
    {
        try {
            MerApiEndpoint::ensureTableAndDefaults();
            $endpoints = MerApiEndpoint::query()->where('is_active', true)->get();
            if ($endpoints->isEmpty()) {
                $rawList = DefaultEndpointsService::getAll();
            } else {
                $rawList = $endpoints->map(function ($item) {
                    $params = $item->parameters;
                    if (is_string($params)) {
                        $params = json_decode($params, true) ?: [];
                    }
                    $sample = $item->response_sample;
                    if (is_string($sample)) {
                        $sample = json_decode($sample, true) ?: null;
                    }

                    return [
                        'name' => $item->name,
                        'group' => $item->group,
                        'method' => $item->method,
                        'path' => $item->path,
                        'description' => $item->description,
                        'permission' => $item->permission,
                        'parameters' => is_array($params) ? $params : [],
                        'response_sample' => is_array($sample) ? $sample : null,
                    ];
                })->all();
            }
        } catch (\Throwable $e) {
            Log::warning('[OpenApiGeneratorService] Fallback to default OpenAPI endpoints: ' . $e->getMessage());
            $rawList = DefaultEndpointsService::getAll();
        }

        $paths = [];
        foreach ($rawList as $ep) {
            $method = strtolower($ep['method']);
            $path = $ep['path'];
            if (! str_starts_with($path, '/')) {
                $path = '/' . $path;
            }

            $opId = $method . str_replace(['/', '{', '}', '-'], ['_', '', '', '_'], $path);
            $operation = [
                'tags' => [$ep['group'] ?? 'General'],
                'summary' => $ep['name'] ?? '',
                'description' => $ep['description'] ?? '',
                'operationId' => $opId,
                'security' => ($ep['permission'] ?? '') !== 'public' ? [['ApiKeyAuth' => []], ['BearerAuth' => []]] : [],
                'responses' => [
                    '200' => [
                        'description' => trans('plugins/mer::mer.openapi_success'),
                        'content' => [
                            'application/json' => [
                                'example' => $ep['response_sample'] ?: ['status' => 'success', 'data' => []],
                            ],
                        ],
                    ],
                    '401' => ['description' => trans('plugins/mer::mer.openapi_unauthorized')],
                    '403' => ['description' => trans('plugins/mer::mer.openapi_forbidden')],
                    '404' => ['description' => trans('plugins/mer::mer.openapi_not_found')],
                    '500' => ['description' => trans('plugins/mer::mer.openapi_server_error')],
                ],
            ];

            // Tự động trích xuất các path parameter nằm trong URL (ví dụ: {id} trong /categories/{id})
            $pathParams = [];
            if (preg_match_all('/\{([a-zA-Z0-9_]+)\}/', $path, $matches)) {
                $pathParams = $matches[1];
            }

            $parameters = [];
            $requestBodyProps = [];
            $handledParamNames = [];

            if (! empty($ep['parameters']) && is_array($ep['parameters'])) {
                foreach ($ep['parameters'] as $param) {
                    $pName = $param['name'] ?? '';
                    if (! $pName) {
                        continue;
                    }
                    $handledParamNames[] = $pName;

                    // Nếu param xuất hiện trong URL path {id}, BẮT BUỘC là 'path' parameter
                    $isPathParam = in_array($pName, $pathParams) || str_contains($path, '{' . $pName . '}');
                    $pIn = $isPathParam ? 'path' : ($param['in'] ?? 'query');
                    $pType = $param['type'] ?? ($isPathParam ? 'integer' : 'string');
                    $pDesc = $param['description'] ?? '';
                    $pRequired = $isPathParam ? true : (bool) ($param['required'] ?? false);

                    if (in_array($method, ['post', 'put', 'patch']) && ! $isPathParam && $pIn === 'body') {
                        $requestBodyProps[$pName] = [
                            'type' => $pType,
                            'description' => $pDesc,
                        ];
                    } else {
                        $parameters[] = [
                            'name' => $pName,
                            'in' => in_array($pIn, ['path', 'query', 'header']) ? $pIn : 'query',
                            'required' => $pRequired,
                            'description' => $pDesc,
                            'schema' => [
                                'type' => $pType,
                            ],
                        ];
                    }
                }
            }

            // Bổ sung tự động nếu URL có {param} nhưng chưa được khai báo
            foreach ($pathParams as $missingPathVar) {
                if (! in_array($missingPathVar, $handledParamNames)) {
                    $parameters[] = [
                        'name' => $missingPathVar,
                        'in' => 'path',
                        'required' => true,
                        'description' => trans('plugins/mer::mer.id_or_slug_param_desc'),
                        'schema' => [
                            'type' => 'string',
                        ],
                    ];
                }
            }

            if (! empty($parameters)) {
                $operation['parameters'] = $parameters;
            }

            if (! empty($requestBodyProps)) {
                $operation['requestBody'] = [
                    'required' => true,
                    'content' => [
                        'application/json' => [
                            'schema' => [
                                'type' => 'object',
                                'properties' => $requestBodyProps,
                            ],
                        ],
                    ],
                ];
            }

            $paths[$path][$method] = $operation;
        }

        return [
            'openapi' => '3.0.0',
            'info' => [
                'title' => 'MER RESTful API Engine v2',
                'version' => '2.0.0',
                'description' => trans('plugins/mer::mer.openapi_info_desc'),
            ],
            'servers' => [
                ['url' => url('/api/v2'), 'description' => trans('plugins/mer::mer.openapi_server_current')],
                ['url' => 'https://linhkienanhmap.shop/api/v2', 'description' => trans('plugins/mer::mer.openapi_server_prod')],
            ],
            'components' => [
                'securitySchemes' => [
                    'ApiKeyAuth' => [
                        'type' => 'apiKey',
                        'in' => 'header',
                        'name' => 'X-API-KEY',
                        'description' => trans('plugins/mer::mer.openapi_apikey_desc'),
                    ],
                    'BearerAuth' => [
                        'type' => 'http',
                        'scheme' => 'bearer',
                        'bearerFormat' => 'MER-API-KEY',
                        'description' => trans('plugins/mer::mer.openapi_bearer_desc'),
                    ],
                ],
            ],
            'paths' => $paths,
        ];
    }
}
