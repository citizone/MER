<div class="row">
    <div class="col-md-6">
        <x-core::form.text-input
            name="first_name"
            label="First Name"
            :value="old('first_name', $customer->first_name ?? '')"
            required
        />
    </div>
    <div class="col-md-6">
        <x-core::form.text-input
            name="last_name"
            label="Last Name"
            :value="old('last_name', $customer->last_name ?? '')"
            required
        />
    </div>
</div>

<x-core::form.text-input
    name="email"
    type="email"
    label="Email"
    :value="old('email', $customer->email ?? '')"
    required
/>

<div class="row">
    <div class="col-md-6">
        <x-core::form.text-input
            name="password"
            type="password"
            :label="isset($customer) && $customer->exists ? 'New Password (leave blank to keep)' : 'Password'"
            :required="!(isset($customer) && $customer->exists)"
        />
    </div>
    <div class="col-md-6">
        <x-core::form.text-input
            name="password_confirmation"
            type="password"
            :label="isset($customer) && $customer->exists ? 'Confirm New Password' : 'Confirm Password'"
            :required="!(isset($customer) && $customer->exists)"
        />
    </div>
</div>

<x-core::form.text-input
    name="phone_number"
    label="Phone Number"
    :value="old('phone_number', $customer->phone_number ?? '')"
/>

<div class="row">
    <div class="col-md-6">
        <x-core::form.text-input
            name="referral_code"
            label="Referral Code"
            :value="old('referral_code', $customer->referral_code ?? '')"
            placeholder="Auto-generated if left blank"
        />
    </div>
</div>

<x-core::form.textarea
    name="affiliate_note"
    label="Affiliate Note"
    :value="old('affiliate_note', $customer->affiliate_note ?? '')"
    rows="3"
    placeholder="Internal note for affiliate approval or rejection"
/>

@if (isset($customer) && $customer->exists)
    <div class="row">
        <div class="col-md-3">
            <x-core::form.text-input
                name="commission_pending_balance_display"
                label="Pending Commission"
                :value="number_format((float) ($customer->commission_pending_balance ?? 0), 0, '.', ',')"
                readonly
            />
        </div>
        <div class="col-md-3">
            <x-core::form.text-input
                name="commission_balance_display"
                label="Approved Balance"
                :value="number_format((float) ($customer->commission_balance ?? 0), 0, '.', ',')"
                readonly
            />
        </div>
        <div class="col-md-3">
            <x-core::form.text-input
                name="lifetime_commission_earned_display"
                label="Lifetime Commission"
                :value="number_format((float) ($customer->lifetime_commission_earned ?? 0), 0, '.', ',')"
                readonly
            />
        </div>
        <div class="col-md-3">
            <x-core::form.text-input
                name="total_payout_amount_display"
                label="Total Payout"
                :value="number_format((float) ($customer->total_payout_amount ?? 0), 0, '.', ',')"
                readonly
            />
        </div>
    </div>
@endif
