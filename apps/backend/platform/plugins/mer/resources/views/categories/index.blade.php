@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'catalog-categories'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-categories"
            ></div>

            <script type="application/json" id="mer-vue-config-categories">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'categories',
                    'title' => 'Categories',
                    'subtitle' => 'Danh mục Catalog chạy 100% bằng Vue + TypeScript + API: lọc, tìm kiếm thông minh, chọn nhiều, bulk action, sort, column manager và phân trang.',
                    'note' => 'Catalog categories workspace',
                    'statusField' => 'status',
                    'statusQueryParam' => 'status',
                    'createUrl' => route('mer.categories.create'),
                    'reportsUrl' => route('mer.categories.reports'),
                    'editUrlTemplate' => route('mer.categories.edit', ['category' => '__ID__']),
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Catalog'],
                        ['label' => 'Categories'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'name', 'label' => 'Name', 'sortable' => true, 'width' => '220px'],
                        ['key' => 'slug', 'label' => 'Slug', 'sortable' => true, 'width' => '220px'],
                        ['key' => 'status', 'label' => 'Status', 'sortable' => true, 'width' => '130px', 'type' => 'status'],
                        ['key' => 'order', 'label' => 'Order', 'sortable' => true, 'width' => '100px', 'type' => 'number', 'align' => 'end'],
                        ['key' => 'image_url', 'label' => 'Image Path', 'sortable' => false, 'visibleByDefault' => false],
                        ['key' => 'content', 'label' => 'Content', 'sortable' => false, 'visibleByDefault' => false],
                        ['key' => 'note', 'label' => 'Note', 'sortable' => false, 'visibleByDefault' => false],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                        ['key' => 'updated_at', 'label' => 'Updated', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['id', 'name', 'slug', 'content', 'note', 'image_url', 'status', 'order'],
                    'defaultSortBy' => 'updated_at',
                    'defaultSortDirection' => 'desc',
                    'perPageOptions' => [10, 20, 50, 100],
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
