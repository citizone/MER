<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! $this->isIamReady()) {
            return;
        }

        $now = now();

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

        foreach ($permissions as $permission) {
            DB::table('mer_permissions')->updateOrInsert(
                ['flag' => $permission['flag']],
                array_merge($permission, ['updated_at' => $now, 'created_at' => $now])
            );
        }

        $roles = [
            ['name' => 'MER Super Admin', 'slug' => 'mer_super_admin', 'description' => 'Backward-compatible top-level MER administrator', 'is_system' => true],
            ['name' => 'MER Admin', 'slug' => 'mer_admin', 'description' => 'Primary MER administrator role', 'is_system' => true],
            ['name' => 'MER Customer', 'slug' => 'mer_customer', 'description' => 'Default MER customer role', 'is_system' => true],
        ];

        foreach ($roles as $role) {
            DB::table('mer_roles')->updateOrInsert(
                ['slug' => $role['slug']],
                array_merge($role, ['updated_at' => $now, 'created_at' => $now])
            );
        }

        $roleIds = DB::table('mer_roles')->pluck('id', 'slug');
        $permissionIds = DB::table('mer_permissions')->pluck('id', 'flag');

        $adminPermissionFlags = array_keys($permissionIds->all());
        $customerPermissionFlags = [
            'mer.customer.profile.read',
            'mer.customer.profile.update',
        ];

        $this->syncRolePermissions((int) ($roleIds['mer_super_admin'] ?? 0), $adminPermissionFlags, $permissionIds, $now);
        $this->syncRolePermissions((int) ($roleIds['mer_admin'] ?? 0), $adminPermissionFlags, $permissionIds, $now);
        $this->syncRolePermissions((int) ($roleIds['mer_customer'] ?? 0), $customerPermissionFlags, $permissionIds, $now);

        $customers = DB::table('mer_customers')
            ->select(['id', 'role'])
            ->get();

        foreach ($customers as $customer) {
            $legacyRole = strtolower(trim((string) ($customer->role ?? 'customer')));

            $roleSlug = str_contains($legacyRole, 'super')
                ? 'mer_super_admin'
                : (str_contains($legacyRole, 'admin') ? 'mer_admin' : 'mer_customer');

            $roleId = (int) ($roleIds[$roleSlug] ?? 0);

            if ($roleId <= 0) {
                continue;
            }

            DB::table('mer_customer_roles')->updateOrInsert(
                ['customer_id' => (int) $customer->id, 'role_id' => $roleId],
                ['updated_at' => $now, 'created_at' => $now]
            );
        }
    }

    public function down(): void
    {
        if (! $this->isIamReady()) {
            return;
        }

        DB::table('mer_customer_roles')->delete();
        DB::table('mer_customer_permissions')->delete();
        DB::table('mer_role_permissions')->delete();
        DB::table('mer_roles')->delete();
        DB::table('mer_permissions')->delete();
    }

    protected function isIamReady(): bool
    {
        return Schema::hasTable('mer_roles')
            && Schema::hasTable('mer_permissions')
            && Schema::hasTable('mer_role_permissions')
            && Schema::hasTable('mer_customer_roles')
            && Schema::hasTable('mer_customer_permissions')
            && Schema::hasTable('mer_customers');
    }

    protected function syncRolePermissions(
        int $roleId,
        array $permissionFlags,
        \Illuminate\Support\Collection $permissionIds,
        \Illuminate\Support\Carbon $now
    ): void {
        if ($roleId <= 0) {
            return;
        }

        foreach ($permissionFlags as $flag) {
            $permissionId = (int) ($permissionIds[$flag] ?? 0);

            if ($permissionId <= 0) {
                continue;
            }

            DB::table('mer_role_permissions')->updateOrInsert(
                ['role_id' => $roleId, 'permission_id' => $permissionId],
                ['updated_at' => $now, 'created_at' => $now]
            );
        }
    }
};
