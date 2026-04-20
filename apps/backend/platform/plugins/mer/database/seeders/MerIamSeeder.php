<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerPermission;
use Botble\Mer\Models\MerRole;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerIamSeeder extends Seeder
{
    public function run(): void
    {
        if (! $this->isIamReady()) {
            $this->command?->warn('Skip MER IAM seeding because IAM tables are missing.');

            return;
        }

        $permissions = [
            ['name' => 'MER Admin Access', 'flag' => 'mer.admin.access', 'group_name' => 'admin', 'description' => 'Allow access to MER admin APIs', 'is_system' => true],
            ['name' => 'MER Customers Manage', 'flag' => 'mer.customers.manage', 'group_name' => 'customers', 'description' => 'Manage MER customers', 'is_system' => true],
            ['name' => 'MER Catalog Manage', 'flag' => 'mer.catalog.manage', 'group_name' => 'catalog', 'description' => 'Manage categories and products', 'is_system' => true],
            ['name' => 'MER Orders Manage', 'flag' => 'mer.orders.manage', 'group_name' => 'orders', 'description' => 'Manage orders and order settings', 'is_system' => true],
            ['name' => 'MER Payments Manage', 'flag' => 'mer.payments.manage', 'group_name' => 'payments', 'description' => 'Manage payment methods and transactions', 'is_system' => true],
            ['name' => 'MER Affiliate Manage', 'flag' => 'mer.affiliate.manage', 'group_name' => 'affiliate', 'description' => 'Manage affiliate modules and payouts', 'is_system' => true],
            ['name' => 'MER Content Manage', 'flag' => 'mer.content.manage', 'group_name' => 'content', 'description' => 'Manage blogs and contact pages', 'is_system' => true],
            ['name' => 'MER Customer Profile Read', 'flag' => 'mer.customer.profile.read', 'group_name' => 'customer', 'description' => 'Read own customer profile', 'is_system' => true],
            ['name' => 'MER Customer Profile Update', 'flag' => 'mer.customer.profile.update', 'group_name' => 'customer', 'description' => 'Update own customer profile', 'is_system' => true],
        ];

        $permissionModels = collect($permissions)->mapWithKeys(function (array $permission): array {
            $model = MerPermission::query()->updateOrCreate(
                ['flag' => $permission['flag']],
                $permission
            );

            return [$permission['flag'] => $model];
        });

        $superAdminRole = MerRole::query()->updateOrCreate(
            ['slug' => 'mer_super_admin'],
            [
                'name' => 'MER Super Admin',
                'description' => 'Backward-compatible top-level MER administrator',
                'is_system' => true,
            ]
        );

        $adminRole = MerRole::query()->updateOrCreate(
            ['slug' => 'mer_admin'],
            [
                'name' => 'MER Admin',
                'description' => 'Primary MER administrator role',
                'is_system' => true,
            ]
        );

        $customerRole = MerRole::query()->updateOrCreate(
            ['slug' => 'mer_customer'],
            [
                'name' => 'MER Customer',
                'description' => 'Default MER customer role',
                'is_system' => true,
            ]
        );

        $allPermissionIds = $permissionModels->pluck('id')->all();
        $customerPermissionIds = $permissionModels
            ->only(['mer.customer.profile.read', 'mer.customer.profile.update'])
            ->pluck('id')
            ->all();

        $superAdminRole->permissions()->sync($allPermissionIds);
        $adminRole->permissions()->sync($allPermissionIds);
        $customerRole->permissions()->sync($customerPermissionIds);

        MerCustomer::query()
            ->select(['id', 'role'])
            ->chunkById(200, function ($customers) use ($superAdminRole, $adminRole, $customerRole): void {
                foreach ($customers as $customer) {
                    $legacyRole = Str::lower(trim((string) ($customer->role ?? 'customer')));

                    $roleId = str_contains($legacyRole, 'super')
                        ? $superAdminRole->getKey()
                        : (str_contains($legacyRole, 'admin') ? $adminRole->getKey() : $customerRole->getKey());

                    $customer->roles()->syncWithoutDetaching([$roleId]);
                }
            });
    }

    protected function isIamReady(): bool
    {
        return Schema::hasTable('mer_roles')
            && Schema::hasTable('mer_permissions')
            && Schema::hasTable('mer_role_permissions')
            && Schema::hasTable('mer_customer_roles')
            && Schema::hasTable('mer_customer_permissions');
    }
}
