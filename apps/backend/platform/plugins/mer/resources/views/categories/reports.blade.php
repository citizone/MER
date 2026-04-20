@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'category-reports',
        'configId' => 'mer-vue-config-category-reports',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'categories',
            'title' => 'Category Reports',
            'subtitle' => 'Báo cáo categories chuyển sang Vue + TypeScript + API, dùng table chuẩn hoá cho lọc/tìm kiếm/sắp xếp/chọn nhiều.',
            'note' => 'Category report workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'createUrl' => route('mer.categories.create'),
            'reportsUrl' => route('mer.categories.reports'),
            'editUrlTemplate' => route('mer.categories.edit', ['category' => '__ID__']),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog'],
                ['label' => 'Category Reports'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '220px'],
                ['key' => 'slug', 'label' => 'Slug', 'width' => '220px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'order', 'label' => 'Order', 'type' => 'number', 'align' => 'end', 'width' => '100px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['id', 'name', 'slug', 'content', 'note', 'status', 'order'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
