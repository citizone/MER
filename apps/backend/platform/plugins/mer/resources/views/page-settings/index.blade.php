@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'home',
        'configId' => 'mer-vue-config-frontend-pages-home',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'frontend-pages',
            'title' => 'Frontend Pages',
            'subtitle' => 'Frontend Page Studio được chuyển sang Vue/TS + API với table có thể tái sử dụng cho nhiều menu khác.',
            'note' => 'Frontend pages workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Core'],
                ['label' => 'Frontend Pages'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'page_key', 'label' => 'Page Key', 'width' => '140px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '240px'],
                ['key' => 'group_key', 'label' => 'Group', 'width' => '140px'],
                ['key' => 'route_path', 'label' => 'Route'],
                ['key' => 'sort_order', 'label' => 'Sort', 'type' => 'number', 'align' => 'end', 'width' => '100px'],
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
