@php
    $active = is_string($active ?? null) ? $active : '';

    if ($active === '') {
        $autoActiveMap = [
            'mer.system-access.*' => 'system-access',
            'mer.index' => 'dashboard',
            'mer.home*' => 'home',
            'mer.pages.*' => 'home',
            'mer.customer-settings*' => 'customer-settings',
            'mer.blogs*' => 'blogs',

            'mer.customers.*' => 'customers',
            'mer.reports.customers' => 'reports',
            'mer.logs.customers' => 'logs',

            'mer.blog-posts.reports' => 'blog-reports',
            'mer.blog-posts.*' => 'blog-posts',
            'mer.blog-categories.reports' => 'blog-category-reports',
            'mer.blog-categories.*' => 'blog-categories',
            'mer.blog-tags.reports' => 'blog-tag-reports',
            'mer.blog-tags.*' => 'blog-tags',

            'mer.contact.settings*' => 'contact-settings',
            'mer.contact.*' => 'contact',

            'mer.categories.reports' => 'category-reports',
            'mer.categories.logs*' => 'category-logs',
            'mer.categories.settings*' => 'category-settings',
            'mer.categories.*' => 'catalog-categories',

            'mer.products.reports' => 'product-reports',
            'mer.products.logs*' => 'product-logs',
            'mer.products.settings*' => 'product-settings',
            'mer.products.*' => 'catalog-products',
            'mer.media.*' => 'media',

            'mer-orders.*' => 'orders-dashboard',
            'mer-order-list.*' => 'orders-list',
            'mer-order-reports.*' => 'orders-reports',
            'mer-order-logs.*' => 'orders-logs',
            'mer-order-settings.*' => 'orders-settings',

            'mer.payments.*' => 'payments-dashboard',
            'mer.payment-methods.*' => 'payments-methods',
            'mer.payment-transactions.*' => 'payments-transactions',
            'mer.payment-logs.*' => 'payments-logs',
            'mer.payment-reports.*' => 'payments-reports',
            'mer.payment-settings.*' => 'payments-settings',

            'mer-affiliate.index' => 'affiliate-dashboard',
            'mer-affiliate-applications.*' => 'affiliate-applications',
            'mer-affiliate-links.*' => 'affiliate-links',
            'mer-affiliate-commissions.*' => 'affiliate-commissions',
            'mer-affiliate-payouts.*' => 'affiliate-payouts',
            'mer-affiliate-reports.*' => 'affiliate-reports',
            'mer-affiliate-calculator.*' => 'affiliate-calculator',
            'mer-affiliate-settings.*' => 'affiliate-settings',
        ];

        foreach ($autoActiveMap as $pattern => $value) {
            if (request()->routeIs($pattern)) {
                $active = $value;
                break;
            }
        }
    }

    $sections = [
        [
            'title' => 'Core',
            'items' => [
                ['key' => 'dashboard', 'label' => 'Dashboard', 'route' => 'mer.index', 'icon' => 'ti ti-layout-dashboard'],
                ['key' => 'system-access', 'label' => 'Admin Hub', 'route' => 'mer.system-access.index', 'icon' => 'ti ti-shield-lock'],
                ['key' => 'home', 'label' => 'Frontend Pages', 'route' => 'mer.home', 'icon' => 'ti ti-devices'],
                ['key' => 'blogs', 'label' => 'API Settings', 'route' => 'mer.blogs', 'icon' => 'ti ti-api'],
                ['key' => 'customer-settings', 'label' => 'Customer Settings', 'route' => 'mer.customer-settings', 'icon' => 'ti ti-user-cog'],
            ],
        ],
        [
            'title' => 'Customers',
            'items' => [
                ['key' => 'customers', 'label' => 'MER Customers', 'route' => 'mer.customers.index', 'icon' => 'ti ti-users'],
                ['key' => 'reports', 'label' => 'Customer Reports', 'route' => 'mer.reports.customers', 'icon' => 'ti ti-chart-pie-2'],
                ['key' => 'logs', 'label' => 'Customer Logs', 'route' => 'mer.logs.customers', 'icon' => 'ti ti-history'],
            ],
        ],
        [
            'title' => 'Catalog',
            'items' => [
                ['key' => 'catalog-categories', 'label' => 'Categories', 'route' => 'mer.categories.index', 'icon' => 'ti ti-category'],
                ['key' => 'category-reports', 'label' => 'Category Reports', 'route' => 'mer.categories.reports', 'icon' => 'ti ti-chart-histogram'],
                ['key' => 'category-logs', 'label' => 'Category Logs', 'route' => 'mer.categories.logs', 'icon' => 'ti ti-history-toggle'],
                ['key' => 'category-settings', 'label' => 'Category Settings', 'route' => 'mer.categories.settings', 'icon' => 'ti ti-settings-cog'],
                ['key' => 'catalog-products', 'label' => 'Products', 'route' => 'mer.products.index', 'icon' => 'ti ti-shopping-cart'],
                ['key' => 'product-reports', 'label' => 'Product Reports', 'route' => 'mer.products.reports', 'icon' => 'ti ti-chart-bar'],
                ['key' => 'product-logs', 'label' => 'Product Logs', 'route' => 'mer.products.logs', 'icon' => 'ti ti-history'],
                ['key' => 'product-settings', 'label' => 'Product Settings', 'route' => 'mer.products.settings', 'icon' => 'ti ti-adjustments'],
                ['key' => 'media', 'label' => 'MER Media', 'route' => 'mer.media.index', 'icon' => 'ti ti-photo'],
            ],
        ],
        [
            'title' => 'Sales Orders',
            'items' => [
                ['key' => 'orders-dashboard', 'label' => 'Order Dashboard', 'route' => 'mer-orders.index', 'icon' => 'ti ti-layout-dashboard'],
                ['key' => 'orders-list', 'label' => 'Order List', 'route' => 'mer-order-list.index', 'icon' => 'ti ti-receipt-2'],
                ['key' => 'orders-reports', 'label' => 'Order Reports', 'route' => 'mer-order-reports.index', 'icon' => 'ti ti-chart-area-line'],
                ['key' => 'orders-logs', 'label' => 'Order Logs', 'route' => 'mer-order-logs.index', 'icon' => 'ti ti-clipboard-text'],
                ['key' => 'orders-settings', 'label' => 'Order Settings', 'route' => 'mer-order-settings.index', 'icon' => 'ti ti-settings-2'],
            ],
        ],
        [
            'title' => 'Payments',
            'items' => [
                ['key' => 'payments-dashboard', 'label' => 'Payments Dashboard', 'route' => 'mer.payments.index', 'icon' => 'ti ti-credit-card'],
                ['key' => 'payments-methods', 'label' => 'Payment Methods', 'route' => 'mer.payment-methods.index', 'icon' => 'ti ti-credit-card-pay'],
                ['key' => 'payments-transactions', 'label' => 'Transactions', 'route' => 'mer.payment-transactions.index', 'icon' => 'ti ti-receipt'],
                ['key' => 'payments-logs', 'label' => 'Payment Logs', 'route' => 'mer.payment-logs.index', 'icon' => 'ti ti-history'],
                ['key' => 'payments-reports', 'label' => 'Payment Reports', 'route' => 'mer.payment-reports.index', 'icon' => 'ti ti-chart-dots'],
                ['key' => 'payments-settings', 'label' => 'Payment Settings', 'route' => 'mer.payment-settings.index', 'icon' => 'ti ti-settings'],
            ],
        ],
        [
            'title' => 'Blog Content',
            'items' => [
                ['key' => 'blog-posts', 'label' => 'Posts', 'route' => 'mer.blog-posts.index', 'icon' => 'ti ti-article'],
                ['key' => 'blog-reports', 'label' => 'Blog Reports', 'route' => 'mer.blog-posts.reports', 'icon' => 'ti ti-chart-bar'],
                ['key' => 'blog-category-reports', 'label' => 'Category Reports', 'route' => 'mer.blog-categories.reports', 'icon' => 'ti ti-chart-histogram'],
                ['key' => 'blog-tag-reports', 'label' => 'Tag Reports', 'route' => 'mer.blog-tags.reports', 'icon' => 'ti ti-chart-donut'],
                ['key' => 'blog-categories', 'label' => 'Categories', 'route' => 'mer.blog-categories.index', 'icon' => 'ti ti-category-2'],
                ['key' => 'blog-tags', 'label' => 'Tags', 'route' => 'mer.blog-tags.index', 'icon' => 'ti ti-tags'],
            ],
        ],
        [
            'title' => 'Contact',
            'items' => [
                ['key' => 'contact', 'label' => 'Contact Submissions', 'route' => 'mer.contact.index', 'icon' => 'ti ti-mail-opened'],
                ['key' => 'contact-settings', 'label' => 'Contact Page Settings', 'route' => 'mer.contact.settings', 'icon' => 'ti ti-map-pin-cog'],
            ],
        ],
        [
            'title' => 'Affiliate',
            'items' => [
                ['key' => 'affiliate-dashboard', 'label' => 'Affiliate Dashboard', 'route' => 'mer-affiliate.index', 'icon' => 'ti ti-layout-dashboard'],
                ['key' => 'affiliate-applications', 'label' => 'Applications', 'route' => 'mer-affiliate-applications.index', 'icon' => 'ti ti-user-question'],
                ['key' => 'affiliate-links', 'label' => 'Links', 'route' => 'mer-affiliate-links.index', 'icon' => 'ti ti-link'],
                ['key' => 'affiliate-commissions', 'label' => 'Commissions', 'route' => 'mer-affiliate-commissions.index', 'icon' => 'ti ti-coins'],
                ['key' => 'affiliate-payouts', 'label' => 'Payouts', 'route' => 'mer-affiliate-payouts.index', 'icon' => 'ti ti-cash'],
                ['key' => 'affiliate-reports', 'label' => 'Reports', 'route' => 'mer-affiliate-reports.index', 'icon' => 'ti ti-report-analytics'],
                ['key' => 'affiliate-calculator', 'label' => 'Calculator', 'route' => 'mer-affiliate-calculator.index', 'icon' => 'ti ti-calculator'],
                ['key' => 'affiliate-settings', 'label' => 'Affiliate Settings', 'route' => 'mer-affiliate-settings.index', 'icon' => 'ti ti-adjustments-horizontal'],
            ],
        ],
    ];

    $sections = array_values(array_filter(array_map(function (array $section): array {
        $section['items'] = array_values(array_filter($section['items'], function (array $item): bool {
            return ! empty($item['route']) && \Illuminate\Support\Facades\Route::has($item['route']);
        }));

        return $section;
    }, $sections), function (array $section): bool {
        return ! empty($section['items']);
    }));

    $contextSectionTitle = null;

    if ($active !== '') {
        foreach ($sections as $section) {
            foreach ($section['items'] as $item) {
                if (($item['key'] ?? '') === $active) {
                    $contextSectionTitle = $section['title'];
                    break 2;
                }
            }
        }
    }

    if (is_string($contextSectionTitle) && $contextSectionTitle !== '') {
        $sections = array_values(array_filter($sections, function (array $section) use ($contextSectionTitle): bool {
            return ($section['title'] ?? '') === $contextSectionTitle;
        }));
    }
