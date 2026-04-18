@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-commissions',
        'configId' => 'mer-vue-config-affiliate-commissions',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'affiliate-commissions',
            'title' => 'Affiliate Commissions',
            'subtitle' => 'Commission ledger đã nâng cấp Vue TS + API, xử lý phê duyệt/hủy/truy vấn bằng table tái sử dụng.',
            'note' => 'Affiliate commission ledger',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
                ['label' => 'Commissions'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'order_code', 'label' => 'Order', 'width' => '160px'],
                ['key' => 'buyer_name', 'label' => 'Buyer', 'width' => '170px'],
                ['key' => 'beneficiary_name', 'label' => 'Beneficiary', 'width' => '170px'],
                ['key' => 'level_distance', 'label' => 'Level', 'type' => 'number', 'align' => 'end', 'width' => '100px'],
                ['key' => 'commission_amount', 'label' => 'Amount', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'notes', 'label' => 'Notes', 'visibleByDefault' => false],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['order_code', 'buyer_name', 'beneficiary_name', 'status', 'notes'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
