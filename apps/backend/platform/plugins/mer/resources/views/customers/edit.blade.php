@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'customers'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="customer-editor"
                data-mer-vue-config-id="mer-vue-config-customer-editor-edit"
            ></div>

            <script type="application/json" id="mer-vue-config-customer-editor-edit">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'mode' => 'edit',
                    'customerId' => (int) $customer->id,
                    'indexUrl' => route('mer.customers.index'),
                    'title' => 'Edit Customer',
                    'subtitle' => 'Vue + TypeScript customer form using MER Admin API only.',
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
