@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'product-logs'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-product-logs"
            ></div>

            <script type="application/json" id="mer-vue-config-product-logs">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'product-activity-logs',
                    'title' => 'Product Activity Logs',
                    'subtitle' => 'Quản trị log sản phẩm bằng Vue TS table chuyên nghiệp, hỗ trợ filter/sort/selection theo workflow.',
                    'note' => 'Product logs workspace',
                    'statusField' => 'action',
                    'statusQueryParam' => 'action',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Catalog'],
                        ['label' => 'Product Logs'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'product_id', 'label' => 'Product ID', 'sortable' => true, 'width' => '120px', 'type' => 'number'],
                        ['key' => 'action', 'label' => 'Action', 'sortable' => true, 'width' => '150px', 'type' => 'status'],
                        ['key' => 'description', 'label' => 'Description', 'sortable' => false],
                        ['key' => 'user_type', 'label' => 'User Type', 'sortable' => true, 'width' => '160px'],
                        ['key' => 'user_id', 'label' => 'User ID', 'sortable' => true, 'width' => '120px', 'type' => 'number'],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['action', 'description', 'user_type', 'user_id', 'product_id'],
                    'defaultSortBy' => 'created_at',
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
