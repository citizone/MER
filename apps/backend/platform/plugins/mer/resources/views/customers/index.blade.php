@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'customers'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="customers"
                data-mer-vue-config-id="mer-vue-config-customers"
            ></div>

            <script type="application/json" id="mer-vue-config-customers">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'dashboardUrl' => route('mer.index'),
                    'createUrl' => route('mer.customers.create'),
                    'reportsUrl' => route('mer.reports.customers'),
                    'editUrlTemplate' => route('mer.customers.edit', ['customer' => '__ID__']),
                    'title' => 'Customers',
                    'subtitle' => 'Bảng quản lý khách hàng hiện đại: thống kê rõ ràng, filter đa lớp, thao tác nhanh và tối ưu mobile.',
                    'note' => 'Customer filters + smart table + reusable components',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Customers & Contact'],
                        ['label' => 'Customers'],
                    ],
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) !!}
            </script>
        </div>
    </div>
@endsection

@once
    @push('footer')
        @php
            $merAdminVueScriptPath = public_path('vendor/core/plugins/mer/js/mer-admin-vue.js');
            $merAdminVueVersion = file_exists($merAdminVueScriptPath) ? filemtime($merAdminVueScriptPath) : time();
        @endphp
        @include('plugins/mer::partials.api-session-bootstrap')
        <script src="{{ asset('vendor/core/core/base/libraries/vue.global.min.js') }}" onerror="this.onerror=null;this.src='{{ asset('vendor/core/base/libraries/vue.global.min.js') }}';"></script>
        <script src="{{ asset('vendor/core/plugins/mer/js/mer-admin-vue.js') }}?v={{ $merAdminVueVersion }}"></script>
    @endpush
@endonce
