<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\BaseHelper;
use Botble\Base\Http\Controllers\BaseController;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MerWorkspaceController extends BaseController
{
    public function index(Request $request): View
    {
        $routeName = (string) ($request->route()?->getName() ?? '');
        $path = '/' . ltrim((string) $request->path(), '/');
        $initialModule = $this->resolveInitialModule($routeName, $path);

        $titles = [
            'home' => 'MER Workspace: Home',
            'menu' => 'MER Workspace: Menu',
            'footer' => 'MER Workspace: Footer',
            'discounts' => 'MER Workspace: Discounts',
            'affiliate-links' => 'MER Workspace: Affiliate Links',
            'affiliate-commissions' => 'MER Workspace: Affiliate Commissions',
            'affiliate-payouts' => 'MER Workspace: Affiliate Payouts',
            'affiliate-dashboard' => 'MER Workspace: Affiliate Dashboard',
            'workspace' => 'MER Workspace',
        ];

        $this->pageTitle($titles[$initialModule] ?? 'MER Workspace');

        return view('plugins/mer::workspace.index', [
            'workspaceBoot' => [
                'apiBaseUrl' => url('/api/v1/mer'),
                'adminBaseUrl' => url('/' . trim((string) BaseHelper::getAdminPrefix(), '/')),
                'routeName' => $routeName,
                'path' => $path,
                'initialModule' => $initialModule,
            ],
        ]);
    }

    protected function resolveInitialModule(string $routeName, string $path): string
    {
        $normalizedRoute = strtolower(trim($routeName));
        $normalizedPath = strtolower(trim($path));

        if (Str::contains($normalizedRoute, ['system-access.discounts', 'discount']) || Str::contains($normalizedPath, 'discount')) {
            return 'discounts';
        }

        if (Str::contains($normalizedRoute, ['affiliate-links']) || Str::contains($normalizedPath, '/affiliate/links')) {
            return 'affiliate-links';
        }

        if (Str::contains($normalizedRoute, ['affiliate-commissions']) || Str::contains($normalizedPath, '/affiliate/commissions')) {
            return 'affiliate-commissions';
        }

        if (Str::contains($normalizedRoute, ['affiliate-payouts']) || Str::contains($normalizedPath, '/affiliate/payouts')) {
            return 'affiliate-payouts';
        }

        if (Str::contains($normalizedRoute, ['mer-affiliate.', 'mer-affiliate-']) || Str::contains($normalizedPath, '/affiliate')) {
            return 'affiliate-dashboard';
        }

        if (Str::contains($normalizedPath, '/workspace/menu')) {
            return 'menu';
        }

        if (Str::contains($normalizedPath, '/workspace/footer')) {
            return 'footer';
        }

        if (Str::contains($normalizedRoute, ['contact.settings']) || Str::contains($normalizedPath, 'contact-settings')) {
            return 'footer';
        }

        if (Str::contains($normalizedRoute, ['settings'])) {
            return 'menu';
        }

        if (Str::contains($normalizedRoute, ['home', 'index']) || Str::contains($normalizedPath, '/mer/home')) {
            return 'home';
        }

        return 'workspace';
    }
}
