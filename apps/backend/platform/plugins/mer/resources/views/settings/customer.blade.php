@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'customer-settings',
        'configId' => 'mer-vue-config-customer-settings-workspace',
        'vuePage' => 'customers',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'dashboardUrl' => route('mer.index'),
            'createUrl' => route('mer.customers.create'),
            'reportsUrl' => route('mer.reports.customers'),
            'editUrlTemplate' => route('mer.customers.edit', ['customer' => '__ID__']),
            'title' => 'Customer Settings Workspace',
            'subtitle' => 'Trang customer-settings được nâng cấp thành workspace Vue/TS + API để vận hành dữ liệu khách hàng trực tiếp.',
            'note' => 'Customer operations through API-driven table',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Customers'],
                ['label' => 'Customer Settings'],
            ],
        ],
    ])
@endsection
