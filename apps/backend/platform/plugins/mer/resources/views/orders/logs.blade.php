@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'orders-logs'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-order-logs"
            ></div>

            <script type="application/json" id="mer-vue-config-order-logs">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'order-logs',
                    'title' => 'Order Activity Logs',
                    'subtitle' => 'Theo dõi toàn bộ vòng đời thao tác đơn hàng bằng Vue TS table, giúp truy vết nhanh lỗi vận hành.',
                    'note' => 'Order logs workspace',
                    'statusField' => 'status',
                    'statusQueryParam' => 'status',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Sales Orders'],
                        ['label' => 'Order Logs'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'order_id', 'label' => 'Order ID', 'sortable' => true, 'width' => '120px', 'type' => 'number'],
                        ['key' => 'action', 'label' => 'Action', 'sortable' => true, 'width' => '160px'],
                        ['key' => 'status', 'label' => 'Status', 'sortable' => true, 'width' => '120px', 'type' => 'status'],
                        ['key' => 'message', 'label' => 'Message', 'sortable' => false],
                        ['key' => 'ip_address', 'label' => 'IP', 'sortable' => true, 'width' => '140px'],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['action', 'message', 'ip_address', 'status', 'order_id'],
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
