@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'blog-posts'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="blog-post-editor"
                data-mer-vue-config-id="mer-vue-config-blog-post-editor-edit"
            ></div>

            <script type="application/json" id="mer-vue-config-blog-post-editor-edit">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'mode' => 'edit',
                    'postId' => (int) $post->id,
                    'indexUrl' => route('mer.blog-posts.index'),
                    'reportsUrl' => route('mer.blog-posts.reports'),
                    'seedUrl' => route('mer.blog-posts.seed'),
                    'title' => 'Edit Blog Post',
                    'subtitle' => 'Vue + TypeScript form, API-first workflow for MER blog posts.',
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
