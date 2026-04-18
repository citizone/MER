@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'media',
        'configId' => 'mer-vue-config-media-albums',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'media-albums',
            'title' => 'MER Media',
            'subtitle' => 'Media module đã chuyển sang Vue TS + API với table thao tác chuyên nghiệp để quản lý album nhất quán.',
            'note' => 'MER media albums workspace',
            'statusField' => 'entity_type',
            'statusQueryParam' => 'entity_type',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog'],
                ['label' => 'MER Media'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '220px'],
                ['key' => 'slug', 'label' => 'Slug', 'width' => '200px'],
                ['key' => 'entity_type', 'label' => 'Entity Type', 'width' => '140px'],
                ['key' => 'entity_id', 'label' => 'Entity ID', 'type' => 'number', 'width' => '120px'],
                ['key' => 'media_folder_id', 'label' => 'Folder ID', 'type' => 'number', 'width' => '120px'],
                ['key' => 'created_at', 'label' => 'Created', 'type' => 'datetime', 'width' => '165px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['id', 'name', 'slug', 'entity_type', 'entity_id', 'description'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
