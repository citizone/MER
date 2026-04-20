<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MerFrontendPageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $payload = $this->resource;

        if (is_object($payload)) {
            $payload = (array) $payload;
        }

        if (! is_array($payload)) {
            $payload = [];
        }

        $payload['route_params'] = $this->normalizeList($payload['route_params'] ?? []);
        $payload['api_endpoints'] = $this->normalizeApiEndpoints($payload['api_endpoints'] ?? []);
        $payload['api_examples'] = $this->normalizeList($payload['api_examples'] ?? []);
        $payload['config'] = is_array($payload['config'] ?? null) ? $payload['config'] : [];
        $payload['meta'] = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];

        if (array_key_exists('id', $payload) && is_numeric($payload['id'])) {
            $payload['id'] = (int) $payload['id'];
        }

        return $payload;
    }

    protected function normalizeApiEndpoints(mixed $value): array
    {
        if (! is_array($value)) {
            return [];
        }

        return array_values(array_map(function ($endpoint): array {
            if (is_object($endpoint)) {
                $endpoint = (array) $endpoint;
            }

            if (! is_array($endpoint)) {
                return [];
            }

            return [
                'method' => strtoupper(trim((string) ($endpoint['method'] ?? 'GET'))),
                'label' => (string) ($endpoint['label'] ?? ''),
                'url' => (string) ($endpoint['url'] ?? ''),
                'example_url' => (string) ($endpoint['example_url'] ?? ''),
            ];
        }, $value));
    }

    protected function normalizeList(mixed $value): array
    {
        if (! is_array($value)) {
            return [];
        }

        return array_values(array_map(fn ($item): string => (string) $item, $value));
    }
}
