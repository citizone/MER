@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-calculator',
        'configId' => 'mer-vue-config-affiliate-calculator',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'affiliate-rates',
            'title' => 'Affiliate Calculator',
            'subtitle' => 'Calculator screen được quy về bảng commission rates Vue TS để mô phỏng và tinh chỉnh mức hoa hồng theo level.',
            'note' => 'Affiliate commission rates workspace',
            'statusField' => 'is_active',
            'statusQueryParam' => 'is_active',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
                ['label' => 'Calculator'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'level', 'label' => 'Level', 'type' => 'number', 'align' => 'end', 'width' => '100px'],
                ['key' => 'percentage', 'label' => 'Rate %', 'type' => 'number', 'align' => 'end', 'width' => '120px'],
                ['key' => 'is_active', 'label' => 'Active', 'type' => 'boolean', 'width' => '110px'],
                ['key' => 'description', 'label' => 'Description'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['level', 'percentage', 'description'],
            'defaultSortBy' => 'level',
            'defaultSortDirection' => 'asc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
