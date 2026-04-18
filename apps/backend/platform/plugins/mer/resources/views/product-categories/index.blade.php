@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'catalog-products',
        'configId' => 'mer-vue-config-products-index',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'products',
            'title' => 'Products',
            'subtitle' => 'Danh sách sản phẩm đã chuyển sang Vue + TypeScript + API với table reusable đầy đủ filter/sort/search/bulk.',
            'note' => 'Products workspace',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'createUrl' => route('mer.products.create'),
            'reportsUrl' => route('mer.products.reports'),
            'editUrlTemplate' => route('mer.products.edit', ['product_category' => '__ID__']),
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog'],
                ['label' => 'Products'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '220px'],
                ['key' => 'sku', 'label' => 'SKU', 'width' => '150px'],
                ['key' => 'category_name', 'label' => 'Category', 'width' => '180px'],
                ['key' => 'price', 'label' => 'Price', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'sale_price', 'label' => 'Sale Price', 'type' => 'currency', 'align' => 'end', 'width' => '140px'],
                ['key' => 'quantity', 'label' => 'Qty', 'type' => 'number', 'align' => 'end', 'width' => '110px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '130px'],
                ['key' => 'is_featured', 'label' => 'Featured', 'type' => 'boolean', 'width' => '120px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['id', 'name', 'slug', 'sku', 'description', 'category_name', 'status'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
