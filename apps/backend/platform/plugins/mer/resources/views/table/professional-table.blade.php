@extends(BaseHelper::getAdminMasterLayoutTemplate())

@php
    $context = is_array($merContext ?? null) ? $merContext : [];
    $title = \Illuminate\Support\Arr::get($context, 'title', 'Data');
    $subtitle = \Illuminate\Support\Arr::get($context, 'subtitle');
    $showNav = (bool) \Illuminate\Support\Arr::get($context, 'show_nav', true);
    $navActive = \Illuminate\Support\Arr::get($context, 'nav_active');
    $breadcrumbs = \Illuminate\Support\Arr::get($context, 'breadcrumbs', []);
    $stats = \Illuminate\Support\Arr::get($context, 'stats', []);
    $filterTitle = \Illuminate\Support\Arr::get($context, 'filter_title', 'Filters & search');
    $filterHint = \Illuminate\Support\Arr::get($context, 'filter_hint');
    $toolbarNote = \Illuminate\Support\Arr::get(
        $context,
        'toolbar_note',
        'Table toolkit: Auto search, sorting, column visibility, row actions, and reusable list template.'
    );
    $filterTags = \Illuminate\Support\Arr::wrap(\Illuminate\Support\Arr::get($context, 'filter_tags', [
        'Per page: 5, 10, 20, 30, ... , all',
        'Default: 10',
        'Column visibility',
    ]));
@endphp

