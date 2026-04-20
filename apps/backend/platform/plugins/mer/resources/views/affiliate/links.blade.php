@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-links',
        'configId' => 'mer-vue-config-affiliate-links',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'affiliate-links',
            'title' => 'Affiliate Links',
            'subtitle' => 'Quản lý link affiliate bằng Vue TS table: chọn nhiều, bulk, smart search và thao tác theo cột.',
            'note' => 'Affiliate links workspace',
            'statusField' => 'is_active',
            'statusQueryParam' => 'is_active',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
                ['label' => 'Links'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'name', 'label' => 'Name', 'width' => '220px'],
                ['key' => 'customer_name', 'label' => 'Affiliate', 'width' => '180px'],
                ['key' => 'referral_code', 'label' => 'Referral', 'width' => '140px'],
                ['key' => 'slug', 'label' => 'Slug', 'width' => '180px'],
                ['key' => 'short_code', 'label' => 'Short Code', 'width' => '130px'],
                ['key' => 'coupon_code', 'label' => 'Coupon', 'width' => '120px'],
                ['key' => 'is_active', 'label' => 'Active', 'type' => 'boolean', 'width' => '110px'],
                ['key' => 'clicks', 'label' => 'Clicks', 'type' => 'number', 'align' => 'end', 'width' => '110px'],
                ['key' => 'conversions', 'label' => 'Conversions', 'type' => 'number', 'align' => 'end', 'width' => '130px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['name', 'referral_code', 'slug', 'short_code', 'coupon_code', 'destination_url', 'customer_name'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
