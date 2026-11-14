<?php

use Illuminate\Support\Facades\Route;

Route::get('/debug-error-log', function () {
    $file = storage_path('logs/laravel.log');
    if (!file_exists($file)) {
        return response('No laravel.log file found at: ' . $file, 200, ['Content-Type' => 'text/plain']);
    }
    $lines = file($file);
    return response(implode('', array_slice($lines, -250)), 200, ['Content-Type' => 'text/plain']);
});
