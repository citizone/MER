@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'products'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="products-reports"
                data-mer-vue-config-id="mer-vue-config-products-reports"
            ></div>

            <script type="application/json" id="mer-vue-config-products-reports">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'title' => 'Products Reports',
                    'subtitle' => 'Báo cáo và thống kê sản phẩm',
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Products'],
                        ['label' => 'Reports'],
                    ],
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) !!}
            </script>
        </div>
    </div>
@endsection

@once
    @push('footer')
        @include('plugins/mer::partials.api-session-bootstrap')
        @include('plugins/mer::partials.vue-page-shell')
    @endpush
@endonce
