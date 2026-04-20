@php
    $merBootstrapToken = session('mer_admin_bootstrap_token');
    $merBootstrapProfile = session('mer_admin_bootstrap_profile');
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
