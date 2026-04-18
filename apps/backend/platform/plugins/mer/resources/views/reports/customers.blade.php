@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @include('plugins/mer::partials.vue-page-shell', [
        'active' => 'reports',
        'configId' => 'mer-vue-config-customer-reports-workspace',
        'vuePage' => 'customers',
        'config' => [
            'apiBaseUrl' => url('/api/v1/mer'),
            'dashboardUrl' => route('mer.index'),
            'createUrl' => route('mer.customers.create'),
            'reportsUrl' => route('mer.reports.customers'),
            'editUrlTemplate' => route('mer.customers.edit', ['customer' => '__ID__']),
            'title' => 'Customer Reports',
            'subtitle' => 'Báo cáo khách hàng được thống nhất về Vue/TS table để phân tích và thao tác dữ liệu ngay trên API workspace.',
            'note' => 'Customer report table workspace',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Customers'],
                ['label' => 'Reports'],
            ],
        ],
    ])
@endsection
