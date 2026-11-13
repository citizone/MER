<?php

return [
    [
        'name' => 'plugins/mer::mer.mer',
        'flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.dashboard',
        'flag' => 'mer.dashboard',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.settings',
        'flag' => 'mer.settings',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.permissions',
        'flag' => 'mer.permissions',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.api_logs',
        'flag' => 'mer.logs',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.destroy_api_logs',
        'flag' => 'mer.logs.destroy',
        'parent_flag' => 'mer.logs',
    ],
    [
        'name' => 'plugins/mer::mer.scrape_wifipro',
        'flag' => 'mer.scrape-wifipro',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.scrape_shopcom',
        'flag' => 'mer.scrape-shopcom',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.content_scraper',
        'flag' => 'mer.scraper',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.add_scraper_source',
        'flag' => 'mer.scraper.create',
        'parent_flag' => 'mer.scraper',
    ],
    [
        'name' => 'plugins/mer::mer.edit_scraper_source',
        'flag' => 'mer.scraper.edit',
        'parent_flag' => 'mer.scraper',
    ],
    [
        'name' => 'plugins/mer::mer.delete_scraper_source',
        'flag' => 'mer.scraper.destroy',
        'parent_flag' => 'mer.scraper',
    ],
    [
        'name' => 'plugins/mer::mer.run_scraper_now',
        'flag' => 'mer.scraper.run',
        'parent_flag' => 'mer.scraper',
    ],
    [
        'name' => 'plugins/mer::mer.import_sync_management',
        'flag' => 'mer.import',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.cron_jobs_management',
        'flag' => 'mer.cron',
        'parent_flag' => 'mer.index',
    ],
    [
        'name' => 'plugins/mer::mer.restful_api_engine_management',
        'flag' => 'mer.apis',
        'parent_flag' => 'mer.index',
    ],
];
