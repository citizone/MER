@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'orders-dashboard',
        'configId' => 'mer-vue-config-orders-dashboard',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'orders',
            'title' => 'Order Dashboard',
            'subtitle' => 'Dashboard đơn hàng đã chuyển sang Vue/TS + API, dữ liệu tập trung qua table với đầy đủ thao tác chuyên nghiệp.',
            'note' => 'Orders dashboard workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'reportsUrl' => route('mer-order-reports.index'),
            'editUrlTemplate' => route('mer-order-list.edit', ['id' => '__ID__']),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Sales Orders'],
                ['label' => 'Order Dashboard'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'order_code', 'label' => 'Order Code', 'width' => '170px'],
                ['key' => 'customer_name', 'label' => 'Customer', 'width' => '200px'],
                ['key' => 'customer_phone', 'label' => 'Phone', 'width' => '130px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'payment_status', 'label' => 'Payment', 'type' => 'status', 'width' => '130px'],
                ['key' => 'commission_status', 'label' => 'Commission', 'type' => 'status', 'width' => '130px'],
                ['key' => 'total', 'label' => 'Total', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'created_at', 'label' => 'Created', 'type' => 'datetime', 'width' => '165px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['order_code', 'customer_name', 'customer_phone', 'customer_email', 'coupon_code', 'status', 'payment_status'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
