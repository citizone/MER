@php
    $merManifestPath = public_path('vendor/core/plugins/mer/build/.vite/manifest.json');
    $merManifest = file_exists($merManifestPath) ? json_decode((string) file_get_contents($merManifestPath), true) : [];
    $merEntry = is_array($merManifest) ? ($merManifest['resources/js/app.ts'] ?? null) : null;
    $merJs = is_array($merEntry) ? ($merEntry['file'] ?? null) : null;
    $merCss = is_array($merEntry) ? ($merEntry['css'] ?? []) : [];
    $merAssetBase = asset('vendor/core/plugins/mer/build');
@endphp

@if (is_array($merCss))
    @foreach ($merCss as $cssFile)
        <link rel="stylesheet" href="{{ $merAssetBase . '/' . ltrim((string) $cssFile, '/') }}">
    @endforeach
@endif

@if (is_string($merJs) && $merJs !== '')
    <script type="module" src="{{ $merAssetBase . '/' . ltrim($merJs, '/') }}"></script>
@else
    <div class="alert alert-warning">
        <strong>MER Vue App chưa được build.</strong> Vui lòng chạy: <code>cd platform/plugins/mer && pnpm install && pnpm build</code>
    </div>
@endif
