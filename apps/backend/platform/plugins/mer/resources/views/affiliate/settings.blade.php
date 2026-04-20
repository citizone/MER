@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-settings',
        'configId' => 'mer-vue-config-affiliate-settings',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'affiliate-settings',
            'title' => 'Affiliate Settings',
            'subtitle' => 'Affiliate settings đã chuyển sang Vue TS table để kiểm soát key/value tập trung và tránh duplicate UI logic.',
            'note' => 'Affiliate settings workspace',
            'statusField' => 'key',
            'statusQueryParam' => 'key',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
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
