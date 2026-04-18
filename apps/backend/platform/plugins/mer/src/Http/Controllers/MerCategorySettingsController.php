<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Setting\Facades\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class MerCategorySettingsController extends BaseController
{
    public function index()
    {
        $this->pageTitle('MER: Category Settings');
        return view('plugins/mer::categories.settings');
    }

    public function update(Request $request)
    {
        $keys = [
            'mer_category_per_page',
            'mer_category_default_status',
            'mer_category_cache_ttl',
            'mer_category_show_inactive',
        ];

        foreach ($keys as $key) {
            if ($request->has($key)) {
                Setting::set($key, $request->input($key));
            }
        }

        Setting::save();
        Cache::forget('mer.categories');

        return redirect()->route('mer.categories.settings')
            ->with('success_msg', 'Category settings saved.');
    }
}
