@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'affiliate-applications',
        'configId' => 'mer-vue-config-affiliate-applications',
        'vuePage' => 'resource-table',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'resource' => 'customers',
            'title' => 'Affiliate Applications',
            'subtitle' => 'Danh sách đăng ký affiliate được đồng bộ qua Vue/TS + API với table thao tác hàng loạt.',
            'note' => 'Affiliate application queue',
            'statusField' => 'status',
            'statusQueryParam' => 'status',
            'createUrl' => route('mer.customers.create'),
            'editUrlTemplate' => route('mer.customers.edit', ['customer' => '__ID__']),
            'query' => [
                'affiliate_status' => 'pending',
            ],
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Affiliate'],
                ['label' => 'Applications'],
            ],
            'columns' => [
                ['key' => 'id', 'label' => 'ID', 'type' => 'number', 'width' => '90px'],
                ['key' => 'first_name', 'label' => 'First Name', 'width' => '150px'],
                ['key' => 'last_name', 'label' => 'Last Name', 'width' => '150px'],
                ['key' => 'email', 'label' => 'Email', 'width' => '220px'],
                ['key' => 'phone_number', 'label' => 'Phone', 'width' => '130px'],
                ['key' => 'status', 'label' => 'Status', 'type' => 'status', 'width' => '120px'],
                ['key' => 'affiliate_status', 'label' => 'Affiliate', 'type' => 'status', 'width' => '130px'],
                ['key' => 'role', 'label' => 'Role', 'width' => '120px'],
                ['key' => 'updated_at', 'label' => 'Updated', 'type' => 'datetime', 'width' => '165px'],
            ],
            'searchFields' => ['id', 'email', 'first_name', 'last_name', 'phone_number', 'referral_code', 'affiliate_status', 'role'],
            'defaultSortBy' => 'updated_at',
            'defaultSortDirection' => 'desc',
            'perPageOptions' => [10, 20, 50, 100],
        ],
    ])
@endsection
