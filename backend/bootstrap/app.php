<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        $exceptions->render(function (\Throwable $e, Request $request) {
            if ($request->has('debug') || $request->has('debug_error')) {
                return response(
                    "Error: " . $e->getMessage() . "\n" .
                    "File: " . $e->getFile() . ":" . $e->getLine() . "\n\n" .
                    "Trace:\n" . $e->getTraceAsString(),
                    500,
                    ['Content-Type' => 'text/plain']
                );
            }
        });
    })->create();

