<?php

return [
    [
        'name' => 'MER Settings',
        'flag' => 'mer.home',
    ],
    [
        'name' => 'MER Customer Settings',
        'flag' => 'mer.customer-settings',
        'parent_flag' => 'mer.home',
    ],
    [
        'name' => 'MER Access Hub',
        'flag' => 'mer.system-access.index',
        'parent_flag' => 'mer.home',
    ],
    [
        'name' => 'MER Access Hub Settings',
        'flag' => 'mer.system-access.settings',
        'parent_flag' => 'mer.system-access.index',
    ],
    [
        'name' => 'MER Customers',
        'flag' => 'mer.customers.index',
    ],
    [
        'name' => 'Create',
        'flag' => 'mer.customers.create',
        'parent_flag' => 'mer.customers.index',
    ],
    [
        'name' => 'Edit',
        'flag' => 'mer.customers.edit',
        'parent_flag' => 'mer.customers.index',
    ],
    [
        'name' => 'Delete',
        'flag' => 'mer.customers.destroy',
        'parent_flag' => 'mer.customers.index',
    ],
    [
        'name' => 'MER Customer Reports',
        'flag' => 'mer.reports.index',
    ],
    [
        'name' => 'MER Customer Logs',
        'flag' => 'mer.logs.index',
    ],
    [
        'name' => 'MER Categories',
        'flag' => 'mer.categories.index',
        'parent_flag' => 'mer.home',
    ],
    [
        'name' => 'MER Affiliate',
        'flag' => 'mer.affiliate.index',
        'parent_flag' => 'mer.home',
    ],
    [
        'name' => 'MER Affiliate Reports',
        'flag' => 'mer.affiliate.reports',
        'parent_flag' => 'mer.affiliate.index',
    ],
    [
        'name' => 'MER Affiliate Settings',
        'flag' => 'mer.affiliate.settings',
        'parent_flag' => 'mer.affiliate.index',
    ],
];
