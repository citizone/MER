<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Setting\Facades\Setting;
use Illuminate\Http\Request;

class MerSettingsController extends BaseController
{
    public function index()
    {
        $this->pageTitle(trans('MER Customer Settings'));

        $settings = [
            'mer_customer_registration_enabled' => Setting::get('mer_customer_registration_enabled', true),
            'mer_customer_email_verification' => Setting::get('mer_customer_email_verification', false),
            'mer_customer_auto_approve' => Setting::get('mer_customer_auto_approve', true),
            'mer_customer_default_status' => Setting::get('mer_customer_default_status', 'active'),
            'mer_customer_logs_retention_days' => Setting::get('mer_customer_logs_retention_days', 90),
            'mer_customer_allow_profile_edit' => Setting::get('mer_customer_allow_profile_edit', true),
            'mer_customer_require_phone' => Setting::get('mer_customer_require_phone', false),
            'mer_customer_require_address' => Setting::get('mer_customer_require_address', false),
        ];

        return view('plugins/mer::settings.customer', compact('settings'));
    }

    public function updateCustomerSettings(Request $request)
    {
        $validated = $request->validate([
            'mer_customer_registration_enabled' => 'nullable|boolean',
            'mer_customer_email_verification' => 'nullable|boolean',
            'mer_customer_auto_approve' => 'nullable|boolean',
            'mer_customer_default_status' => 'required|in:active,inactive',
            'mer_customer_logs_retention_days' => 'required|integer|min:1|max:365',
            'mer_customer_allow_profile_edit' => 'nullable|boolean',
            'mer_customer_require_phone' => 'nullable|boolean',
            'mer_customer_require_address' => 'nullable|boolean',
        ]);

        foreach ($validated as $key => $value) {
            Setting::set($key, $value ?? false);
        }

        Setting::save();

        return $this
            ->httpResponse()
            ->setMessage(trans('core/base::notices.update_success_message'));
    }
}