@push('header')
    <style>
        .mer-pro-shell {
            --mer-accent: #1d4ed8;
            --mer-accent-soft: rgba(29, 78, 216, 0.12);
            --mer-border: #d7e3fb;
            --mer-muted: #6b7280;
            --mer-surface: linear-gradient(145deg, #f8fbff 0%, #eef4ff 100%);
        }

        .mer-pro-breadcrumb-wrap {
            border: 1px solid var(--mer-border);
            border-radius: .8rem;
            background: #fff;
            padding: .75rem .9rem;
            margin-bottom: .85rem;
        }

        .mer-pro-breadcrumb-wrap .breadcrumb-item,
        .mer-pro-breadcrumb-wrap .breadcrumb-item a {
            font-size: .82rem;
            color: var(--mer-muted);
            text-decoration: none;
        }

        .mer-pro-breadcrumb-wrap .breadcrumb-item.active {
            color: #1f2937;
            font-weight: 600;
        }

        .mer-pro-hero {
            border: 1px solid var(--mer-border);
            background: radial-gradient(circle at top right, rgba(29, 78, 216, 0.2), rgba(255, 255, 255, 0.95) 48%);
            overflow: hidden;
        }

        .mer-pro-kicker {
            display: inline-flex;
            align-items: center;
            gap: .4rem;
            font-size: .74rem;
            letter-spacing: .08em;
            text-transform: uppercase;
            font-weight: 700;
            color: var(--mer-accent);
            margin-bottom: .5rem;
        }

        .mer-pro-title {
            margin: 0;
            font-size: 1.3rem;
            font-weight: 700;
        }

        .mer-pro-subtitle {
            margin: .35rem 0 0;
            color: var(--mer-muted);
            max-width: 820px;
        }

        .mer-pro-toolbar-note {
            border: 1px solid var(--mer-border);
            background: rgba(255, 255, 255, 0.75);
            border-radius: .7rem;
            padding: .55rem .65rem;
            font-size: .78rem;
            color: #334155;
            min-width: 250px;
        }

        .mer-pro-stats {
            margin-bottom: .9rem;
        }

        .mer-pro-stat {
            border: 1px solid var(--mer-border);
            border-radius: .75rem;
            background: #fff;
            padding: .75rem .8rem;
            min-height: 106px;
        }

        .mer-pro-stat-label {
            color: var(--mer-muted);
            font-size: .79rem;
            margin-bottom: .25rem;
            display: flex;
            align-items: center;
            gap: .35rem;
        }

        .mer-pro-stat-value {
            font-size: 1.2rem;
            font-weight: 700;
            line-height: 1.25;
            color: #0f172a;
            word-break: break-word;
        }

        .mer-pro-stat-note {
            margin-top: .28rem;
            color: var(--mer-muted);
            font-size: .76rem;
        }

        .mer-pro-stat.is-primary {
            background: linear-gradient(160deg, rgba(219, 234, 254, .75), #fff);
        }

        .mer-pro-stat.is-success {
            background: linear-gradient(160deg, rgba(220, 252, 231, .7), #fff);
        }

        .mer-pro-stat.is-warning {
            background: linear-gradient(160deg, rgba(254, 240, 138, .35), #fff);
        }

        .mer-pro-stat.is-info {
            background: linear-gradient(160deg, rgba(224, 242, 254, .72), #fff);
        }

        .mer-pro-filter-hint {
            border: 1px solid var(--mer-border);
            border-radius: .75rem;
            background: var(--mer-surface);
            padding: .75rem .9rem;
            margin-bottom: .9rem;
        }

        .mer-pro-filter-hint-title {
            margin: 0;
            font-size: .95rem;
            font-weight: 600;
        }

        .mer-pro-filter-hint-text {
            color: var(--mer-muted);
            font-size: .8rem;
            margin: .2rem 0 0;
        }

        .mer-pro-filter-tags {
            display: flex;
            flex-wrap: wrap;
            gap: .35rem;
        }

        .mer-pro-filter-tag {
            border: 1px solid #c8d9fb;
            border-radius: 999px;
            background: #fff;
            font-size: .72rem;
            font-weight: 600;
            padding: .2rem .5rem;
            color: #1e3a8a;
        }

        .mer-pro-shell .table-wrapper > .card {
            border: 1px solid var(--mer-border);
            box-shadow: 0 10px 30px -26px rgba(15, 23, 42, .45);
        }

        .mer-pro-shell .table-wrapper .card-header {
            border-bottom-color: #d9e5fb;
            background: #fbfdff;
        }

        .mer-pro-shell .table-wrapper .table-search-input input {
            min-width: 220px !important;
        }

        .mer-pro-shell .table-wrapper .btn-show-table-options,
        .mer-pro-shell .table-wrapper .buttons-visibility,
        .mer-pro-shell .table-wrapper .buttons-export {
            border-color: #c6d6f7;
        }

        .mer-pro-shell .table-wrapper .table {
            margin-bottom: 0;
        }

        .mer-pro-shell .table-wrapper .card-footer {
            border-top-color: #d9e5fb;
            background: #fbfdff;
        }

        .mer-pro-shell .mer-contact-table tbody td {
            vertical-align: top;
        }

        .mer-pro-shell .mer-contact-table .mer-contact-meta {
            min-width: 210px;
        }

        .mer-pro-shell .mer-contact-table td .table-actions {
            display: inline-flex;
            flex-wrap: wrap;
            gap: .35rem;
        }
    </style>
@endpush

@section('content')
    <div class="mer-pro-shell">
        @if ($showNav)
            @include('plugins/mer::partials.nav', ['active' => $navActive])
        @endif

        @if (! empty($breadcrumbs))
            <nav aria-label="breadcrumb" class="mer-pro-breadcrumb-wrap">
                <ol class="breadcrumb mb-0">
                    @foreach ($breadcrumbs as $crumb)
                        @php
                            $isLast = $loop->last;
                            $label = is_array($crumb) ? ($crumb['label'] ?? '') : (string) $crumb;
                            $url = is_array($crumb) ? ($crumb['url'] ?? null) : null;
                        @endphp
                        <li class="breadcrumb-item {{ $isLast ? 'active' : '' }}" @if($isLast) aria-current="page" @endif>
                            @if (! $isLast && $url)
                                <a href="{{ $url }}">{{ $label }}</a>
                            @else
                                {{ $label }}
                            @endif
                        </li>
                    @endforeach
                </ol>
            </nav>
        @endif

        <x-core::card class="mer-pro-hero mb-3">
            <x-core::card.body>
                <div class="d-flex flex-wrap justify-content-between align-items-start gap-3">
                    <div>
                        <div class="mer-pro-kicker">
                            <i class="ti ti-layout-dashboard"></i>
                            MER Admin Workspace
                        </div>
                        <h2 class="mer-pro-title">{{ $title }}</h2>
                        @if ($subtitle)
                            <p class="mer-pro-subtitle">{{ $subtitle }}</p>
                        @endif
                    </div>
                    <div class="mer-pro-toolbar-note">
                        {{ $toolbarNote }}
                    </div>
                </div>
            </x-core::card.body>
        </x-core::card>

        @if (! empty($stats))
            <div class="row g-2 mer-pro-stats">
                @foreach ($stats as $stat)
                    @php
                        $tone = $stat['tone'] ?? 'primary';
                    @endphp
                    <div class="col-xl-3 col-md-6">
                        <div class="mer-pro-stat is-{{ $tone }}">
                            <div class="mer-pro-stat-label">
                                @if (! empty($stat['icon']))
                                    <i class="{{ $stat['icon'] }}"></i>
                                @endif
                                <span>{{ $stat['label'] ?? '' }}</span>
                            </div>
                            <div class="mer-pro-stat-value">{{ $stat['value'] ?? 0 }}</div>
                            @if (! empty($stat['note']))
                                <div class="mer-pro-stat-note">{{ $stat['note'] }}</div>
                            @endif
                        </div>
                    </div>
                @endforeach
            </div>
        @endif

        <div class="mer-pro-filter-hint">
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">
                <div>
                    <h3 class="mer-pro-filter-hint-title">{{ $filterTitle }}</h3>
                    @if ($filterHint)
                        <p class="mer-pro-filter-hint-text">{{ $filterHint }}</p>
                    @endif
                </div>
                <div class="mer-pro-filter-tags">
                    @foreach ($filterTags as $tag)
                        <span class="mer-pro-filter-tag">{{ $tag }}</span>
                    @endforeach
                </div>
            </div>
        </div>

        @include('core/table::base-table')
    </div>
@endsection
