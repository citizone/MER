@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row g-3">
        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'contact'])
        </div>

        <div class="col-12">
            <div
                data-mer-vue-page="resource-table"
                data-mer-vue-config-id="mer-vue-config-contact-submissions"
            ></div>

            <script type="application/json" id="mer-vue-config-contact-submissions">
                {!! json_encode([
                    'apiBaseUrl' => url('/api/v1/mer'),
                    'resource' => 'contacts',
                    'title' => 'Contact Submissions',
                    'subtitle' => 'Hàng đợi contact đã chuyển sang Vue TS + API với table tái sử dụng: chọn nhiều, smart search, filter nâng cao, sort và pagination.',
                    'note' => 'Contact queue workspace',
                    'statusField' => 'status',
                    'statusQueryParam' => 'status',
                    'createUrl' => route('mer.contact.create'),
                    'breadcrumbs' => [
                        ['label' => 'MER', 'url' => route('mer.index')],
                        ['label' => 'Customers & Contact'],
                        ['label' => 'Contact Submissions'],
                    ],
                    'columns' => [
                        ['key' => 'id', 'label' => 'ID', 'sortable' => true, 'width' => '90px', 'type' => 'number'],
                        ['key' => 'name', 'label' => 'Name', 'sortable' => true, 'width' => '190px'],
                        ['key' => 'email', 'label' => 'Email', 'sortable' => true, 'width' => '220px'],
                        ['key' => 'phone', 'label' => 'Phone', 'sortable' => true, 'width' => '140px'],
                        ['key' => 'subject', 'label' => 'Subject', 'sortable' => true],
                        ['key' => 'status', 'label' => 'Status', 'sortable' => true, 'width' => '120px', 'type' => 'status'],
                        ['key' => 'created_at', 'label' => 'Created', 'sortable' => true, 'width' => '165px', 'type' => 'datetime'],
                    ],
                    'searchFields' => ['name', 'email', 'phone', 'subject', 'content', 'status'],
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
