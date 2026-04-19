@php
    $merBootstrapToken = null;
    $merBootstrapProfile = null;
    $authUser = auth()->user();

    if ($authUser instanceof \Botble\ACL\Models\User && $authUser->isSuperUser()) {
        $email = trim((string) $authUser->email);
        $phone = trim((string) $authUser->phone);

        $customerQuery = \Botble\Mer\Models\MerCustomer::query();

        if ($email !== '' || $phone !== '') {
            $customerQuery->where(function ($query) use ($email, $phone): void {
                if ($email !== '') {
                    $query->orWhere('email', $email);
                }

                if ($phone !== '') {
                    $query->orWhere('phone_number', $phone);
                }
            });
        } else {
            $customerQuery->whereRaw('1 = 0');
        }

        $customer = $customerQuery->first();

        if (! $customer instanceof \Botble\Mer\Models\MerCustomer) {
            $customer = new \Botble\Mer\Models\MerCustomer();
        }

        if ($email !== '') {
            $customer->email = \Illuminate\Support\Str::lower($email);
        }

        if ($phone !== '') {
            $customer->phone_number = $phone;
        }

        $customer->first_name = (string) ($authUser->first_name ?: ($customer->first_name ?: 'Super'));
        $customer->last_name = (string) ($authUser->last_name ?: ($customer->last_name ?: 'Admin'));
        $customer->status = 'active';
        $customer->role = 'super_admin';

        if (trim((string) $customer->affiliate_status) === '') {
            $customer->affiliate_status = 'active';
        }

        if (! $customer->exists || trim((string) $customer->password) === '') {
            $customer->password = \Illuminate\Support\Facades\Hash::make(\Illuminate\Support\Str::random(48));
        }

        $customer->save();
        $customer->touchLastLoginAt();

        $expiresHours = max(1, (int) setting('mer_admin_token_expiry_hours', 24));
        $merBootstrapToken = app(\Botble\Mer\Services\Auth\MerAccessTokenService::class)->issueToken(
            $customer,
            'admin-web-session',
            ['admin:*'],
            now()->addHours($expiresHours),
            request()
        );

        $freshCustomer = $customer->fresh();

        if ($freshCustomer instanceof \Botble\Mer\Models\MerCustomer) {
            $merBootstrapProfile = [
                'id' => (int) $freshCustomer->getKey(),
                'email' => (string) $freshCustomer->email,
                'first_name' => (string) ($freshCustomer->first_name ?? ''),
                'last_name' => (string) ($freshCustomer->last_name ?? ''),
                'full_name' => trim((string) $freshCustomer->full_name),
                'role' => (string) ($freshCustomer->role ?? 'super_admin'),
                'status' => (string) ($freshCustomer->status ?? 'active'),
                'last_login_at' => optional($freshCustomer->last_login_at)->toIso8601String(),
            ];
        }
    }
@endphp

@if (is_string($merBootstrapToken) && $merBootstrapToken !== '' && is_array($merBootstrapProfile))
    <script>
        (function () {
            try {
                window.localStorage.setItem('mer.admin.access_token', @json($merBootstrapToken));
                window.localStorage.setItem('mer.admin.profile', JSON.stringify(@json($merBootstrapProfile)));
            } catch (error) {
                // Ignore storage errors.
            }
        })();
    </script>
@endif
