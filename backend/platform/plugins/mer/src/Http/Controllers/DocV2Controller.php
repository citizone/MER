<?php

namespace Botble\Mer\Http\Controllers;

use App\Http\Controllers\Controller;
use Botble\Mer\Http\Controllers\API\ApiV2Controller;
use Botble\Mer\Http\Controllers\MerPagePayload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;

class DocV2Controller extends Controller
{
    public function index(Request $request)
    {
        try {
            $spec = ApiV2Controller::buildOpenApiSpec();
        } catch (\Throwable $e) {
            Log::error('[DocV2Controller Error] ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);

            $spec = [];
        }

        // Chuẩn hoá thành cấu trúc JSON cho Vue 3 + TypeScript docs portal
        $endpoints = [];
        foreach ($spec['paths'] ?? [] as $path => $methods) {
            foreach ($methods as $method => $detail) {
                if (! is_array($detail)) {
                    continue;
                }
                $endpoints[] = [
                    'id' => count($endpoints) + 1,
                    'name' => $detail['summary'] ?? $path,
                    'group' => $detail['tags'][0] ?? 'General',
                    'method' => strtoupper($method),
                    'path' => $path,
                    'description' => $detail['description'] ?? '',
                    'permission' => $detail['security'] ?? [] ? 'auth' : 'public',
                    'parameters' => $detail['parameters'] ?? [],
                    'response_sample' => $detail['responses']['200']['content']['application/json']['example'] ?? null,
                ];
            }
        }

        $grouped = [];
        foreach ($endpoints as $item) {
            $grouped[$item['group']][] = $item;
        }

        $payload = [
            'meta' => [
                'page' => 'docs',
                'title' => trans('plugins/mer::mer.mer_api_docs_title'),
                'routes' => [
                    'mer.docs.v2' => Route::has('mer.docs.v2') ? route('mer.docs.v2') : url('docs/v2'),
                ],
                'urls' => [
                    'base' => url('/'),
                    'base_api' => url('/api/v2'),
                ],
                'csrf' => csrf_token(),
                'authId' => auth()->id(),
                'locale' => app()->getLocale(),
                'trans' => MerPagePayload::getTranslations(),
            ],
            'data' => [
                'grouped' => $grouped,
                'endpoints' => $endpoints,
                'baseUrl' => url('/api/v2'),
            ],
        ];

        return view('plugins/mer::docs.index', compact('payload'));
    }
}
