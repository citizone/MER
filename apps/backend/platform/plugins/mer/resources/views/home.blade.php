@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'home',
        'configId' => 'mer-vue-config-home-legacy',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'frontend-pages',
            'title' => 'Home API Settings',
            'subtitle' => 'Home settings cũ được hợp nhất vào frontend-pages Vue table workspace để quản trị qua API.',
            'note' => 'Legacy home workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'query' => [
                'page_key' => 'home',
            ],
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Core'],
                ['label' => 'Home API Settings'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'page_key', 'label' => 'Page Key', 'width' => '140px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '240px'],
                ['key' => 'group_key', 'label' => 'Group', 'width' => '140px'],
                ['key' => 'route_path', 'label' => 'Route'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '120px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['page_key', 'name', 'group_key', 'route_path', 'status', 'notes'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
