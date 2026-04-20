@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'payments-settings',
        'configId' => 'mer-vue-config-payments-settings',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'payment-settings',
            'title' => 'Payment Settings',
            'subtitle' => 'Settings thanh toán chuyển sang data-table API để quản lý theo key/value có phân trang, lọc và truy vết thay đổi.',
            'note' => 'Payment settings workspace',
            'statusField' => 'key',
            'statusQueryParam' => 'key',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Payments'],
                ['label' => 'Settings'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'key', 'label' => 'Key', 'width' => '260px'],
                ['key' => 'value', 'label' => 'Value'],
                ['key' => 'description', 'label' => 'Description', 'visibleByDefault' => false],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['key', 'description', 'value'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
