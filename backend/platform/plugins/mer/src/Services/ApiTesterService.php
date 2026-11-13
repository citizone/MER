<?php

namespace Botble\Mer\Services;

use Illuminate\Support\Facades\Http;

class ApiTesterService
{
    /**
     * Thử nghiệm trực tiếp endpoint API và đo lường hiệu năng
     */
    public function test(string $path, string $method = 'GET', ?string $apiKey = null, mixed $body = null, int $timeout = 25): array
    {
        $method = strtoupper($method);
        $url = url('api/v2/' . ltrim($path, '/'));
        $startTime = microtime(true);

        try {
            $headers = [
                'Accept' => 'application/json',
                'User-Agent' => 'MER-API-Tester/2.0',
            ];

            if (! empty($apiKey)) {
                $headers['X-API-KEY'] = $apiKey;
            }

            $http = Http::withHeaders($headers)->timeout($timeout);

            $payload = [];
            if (! empty($body)) {
                $payload = is_array($body) ? $body : json_decode($body, true);
                if (json_last_error() !== JSON_ERROR_NONE) {
                    $payload = [];
                }
            }

            $httpResponse = match ($method) {
                'POST' => $http->post($url, $payload),
                'PUT' => $http->put($url, $payload),
                'DELETE' => $http->delete($url, $payload),
                default => $http->get($url, $payload),
            };

            $duration = round((microtime(true) - $startTime) * 1000, 2);

            return [
                'success' => true,
                'url' => $url,
                'method' => $method,
                'status' => $httpResponse->status(),
                'duration_ms' => $duration,
                'headers' => $httpResponse->headers(),
                'body' => $httpResponse->json() ?: $httpResponse->body(),
                'message' => trans('plugins/mer::mer.api_test_completed', ['status' => $httpResponse->status(), 'duration' => $duration]),
            ];
        } catch (\Throwable $e) {
            $duration = round((microtime(true) - $startTime) * 1000, 2);

            return [
                'success' => false,
                'url' => $url,
                'method' => $method,
                'status' => 500,
                'duration_ms' => $duration,
                'error' => $e->getMessage(),
                'message' => trans('plugins/mer::mer.api_call_error', ['error' => $e->getMessage()]),
            ];
        }
    }
}
