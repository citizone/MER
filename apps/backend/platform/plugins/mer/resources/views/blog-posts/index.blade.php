@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'blog-posts'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="blog-posts"
                data-mer-vue-config-id="mer-vue-config-blog-posts"
            ></div>

            <script type="application/json" id="mer-vue-config-blog-posts">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'createUrl' => route('mer.blog-posts.create'),
                    'reportsUrl' => route('mer.blog-posts.reports'),
                    'seedUrl' => route('mer.blog-posts.seed'),
                    'editUrlTemplate' => route('mer.blog-posts.edit', ['post' => '__ID__']),
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) !!}
            </script>
        </div>
    </div>
@endsection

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
