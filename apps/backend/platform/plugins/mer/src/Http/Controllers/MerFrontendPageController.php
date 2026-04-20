<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Services\FrontendPageSettingService;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MerFrontendPageController extends BaseController
{
    public function index(Request $request, FrontendPageSettingService $pageSettingService): View
    {
        $this->pageTitle('MER: Frontend Page Studio');

        $selectedPageKey = trim((string) $request->input('page', 'home'));
        $group = trim((string) $request->input('group', ''));
        $dashboard = $pageSettingService->getDashboardData($selectedPageKey, $group ?: null);

        return view('plugins/mer::page-settings.index', [
            'pageDashboard' => $dashboard,
            'selectedPage' => $dashboard['selected_page'],
            'selectedGroup' => $group,
        ]);
    }

    public function update(
        Request $request,
        string $pageKey,
        BaseHttpResponse $response,
        FrontendPageSettingService $pageSettingService
    ): BaseHttpResponse {
        $validated = $request->validate($pageSettingService->buildValidationRules($pageKey));
        $page = $pageSettingService->updatePageFromPayload($pageKey, $validated, $request->all(), auth()->id());

        $this->syncLegacySettings($pageKey, $page->config ?? []);

        return $response
            ->setPreviousUrl(route('mer.home', ['page' => $pageKey]))
            ->setMessage(sprintf('%s settings updated successfully.', $page->name));
    }

    public function preview(string $pageKey, FrontendPageSettingService $pageSettingService): BinaryFileResponse
    {
        $path = $pageSettingService->getPreviewPath($pageKey);

        abort_unless($path, 404);

        return response()->file($path);
    }

    protected function syncLegacySettings(string $pageKey, array $config): void
    {
        if ($pageKey === 'home') {
            setting()->set([
                'mer_frontend_home_hero_title' => $config['hero_title'] ?? null,
                'mer_frontend_home_hero_subtitle' => $config['hero_subtitle'] ?? null,
                'mer_frontend_home_hero_description' => $config['hero_description'] ?? null,
                'mer_frontend_home_hero_background_image' => $config['hero_background_image'] ?? null,
                'mer_frontend_home_hero_button_label' => $config['hero_button_label'] ?? null,
                'mer_frontend_home_hero_button_url' => $config['hero_button_url'] ?? null,
                'mer_frontend_home_experts_title' => $config['experts_title'] ?? null,
                'mer_frontend_home_experts_subtitle' => $config['experts_subtitle'] ?? null,
                'mer_frontend_home_experts_description' => $config['experts_description'] ?? null,
                'mer_frontend_home_more_expert_title' => $config['more_expert_title'] ?? null,
                'mer_frontend_home_more_expert_description' => $config['more_expert_description'] ?? null,
                'mer_frontend_home_forest_title' => $config['forest_title'] ?? null,
                'mer_frontend_home_forest_description' => $config['forest_description'] ?? null,
                'mer_frontend_home_forest_button_label' => $config['forest_button_label'] ?? null,
                'mer_frontend_home_forest_button_url' => $config['forest_button_url'] ?? null,
                'mer_frontend_home_contact_title' => $config['contact_title'] ?? null,
                'mer_frontend_home_contact_email' => $config['contact_email'] ?? null,
                'mer_frontend_home_contact_phone' => $config['contact_phone'] ?? null,
                'mer_frontend_home_contact_address' => $config['contact_address'] ?? null,
                'mer_frontend_home_contact_map_latitude' => $config['contact_map_latitude'] ?? null,
                'mer_frontend_home_contact_map_longitude' => $config['contact_map_longitude'] ?? null,
                'mer_frontend_home_footer_title' => $config['footer_title'] ?? null,
                'mer_frontend_home_footer_address' => $config['footer_address'] ?? null,
                'mer_frontend_home_footer_phone' => $config['footer_phone'] ?? null,
                'mer_frontend_home_footer_email' => $config['footer_email'] ?? null,
                'mer_frontend_home_footer_tax_code' => $config['footer_tax_code'] ?? null,
                'mer_frontend_home_footer_business_hours' => $config['footer_business_hours'] ?? null,
                'mer_frontend_home_footer_place_register' => $config['footer_place_register'] ?? null,
                'mer_frontend_home_data_cache_ttl' => $config['cache_ttl'] ?? 300,
                'mer_notes' => $config['internal_notes'] ?? null,
                'mer_frontend_home_data_cache_version' => now()->format('U.u'),
            ])->save();

            return;
        }

        if ($pageKey !== 'contact') {
            return;
        }

        setting()->set([
            'mer_frontend_contact_page_title' => $config['page_title'] ?? null,
            'mer_frontend_contact_page_address' => $config['address'] ?? null,
            'mer_frontend_contact_page_email' => $config['email'] ?? null,
            'mer_frontend_contact_page_phone' => $config['phone'] ?? null,
            'mer_frontend_contact_page_map_latitude' => $config['map_latitude'] ?? null,
            'mer_frontend_contact_page_map_longitude' => $config['map_longitude'] ?? null,
            'mer_frontend_contact_page_map_embed_url' => $config['map_embed_url'] ?? null,
            'mer_frontend_home_contact_title' => $config['page_title'] ?? null,
            'mer_frontend_home_contact_address' => $config['address'] ?? null,
            'mer_frontend_home_contact_email' => $config['email'] ?? null,
            'mer_frontend_home_contact_phone' => $config['phone'] ?? null,
            'mer_frontend_home_contact_map_latitude' => $config['map_latitude'] ?? null,
            'mer_frontend_home_contact_map_longitude' => $config['map_longitude'] ?? null,
            'mer_frontend_home_data_cache_version' => now()->format('U.u'),
        ])->save();
    }
}
