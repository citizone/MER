@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'payments-dashboard',
        'configId' => 'mer-vue-config-payments-dashboard',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'payment-transactions',
            'title' => 'Payments Dashboard',
            'subtitle' => 'Quản trị thanh toán bằng table Vue TS: lọc theo trạng thái, truy vết giao dịch và xử lý tập trung qua API.',
            'note' => 'Payments dashboard workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'reportsUrl' => route('mer.payment-reports.index'),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Payments'],
                ['label' => 'Dashboard'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'order_code', 'label' => 'Order', 'width' => '170px'],
                ['key' => 'payment_method_name', 'label' => 'Method', 'width' => '160px'],
                ['key' => 'transaction_id', 'label' => 'Transaction ID', 'width' => '200px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'amount', 'label' => 'Amount', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'currency', 'label' => 'Currency', 'width' => '100px'],
                ['key' => 'paid_at', 'label' => 'Paid At', 'type' => 'datetime', 'width' => '165px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['order_code', 'transaction_id', 'currency', 'status', 'payment_method_name'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
