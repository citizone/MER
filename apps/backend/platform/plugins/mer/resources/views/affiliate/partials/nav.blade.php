@php
    $current = Route::currentRouteName();
    $items = [
        ['route' => 'mer-affiliate.index', 'label' => 'Dashboard'],
        ['route' => 'mer-affiliate-applications.index', 'label' => 'Applications'],
        ['route' => 'mer-affiliate-links.index', 'label' => 'Links'],
        ['route' => 'mer-affiliate-commissions.index', 'label' => 'Commissions'],
        ['route' => 'mer-affiliate-payouts.index', 'label' => 'Payouts'],
        ['route' => 'mer-affiliate-reports.index', 'label' => 'Reports'],
        ['route' => 'mer-affiliate-calculator.index', 'label' => 'Calculator'],
        ['route' => 'mer-affiliate-settings.index', 'label' => 'Settings'],
    ];
@endphp

<div class="mer-aff-nav mb-3">
    @foreach ($items as $item)
        <a href="{{ route($item['route']) }}" class="{{ $current === $item['route'] ? 'is-active' : '' }}">
            {{ $item['label'] }}
        </a>
    @endforeach
</div>
