<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Setting\Facades\Setting;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

class MerSystemAccessController extends BaseController
{
    public function index(Request $request): View
    {
        $allowedTabs = [
            'overview',
            'users',
            'customers',
            'roles',
            'permissions',
            'logs',
            'categories',
            'products',
            'discounts',
            'orders',
            'payment-methods',
            'payment-transactions',
            'blog-posts',
            'blog-categories',
            'blog-tags',
            'contacts',
            'affiliate-links',
            'affiliate-commissions',
            'affiliate-payouts',
            'settings',
        ];
        $initialTab = strtolower((string) $request->query('tab', 'overview'));
        $initialTab = match ($initialTab) {
            'dashboard' => 'overview',
            'audit',
            'audit-logs' => 'logs',
            default => $initialTab,
        };

        if (! in_array($initialTab, $allowedTabs, true)) {
            $initialTab = 'overview';
        }

        $pageTitle = (string) Setting::get('mer_admin_hub_page_title', 'MER Access & Security Hub');
        $this->pageTitle($pageTitle);

        return view('plugins/mer::system-access.index', [
            'initialTab' => $initialTab,
            'apiBaseUrl' => url('/api/v1/mer/admin-hub'),
            'coreUsersIndexUrl' => route('users.index'),
            'coreUsersCreateUrl' => route('users.create'),
            'crudLinks' => [
                'customers_create' => Route::has('mer.customers.create') ? route('mer.customers.create') : '',
                'roles_create' => Route::has('roles.create') ? route('roles.create') : '',
                'discounts_create' => Route::has('discounts.create') ? route('discounts.create') : '',
            ],
            'quickLinks' => [
                'users' => route('mer.system-access.users'),
                'roles' => route('mer.system-access.roles'),
                'customers' => route('mer.customers.index'),
                'categories' => route('mer.categories.index'),
                'discounts' => route('mer.system-access.discounts'),
                'orders' => route('mer-order-list.index'),
                'payments' => route('mer.payment-transactions.index'),
                'blogs' => route('mer.blog-posts.index'),
                'contact' => route('mer.contact.index'),
                'affiliate' => route('mer-affiliate.index'),
                'dashboard' => route('mer.index'),
            ],
        ]);
    }

    public function users(): RedirectResponse
    {
        return $this->redirectToTab('users');
    }

    public function roles(): RedirectResponse
    {
        return $this->redirectToTab('roles');
    }

    public function logs(): RedirectResponse
    {
        return $this->redirectToTab('logs');
    }

    public function discounts(): RedirectResponse
    {
        return $this->redirectToTab('discounts');
    }

    protected function redirectToTab(string $tab): RedirectResponse
    {
        return redirect()->route('mer.system-access.index', ['tab' => $tab]);
    }
}