@endphp

@once
    @push('header')
        <style>
            .mer-nav-shell {
                border: 1px solid #d9e5fb;
                border-radius: .9rem;
                background: #fff;
                padding: .9rem;
                box-shadow: 0 10px 26px -26px rgba(15, 23, 42, .55);
            }

            .mer-nav-groups {
                display: grid;
                gap: .8rem;
            }

            .mer-nav-group-title {
                font-size: .72rem;
                letter-spacing: .08em;
                text-transform: uppercase;
                font-weight: 700;
                color: #475569;
                margin: 0 0 .45rem;
            }

            .mer-nav-pills {
                display: flex;
                flex-wrap: wrap;
                gap: .45rem;
            }

            .mer-nav-pills .nav-link {
                border: 1px solid #d6e2fb;
                border-radius: .7rem;
                background: #f3f8ff;
                color: #1f2a44;
                font-size: .87rem;
                font-weight: 700;
                line-height: 1.2;
                padding: .48rem .68rem;
                display: inline-flex;
                align-items: center;
                gap: .35rem;
                white-space: nowrap;
            }

            .mer-nav-pills .nav-link:hover {
                border-color: #bfd4ff;
                background: #e8f1ff;
                color: #1e40af;
            }

            .mer-nav-pills .nav-link:focus-visible {
                outline: 2px solid #1d4ed8;
                outline-offset: 1px;
            }

            .mer-nav-pills .nav-link.active {
                border-color: #1d4ed8;
                background: linear-gradient(135deg, #1d4ed8, #1e40af);
                color: #fff;
                box-shadow: 0 8px 18px -14px rgba(29, 78, 216, .9);
            }

            .mer-nav-scroll {
                overflow-x: auto;
                overflow-y: hidden;
                padding-bottom: .12rem;
            }

            @media (max-width: 992px) {
                .mer-nav-shell {
                    padding: .75rem;
                }

                .mer-nav-groups {
                    gap: .65rem;
                }

                .mer-nav-pills {
                    flex-wrap: nowrap;
                    min-width: max-content;
                }
            }
        </style>
    @endpush
@endonce

@if (! empty($sections))
    <div class="mer-nav-shell mb-3">
        <div class="mer-nav-groups">
            @foreach ($sections as $section)
                <div>
                    <h3 class="mer-nav-group-title">{{ $section['title'] }}</h3>
                    <div class="mer-nav-scroll">
                        <div class="nav nav-pills mer-nav-pills">
                            @foreach ($section['items'] as $item)
                                <a
                                    class="nav-link {{ $active === $item['key'] ? 'active' : '' }}"
                                    href="{{ route($item['route']) }}"
                                >
                                    <i class="{{ $item['icon'] }}"></i>
                                    <span>{{ $item['label'] }}</span>
                                </a>
                            @endforeach
                        </div>
                    </div>
                </div>
            @endforeach
        </div>
    </div>
@endif
