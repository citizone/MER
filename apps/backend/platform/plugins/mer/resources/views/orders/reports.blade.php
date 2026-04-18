@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'orders-reports',
        'configId' => 'mer-vue-config-orders-reports',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'orders',
            'title' => 'Order Reports',
            'subtitle' => 'Báo cáo đơn hàng chạy bằng API table workspace: phân tích nhanh theo status, payment và tổng tiền.',
            'note' => 'Order reports workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'editUrlTemplate' => route('mer-order-list.edit', ['id' => '__ID__']),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Sales Orders'],
                ['label' => 'Order Reports'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'order_code', 'label' => 'Order Code', 'width' => '170px'],
                ['key' => 'customer_name', 'label' => 'Customer', 'width' => '200px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'payment_status', 'label' => 'Payment', 'type' => 'status', 'width' => '130px'],
                ['key' => 'total', 'label' => 'Total', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'created_at', 'label' => 'Created', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['order_code', 'customer_name', 'customer_phone', 'customer_email', 'status', 'payment_status'],
            'defaultSortBy' => 'created_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
