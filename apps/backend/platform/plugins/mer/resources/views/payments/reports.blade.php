@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'payments-reports',
        'configId' => 'mer-vue-config-payments-reports',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'payment-transactions',
            'title' => 'Payment Reports',
            'subtitle' => 'Báo cáo thanh toán đã chuẩn hoá thành bảng Vue TS để phân tích performance theo method/status.',
            'note' => 'Payment reports workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Payments'],
                ['label' => 'Reports'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'order_code', 'label' => 'Order', 'width' => '170px'],
                ['key' => 'payment_method_name', 'label' => 'Method', 'width' => '160px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'amount', 'label' => 'Amount', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'currency', 'label' => 'Currency', 'width' => '100px'],
                ['key' => 'paid_at', 'label' => 'Paid At', 'type' => 'datetime', 'width' => '165px'],
                ['key' => 'created_at', 'label' => 'Created', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['order_code', 'transaction_id', 'status', 'payment_method_name', 'currency'],
            'defaultSortBy' => 'created_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
