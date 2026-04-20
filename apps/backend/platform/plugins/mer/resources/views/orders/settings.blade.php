@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'orders-settings',
        'configId' => 'mer-vue-config-orders-settings',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'order-settings',
            'title' => 'Order Settings',
            'subtitle' => 'Cấu hình đơn hàng đã chuyển sang table Vue/TS để quản lý nhanh theo key/value và đồng bộ API.',
            'note' => 'Order settings workspace',
            'statusField' => 'key',
            'statusQueryParam' => 'key',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Sales Orders'],
                ['label' => 'Order Settings'],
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
