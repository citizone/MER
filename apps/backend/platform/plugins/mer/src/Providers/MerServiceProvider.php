<?php

namespace Botble\Mer\Providers;

use Botble\Base\Facades\DashboardMenu;
use Botble\Base\Facades\BaseHelper;
use Botble\Base\Events\DashboardMenuRetrieved;
use Botble\Base\Supports\DashboardMenuItem;
use Botble\Base\Supports\ServiceProvider;
use Botble\Base\Traits\LoadAndPublishDataTrait;
use Botble\Mer\Http\Middleware\EnsureMerFeatureEnabled;
use Botble\Mer\Http\Middleware\EnsureMerApiPermission;
use Botble\Mer\Http\Middleware\EnsureMerWebSuperAdminAccess;
use Botble\Mer\Http\Middleware\EnsureSuperAdminApiAccess;
use Botble\Mer\Http\Middleware\ResolveMerExchangeContext;
use Botble\Mer\Repositories\Eloquent\MerCustomerRepository;
use Botble\Mer\Repositories\Eloquent\MerDiscountRepository;
use Botble\Mer\Repositories\Interfaces\MerCustomerRepositoryInterface;
use Botble\Mer\Repositories\Interfaces\MerDiscountRepositoryInterface;
use Botble\Mer\Support\MerExchangeContext;
use Composer\Autoload\ClassLoader;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class MerServiceProvider extends ServiceProvider
{
    use LoadAndPublishDataTrait;

    public function register(): void
    {
        $this->app->bind(MerCustomerRepositoryInterface::class, MerCustomerRepository::class);
        $this->app->bind(MerDiscountRepositoryInterface::class, MerDiscountRepository::class);
        $this->app->singleton(MerExchangeContext::class, fn (): MerExchangeContext => new MerExchangeContext());
    }

    public function boot(): void
    {
        if ($this->app->runningInConsole()) {
            $loader = new ClassLoader();
            $loader->setPsr4('Botble\\Mer\\Database\\Seeders\\', plugin_path('mer/database/seeders'));
            $loader->register();

            $this->app->register(CommandServiceProvider::class);
        }

        $this->app['router']->aliasMiddleware('mer.super-admin.web', EnsureMerWebSuperAdminAccess::class);
        $this->app['router']->aliasMiddleware('mer.super-admin.api', EnsureSuperAdminApiAccess::class);
        $this->app['router']->aliasMiddleware('mer.api.permission', EnsureMerApiPermission::class);
        $this->app['router']->aliasMiddleware('mer.feature.enabled', EnsureMerFeatureEnabled::class);
        $this->app['router']->aliasMiddleware('mer.exchange.context', ResolveMerExchangeContext::class);

        $this
            ->setNamespace('plugins/mer')
            ->loadAndPublishConfigurations(['permissions', 'features'])
            ->loadAndPublishViews()
            ->loadMigrations()
            ->loadRoutes(['web', 'api']);

        $this->registerDashboardMenu();
        $this->hideCoreMediaMenuFromSidebar();
        $this->registerSidebarTheme();
    }

    protected function registerDashboardMenu(): void
    {
        DashboardMenu::default()->beforeRetrieving(function (): void {
            $menu = DashboardMenu::make();
            $rootId = 'cms-plugins-mer';
            $items = $this->filterDashboardMenuItemsByRoute($this->getDashboardMenuItems());

            $menu->registerItem(
                DashboardMenuItem::make()
                    ->id($rootId)
                    ->priority(394)
                    ->name('MER')
                    ->icon('ti ti-apps')
                    ->permissions($this->collectPermissions($items))
            );

            $this->registerMenuItems($menu, $items, $rootId);
        });
    }

    protected function hideCoreMediaMenuFromSidebar(): void
    {
        DashboardMenu::default()->beforeRetrieving(function (): void {
            DashboardMenu::make()->removeItem('cms-core-media');
        });

        Event::listen(DashboardMenuRetrieved::class, function (DashboardMenuRetrieved $event): void {
            if ($event->dashboardMenu->getGroupId() !== 'admin') {
                return;
            }

            $event->menuItems->forget('cms-core-media');

            if ($this->isMerSidebarContext()) {
                $this->enforceMerSidebarActiveState($event->menuItems);
            }
        });
    }

    protected function isMerSidebarContext(): bool
    {
        $request = request();
        $routeName = $request->route()?->getName();
        $path = trim((string) $request->path(), '/');
        $forcedContext = (string) $request->query('menu_context', '');

        if ($forcedContext === 'mer') {
            $this->rememberMerSidebarContext(true);

            return true;
        }

        if ($forcedContext === 'senci') {
            $this->rememberMerSidebarContext(false);

            return false;
        }

        if ($this->isMerRouteName($routeName) || $this->isMerAdminPath($path)) {
            $this->rememberMerSidebarContext(true);

            return true;
        }

        if ($this->isSenciRouteName($routeName) || $this->isSenciAdminPath($path)) {
            $this->rememberMerSidebarContext(false);

            return false;
        }

        if ($this->isSharedSidebarContextCandidate($routeName, $path)) {
            return $this->resolveMerSidebarContextFromSession();
        }

        return false;
    }

    protected function isMerRouteName(?string $routeName): bool
    {
        return is_string($routeName)
            && $routeName !== ''
            && Str::startsWith($routeName, ['mer.', 'mer-']);
    }

    protected function isSenciRouteName(?string $routeName): bool
    {
        return is_string($routeName)
            && $routeName !== ''
            && Str::startsWith($routeName, ['senci.', 'senci-']);
    }

    protected function isMerAdminPath(string $path): bool
    {
        $adminPrefix = trim((string) BaseHelper::getAdminPrefix(), '/');

        if ($adminPrefix === '') {
            return $path === 'mer'
                || Str::startsWith($path, 'mer/')
                || Str::startsWith($path, 'mer-');
        }

        return $path === $adminPrefix . '/mer'
            || Str::startsWith($path, $adminPrefix . '/mer/')
            || Str::startsWith($path, $adminPrefix . '/mer-');
    }

    protected function isSenciAdminPath(string $path): bool
    {
        $adminPrefix = trim((string) BaseHelper::getAdminPrefix(), '/');

        if ($adminPrefix === '') {
            return $path === 'senci'
                || Str::startsWith($path, 'senci/')
                || Str::startsWith($path, 'senci-');
        }

        return $path === $adminPrefix . '/senci'
            || Str::startsWith($path, $adminPrefix . '/senci/')
            || Str::startsWith($path, $adminPrefix . '/senci-');
    }

    protected function isSharedSidebarContextCandidate(?string $routeName, string $path): bool
    {
        if (is_string($routeName) && $routeName !== '') {
            if (Str::startsWith($routeName, ['users.', 'roles.', 'audit-log.', 'discounts.'])) {
                return true;
            }
        }

        $adminPrefix = trim((string) BaseHelper::getAdminPrefix(), '/');

        if ($adminPrefix === '') {
            return $path === 'system/users'
                || Str::startsWith($path, 'system/users/')
                || $path === 'system/roles'
                || Str::startsWith($path, 'system/roles/')
                || $path === 'audit-logs'
                || Str::startsWith($path, 'audit-logs/')
                || $path === 'ecommerce/discounts'
                || Str::startsWith($path, 'ecommerce/discounts/');
        }

        return $path === $adminPrefix . '/system/users'
            || Str::startsWith($path, $adminPrefix . '/system/users/')
            || $path === $adminPrefix . '/system/roles'
            || Str::startsWith($path, $adminPrefix . '/system/roles/')
            || $path === $adminPrefix . '/audit-logs'
            || Str::startsWith($path, $adminPrefix . '/audit-logs/')
            || $path === $adminPrefix . '/ecommerce/discounts'
            || Str::startsWith($path, $adminPrefix . '/ecommerce/discounts/');
    }

    protected function rememberMerSidebarContext(bool $isMerContext): void
    {
        if (! request()->hasSession()) {
            return;
        }

        request()->session()->put('mer.sidebar_context', $isMerContext);
    }

    protected function resolveMerSidebarContextFromSession(): bool
    {
        if (! request()->hasSession()) {
            return false;
        }

        return (bool) request()->session()->get('mer.sidebar_context', false);
    }

    protected function enforceMerSidebarActiveState(Collection $menuItems): void
    {
        $currentRouteName = request()->route()?->getName();

        $menuItems->transform(function (array $item) use ($currentRouteName): array {
            $id = (string) ($item['id'] ?? '');

            if ($id !== 'cms-plugins-mer') {
                return $this->clearMenuBranchActiveState($item);
            }

            $item = is_string($currentRouteName) && $currentRouteName !== ''
                ? $this->activateMenuBranchByRoute($item, $currentRouteName)
                : $this->clearMenuBranchActiveState($item);
            $item['active'] = true;

            return $item;
        });
    }

    protected function activateMenuBranchByRoute(array $item, string $currentRouteName): array
    {
        return $this->resolveMenuBranchActiveState($item, $currentRouteName)['item'];
    }

    protected function resolveMenuBranchActiveState(array $item, string $currentRouteName): array
    {
        $children = $item['children'] ?? collect();

        if (! $children instanceof Collection) {
            $children = collect($children);
        }

        $bestChildKey = null;
        $bestChildScore = -1;
        $resolvedChildren = $children->map(function (array $child, $key) use (
            $currentRouteName,
            &$bestChildKey,
            &$bestChildScore
        ): array {
            $resolvedChild = $this->resolveMenuBranchActiveState($child, $currentRouteName);

            if ($resolvedChild['score'] > $bestChildScore) {
                $bestChildScore = $resolvedChild['score'];
                $bestChildKey = $key;
            }

            return $resolvedChild['item'];
        });

        $routeScore = $this->routeMatchScore((string) ($item['route'] ?? ''), $currentRouteName);
        $item['active'] = false;

        if ($bestChildKey !== null && $bestChildScore > $routeScore) {
            $item['children'] = $resolvedChildren->map(
                fn (array $child, $key): array => $key === $bestChildKey ? $child : $this->clearMenuBranchActiveState($child)
            );
            $item['active'] = true;

            return [
                'item' => $item,
                'score' => $bestChildScore,
            ];
        }

        $item['children'] = $resolvedChildren->map(
            fn (array $child): array => $this->clearMenuBranchActiveState($child)
        );

        if ($routeScore >= 0) {
            $item['active'] = true;

            return [
                'item' => $item,
                'score' => $routeScore,
            ];
        }

        return [
            'item' => $item,
            'score' => -1,
        ];
    }

    protected function routeMatchScore(string $menuRoute, string $currentRouteName): int
    {
        if ($menuRoute === '' || $currentRouteName === '') {
            return -1;
        }

        if ($menuRoute === $currentRouteName) {
            return 200000 + strlen($menuRoute);
        }

        if (Str::endsWith($menuRoute, '.index')) {
            $resourceRoutePrefix = Str::before($menuRoute, '.index');

            if ($resourceRoutePrefix === '' || $resourceRoutePrefix === 'mer') {
                return -1;
            }

            if (Str::startsWith($currentRouteName, $resourceRoutePrefix . '.')) {
                return 150000 + strlen($resourceRoutePrefix);
            }
        }

        return -1;
    }

    protected function clearMenuBranchActiveState(array $item): array
    {
        $children = $item['children'] ?? collect();

        if (! $children instanceof Collection) {
            $children = collect($children);
        }

        $item['active'] = false;
        $item['children'] = $children->map(fn (array $child): array => $this->clearMenuBranchActiveState($child));

        return $item;
    }

    protected function registerMenuItems($menu, array $items, string $parentId): void
    {
        foreach ($items as $item) {
            if (! empty($item['route']) && ! Route::has($item['route'])) {
                continue;
            }

            $menuId = sprintf('%s-%s', $parentId, $item['id']);

            $menu->registerItem(
                $this->makeDashboardMenuItem(
                    id: $menuId,
                    parentId: $parentId,
                    item: $item
                )
            );

            if (! empty($item['children'])) {
                $this->registerMenuItems($menu, $item['children'], $menuId);
            }
        }
    }

    protected function flattenDashboardMenuItems(array $items): array
    {
        $flattened = [];
        $priority = 1;

        foreach ($items as $item) {
            if (! empty($item['children'])) {
                foreach ((array) $item['children'] as $child) {
                    $flattened[] = [
                        'id' => $item['id'] . '-' . $child['id'],
                        'priority' => $priority++,
                        'name' => $item['name'] . ' · ' . $child['name'],
                        'icon' => $child['icon'] ?? $item['icon'] ?? 'ti ti-point',
                        'route' => $child['route'] ?? null,
                        'permissions' => $child['permissions'] ?? $item['permissions'] ?? [],
                    ];
                }

                continue;
            }

            $flattened[] = [
                'id' => $item['id'],
                'priority' => $priority++,
                'name' => $item['name'],
                'icon' => $item['icon'] ?? 'ti ti-point',
                'route' => $item['route'] ?? null,
                'permissions' => $item['permissions'] ?? [],
            ];
        }

        return $flattened;
    }

    protected function filterDashboardMenuItemsByRoute(array $items): array
    {
        $filtered = [];

        foreach ($items as $item) {
            $children = ! empty($item['children'])
                ? $this->filterDashboardMenuItemsByRoute((array) $item['children'])
                : [];
            $hasRoute = empty($item['route']) || Route::has((string) $item['route']);

            if (! $hasRoute && empty($children)) {
                continue;
            }

            if (! empty($children)) {
                $item['children'] = $children;
            } else {
                unset($item['children']);
            }

            $filtered[] = $item;
        }

        return $filtered;
    }

    protected function registerSidebarTheme(): void
    {
        add_filter('core_layout_before_content', function (?string $html): string {
            if (! is_in_admin(true)) {
                return (string) $html;
            }

            return (string) $html . view('plugins/mer::partials.sidebar-menu-theme', [
                'isMerSidebarContext' => $this->isMerSidebarContext(),
            ])->render();
        }, 3);
    }

    protected function makeDashboardMenuItem(string $id, string $parentId, array $item): DashboardMenuItem
    {
        $menuItem = DashboardMenuItem::make()
            ->id($id)
            ->parentId($parentId)
            ->priority($item['priority'])
            ->name($item['name'])
            ->icon($item['icon'] ?? 'ti ti-point')
            ->permissions($item['permissions'] ?? $this->collectPermissions($item['children'] ?? []));

        if (! empty($item['url'])) {
            $menuItem->url($item['url']);
        }

        if (! empty($item['route'])) {
            $menuItem->route($item['route']);
        }

        return $menuItem;
    }

    protected function collectPermissions(array $items): array|bool
    {
        $permissions = [];

        foreach ($items as $item) {
            foreach ($item['permissions'] ?? [] as $permission) {
                $permissions[] = $permission;
            }

            if (! empty($item['children'])) {
                $childPermissions = $this->collectPermissions($item['children']);

                if (is_array($childPermissions)) {
                    $permissions = array_merge($permissions, $childPermissions);
                }
            }
        }

        $permissions = array_values(array_unique(array_filter($permissions)));

        return $permissions ?: false;
    }

    protected function getDashboardMenuItems(): array
    {
        return [
            [
                'id' => 'overview-dashboard',
                'priority' => 1,
                'name' => 'Dashboard',
                'icon' => 'ti ti-layout-dashboard',
                'route' => 'mer.index',
                'permissions' => ['mer.home'],
            ],
            [
                'id' => 'frontend-api',
                'priority' => 5,
                'name' => 'Front/API',
                'icon' => 'ti ti-api',
                'children' => [
                    [
                        'id' => 'frontend-pages',
                        'priority' => 1,
                        'name' => 'Pages',
                        'icon' => 'ti ti-layout-grid',
                        'route' => 'mer.home',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'blogs-api',
                        'priority' => 2,
                        'name' => 'Blogs API',
                        'icon' => 'ti ti-api',
                        'route' => 'mer.blogs',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'contact-page',
                        'priority' => 3,
                        'name' => 'Contact API',
                        'icon' => 'ti ti-mail-cog',
                        'route' => 'mer.contact.settings',
                        'permissions' => ['mer.home'],
                    ],
                ],
            ],
            [
                'id' => 'customers-contact',
                'priority' => 10,
                'name' => 'CRM',
                'icon' => 'ti ti-users-group',
                'children' => [
                    [
                        'id' => 'customers',
                        'priority' => 1,
                        'name' => 'Customers',
                        'icon' => 'ti ti-users',
                        'route' => 'mer.customers.index',
                        'permissions' => ['mer.customers.index'],
                    ],
                    [
                        'id' => 'customer-reports',
                        'priority' => 2,
                        'name' => 'Reports',
                        'icon' => 'ti ti-report-analytics',
                        'route' => 'mer.reports.customers',
                        'permissions' => ['mer.reports.index'],
                    ],
                    [
                        'id' => 'customer-logs',
                        'priority' => 3,
                        'name' => 'Logs',
                        'icon' => 'ti ti-history',
                        'route' => 'mer.logs.customers',
                        'permissions' => ['mer.logs.index'],
                    ],
                    [
                        'id' => 'customer-settings',
                        'priority' => 4,
                        'name' => 'Settings',
                        'icon' => 'ti ti-user-cog',
                        'route' => 'mer.customer-settings',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'contact-submissions',
                        'priority' => 5,
                        'name' => 'Contact',
                        'icon' => 'ti ti-mail-opened',
                        'route' => 'mer.contact.index',
                        'permissions' => ['mer.home'],
                    ],
                ],
            ],
            [
                'id' => 'catalog',
                'priority' => 20,
                'name' => 'Catalog',
                'icon' => 'ti ti-package',
                'children' => [
                    [
                        'id' => 'categories',
                        'priority' => 1,
                        'name' => 'Categories',
                        'icon' => 'ti ti-category',
                        'route' => 'mer.categories.index',
                        'permissions' => ['mer.categories.index'],
                    ],
                    [
                        'id' => 'category-reports',
                        'priority' => 2,
                        'name' => 'Reports',
                        'icon' => 'ti ti-chart-bar',
                        'route' => 'mer.categories.reports',
                        'permissions' => ['mer.categories.index'],
                    ],
                    [
                        'id' => 'category-logs',
                        'priority' => 3,
                        'name' => 'Logs',
                        'icon' => 'ti ti-history',
                        'route' => 'mer.categories.logs',
                        'permissions' => ['mer.categories.index'],
                    ],
                    [
                        'id' => 'category-settings',
                        'priority' => 4,
                        'name' => 'Settings',
                        'icon' => 'ti ti-settings',
                        'route' => 'mer.categories.settings',
                        'permissions' => ['mer.categories.index'],
                    ],
                    [
                        'id' => 'products',
                        'priority' => 5,
                        'name' => 'Products',
                        'icon' => 'ti ti-shopping-cart',
                        'route' => 'mer.products.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'product-reports',
                        'priority' => 6,
                        'name' => 'Prod Reports',
                        'icon' => 'ti ti-chart-bar',
                        'route' => 'mer.products.reports',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'product-logs',
                        'priority' => 7,
                        'name' => 'Prod Logs',
                        'icon' => 'ti ti-history',
                        'route' => 'mer.products.logs',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'product-settings',
                        'priority' => 8,
                        'name' => 'Prod Settings',
                        'icon' => 'ti ti-settings',
                        'route' => 'mer.products.settings',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'mer-media',
                        'priority' => 9,
                        'name' => 'MER Media',
                        'icon' => 'ti ti-photo',
                        'route' => 'mer.media.index',
                        'permissions' => ['mer.home'],
                    ],
                ],
            ],
            [
                'id' => 'orders',
                'priority' => 30,
                'name' => 'Orders',
                'icon' => 'ti ti-shopping-bag',
                'children' => [
                    [
                        'id' => 'orders-overview',
                        'priority' => 1,
                        'name' => 'Dashboard',
                        'icon' => 'ti ti-layout-dashboard',
                        'route' => 'mer-orders.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'order-list',
                        'priority' => 2,
                        'name' => 'Order List',
                        'icon' => 'ti ti-list-details',
                        'route' => 'mer-order-list.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'discounts',
                        'priority' => 3,
                        'name' => 'Discounts',
                        'icon' => 'ti ti-ticket',
                        'route' => 'mer.system-access.discounts',
                        'permissions' => ['discounts.index'],
                    ],
                    [
                        'id' => 'order-reports',
                        'priority' => 4,
                        'name' => 'Reports',
                        'icon' => 'ti ti-report-analytics',
                        'route' => 'mer-order-reports.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'order-logs',
                        'priority' => 5,
                        'name' => 'Logs',
                        'icon' => 'ti ti-history',
                        'route' => 'mer-order-logs.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'order-settings',
                        'priority' => 6,
                        'name' => 'Settings',
                        'icon' => 'ti ti-settings',
                        'route' => 'mer-order-settings.index',
                        'permissions' => ['mer.home'],
                    ],
                ],
            ],
            [
                'id' => 'payments',
                'priority' => 40,
                'name' => 'Payments',
                'icon' => 'ti ti-credit-card',
                'children' => [
                    [
                        'id' => 'payments-overview',
                        'priority' => 1,
                        'name' => 'Dashboard',
                        'icon' => 'ti ti-wallet',
                        'route' => 'mer.payments.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'payment-methods',
                        'priority' => 2,
                        'name' => 'Payment Methods',
                        'icon' => 'ti ti-credit-card-pay',
                        'route' => 'mer.payment-methods.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'transactions',
                        'priority' => 3,
                        'name' => 'Transactions',
                        'icon' => 'ti ti-receipt',
                        'route' => 'mer.payment-transactions.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'payment-logs',
                        'priority' => 4,
                        'name' => 'Logs',
                        'icon' => 'ti ti-history',
                        'route' => 'mer.payment-logs.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'payment-reports',
                        'priority' => 5,
                        'name' => 'Reports',
                        'icon' => 'ti ti-report-analytics',
                        'route' => 'mer.payment-reports.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'payment-settings',
                        'priority' => 6,
                        'name' => 'Settings',
                        'icon' => 'ti ti-settings',
                        'route' => 'mer.payment-settings.index',
                        'permissions' => ['mer.home'],
                    ],
                ],
            ],
            [
                'id' => 'access-security',
                'priority' => 50,
                'name' => 'Admin',
                'icon' => 'ti ti-shield-lock',
                'permissions' => [],
                'children' => [
                    [
                        'id' => 'access-hub',
                        'priority' => 1,
                        'name' => 'Access Hub',
                        'icon' => 'ti ti-layout-dashboard',
                        'route' => 'mer.system-access.index',
                        'permissions' => [],
                    ],
                    [
                        'id' => 'admin-users',
                        'priority' => 2,
                        'name' => 'Admin Users',
                        'icon' => 'ti ti-user-shield',
                        'route' => 'mer.system-access.users',
                        'permissions' => ['users.index'],
                    ],
                    [
                        'id' => 'admin-roles',
                        'priority' => 3,
                        'name' => 'Roles',
                        'icon' => 'ti ti-key',
                        'route' => 'mer.system-access.roles',
                        'permissions' => ['roles.index'],
                    ],
                    [
                        'id' => 'audit-logs',
                        'priority' => 4,
                        'name' => 'Audit Logs',
                        'icon' => 'ti ti-history',
                        'route' => 'mer.system-access.logs',
                        'permissions' => ['audit-log.index'],
                    ],
                    [
                        'id' => 'mer-customers-link',
                        'priority' => 5,
                        'name' => 'MER Customers',
                        'icon' => 'ti ti-users',
                        'route' => 'mer.customers.index',
                        'permissions' => ['mer.customers.index'],
                    ],
                    [
                        'id' => 'mer-customers-api',
                        'priority' => 6,
                        'name' => 'Customers API',
                        'icon' => 'ti ti-api',
                        'route' => 'mer.customer-settings',
                        'permissions' => ['mer.customer-settings'],
                    ],
                ],
            ],
            [
                'id' => 'affiliate',
                'priority' => 60,
                'name' => 'Affiliate',
                'icon' => 'ti ti-chart-bar',
                'children' => [
                    [
                        'id' => 'affiliate-overview',
                        'priority' => 1,
                        'name' => 'Dashboard',
                        'icon' => 'ti ti-layout-dashboard',
                        'route' => 'mer-affiliate.index',
                        'permissions' => ['mer.affiliate.index'],
                    ],
                    [
                        'id' => 'affiliate-applications',
                        'priority' => 2,
                        'name' => 'Applications',
                        'icon' => 'ti ti-user-check',
                        'route' => 'mer-affiliate-applications.index',
                        'permissions' => ['mer.affiliate.index'],
                    ],
                    [
                        'id' => 'affiliate-links',
                        'priority' => 3,
                        'name' => 'Links',
                        'icon' => 'ti ti-link',
                        'route' => 'mer-affiliate-links.index',
                        'permissions' => ['mer.affiliate.index'],
                    ],
                    [
                        'id' => 'affiliate-commissions',
                        'priority' => 4,
                        'name' => 'Commissions',
                        'icon' => 'ti ti-coins',
                        'route' => 'mer-affiliate-commissions.index',
                        'permissions' => ['mer.affiliate.index'],
                    ],
                    [
                        'id' => 'affiliate-payouts',
                        'priority' => 5,
                        'name' => 'Payouts',
                        'icon' => 'ti ti-cash-banknote',
                        'route' => 'mer-affiliate-payouts.index',
                        'permissions' => ['mer.affiliate.index'],
                    ],
                    [
                        'id' => 'affiliate-reports',
                        'priority' => 6,
                        'name' => 'Reports',
                        'icon' => 'ti ti-report-analytics',
                        'route' => 'mer-affiliate-reports.index',
                        'permissions' => ['mer.affiliate.reports'],
                    ],
                    [
                        'id' => 'affiliate-rates',
                        'priority' => 7,
                        'name' => 'Calc',
                        'icon' => 'ti ti-calculator',
                        'route' => 'mer-affiliate-calculator.index',
                        'permissions' => ['mer.affiliate.reports'],
                    ],
                    [
                        'id' => 'affiliate-settings',
                        'priority' => 8,
                        'name' => 'Settings',
                        'icon' => 'ti ti-settings',
                        'route' => 'mer-affiliate-settings.index',
                        'permissions' => ['mer.affiliate.settings'],
                    ],
                ],
            ],
            [
                'id' => 'content',
                'priority' => 70,
                'name' => 'Blogs',
                'icon' => 'ti ti-article',
                'children' => [
                    [
                        'id' => 'blog-posts',
                        'priority' => 1,
                        'name' => 'Blog Posts',
                        'icon' => 'ti ti-news',
                        'route' => 'mer.blog-posts.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'blog-reports',
                        'priority' => 2,
                        'name' => 'Blog Reports',
                        'icon' => 'ti ti-report-analytics',
                        'route' => 'mer.blog-posts.reports',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'blog-categories',
                        'priority' => 3,
                        'name' => 'Blog Categories',
                        'icon' => 'ti ti-category',
                        'route' => 'mer.blog-categories.index',
                        'permissions' => ['mer.home'],
                    ],
                    [
                        'id' => 'blog-tags',
                        'priority' => 4,
                        'name' => 'Blog Tags',
                        'icon' => 'ti ti-tag',
                        'route' => 'mer.blog-tags.index',
                        'permissions' => ['mer.home'],
                    ],
                ],
            ],
        ];
    }
}
