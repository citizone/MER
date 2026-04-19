@php
    $active = is_string($active ?? null) ? $active : '';
    $vuePage = is_string($vuePage ?? null) ? trim($vuePage) : 'resource-table';
    $configId = is_string($configId ?? null) ? trim($configId) : '';
    $config = is_array($config ?? null) ? $config : [];
    $showNav = (bool) ($showNav ?? true);

    if ($vuePage === '') {
        $vuePage = 'resource-table';
    }

    if ($configId === '') {
        $configId = 'mer-vue-config-' . substr(md5($vuePage . json_encode($config)), 0, 12);
    }
@endphp

<div class="row g-3">
    @if ($showNav)
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => $active])
        </div>
    @endif

    <div class="col-12">
        <div
            data-mer-vue-page="{{ $vuePage }}"
            data-mer-vue-config-id="{{ $configId }}"
        ></div>

        <script type="application/json" id="{{ $configId }}">
            {!! json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) !!}
        </script>
    </div>
</div>

@once
    @push('footer')
        @php
            $merAdminVueScriptPath = public_path('vendor/core/plugins/mer/js/mer-admin-vue.js');
            $merAdminVueVersion = file_exists($merAdminVueScriptPath) ? filemtime($merAdminVueScriptPath) : time();
        @endphp
        @include('plugins/mer::partials.api-session-bootstrap')
        <script src="{{ asset('vendor/core/core/base/libraries/vue.global.min.js') }}" onerror="this.onerror=null;this.src='{{ asset('vendor/core/base/libraries/vue.global.min.js') }}';"></script>
        <script src="{{ asset('vendor/core/plugins/mer/js/mer-admin-vue.js') }}?v={{ $merAdminVueVersion }}"></script>
    @endpush
@endonce
