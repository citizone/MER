@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'logs',
        'configId' => 'mer-vue-config-customer-logs-workspace',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'customer-activity-logs',
            'title' => 'Customer Logs',
            'subtitle' => 'Log khách hàng đã chuyển hoàn toàn sang Vue/TS + API. Đã loại bỏ toàn bộ phụ thuộc nhầm sang Senci.',
            'note' => 'MER customer activity logs',
            'statusField' => 'action',
            'statusQueryParam' => 'action',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Customers'],
                ['label' => 'Logs'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'customer_id', 'label' => 'Customer ID', 'type' => 'number', 'width' => '120px'],
                ['key' => 'action', 'label' => 'Action', 'type' => 'status', 'width' => '160px'],
                ['key' => 'description', 'label' => 'Description'],
                ['key' => 'ip_address', 'label' => 'IP', 'width' => '140px'],
                ['key' => 'created_at', 'label' => 'Created', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['customer_id', 'action', 'description', 'ip_address', 'user_agent'],
            'defaultSortBy' => 'created_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
