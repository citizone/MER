@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'product-settings',
        'configId' => 'mer-vue-config-product-settings',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'products',
            'title' => 'Product Settings Workspace',
            'subtitle' => 'Quản trị sản phẩm theo hướng API-first: filter/bulk/edit/status ngay trên table Vue TS thống nhất.',
            'note' => 'Product settings via reusable table components',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'createUrl' => route('mer.products.create'),
            'editUrlTemplate' => route('mer.products.edit', ['product_category' => '__ID__']),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog'],
                ['label' => 'Product Settings'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '220px'],
                ['key' => 'sku', 'label' => 'SKU', 'width' => '150px'],
                ['key' => 'price', 'label' => 'Price', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'sale_price', 'label' => 'Sale Price', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'is_featured', 'label' => 'Featured', 'type' => 'boolean', 'width' => '120px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['id', 'name', 'slug', 'sku', 'description', 'status'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
