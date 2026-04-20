@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-payouts',
        'configId' => 'mer-vue-config-affiliate-payouts',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'affiliate-payouts',
            'title' => 'Affiliate Payouts',
            'subtitle' => 'Payout requests được xử lý qua table Vue TS, hỗ trợ chọn nhiều và thao tác trạng thái trực tiếp bằng API.',
            'note' => 'Affiliate payout queue',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
                ['label' => 'Payouts'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'customer_name', 'label' => 'Affiliate', 'width' => '200px'],
                ['key' => 'customer_email', 'label' => 'Email', 'width' => '220px'],
                ['key' => 'amount', 'label' => 'Amount', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'payment_method', 'label' => 'Method', 'width' => '140px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'note', 'label' => 'Note', 'visibleByDefault' => false],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['customer_name', 'customer_email', 'payment_method', 'status', 'note'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
