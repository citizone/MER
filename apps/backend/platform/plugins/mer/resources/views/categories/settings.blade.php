@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'category-settings',
        'configId' => 'mer-vue-config-category-settings',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'categories',
            'title' => 'Category Settings Workspace',
            'subtitle' => 'Dùng table Vue/TS để cấu hình và kiểm soát danh mục theo hướng API-first, tránh lệ thuộc form Blade cũ.',
            'note' => 'Category settings via reusable resource table',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'createUrl' => route('mer.categories.create'),
            'editUrlTemplate' => route('mer.categories.edit', ['category' => '__ID__']),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog'],
                ['label' => 'Category Settings'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '220px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'order', 'label' => 'Order', 'type' => 'number', 'align' => 'end', 'width' => '100px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['id', 'name', 'slug', 'status', 'order', 'note'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
