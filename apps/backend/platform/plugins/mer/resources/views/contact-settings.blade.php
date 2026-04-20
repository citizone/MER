@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'contact-settings',
        'configId' => 'mer-vue-config-contact-settings',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'frontend-pages',
            'title' => 'Contact Page Settings',
            'subtitle' => 'Trang cấu hình Contact được hợp nhất vào workspace Vue TS + API để chỉnh sửa dữ liệu theo table chuẩn.',
            'note' => 'Frontend page settings for contact',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'query' => [
                'page_key' => 'contact',
            ],
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Contact'],
                ['label' => 'Contact Settings'],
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
            'searchFields' => ['page_key', 'name', 'group_key', 'route_path', 'status'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
