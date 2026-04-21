<?php
header('Content-Type: application/json');
echo json_encode([
    'success' => true,
    'message' => 'Direct PHP test',
    'php_version' => PHP_VERSION,
    'timestamp' => date('c')
]);
