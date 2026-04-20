@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'blog-tags'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="taxonomy-editor"
                data-mer-vue-config-id="mer-vue-config-blog-tag-editor-edit"
            ></div>

            <script type="application/json" id="mer-vue-config-blog-tag-editor-edit">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'blog-tags',
                    'resourceLabel' => 'Blog Tag',
                    'mode' => 'edit',
                    'itemId' => (int) $tag->id,
                    'indexUrl' => route('mer.blog-tags.index'),
                    'reportsUrl' => route('mer.blog-tags.reports'),
                    'editUrlTemplate' => route('mer.blog-tags.edit', ['tag' => '__ID__']),
                    'title' => 'Edit Blog Tag',
                    'subtitle' => 'Vue + TypeScript form, API-first workflow for MER blog tags.',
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
