@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-reports',
        'configId' => 'mer-vue-config-affiliate-reports',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'affiliate-commissions',
            'title' => 'Affiliate Reports',
            'subtitle' => 'Báo cáo affiliate thống nhất bằng data-table Vue TS để quan sát commission theo level và trạng thái.',
            'note' => 'Affiliate reporting workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
                ['label' => 'Reports'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'order_code', 'label' => 'Order', 'width' => '160px'],
                ['key' => 'buyer_name', 'label' => 'Buyer', 'width' => '170px'],
                ['key' => 'beneficiary_name', 'label' => 'Beneficiary', 'width' => '170px'],
                ['key' => 'level_distance', 'label' => 'Level', 'type' => 'number', 'align' => 'end', 'width' => '100px'],
                ['key' => 'commission_amount', 'label' => 'Amount', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['order_code', 'buyer_name', 'beneficiary_name', 'status', 'notes'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
