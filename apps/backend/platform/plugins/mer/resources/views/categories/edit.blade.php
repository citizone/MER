@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'catalog-categories'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="category-editor"
                data-mer-vue-config-id="mer-vue-config-category-editor-edit"
            ></div>

            <script type="application/json" id="mer-vue-config-category-editor-edit">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'categories',
                    'mode' => 'edit',
                    'itemId' => (int) $category->id,
                    'indexUrl' => route('mer.categories.index'),
                    'reportsUrl' => route('mer.categories.reports'),
                    'mediaUrl' => route('mer.media.index'),
                    'editUrlTemplate' => route('mer.categories.edit', ['category' => '__ID__']),
                    'title' => 'Edit Category',
                    'subtitle' => 'Form danh mục chạy 100% Vue + TypeScript + API (không submit blade form).',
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
