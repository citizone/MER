@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'payments-logs'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-payment-logs"
            ></div>

            <script type="application/json" id="mer-vue-config-payment-logs">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'payment-logs',
                    'title' => 'Payment Activity Logs',
                    'subtitle' => 'Giám sát log thanh toán theo thời gian thực với table API-first, smart search và bộ lọc nâng cao.',
                    'note' => 'Payment logs workspace',
                    'statusField' => 'status',
                    'statusQueryParam' => 'status',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Payments'],
                        ['label' => 'Logs'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'transaction_id', 'label' => 'Transaction', 'sortable' => true, 'width' => '120px', 'type' => 'number'],
                        ['key' => 'action', 'label' => 'Action', 'sortable' => true, 'width' => '150px'],
                        ['key' => 'status', 'label' => 'Status', 'sortable' => true, 'width' => '120px', 'type' => 'status'],
                        ['key' => 'message', 'label' => 'Message', 'sortable' => false],
                        ['key' => 'ip_address', 'label' => 'IP', 'sortable' => true, 'width' => '140px'],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['action', 'message', 'ip_address', 'status'],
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
