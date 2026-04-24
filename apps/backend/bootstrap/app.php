<?php

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $isMerApiRequest = static function (Request $request): bool {
            $path = trim($request->path(), '/');

            return str_starts_with($path, 'api/v1/mer')
                || $path === 'api/v1/admin/auth/login';
        };

        $buildMerErrorResponse = static function (
            Request $request,
            string $message,
            int $statusCode,
            array $extra = []
        ) {
            $payload = array_merge([
                'success' => false,
                'message' => $message,
                'timestamp' => now()->toIso8601String(),
                'page' => max(1, (int) $request->input('page', 1)),
                'per_page' => max(1, (int) $request->input('per_page', $request->input('perPage', 20))),
                'total' => 0,
                'last_page' => 1,
            ], $extra);

            return response()->json($payload, $statusCode);
        };

        $exceptions->render(function (ValidationException $exception, Request $request) use (
            $isMerApiRequest,
            $buildMerErrorResponse
        ) {
            if (! $isMerApiRequest($request)) {
                return null;
            }

            return $buildMerErrorResponse(
                $request,
                'Validation failed',
                422,
                ['errors' => $exception->errors()]
            );
        });

        $exceptions->render(function (AuthenticationException $exception, Request $request) use (
            $isMerApiRequest,
            $buildMerErrorResponse
        ) {
            if (! $isMerApiRequest($request)) {
                return null;
            }

            return $buildMerErrorResponse($request, 'Unauthorized', 401);
        });

        $exceptions->render(function (AuthorizationException $exception, Request $request) use (
            $isMerApiRequest,
            $buildMerErrorResponse
        ) {
            if (! $isMerApiRequest($request)) {
                return null;
            }

            $message = trim($exception->getMessage()) !== ''
                ? $exception->getMessage()
                : 'Forbidden';

            return $buildMerErrorResponse($request, $message, 403);
        });

        $exceptions->render(function (NotFoundHttpException $exception, Request $request) use (
            $isMerApiRequest,
            $buildMerErrorResponse
        ) {
            if (! $isMerApiRequest($request)) {
                return null;
            }

            return $buildMerErrorResponse($request, 'Resource not found', 404);
        });

        $exceptions->render(function (MethodNotAllowedHttpException $exception, Request $request) use (
            $isMerApiRequest,
            $buildMerErrorResponse
        ) {
            if (! $isMerApiRequest($request)) {
                return null;
            }

            return $buildMerErrorResponse($request, 'Method not allowed', 405);
        });

        $exceptions->render(function (Throwable $exception, Request $request) use (
            $isMerApiRequest,
            $buildMerErrorResponse
        ) {
            if (! $isMerApiRequest($request)) {
                return null;
            }

            if ((bool) config('app.debug', false)) {
                return null;
            }

            return $buildMerErrorResponse($request, 'Server Error', 500);
        });
    })->create();
