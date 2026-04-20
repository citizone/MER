@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="max-width-1200">
        <x-core::card>
            <x-core::card.header>
                <x-core::card.title>{{ trans('MER Settings') }}</x-core::card.title>
            </x-core::card.header>
            <x-core::card.body>
                <ul class="nav nav-tabs" role="tablist">
                    <li class="nav-item" role="presentation">
                        <button class="nav-link active" data-bs-toggle="tab" data-bs-target="#general-tab" type="button" role="tab">
                            <i class="ti ti-settings me-2"></i>{{ trans('General') }}
                        </button>
                    </li>
                    <li class="nav-item" role="presentation">
                        <button class="nav-link" data-bs-toggle="tab" data-bs-target="#customer-tab" type="button" role="tab">
                            <i class="ti ti-users me-2"></i>{{ trans('Customer Settings') }}
                        </button>
                    </li>
                    <li class="nav-item" role="presentation">
                        <button class="nav-link" data-bs-toggle="tab" data-bs-target="#api-tab" type="button" role="tab">
                            <i class="ti ti-api me-2"></i>{{ trans('API Settings') }}
                        </button>
                    </li>
                </ul>

                <div class="tab-content mt-4">
                    <!-- General Tab -->
                    <div class="tab-pane fade show active" id="general-tab" role="tabpanel">
                        <x-core::form :url="route('mer.home.update')" method="PUT">
                            <x-core::form.text-input
                                name="mer_company_name"
                                :label="trans('Company Name')"
                                :value="setting('mer_company_name', 'MER BIO')"
                            />

                            <x-core::form.select
                                name="mer_default_status"
                                :label="trans('Default Status')"
                            >
                                <option value="published" @selected(setting('mer_default_status') === 'published')>{{ trans('Published') }}</option>
                                <option value="draft" @selected(setting('mer_default_status') === 'draft')>{{ trans('Draft') }}</option>
                                <option value="pending" @selected(setting('mer_default_status') === 'pending')>{{ trans('Pending') }}</option>
                            </x-core::form.select>

                            <x-core::form.textarea
                                name="mer_notes"
                                :label="trans('Notes')"
                                :value="setting('mer_notes')"
                            />

                            <x-core::button type="submit" color="primary" icon="ti ti-device-floppy">
                                {{ trans('Save Changes') }}
                            </x-core::button>
                        </x-core::form>
                    </div>

                    <!-- Customer Settings Tab -->
                    <div class="tab-pane fade" id="customer-tab" role="tabpanel">
                        <x-core::form :url="route('mer.customer-settings.update')" method="PUT">
                            <x-core::form.on-off
                                name="mer_customer_registration_enabled"
                                :label="trans('Enable Customer Registration')"
                                :checked="setting('mer_customer_registration_enabled', true)"
                            />

                            <x-core::form.on-off
                                name="mer_customer_email_verification"
                                :label="trans('Require Email Verification')"
                                :checked="setting('mer_customer_email_verification', false)"
                            />

                            <x-core::form.text-input
                                type="number"
                                name="mer_customer_session_lifetime"
                                :label="trans('Session Lifetime (minutes)')"
                                :value="setting('mer_customer_session_lifetime', 120)"
                                min="30"
                                max="1440"
                            />

                            <x-core::form.text-input
                                type="number"
                                name="mer_customer_logs_retention_days"
                                :label="trans('Activity Logs Retention (days)')"
                                :value="setting('mer_customer_logs_retention_days', 90)"
                                min="7"
                                max="365"
                            />

                            <div class="mb-3">
                                <x-core::button
                                    :href="route('mer.customers.index')"
                                    color="info"
                                    icon="ti ti-users"
                                >
                                    {{ trans('Manage Customers') }}
                                </x-core::button>

                                <x-core::button
                                    :href="route('mer.logs.customers')"
                                    color="secondary"
                                    icon="ti ti-logs"
                                >
                                    {{ trans('View Activity Logs') }}
                                </x-core::button>

                                <x-core::button
                                    :href="route('mer.reports.customers')"
                                    color="success"
                                    icon="ti ti-report-analytics"
                                >
                                    {{ trans('View Reports') }}
                                </x-core::button>
                            </div>

                            <x-core::button type="submit" color="primary" icon="ti ti-device-floppy">
                                {{ trans('Save Changes') }}
                            </x-core::button>
                        </x-core::form>
                    </div>

                    <!-- API Settings Tab -->
                    <div class="tab-pane fade" id="api-tab" role="tabpanel">
                        <x-core::form :url="route('mer.home.update')" method="PUT">
                            <x-core::form.text-input
                                type="number"
                                name="mer_frontend_home_data_cache_ttl"
                                :label="trans('Cache TTL (seconds)')"
                                :value="setting('mer_frontend_home_data_cache_ttl', 300)"
                                min="30"
                                max="86400"
                            />

                            <x-core::form.on-off
                                name="mer_api_rate_limiting"
                                :label="trans('Enable API Rate Limiting')"
                                :checked="setting('mer_api_rate_limiting', true)"
                            />

                            <x-core::form.text-input
                                type="number"
                                name="mer_api_rate_limit"
                                :label="trans('API Rate Limit (requests per minute)')"
                                :value="setting('mer_api_rate_limit', 60)"
                                min="10"
                                max="1000"
                            />

                            <x-core::button type="submit" color="primary" icon="ti ti-device-floppy">
                                {{ trans('Save Changes') }}
                            </x-core::button>
                        </x-core::form>
                    </div>
                </div>
            </x-core::card.body>
        </x-core::card>
    </div>
@endsection
