<?php

require __DIR__.'/../vendor/autoload.php';

$app = require_once __DIR__.'/../bootstrap/app.php';

try {
    $response = $app->handle(
        Illuminate\Http\Request::create('/api/v1/mer/dashboard/stats', 'GET')
    );
    
    echo $response->getContent();
} catch (Exception $e) {
    header('Content-Type: application/json');
    echo json_encode([
        'error' => $e->getMessage(),
        'file' => $e->getFile(),
        'line' => $e->getLine()
    ]);
}
