<?php

namespace Botble\Mer\Database\Seeders;

use Illuminate\Database\Seeder;

class MerDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            MerCategorySeeder::class,
            MerProductCategorySeeder::class,
            MerProductSeeder::class,
            MerCustomerSeeder::class,
            MerIamSeeder::class,
            MerBlogSeeder::class,
            MerOrderSeeder::class,
            MerPaymentSeeder::class,
            MerAffiliateSeeder::class,
        ]);
    }
}
