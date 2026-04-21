<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>MER Admin - Modern Workspace</title>
    @vite(['resources/js/app.ts'], 'vendor/core/plugins/mer')
</head>
<body>
    <div id="mer-app"></div>
</body>
</html>
