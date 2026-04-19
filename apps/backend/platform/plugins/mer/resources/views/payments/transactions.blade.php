@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'payments-transactions'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-payment-transactions"
            ></div>

            <script type="application/json" id="mer-vue-config-payment-transactions">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'payment-transactions',
                    'title' => 'Payment Transactions',
                    'subtitle' => 'Bảng giao dịch thanh toán chạy bằng Vue TS + API, hỗ trợ filter nâng cao, sort đa cột và bulk actions.',
                    'note' => 'Transactions workspace',
                    'statusField' => 'status',
                    'statusQueryParam' => 'status',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Payments'],
                        ['label' => 'Transactions'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'order_code', 'label' => 'Order Code', 'sortable' => true, 'width' => '140px'],
                        ['key' => 'payment_method_name', 'label' => 'Method', 'sortable' => true, 'width' => '160px'],
                        ['key' => 'amount', 'label' => 'Amount', 'sortable' => true, 'align' => 'end', 'width' => '140px', 'type' => 'currency'],
                        ['key' => 'currency', 'label' => 'Currency', 'sortable' => true, 'width' => '110px'],
                        ['key' => 'status', 'label' => 'Status', 'sortable' => true, 'width' => '130px', 'type' => 'status'],
                        ['key' => 'transaction_id', 'label' => 'Transaction ID', 'sortable' => true, 'width' => '180px'],
                        ['key' => 'paid_at', 'label' => 'Paid At', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['order_code', 'transaction_id', 'currency', 'payment_method_name'],
                    'defaultSortBy' => 'created_at',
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
