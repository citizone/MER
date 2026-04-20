@extends(BaseHelper::getAdminMasterLayoutTemplate())

@php
    $workspaceBoot = is_array($workspaceBoot ?? null) ? $workspaceBoot : [];
    $workspaceManifestPath = public_path('vendor/core/plugins/mer/workspace/.vite/manifest.json');
    $workspaceManifest = file_exists($workspaceManifestPath) ? json_decode((string) file_get_contents($workspaceManifestPath), true) : [];
    $workspaceEntry = is_array($workspaceManifest) ? ($workspaceManifest['index.html'] ?? null) : null;
    $workspaceJs = is_array($workspaceEntry) ? ($workspaceEntry['file'] ?? null) : null;
    $workspaceCss = is_array($workspaceEntry) ? ($workspaceEntry['css'] ?? []) : [];
    $workspaceAssetBase = asset('vendor/core/plugins/mer/workspace');
@endphp

@section('content')
    <div id="mer-workspace-app" data-mer-workspace='@json($workspaceBoot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)'></div>
@endsection

@push('footer')
    @include('plugins/mer::partials.api-session-bootstrap')
    @if (is_array($workspaceCss))
        @foreach ($workspaceCss as $cssFile)
            <link rel="stylesheet" href="{{ $workspaceAssetBase . '/' . ltrim((string) $cssFile, '/') }}">
        @endforeach
    @endif

    @if (is_string($workspaceJs) && $workspaceJs !== '')
        <script type="module" src="{{ $workspaceAssetBase . '/' . ltrim($workspaceJs, '/') }}"></script>
    @else
        <script>
            console.error('MER workspace bundle is missing. Please run: pnpm --filter mer-workspace build');
        </script>
    @endif
@endpush
