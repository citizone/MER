@php
    $manageLicense = auth()->check() ? auth()->user()->hasPermission('core.manage.license') : false;
@endphp

@if ($manageLicense)
    @include('core/base::system.partials.license-activation-modal')
@endif
