<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerApiLog;
use Botble\Mer\Services\ApiLogSanitizer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class MerApiLoggingMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $startTime = microtime(true);

        /** @var Response $response */
        $response = $next($request);

        $endTime = microtime(true);
        $responseTime = round(($endTime - $startTime) * 1000, 2);

        try {
            if (setting('mer_log_enabled', config('plugins.mer.general.log_enabled', true))) {
                $rawBody = ApiLogSanitizer::body($request->getContent(), 10000);
                $respBody = ApiLogSanitizer::body($response->getContent(), 20000);
                $query = http_build_query(ApiLogSanitizer::redact($request->query()));

                MerApiLog::query()->create([
                    'method' => $request->method(),
                    'path' => $request->path(),
                    'url' => $request->url() . ($query !== '' ? '?' . $query : ''),
                    'ip_address' => $request->ip(),
                    'status_code' => $response->getStatusCode(),
                    'response_time' => $responseTime,
                    'request_headers' => json_encode(ApiLogSanitizer::redact($request->headers->all())),
                    'request_body' => $rawBody,
                    'response_body' => $respBody,
                    'user_agent' => substr((string) $request->userAgent(), 0, 500),
                ]);
            }
        } catch (Throwable) {
            // Silently ignore logging failure to avoid breaking API response
        }

        return $response;
    }
}
