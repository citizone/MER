<?php

namespace Botble\Mer\Database\Seeders;

use Illuminate\Database\Seeder;

class MerAffiliateSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            MerAffiliateProgramSeeder::class,
            MerAffiliateCustomerSeeder::class,
            MerAffiliateLinkSeeder::class,
            MerAffiliateFinanceSeeder::class,
        ]);
    }
}
