@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'category-logs'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-category-logs"
            ></div>

            <script type="application/json" id="mer-vue-config-category-logs">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'category-activity-logs',
                    'title' => 'Category Activity Logs',
                    'subtitle' => 'Log thao tác danh mục đã chuyển sang Vue TS table để lọc, tìm kiếm và sắp xếp nhanh qua API.',
                    'note' => 'Category logs workspace',
                    'statusField' => 'action',
                    'statusQueryParam' => 'action',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Catalog'],
                        ['label' => 'Category Logs'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'category_id', 'label' => 'Category ID', 'sortable' => true, 'width' => '120px', 'type' => 'number'],
                        ['key' => 'action', 'label' => 'Action', 'sortable' => true, 'width' => '150px', 'type' => 'status'],
                        ['key' => 'description', 'label' => 'Description', 'sortable' => false],
                        ['key' => 'performed_by', 'label' => 'Performed By', 'sortable' => true, 'width' => '170px'],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['action', 'description', 'performed_by', 'ip_address', 'category_id'],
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
