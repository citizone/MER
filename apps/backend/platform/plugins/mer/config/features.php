<?php

return [
    'super_admin_email' => env('MER_SUPER_ADMIN_EMAIL', 'phuc.pham.dev@gmail.com'),

    'definitions' => [
        [
            'key' => 'mer.admin_hub',
            'name' => 'Admin Hub',
            'module' => 'system',
            'description' => 'Core MER admin hub capabilities.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.customers',
            'name' => 'Customers',
            'module' => 'crm',
            'description' => 'Customer management and customer-related APIs.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.iam',
            'name' => 'IAM',
            'module' => 'security',
            'description' => 'Roles and permissions management.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.catalog',
            'name' => 'Catalog',
            'module' => 'catalog',
            'description' => 'Product and category management.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.orders',
            'name' => 'Orders',
            'module' => 'commerce',
            'description' => 'Order lifecycle management.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.payments',
            'name' => 'Payments',
            'module' => 'commerce',
            'description' => 'Payment methods and transaction operations.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.content',
            'name' => 'Content',
            'module' => 'content',
            'description' => 'Blog/content/contact page management.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.affiliate',
            'name' => 'Affiliate',
            'module' => 'affiliate',
            'description' => 'Affiliate workflows and reporting.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.import_export',
            'name' => 'Import/Export',
            'module' => 'integration',
            'description' => 'Import/export datasets for operations and reporting.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.third_party_ingestion',
            'name' => 'Third-party Ingestion',
            'module' => 'integration',
            'description' => 'Receive and normalize data from external systems.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.heatmap',
            'name' => 'Heatmap',
            'module' => 'analytics',
            'description' => 'Heatmap and advanced analytics.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.logs',
            'name' => 'Logs',
            'module' => 'system',
            'description' => 'Operational and audit logging.',
            'default_enabled' => true,
        ],
        [
            'key' => 'mer.real_estate',
            'name' => 'Real Estate Core',
            'module' => 'real-estate',
            'description' => 'Real estate data domain for exchange/block/building pricing.',
            'default_enabled' => true,
        ],
    ],
];
