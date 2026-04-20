<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerPermission;
use Botble\Mer\Models\MerRole;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
     * @group MER
     * @subgroup Admin IAM
     * @authenticated
 */
class MerIamAdminController extends BaseApiController
{
    public function roles(Request $request): JsonResponse
    {
        $query = MerRole::query()
            ->withCount(['permissions', 'customers']);

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($subQuery) use ($search): void {
                $subQuery
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('slug', 'like', '%' . $search . '%');
            });
        }

        $roles = $query
            ->orderByDesc('is_system')
            ->orderBy('name')
            ->paginate($this->resolvePerPage($request, 20, 200));

        return $this->apiPaginatedResponse(
            $roles,
            $roles->getCollection()->map(fn (MerRole $role): array => $this->transformRole($role))->all(),
            'MER IAM roles retrieved successfully'
        );
    }

    public function showRole(int $id): JsonResponse
    {
        $role = MerRole::query()
            ->with(['permissions:id,name,flag,group_name'])
            ->withCount(['customers'])
            ->find($id);

        if (! $role instanceof MerRole) {
            return $this->apiNotFoundResponse('MER role not found');
        }

        return $this->apiSuccessResponse(
            $this->transformRole($role, true),
            'MER IAM role retrieved successfully'
        );
    }

    public function rolePermissions(int $id): JsonResponse
    {
        $role = MerRole::query()
            ->with(['permissions:id,name,flag,group_name'])
            ->find($id);

        if (! $role instanceof MerRole) {
            return $this->apiNotFoundResponse('MER role not found');
        }

        return $this->apiSuccessResponse([
            'role' => $this->transformRole($role),
            'permissions' => $role->permissions
                ->map(fn (MerPermission $permission): array => $this->transformPermission($permission))
                ->values()
                ->all(),
        ], 'MER IAM role permissions retrieved successfully');
    }

    public function storeRole(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:120', 'regex:/^[a-z0-9._-]+$/i', 'unique:mer_roles,slug'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_system' => ['nullable', 'boolean'],
            'permission_ids' => ['nullable', 'array'],
            'permission_ids.*' => ['integer', 'exists:mer_permissions,id'],
        ]);

        $slug = $this->resolveRoleSlug($validated);

        if ($slug === '') {
            return $this->apiValidationErrorResponse([
                'slug' => ['Role slug cannot be empty'],
            ]);
        }

        if (MerRole::query()->whereRaw('LOWER(slug) = ?', [strtolower($slug)])->exists()) {
            return $this->apiValidationErrorResponse([
                'slug' => ['Role slug already exists'],
            ]);
        }

        $role = MerRole::query()->create([
            'name' => trim((string) $validated['name']),
            'slug' => $slug,
            'description' => $this->normalizeNullableString($validated['description'] ?? null),
            'is_system' => (bool) ($validated['is_system'] ?? false),
        ]);

        $role->permissions()->sync($this->resolvePermissionIds($validated['permission_ids'] ?? []));

        $role = $role->fresh(['permissions:id,name,flag,group_name']);

        return $this->apiSuccessResponse(
            $role instanceof MerRole ? $this->transformRole($role, true) : null,
            'MER IAM role created successfully',
            201
        );
    }

    public function updateRole(Request $request, int $id): JsonResponse
    {
        $role = MerRole::query()->find($id);

        if (! $role instanceof MerRole) {
            return $this->apiNotFoundResponse('MER role not found');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:120', 'regex:/^[a-z0-9._-]+$/i', 'unique:mer_roles,slug,' . $role->getKey()],
            'description' => ['nullable', 'string', 'max:255'],
            'permission_ids' => ['nullable', 'array'],
            'permission_ids.*' => ['integer', 'exists:mer_permissions,id'],
        ]);

        if (array_key_exists('name', $validated)) {
            $role->name = trim((string) $validated['name']);
        }

        if (! $role->is_system && array_key_exists('slug', $validated)) {
            $slug = $this->resolveRoleSlug($validated);

            if ($slug === '') {
                return $this->apiValidationErrorResponse([
                    'slug' => ['Role slug cannot be empty'],
                ]);
            }

            $role->slug = $slug;
        }

        if (array_key_exists('description', $validated)) {
            $role->description = $this->normalizeNullableString($validated['description']);
        }

        $role->save();

        if (array_key_exists('permission_ids', $validated)) {
            $role->permissions()->sync($this->resolvePermissionIds($validated['permission_ids']));
        }

        $role = $role->fresh(['permissions:id,name,flag,group_name']);

        return $this->apiSuccessResponse(
            $role instanceof MerRole ? $this->transformRole($role, true) : null,
            'MER IAM role updated successfully'
        );
    }

    public function updateRolePermissions(Request $request, int $id): JsonResponse
    {
        $role = MerRole::query()->with(['permissions:id,name,flag,group_name'])->find($id);

        if (! $role instanceof MerRole) {
            return $this->apiNotFoundResponse('MER role not found');
        }

        $validated = $request->validate([
            'permission_ids' => ['required', 'array'],
            'permission_ids.*' => ['integer', 'exists:mer_permissions,id'],
        ]);

        $role->permissions()->sync($this->resolvePermissionIds($validated['permission_ids']));
        $role->load('permissions:id,name,flag,group_name');

        return $this->apiSuccessResponse(
            $this->transformRole($role, true),
            'MER IAM role permissions updated successfully'
        );
    }

    public function destroyRole(int $id): JsonResponse
    {
        $role = MerRole::query()->withCount(['customers'])->find($id);

        if (! $role instanceof MerRole) {
            return $this->apiNotFoundResponse('MER role not found');
        }

        if ($role->is_system) {
            return $this->apiValidationErrorResponse([
                'role' => ['System MER role cannot be deleted'],
            ]);
        }

        if ((int) $role->customers_count > 0) {
            return $this->apiValidationErrorResponse([
                'role' => ['Role is in use by MER users'],
            ]);
        }

        $role->permissions()->detach();
        $role->delete();

        return $this->apiSuccessResponse(null, 'MER IAM role deleted successfully');
    }

    public function permissions(Request $request): JsonResponse
    {
        $query = MerPermission::query()->withCount(['roles', 'customers']);

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($subQuery) use ($search): void {
                $subQuery
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('flag', 'like', '%' . $search . '%')
                    ->orWhere('group_name', 'like', '%' . $search . '%');
            });
        }

        $permissions = $query
            ->orderBy('group_name')
            ->orderBy('name')
            ->paginate($this->resolvePerPage($request, 30, 300));

        return $this->apiPaginatedResponse(
            $permissions,
            $permissions->getCollection()->map(fn (MerPermission $permission): array => $this->transformPermission($permission))->all(),
            'MER IAM permissions retrieved successfully'
        );
    }

    public function showPermission(int $id): JsonResponse
    {
        $permission = MerPermission::query()
            ->with(['roles:id,name,slug'])
            ->withCount(['customers'])
            ->find($id);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        return $this->apiSuccessResponse(
            $this->transformPermission($permission, true),
            'MER IAM permission retrieved successfully'
        );
    }

    public function showPermissionByFlag(string $flag): JsonResponse
    {
        $permission = $this->resolvePermissionByFlag($flag);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        $permission->loadMissing(['roles:id,name,slug']);
        $permission->loadCount(['customers']);

        return $this->apiSuccessResponse(
            $this->transformPermission($permission, true),
            'MER IAM permission retrieved successfully'
        );
    }

    public function storePermission(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'flag' => ['required', 'string', 'max:160', 'regex:/^[a-z0-9._-]+$/i', 'unique:mer_permissions,flag'],
            'group_name' => ['nullable', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_system' => ['nullable', 'boolean'],
        ]);

        $permission = MerPermission::query()->create([
            'name' => trim((string) $validated['name']),
            'flag' => strtolower(trim((string) $validated['flag'])),
            'group_name' => $this->normalizeNullableString($validated['group_name'] ?? 'general') ?? 'general',
            'description' => $this->normalizeNullableString($validated['description'] ?? null),
            'is_system' => (bool) ($validated['is_system'] ?? false),
        ]);

        return $this->apiSuccessResponse(
            $this->transformPermission($permission),
            'MER IAM permission created successfully',
            201
        );
    }

    public function updatePermission(Request $request, int $id): JsonResponse
    {
        $permission = MerPermission::query()->find($id);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'flag' => ['nullable', 'string', 'max:160', 'regex:/^[a-z0-9._-]+$/i', 'unique:mer_permissions,flag,' . $permission->getKey()],
            'group_name' => ['nullable', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        if (array_key_exists('name', $validated)) {
            $permission->name = trim((string) $validated['name']);
        }

        if (! $permission->is_system && array_key_exists('flag', $validated)) {
            $permission->flag = strtolower(trim((string) $validated['flag']));
        }

        if (array_key_exists('group_name', $validated)) {
            $permission->group_name = $this->normalizeNullableString($validated['group_name']) ?? 'general';
        }

        if (array_key_exists('description', $validated)) {
            $permission->description = $this->normalizeNullableString($validated['description']);
        }

        $permission->save();

        return $this->apiSuccessResponse(
            $this->transformPermission($permission),
            'MER IAM permission updated successfully'
        );
    }

    public function updatePermissionByFlag(Request $request, string $flag): JsonResponse
    {
        $permission = $this->resolvePermissionByFlag($flag);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        return $this->updatePermission($request, (int) $permission->getKey());
    }

    public function destroyPermission(int $id): JsonResponse
    {
        $permission = MerPermission::query()->find($id);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        if ($permission->is_system) {
            return $this->apiValidationErrorResponse([
                'permission' => ['System MER permission cannot be deleted'],
            ]);
        }

        $permission->roles()->detach();
        $permission->customers()->detach();
        $permission->delete();

        return $this->apiSuccessResponse(null, 'MER IAM permission deleted successfully');
    }

    public function destroyPermissionByFlag(string $flag): JsonResponse
    {
        $permission = $this->resolvePermissionByFlag($flag);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        return $this->destroyPermission((int) $permission->getKey());
    }

    public function permissionRolesByFlag(string $flag): JsonResponse
    {
        $permission = $this->resolvePermissionByFlag($flag);

        if (! $permission instanceof MerPermission) {
            return $this->apiNotFoundResponse('MER permission not found');
        }

        $permission->loadMissing(['roles:id,name,slug']);

        return $this->apiSuccessResponse([
            'permission' => $this->transformPermission($permission),
            'roles' => $permission->roles
                ->map(fn (MerRole $role): array => [
                    'id' => (int) $role->getKey(),
                    'name' => (string) $role->name,
                    'slug' => (string) $role->slug,
                ])
                ->values()
                ->all(),
        ], 'MER IAM permission roles retrieved successfully');
    }

    public function updateUserRoles(Request $request, int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer instanceof MerCustomer) {
            return $this->apiNotFoundResponse('MER user not found');
        }

        $validated = $request->validate([
            'role_ids' => ['required', 'array'],
            'role_ids.*' => ['integer', 'exists:mer_roles,id'],
        ]);

        $roleIds = array_values(array_unique(array_map('intval', $validated['role_ids'])));
        $customer->roles()->sync($roleIds);
        $this->syncLegacyCustomerRole($customer);

        $customer = $customer->fresh(['roles:id,name,slug', 'permissions:id,name,flag,group_name']);

        return $this->apiSuccessResponse(
            $customer instanceof MerCustomer ? $this->transformCustomerAcl($customer) : null,
            'MER user roles updated successfully'
        );
    }

    public function updateUserPermissions(Request $request, int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer instanceof MerCustomer) {
            return $this->apiNotFoundResponse('MER user not found');
        }

        $validated = $request->validate([
            'permission_ids' => ['required', 'array'],
            'permission_ids.*' => ['integer', 'exists:mer_permissions,id'],
        ]);

        $permissionIds = array_values(array_unique(array_map('intval', $validated['permission_ids'])));
        $customer->permissions()->sync($permissionIds);

        $customer = $customer->fresh(['roles:id,name,slug', 'permissions:id,name,flag,group_name']);

        return $this->apiSuccessResponse(
            $customer instanceof MerCustomer ? $this->transformCustomerAcl($customer) : null,
            'MER user direct permissions updated successfully'
        );
    }

    public function effectiveUserPermissions(int $id): JsonResponse
    {
        $customer = MerCustomer::query()
            ->with(['roles.permissions:id,name,flag,group_name', 'permissions:id,name,flag,group_name'])
            ->find($id);

        if (! $customer instanceof MerCustomer) {
            return $this->apiNotFoundResponse('MER user not found');
        }

        $rolePermissions = $customer->roles
            ->flatMap(fn (MerRole $role): Collection => $role->permissions)
            ->keyBy('id')
            ->values();

        $directPermissions = $customer->permissions
            ->keyBy('id')
            ->values();

        $effectivePermissions = $rolePermissions
            ->merge($directPermissions)
            ->keyBy('id')
            ->values()
            ->map(fn (MerPermission $permission): array => $this->transformPermission($permission))
            ->all();

        return $this->apiSuccessResponse([
            'user' => $this->transformCustomerAcl($customer),
            'effective_permissions' => $effectivePermissions,
        ], 'MER user effective permissions retrieved successfully');
    }

    protected function transformRole(MerRole $role, bool $includePermissions = false): array
    {
        $payload = [
            'id' => (int) $role->getKey(),
            'name' => (string) $role->name,
            'slug' => (string) $role->slug,
            'description' => (string) ($role->description ?? ''),
            'is_system' => (bool) $role->is_system,
            'permissions_count' => (int) ($role->permissions_count ?? 0),
            'customers_count' => (int) ($role->customers_count ?? 0),
            'created_at' => optional($role->created_at)->toIso8601String(),
            'updated_at' => optional($role->updated_at)->toIso8601String(),
        ];

        if ($includePermissions) {
            $payload['permissions'] = $role->permissions
                ->map(fn (MerPermission $permission): array => $this->transformPermission($permission))
                ->values()
                ->all();
        }

        return $payload;
    }

    protected function transformPermission(MerPermission $permission, bool $includeRoles = false): array
    {
        $payload = [
            'id' => (int) $permission->getKey(),
            'name' => (string) $permission->name,
            'flag' => (string) $permission->flag,
            'group_name' => (string) $permission->group_name,
            'description' => (string) ($permission->description ?? ''),
            'is_system' => (bool) $permission->is_system,
            'roles_count' => (int) ($permission->roles_count ?? 0),
            'customers_count' => (int) ($permission->customers_count ?? 0),
            'created_at' => optional($permission->created_at)->toIso8601String(),
            'updated_at' => optional($permission->updated_at)->toIso8601String(),
        ];

        if ($includeRoles) {
            $payload['roles'] = $permission->roles
                ->map(fn (MerRole $role): array => [
                    'id' => (int) $role->getKey(),
                    'name' => (string) $role->name,
                    'slug' => (string) $role->slug,
                ])
                ->values()
                ->all();
        }

        return $payload;
    }

    protected function transformCustomerAcl(MerCustomer $customer): array
    {
        return [
            'id' => (int) $customer->getKey(),
            'email' => (string) ($customer->email ?? ''),
            'full_name' => (string) $customer->full_name,
            'status' => (string) ($customer->status ?? ''),
            'legacy_role' => (string) ($customer->role ?? ''),
            'roles' => $customer->roles
                ->map(fn (MerRole $role): array => [
                    'id' => (int) $role->getKey(),
                    'name' => (string) $role->name,
                    'slug' => (string) $role->slug,
                ])
                ->values()
                ->all(),
            'permissions' => $customer->permissions
                ->map(fn (MerPermission $permission): array => $this->transformPermission($permission))
                ->values()
                ->all(),
        ];
    }

    protected function resolvePermissionIds(array $permissionIds): array
    {
        return collect($permissionIds)
            ->map(fn (mixed $id): int => (int) $id)
            ->filter(fn (int $id): bool => $id > 0)
            ->unique()
            ->values()
            ->all();
    }

    protected function resolveRoleSlug(array $validated): string
    {
        if (array_key_exists('slug', $validated)) {
            return strtolower(trim((string) $validated['slug']));
        }

        return Str::slug(trim((string) ($validated['name'] ?? '')), '_');
    }

    protected function normalizeNullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim((string) $value);

        return $normalized === '' ? null : $normalized;
    }

    protected function syncLegacyCustomerRole(MerCustomer $customer): void
    {
        $customer->loadMissing('roles');

        $legacyRole = 'customer';

        if ($customer->hasAnyRoleSlug(['mer_super_admin'])) {
            $legacyRole = 'super_admin';
        } elseif ($customer->hasAnyRoleSlug(['mer_admin'])) {
            $legacyRole = 'admin';
        }

        if ((string) $customer->role !== $legacyRole) {
            $customer->forceFill(['role' => $legacyRole])->save();
        }
    }

    protected function resolvePermissionByFlag(string $flag): ?MerPermission
    {
        $normalizedFlag = strtolower(trim($flag));

        if ($normalizedFlag === '') {
            return null;
        }

        return MerPermission::query()
            ->whereRaw('LOWER(flag) = ?', [$normalizedFlag])
            ->first();
    }
}
