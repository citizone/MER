@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'payments-methods'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-payment-methods"
            ></div>

            <script type="application/json" id="mer-vue-config-payment-methods">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'payment-methods',
                    'title' => 'Payment Methods',
                    'subtitle' => 'Table API-first cho phương thức thanh toán: filter, smart search, sort, bulk, column manager và pagination.',
                    'note' => 'Reusable Vue + TypeScript table workspace',
                    'statusField' => 'is_enabled',
                    'statusQueryParam' => 'is_enabled',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Payments'],
                        ['label' => 'Payment Methods'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'name', 'label' => 'Name', 'sortable' => true],
                        ['key' => 'code', 'label' => 'Code', 'sortable' => true, 'width' => '130px'],
                        ['key' => 'is_enabled', 'label' => 'Enabled', 'sortable' => true, 'width' => '120px', 'type' => 'boolean'],
                        ['key' => 'is_default', 'label' => 'Default', 'sortable' => true, 'width' => '120px', 'type' => 'boolean'],
                        ['key' => 'order', 'label' => 'Order', 'sortable' => true, 'align' => 'end', 'width' => '110px', 'type' => 'number'],
                        ['key' => 'updated_at', 'label' => 'Updated', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['name', 'code', 'description'],
                    'defaultSortBy' => 'updated_at',
                    'defaultSortDirection' => 'desc',
                    'perPageOptions' => [10, 20, 50, 100],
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
