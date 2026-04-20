<?php

namespace Botble\Mer\Http\Requests;

use Botble\Mer\Models\MerCustomer;
use Botble\Support\Http\Requests\Request;

class MerCustomerRequest extends Request
{
    public function rules(): array
    {
        $routeCustomer = $this->route('customer') ?? $this->route('id') ?? $this->route('customer_id');
        $customerId = match (true) {
            $routeCustomer instanceof MerCustomer => (int) $routeCustomer->getKey(),
            is_numeric($routeCustomer) => (int) $routeCustomer,
            default => null,
        };
        
        $rules = [
            'email' => 'required|email|max:255|unique:mer_customers,email' . ($customerId ? ',' . $customerId : ''),
            'password' => $customerId ? 'nullable|min:6|max:255' : 'required|min:6|max:255',
            'first_name' => 'required|string|max:255',
            'last_name' => 'required|string|max:255',
            'phone_number' => 'nullable|string|max:20',
            'city' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:500',
            'country' => 'nullable|string|max:255',
            'zip_code' => 'nullable|string|max:20',
            'avatar_url' => 'nullable|url|max:500',
            'bank_name' => 'nullable|string|max:255',
            'bank_account_number' => 'nullable|string|max:50',
            'bank_account_holder' => 'nullable|string|max:255',
            'role' => 'required|in:customer,admin,affiliate',
            'status' => 'required|in:active,inactive',
            'referral_code' => 'nullable|string|max:32|unique:mer_customers,referral_code' . ($customerId ? ',' . $customerId : ''),
            'affiliate_status' => 'required|in:inactive,pending,active,rejected',
            'affiliate_note' => 'nullable|string|max:1000',
        ];

        return $rules;
    }

    public function attributes(): array
    {
        return [
            'email' => 'Email',
            'password' => 'Password',
            'first_name' => 'First Name',
            'last_name' => 'Last Name',
            'phone_number' => 'Phone Number',
            'city' => 'City',
            'address' => 'Address',
            'country' => 'Country',
            'zip_code' => 'Zip Code',
            'avatar_url' => 'Avatar URL',
            'bank_name' => 'Bank Name',
            'bank_account_number' => 'Bank Account Number',
            'bank_account_holder' => 'Bank Account Holder',
            'status' => 'Status',
            'referral_code' => 'Referral Code',
            'affiliate_status' => 'Affiliate Status',
            'affiliate_note' => 'Affiliate Note',
        ];
    }
}
