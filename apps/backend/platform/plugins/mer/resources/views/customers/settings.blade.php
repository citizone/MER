@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row">
        <div class="col-12">
            <x-core::alert type="info" class="mb-3">
                <p class="mb-1"><strong>Customer API:</strong> <code>/api/v1/mer/customer/*</code></p>
                <p class="mb-1"><strong>Admin CRUD API:</strong> <code>/api/v1/mer/admin/customers</code></p>
                <p class="mb-0"><strong>Compatibility Alias:</strong> <code>/api/v1/mer/customers</code></p>
            </x-core::alert>
        </div>

        <div class="col-12">
            @include('plugins/mer::partials.nav', ['active' => 'customer-settings'])
        </div>

        <div class="col-lg-7">
            <x-core::card>
                <x-core::card.header>
                    <h4 class="card-title mb-0">MER Customer Settings</h4>
                </x-core::card.header>
                <x-core::card.body>
                    <x-core::form :url="route('mer.customer-settings.update')" method="post">
                        @method('PUT')

                        <x-core::form.select
                            name="mer_customer_default_status"
                            label="Default customer status"
                            :value="old('mer_customer_default_status', setting('mer_customer_default_status', 'activated'))"
                            :options="[
                                'activated' => 'Activated',
                                'pending' => 'Pending',
                                'locked' => 'Locked',
                            ]"
                        />

                        <x-core::form.text-input
                            name="mer_customer_log_retention_days"
                            type="number"
                            label="Log retention days"
                            :value="old('mer_customer_log_retention_days', setting('mer_customer_log_retention_days', 30))"
                        />

                        <x-core::form.text-input
                            name="mer_customer_token_expiry_hours"
                            type="number"
                            label="Token expiry hours"
                            :value="old('mer_customer_token_expiry_hours', setting('mer_customer_token_expiry_hours', 48))"
                        />

                        <x-core::form.textarea
                            name="mer_customer_notes"
                            label="Notes"
                            rows="4"
                            :value="old('mer_customer_notes', setting('mer_customer_notes'))"
                        />

                        <x-core::button type="submit" color="primary" icon="ti ti-device-floppy">Save settings</x-core::button>
                    </x-core::form>
                </x-core::card.body>
            </x-core::card>
        </div>

        <div class="col-lg-5">
            <x-core::card>
                <x-core::card.header>
                    <h4 class="card-title mb-0">Profile API Contract</h4>
                </x-core::card.header>
                <x-core::card.body>
                    <pre class="mb-0" style="white-space: pre-wrap;">{{ json_encode($profileApiContract, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) }}</pre>
                </x-core::card.body>
            </x-core::card>
        </div>
    </div>
@endsection
