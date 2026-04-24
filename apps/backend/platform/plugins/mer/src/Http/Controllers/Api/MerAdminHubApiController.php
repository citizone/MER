<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Carbon\Carbon;
use Botble\ACL\Events\RoleAssignmentEvent;
use Botble\ACL\Events\RoleUpdateEvent;
use Botble\ACL\Models\Role;
use Botble\ACL\Models\User;
use Botble\ACL\Services\ActivateUserService;
use Botble\Base\Supports\Helper;
use Botble\Contact\Models\Contact;
use Botble\PluginManagement\Services\PluginService;
use Botble\Mer\Models\MerAccessToken;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateCommissionRate;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerAffiliateSetting;
use Botble\Mer\Models\MerBlogCategory;
use Botble\Mer\Models\MerBlogPostCategory;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerBlogPostTag;
use Botble\Mer\Models\MerBlogTag;
use Botble\Mer\Models\MerCart;
use Botble\Mer\Models\MerCartItem;
use Botble\Mer\Models\MerCategory;
use Botble\Mer\Models\MerCategoryActivityLog;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Botble\Mer\Models\MerCustomerFeatureFlag;
use Botble\Mer\Models\MerDiscount;
use Botble\Mer\Models\MerExchange;
use Botble\Mer\Models\MerExchangeBlock;
use Botble\Mer\Models\MerExchangeBuilding;
use Botble\Mer\Models\MerExchangePrice;
use Botble\Mer\Models\MerFrontendPage;
use Botble\Mer\Models\MerMediaAlbum;
use Botble\Mer\Models\MerMediaAlbumItem;
use Botble\Mer\Models\MerMediaUsage;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderItem;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerOrderSetting;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentMethod;
use Botble\Mer\Models\MerPaymentSetting;
use Botble\Mer\Models\MerPaymentTransaction;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerProductActivityLog;
use Botble\Mer\Models\MerProductCategoryActivityLog;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Support\MerFeatureRegistry;
use Botble\Mer\Support\MerMediaStorage;
use Botble\Mer\Support\MerSuperAdmin;
use Botble\Setting\Facades\Setting;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Throwable;

/**
     * @group MER
     * @subgroup Admin Hub
     * @authenticated
 */
class MerAdminHubApiController extends BaseApiController
{
    /**
     * @subgroup Admin Hub Overview
     */
    public function overview(Request $request): JsonResponse
    {
        $usersTotal = $this->safeTableCount('users', static fn (): int => User::query()->count());

        $activeUsers = $usersTotal;
        if (Schema::hasTable('users') && Schema::hasTable('activations')) {
            try {
                $activeUsers = User::query()
                    ->whereHas('activations', fn (Builder $query) => $query->where('completed', true))
                    ->count();
            } catch (Throwable) {
                $activeUsers = $usersTotal;
            }
        }

        $inactiveUsers = max($usersTotal - $activeUsers, 0);

        $permissionsTotal = 0;
        try {
            $permissionsTotal = count((new Role())->getAvailablePermissions());
        } catch (Throwable) {
        }

        $recentLimit = max(1, min(100, (int) $request->input('recent_limit', 20)));

        $recentActivity = $this->collectAdminHubActivities([
            'sources' => $this->activitySourceKeys(),
            'status' => '',
            'search' => '',
            'from_at' => null,
            'to_at' => null,
        ], max($recentLimit * 3, 90))
            ->take($recentLimit)
            ->values();

        return $this->apiSuccessResponse([
            'stats' => [
                'users_total' => $usersTotal,
                'users_active' => $activeUsers,
                'users_inactive' => $inactiveUsers,
                'customers_total' => $this->safeTableCount('mer_customers', static fn (): int => MerCustomer::query()->count()),
                'customers_active' => $this->safeTableCount('mer_customers', static fn (): int => MerCustomer::query()->where('status', 'active')->count()),
                'roles_total' => $this->safeTableCount('roles', static fn (): int => Role::query()->count()),
                'permissions_total' => $permissionsTotal,
                'orders_total' => $this->safeTableCount('mer_orders', static fn (): int => MerOrder::query()->count()),
                'payments_total' => $this->safeTableCount('mer_payment_transactions', static fn (): int => MerPaymentTransaction::query()->count()),
                'contacts_total' => $this->safeTableCount('contacts', static fn (): int => Contact::query()->count()),
                'revenue_completed' => $this->safeTableAmount(
                    'mer_orders',
                    static fn (): float => (float) MerOrder::query()->where('status', 'completed')->sum('total')
                ),
                'affiliate_pending_payouts' => $this->safeTableAmount(
                    'mer_affiliate_payouts',
                    static fn (): float => (float) MerAffiliatePayout::query()->where('status', 'pending')->sum('amount')
                ),
                'affiliate_pending_commissions' => $this->safeTableAmount(
                    'mer_affiliate_commissions',
                    static fn (): float => (float) MerAffiliateCommission::query()
                        ->where('status', 'pending')
                        ->sum('commission_amount')
                ),
            ],
            'reports' => [
                'orders_pending' => $this->safeTableCount('mer_orders', static fn (): int => MerOrder::query()->where('status', 'pending')->count()),
                'orders_completed' => $this->safeTableCount('mer_orders', static fn (): int => MerOrder::query()->where('status', 'completed')->count()),
                'payments_pending' => $this->safeTableCount(
                    'mer_payment_transactions',
                    static fn (): int => MerPaymentTransaction::query()->whereIn('status', ['pending', 'processing'])->count()
                ),
                'customers_affiliate_pending' => $this->safeTableCount(
                    'mer_customers',
                    static fn (): int => MerCustomer::query()->where('affiliate_status', 'pending')->count()
                ),
            ],
            'recent_activity' => [
                'items' => $recentActivity->all(),
                'summary' => $this->buildActivitySummary($recentActivity),
                'limit' => $recentLimit,
            ],
        ], 'Admin hub overview retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Overview
     */
    public function logs(Request $request): JsonResponse
    {
        $perPage = $this->resolvePerPageFromSettings($request, 200);
        $filters = $this->resolveActivityFilters($request, [
            'default_type' => 'all',
            'default_limit' => $perPage,
            'max_limit' => 500,
        ]);
        $page = $filters['page'];

        $logs = $this->collectAdminHubActivities($filters, max($filters['limit'] * 3, 120));

        $paginator = new LengthAwarePaginator(
            $logs->forPage($page, $perPage)->values(),
            $logs->count(),
            $perPage,
            $page,
            [
                'path' => url()->current(),
                'query' => $request->query(),
            ]
        );

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $paginator,
            $paginator->items(),
            [
                'filters' => [
                    'types' => $this->activityTypeFilterOptions(),
                    'sources' => $this->activitySourceKeys(),
                    'statuses' => $this->resolveActivityStatuses($logs),
                ],
                'summary' => $this->buildActivitySummary($logs),
            ]
        ), 'Admin hub logs retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Overview
     */
    public function recentActivity(Request $request): JsonResponse
    {
        $filters = $this->resolveActivityFilters($request, [
            'default_type' => 'all',
            'default_limit' => 25,
            'max_limit' => 200,
        ]);

        $limit = $filters['limit'];
        $page = $filters['page'];
        $activities = $this->collectAdminHubActivities($filters, max($limit * 4, 120));

        $paginator = new LengthAwarePaginator(
            $activities->forPage($page, $limit)->values(),
            $activities->count(),
            $limit,
            $page,
            [
                'path' => url()->current(),
                'query' => $request->query(),
            ]
        );

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $paginator,
            $paginator->items(),
            [
                'filters' => [
                    'types' => $this->activityTypeFilterOptions(),
                    'sources' => $this->activitySourceKeys(),
                    'statuses' => $this->resolveActivityStatuses($activities),
                ],
                'summary' => $this->buildActivitySummary($activities),
            ]
        ), 'Admin hub recent activity retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Profile
     */
    public function profile(Request $request): JsonResponse
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        if (! $admin) {
            return $this->apiErrorResponse('Unauthenticated', 401);
        }

        return $this->apiSuccessResponse(
            $this->transformMerAdmin($admin),
            'Admin profile retrieved successfully'
        );
    }

    /**
     * @subgroup Admin Hub Profile
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        if (! $admin) {
            return $this->apiErrorResponse('Unauthenticated', 401);
        }

        $validated = $request->validate([
            'first_name' => ['sometimes', 'required', 'string', 'max:60', 'min:1'],
            'last_name' => ['sometimes', 'required', 'string', 'max:60', 'min:1'],
            'email' => ['sometimes', 'required', 'email', 'max:120', 'unique:mer_customers,email,' . $admin->getKey()],
            'phone' => ['nullable', 'string', 'max:25'],
            'phone_number' => ['nullable', 'string', 'max:25'],
            'city' => ['nullable', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'max:120'],
            'zip_code' => ['nullable', 'string', 'max:25'],
            'address' => ['nullable', 'string', 'max:1000'],
        ]);

        if (array_key_exists('first_name', $validated)) {
            $admin->first_name = $this->normalizeNullableString($validated['first_name']);
        }

        if (array_key_exists('last_name', $validated)) {
            $admin->last_name = $this->normalizeNullableString($validated['last_name']);
        }

        if (array_key_exists('email', $validated)) {
            $admin->email = Str::lower((string) $validated['email']);
        }

        if (array_key_exists('phone_number', $validated)) {
            $admin->phone_number = $this->normalizeNullableString($validated['phone_number']);
        } elseif (array_key_exists('phone', $validated)) {
            $admin->phone_number = $this->normalizeNullableString($validated['phone']);
        }

        if (array_key_exists('city', $validated)) {
            $admin->city = $this->normalizeNullableString($validated['city']);
        }

        if (array_key_exists('country', $validated)) {
            $admin->country = $this->normalizeNullableString($validated['country']);
        }

        if (array_key_exists('zip_code', $validated)) {
            $admin->zip_code = $this->normalizeNullableString($validated['zip_code']);
        }

        if (array_key_exists('address', $validated)) {
            $admin->address = $this->normalizeNullableString($validated['address']);
        }

        $admin->save();
        $freshAdmin = $admin->fresh();

        if (! $freshAdmin instanceof MerCustomer) {
            return $this->apiErrorResponse('Unable to refresh user profile after update', 500);
        }

        return $this->apiSuccessResponse(
            $this->transformMerAdmin($freshAdmin),
            'Admin profile updated successfully'
        );
    }

    /**
     * @subgroup Admin Hub Profile
     */
    public function uploadProfileAvatar(Request $request): JsonResponse
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        if (! $admin) {
            return $this->apiErrorResponse('Unauthenticated', 401);
        }

        $request->validate([
            'avatar_file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
        ]);

        $avatarFile = $request->file('avatar_file');

        if (! $avatarFile instanceof UploadedFile) {
            return $this->apiValidationErrorResponse([
                'avatar_file' => ['Invalid avatar file'],
            ]);
        }

        $storedPath = MerMediaStorage::storeUploadedFile($avatarFile, 'admins-avatar');

        $admin->avatar_url = $storedPath;
        $admin->save();

        $freshAdmin = $admin->fresh();

        if (! $freshAdmin instanceof MerCustomer) {
            return $this->apiErrorResponse('Unable to refresh user profile after avatar update', 500);
        }

        return $this->apiSuccessResponse([
            'avatar_path' => MerMediaStorage::normalizePath($storedPath),
            'avatar_url' => $this->resolveMediaPublicUrl($freshAdmin->avatar_url),
            'profile' => $this->transformMerAdmin($freshAdmin),
        ], 'Admin avatar updated successfully');
    }

    /**
     * @subgroup Admin Hub Profile
     */
    public function changeProfilePassword(Request $request): JsonResponse
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        if (! $admin) {
            return $this->apiErrorResponse('Unauthenticated', 401);
        }

        $validated = $request->validate([
            'old_password' => ['required', 'string', 'min:6', 'max:120'],
            'password' => ['required', 'string', 'min:6', 'max:120', 'confirmed'],
            'password_confirmation' => ['required', 'string', 'min:6', 'max:120'],
        ]);

        if (! Hash::check((string) $validated['old_password'], (string) $admin->password)) {
            return $this->apiValidationErrorResponse([
                'old_password' => ['The current password is not valid.'],
            ]);
        }

        if (Hash::check((string) $validated['password'], (string) $admin->password)) {
            return $this->apiValidationErrorResponse([
                'password' => ['The new password must be different from your current password.'],
            ]);
        }

        $admin->password = Hash::make((string) $validated['password']);
        $admin->setRememberToken(Str::random(60));
        $admin->save();

        $currentTokenId = (int) ($admin->currentAccessToken()?->id ?? 0);
        app(MerAccessTokenService::class)->revokeOtherTokens(
            $admin,
            $currentTokenId > 0 ? $currentTokenId : null
        );

        return $this->apiSuccessResponse(null, 'Password updated successfully');
    }

    /**
     * @subgroup Admin Hub Profile
     */
    public function profileLoginLogs(Request $request): JsonResponse
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        if (! $admin) {
            return $this->apiErrorResponse('Unauthenticated', 401);
        }

        $limit = max(1, min(50, (int) $request->input('limit', 5)));
        $currentTokenId = (int) ($admin->currentAccessToken()?->id ?? 0);

        $tokenItems = MerAccessToken::query()
            ->where('customer_id', (int) $admin->getKey())
            ->whereNull('revoked_at')
            ->orderByDesc('last_used_at')
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get(['id', 'name', 'created_at', 'last_used_at'])
            ->map(function (MerAccessToken $token) use ($currentTokenId): array {
                return [
                    'id' => (int) $token->id,
                    'device' => $this->normalizeTokenDeviceName((string) ($token->name ?: 'auth-token')),
                    'is_current' => (int) $token->id === $currentTokenId,
                    'created_at' => optional($token->created_at)->toIso8601String(),
                    'last_used_at' => optional($token->last_used_at)->toIso8601String(),
                ];
            })
            ->values();

        return $this->apiSuccessResponse([
            'items' => $tokenItems->all(),
            'total' => $tokenItems->count(),
            'last_login' => optional($admin->last_login_at)->toIso8601String(),
        ], 'Profile login logs retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Users
     */
    public function users(Request $request): JsonResponse
    {
        $perPage = $this->resolvePerPageFromSettings($request);
        $search = trim((string) $request->input('search', ''));
        $status = trim((string) $request->input('status', ''));
        $roleId = (int) $request->input('role_id', 0);

        $query = User::query()->with(['roles:id,name']);

        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('email', 'like', '%' . $search . '%')
                    ->orWhere('username', 'like', '%' . $search . '%')
                    ->orWhere('first_name', 'like', '%' . $search . '%')
                    ->orWhere('last_name', 'like', '%' . $search . '%')
                    ->orWhere('phone', 'like', '%' . $search . '%');
            });
        }

        if ($status === 'activated') {
            $query->whereHas('activations', fn (Builder $builder) => $builder->where('completed', true));
        } elseif ($status === 'deactivated') {
            $query->whereDoesntHave('activations', fn (Builder $builder) => $builder->where('completed', true));
        }

        if ($roleId > 0) {
            $query->whereHas('roles', fn (Builder $builder) => $builder->where('roles.id', $roleId));
        }

        $users = $query
            ->latest('id')
            ->paginate($perPage)
            ->appends($request->query());

        $roleFilter = Role::query()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Role $role): array => [
                'value' => (int) $role->id,
                'label' => (string) $role->name,
            ])
            ->values()
            ->all();

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $users,
            $users->getCollection()
                ->map(fn (User $user): array => $this->transformUser($user))
                ->values()
                ->all(),
            [
                'filters' => [
                    'statuses' => ['activated', 'deactivated'],
                    'roles' => $roleFilter,
                ],
            ]
        ), 'Admin users retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Users
     */
    public function showUser(int $id): JsonResponse
    {
        $user = User::query()->with(['roles:id,name'])->find($id);

        if (! $user) {
            return $this->apiNotFoundResponse('User not found');
        }

        return $this->apiSuccessResponse(
            $this->transformUser($user),
            'Admin user retrieved successfully'
        );
    }

    /**
     * @subgroup Admin Hub Users
     */
    public function storeUser(Request $request, ActivateUserService $activateUserService): JsonResponse
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:60', 'min:2'],
            'last_name' => ['required', 'string', 'max:60', 'min:2'],
            'email' => ['required', 'email', 'max:120', 'unique:users,email'],
            'username' => ['required', 'string', 'alpha_dash', 'min:3', 'max:120', 'unique:users,username'],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['required', 'string', 'min:6', 'max:120'],
            'role_id' => ['nullable', 'integer', 'exists:roles,id'],
            'status' => ['nullable', 'in:activated,deactivated'],
            'super_user' => ['nullable', 'boolean'],
        ]);

        $canManageSuperUsers = $this->canManageSuperUsers($request);
        if (! $canManageSuperUsers) {
            unset($validated['super_user']);
        }

        $user = User::query()->create([
            'first_name' => $validated['first_name'],
            'last_name' => $validated['last_name'],
            'email' => Str::lower((string) $validated['email']),
            'username' => (string) $validated['username'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
        ]);

        $status = (string) ($validated['status'] ?? 'activated');
        $this->applyUserActivation($user, $status, $activateUserService);

        if (! empty($validated['role_id'])) {
            $role = Role::query()->find($validated['role_id']);
            if ($role) {
                $user->roles()->sync([$role->getKey()]);
                event(new RoleAssignmentEvent($role, $user));
            }
        }

        $this->applyUserSuper($user, (bool) ($validated['super_user'] ?? false));

        return $this->apiSuccessResponse(
            $this->transformUser($user->fresh(['roles:id,name'])),
            'Admin user created successfully',
            201
        );
    }

    /**
     * @subgroup Admin Hub Users
     */
    public function updateUser(Request $request, int $id, ActivateUserService $activateUserService): JsonResponse
    {
        $user = User::query()->with('roles:id,name')->find($id);

        if (! $user) {
            return $this->apiNotFoundResponse('User not found');
        }

        $validated = $request->validate([
            'first_name' => ['sometimes', 'required', 'string', 'max:60', 'min:2'],
            'last_name' => ['sometimes', 'required', 'string', 'max:60', 'min:2'],
            'email' => ['sometimes', 'required', 'email', 'max:120', 'unique:users,email,' . $id],
            'username' => ['sometimes', 'required', 'string', 'alpha_dash', 'min:3', 'max:120', 'unique:users,username,' . $id],
            'phone' => ['nullable', 'string', 'max:25'],
            'password' => ['nullable', 'string', 'min:6', 'max:120'],
            'role_id' => ['nullable', 'integer', 'exists:roles,id'],
            'status' => ['nullable', 'in:activated,deactivated'],
            'super_user' => ['nullable', 'boolean'],
        ]);

        $canManageSuperUsers = $this->canManageSuperUsers($request);
        if (! $canManageSuperUsers) {
            unset($validated['super_user']);
        }

        if (array_key_exists('first_name', $validated)) {
            $user->first_name = $validated['first_name'];
        }
        if (array_key_exists('last_name', $validated)) {
            $user->last_name = $validated['last_name'];
        }
        if (array_key_exists('email', $validated)) {
            $user->email = Str::lower((string) $validated['email']);
        }
        if (array_key_exists('username', $validated)) {
            $user->username = (string) $validated['username'];
        }
        if (array_key_exists('phone', $validated)) {
            $user->phone = $validated['phone'] ?: null;
        }
        if (! empty($validated['password'])) {
            $user->password = Hash::make((string) $validated['password']);
        }
        $user->save();

        if (array_key_exists('status', $validated)) {
            $this->applyUserActivation($user, (string) $validated['status'], $activateUserService);
        }

        if (array_key_exists('role_id', $validated)) {
            if (! empty($validated['role_id'])) {
                $role = Role::query()->find((int) $validated['role_id']);
                if ($role) {
                    $user->roles()->sync([$role->getKey()]);
                    event(new RoleAssignmentEvent($role, $user));
                }
            } else {
                $user->roles()->detach();
            }
        }

        if (array_key_exists('super_user', $validated)) {
            $this->applyUserSuper($user, (bool) $validated['super_user']);
        }

        return $this->apiSuccessResponse(
            $this->transformUser($user->fresh(['roles:id,name'])),
            'Admin user updated successfully'
        );
    }

    /**
     * @subgroup Admin Hub Users
     */
    public function destroyUser(int $id): JsonResponse
    {
        $user = User::query()->find($id);

        if (! $user) {
            return $this->apiNotFoundResponse('User not found');
        }

        $user->delete();

        return $this->apiSuccessResponse(null, 'Admin user deleted successfully');
    }

    /**
     * @subgroup Admin Hub Users
     */
    public function bulkUsers(Request $request, ActivateUserService $activateUserService): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct', 'exists:users,id'],
            'action' => ['required', 'in:delete,activate,deactivate,assign_role,toggle_super'],
            'role_id' => ['nullable', 'integer', 'exists:roles,id'],
            'super_user' => ['nullable', 'boolean'],
        ]);

        $ids = collect($validated['ids'])->map(fn ($id) => (int) $id)->unique()->values();
        $users = User::query()->whereIn('id', $ids)->get();

        if ($users->isEmpty()) {
            return $this->apiErrorResponse('No users selected');
        }

        $affected = 0;
        $action = (string) $validated['action'];

        if ($action === 'assign_role' && empty($validated['role_id'])) {
            return $this->apiValidationErrorResponse(['role_id' => ['role_id is required for assign_role action']]);
        }

        if ($action === 'toggle_super' && ! array_key_exists('super_user', $validated)) {
            return $this->apiValidationErrorResponse(['super_user' => ['super_user is required for toggle_super action']]);
        }

        if ($action === 'toggle_super' && ! $this->canManageSuperUsers($request)) {
            return $this->apiErrorResponse('Only super admin can toggle super_user', 403);
        }

        if ($action === 'assign_role') {
            $role = Role::query()->find((int) $validated['role_id']);
            if (! $role) {
                return $this->apiNotFoundResponse('Role not found');
            }

            foreach ($users as $user) {
                $user->roles()->sync([$role->getKey()]);
                event(new RoleAssignmentEvent($role, $user));
                $affected++;
            }

            return $this->apiSuccessResponse(['affected' => $affected], 'Bulk role assignment completed');
        }

        if ($action === 'toggle_super') {
            foreach ($users as $user) {
                $this->applyUserSuper($user, (bool) $validated['super_user']);
                $affected++;
            }

            return $this->apiSuccessResponse(['affected' => $affected], 'Bulk super-user update completed');
        }

        foreach ($users as $user) {
            if ($action === 'delete') {
                $user->delete();
                $affected++;

                continue;
            }

            if ($action === 'activate') {
                $this->applyUserActivation($user, 'activated', $activateUserService);
                $affected++;

                continue;
            }

            if ($action === 'deactivate') {
                $this->applyUserActivation($user, 'deactivated', $activateUserService);
                $affected++;
            }
        }

        return $this->apiSuccessResponse(['affected' => $affected], 'Bulk user action completed');
    }

    /**
     * @subgroup Admin Hub Customers
     */
    public function customers(Request $request): JsonResponse
    {
        $perPage = $this->resolvePerPageFromSettings($request);
        $search = trim((string) $request->input('search', ''));
        $status = trim((string) $request->input('status', ''));
        $role = trim((string) $request->input('role', ''));
        $affiliateStatus = trim((string) $request->input('affiliate_status', ''));

        $query = MerCustomer::query();

        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('email', 'like', '%' . $search . '%')
                    ->orWhere('first_name', 'like', '%' . $search . '%')
                    ->orWhere('last_name', 'like', '%' . $search . '%')
                    ->orWhere('phone_number', 'like', '%' . $search . '%')
                    ->orWhere('city', 'like', '%' . $search . '%')
                    ->orWhere('referral_code', 'like', '%' . $search . '%');
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if ($role !== '') {
            $query->where('role', $role);
        }

        if ($affiliateStatus !== '') {
            $query->where('affiliate_status', $affiliateStatus);
        }

        $customers = $query
            ->latest('id')
            ->paginate($perPage)
            ->appends($request->query());

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $customers,
            $customers->getCollection()
                ->map(fn (MerCustomer $customer): array => $this->transformCustomer($customer))
                ->values()
                ->all(),
            [
                'filters' => [
                    'statuses' => ['active', 'inactive'],
                    'roles' => ['customer', 'affiliate', 'admin'],
                    'affiliate_statuses' => ['inactive', 'pending', 'active', 'rejected'],
                ],
            ]
        ), 'Customers retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Customers
     */
    public function showCustomer(int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer),
            'Customer retrieved successfully'
        );
    }

    /**
     * @subgroup Admin Hub Customers
     */
    public function storeCustomer(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255', 'unique:mer_customers,email'],
            'password' => ['required', 'string', 'min:6', 'max:120'],
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'city' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'country' => ['nullable', 'string', 'max:255'],
            'zip_code' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:active,inactive'],
            'role' => ['nullable', 'in:customer,affiliate,admin'],
            'affiliate_status' => ['nullable', 'in:inactive,pending,active,rejected'],
            'affiliate_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $validated['password'] = Hash::make((string) $validated['password']);
        $validated['status'] = (string) ($validated['status'] ?? 'active');
        $validated['role'] = (string) ($validated['role'] ?? 'customer');
        $validated['affiliate_status'] = (string) ($validated['affiliate_status'] ?? 'inactive');
        $validated['referral_code'] = null;

        $customer = MerCustomer::query()->create($validated);
        $customer = $affiliateService->ensureReferralCode($customer);
        $this->syncCustomerAffiliateState($customer, $validated, $affiliateService);

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer->fresh()),
            'Customer created successfully',
            201
        );
    }

    /**
     * @subgroup Admin Hub Customers
     */
    public function updateCustomer(Request $request, int $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $validated = $request->validate([
            'email' => ['sometimes', 'required', 'email', 'max:255', 'unique:mer_customers,email,' . $id],
            'password' => ['nullable', 'string', 'min:6', 'max:120'],
            'first_name' => ['sometimes', 'required', 'string', 'max:255'],
            'last_name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'city' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'country' => ['nullable', 'string', 'max:255'],
            'zip_code' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:active,inactive'],
            'role' => ['nullable', 'in:customer,affiliate,admin'],
            'referral_code' => ['nullable', 'string', 'max:32', 'unique:mer_customers,referral_code,' . $id],
            'affiliate_status' => ['nullable', 'in:inactive,pending,active,rejected'],
            'affiliate_note' => ['nullable', 'string', 'max:1000'],
        ]);

        if (array_key_exists('password', $validated)) {
            if ($validated['password']) {
                $validated['password'] = Hash::make((string) $validated['password']);
            } else {
                unset($validated['password']);
            }
        }

        if (array_key_exists('referral_code', $validated)) {
            $validated['referral_code'] = ! empty($validated['referral_code']) ? Str::upper((string) $validated['referral_code']) : null;
        }

        $customer->fill($validated)->save();
        $customer = $affiliateService->ensureReferralCode($customer);
        $this->syncCustomerAffiliateState($customer, $validated, $affiliateService);

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer->fresh()),
            'Customer updated successfully'
        );
    }

    /**
     * @subgroup Admin Hub Customers
     */
    public function destroyCustomer(int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $customer->delete();

        return $this->apiSuccessResponse(null, 'Customer deleted successfully');
    }

    /**
     * @subgroup Admin Hub Customers
     */
    public function bulkCustomers(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct', 'exists:mer_customers,id'],
            'action' => ['required', 'in:delete,activate,deactivate,set_role,set_affiliate_status'],
            'role' => ['nullable', 'in:customer,affiliate,admin'],
            'affiliate_status' => ['nullable', 'in:inactive,pending,active,rejected'],
        ]);

        $ids = collect($validated['ids'])->map(fn ($id) => (int) $id)->unique()->values();
        $customers = MerCustomer::query()->whereIn('id', $ids)->get();

        if ($customers->isEmpty()) {
            return $this->apiErrorResponse('No customers selected');
        }

        $action = (string) $validated['action'];
        $affected = 0;

        if ($action === 'set_role' && empty($validated['role'])) {
            return $this->apiValidationErrorResponse(['role' => ['role is required for set_role action']]);
        }

        if ($action === 'set_affiliate_status' && empty($validated['affiliate_status'])) {
            return $this->apiValidationErrorResponse(['affiliate_status' => ['affiliate_status is required for set_affiliate_status action']]);
        }

        foreach ($customers as $customer) {
            if ($action === 'delete') {
                $customer->delete();
                $affected++;

                continue;
            }

            if ($action === 'activate') {
                $customer->status = 'active';
                $customer->save();
                $affected++;

                continue;
            }

            if ($action === 'deactivate') {
                $customer->status = 'inactive';
                $customer->save();
                $affected++;

                continue;
            }

            if ($action === 'set_role') {
                $customer->role = (string) $validated['role'];
                $customer->save();
                $this->syncCustomerAffiliateState($customer, [
                    'role' => $customer->role,
                    'affiliate_status' => (string) ($customer->affiliate_status ?? 'inactive'),
                ], $affiliateService);
                $affected++;

                continue;
            }

            if ($action === 'set_affiliate_status') {
                $status = (string) $validated['affiliate_status'];
                $customer->affiliate_status = $status;
                $customer->save();
                $this->syncCustomerAffiliateState($customer, [
                    'role' => $customer->role,
                    'affiliate_status' => $status,
                ], $affiliateService);
                $affected++;
            }
        }

        return $this->apiSuccessResponse(['affected' => $affected], 'Bulk customer action completed');
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function roles(Request $request): JsonResponse
    {
        $perPage = $this->resolvePerPageFromSettings($request);
        $search = trim((string) $request->input('search', ''));
        $isDefault = $request->input('is_default');

        $query = Role::query()
            ->withCount('users')
            ->with(['author:id,first_name,last_name']);

        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('slug', 'like', '%' . $search . '%')
                    ->orWhere('description', 'like', '%' . $search . '%');
            });
        }

        if ($isDefault !== null && $isDefault !== '') {
            $query->where('is_default', (bool) $request->boolean('is_default'));
        }

        $roles = $query
            ->latest('id')
            ->paginate($perPage)
            ->appends($request->query());

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $roles,
            $roles->getCollection()
                ->map(fn (Role $role): array => $this->transformRole($role))
                ->values()
                ->all(),
            [
                'filters' => [
                    'is_default' => [true, false],
                ],
            ]
        ), 'Roles retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function showRole(int $id): JsonResponse
    {
        $role = Role::query()
            ->withCount('users')
            ->with(['author:id,first_name,last_name'])
            ->find($id);

        if (! $role) {
            return $this->apiNotFoundResponse('Role not found');
        }

        return $this->apiSuccessResponse(
            $this->transformRole($role),
            'Role retrieved successfully'
        );
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function rolePermissions(int $id): JsonResponse
    {
        $role = Role::query()
            ->withCount('users')
            ->with(['author:id,first_name,last_name'])
            ->find($id);

        if (! $role) {
            return $this->apiNotFoundResponse('Role not found');
        }

        $assignedFlags = collect((array) $role->permissions)
            ->filter(fn ($enabled): bool => (bool) $enabled)
            ->keys()
            ->values()
            ->all();

        $availablePermissions = $this->availablePermissions();

        return $this->apiSuccessResponse([
            'role' => $this->transformRole($role),
            'permissions' => [
                'assigned_flags' => $assignedFlags,
                'assigned_count' => count($assignedFlags),
                'available_count' => $availablePermissions->count(),
                'modules' => $availablePermissions
                    ->keys()
                    ->map(fn (string $flag): string => (string) (explode('.', $flag)[0] ?? 'general'))
                    ->unique()
                    ->sort()
                    ->values()
                    ->all(),
            ],
        ], 'Role permissions retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function storeRole(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', 'min:3'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_default' => ['nullable', 'boolean'],
            'permission_flags' => ['nullable'],
        ]);

        if (! empty($validated['is_default'])) {
            Role::query()->update(['is_default' => 0]);
        }

        $actorId = $this->resolveActorId($request);
        $permissions = $this->resolvePermissionFlags($request);

        $role = Role::query()->create([
            'name' => (string) $validated['name'],
            'permissions' => $permissions,
            'description' => (string) ($validated['description'] ?? ''),
            'is_default' => (bool) ($validated['is_default'] ?? false),
            'created_by' => $actorId,
            'updated_by' => $actorId,
        ]);

        Helper::clearCache();

        return $this->apiSuccessResponse(
            $this->transformRole($role->fresh(['author:id,first_name,last_name'])->loadCount('users')),
            'Role created successfully',
            201
        );
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function updateRole(Request $request, int $id): JsonResponse
    {
        $role = Role::query()->find($id);

        if (! $role) {
            return $this->apiNotFoundResponse('Role not found');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120', 'min:3'],
            'description' => ['nullable', 'string', 'max:255'],
            'is_default' => ['nullable', 'boolean'],
            'permission_flags' => ['nullable'],
        ]);

        if (! empty($validated['is_default'])) {
            Role::query()->where('id', '!=', $role->id)->update(['is_default' => 0]);
        }

        if (array_key_exists('name', $validated)) {
            $role->name = (string) $validated['name'];
        }

        if (array_key_exists('description', $validated)) {
            $role->description = (string) ($validated['description'] ?? '');
        }

        if (array_key_exists('is_default', $validated)) {
            $role->is_default = (bool) $validated['is_default'];
        }

        if ($request->has('permission_flags')) {
            $role->permissions = $this->resolvePermissionFlags($request);
        }

        $role->updated_by = $this->resolveActorId($request);
        $role->save();

        Helper::clearCache();
        event(new RoleUpdateEvent($role));

        return $this->apiSuccessResponse(
            $this->transformRole($role->fresh(['author:id,first_name,last_name'])->loadCount('users')),
            'Role updated successfully'
        );
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function updateRolePermissions(Request $request, int $id): JsonResponse
    {
        $role = Role::query()->find($id);

        if (! $role) {
            return $this->apiNotFoundResponse('Role not found');
        }

        $request->validate([
            'permission_flags' => ['nullable'],
        ]);

        $role->permissions = $this->resolvePermissionFlags($request);
        $role->updated_by = $this->resolveActorId($request);
        $role->save();

        Helper::clearCache();
        event(new RoleUpdateEvent($role));

        return $this->apiSuccessResponse([
            'role' => $this->transformRole($role->fresh(['author:id,first_name,last_name'])->loadCount('users')),
            'permissions' => [
                'assigned_flags' => collect((array) $role->permissions)
                    ->filter(fn ($enabled): bool => (bool) $enabled)
                    ->keys()
                    ->values()
                    ->all(),
            ],
        ], 'Role permissions updated successfully');
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function destroyRole(int $id): JsonResponse
    {
        $role = Role::query()->find($id);

        if (! $role) {
            return $this->apiNotFoundResponse('Role not found');
        }

        $role->delete();
        Helper::clearCache();

        return $this->apiSuccessResponse(null, 'Role deleted successfully');
    }

    /**
     * @subgroup Admin Hub Roles
     */
    public function bulkRoles(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct', 'exists:roles,id'],
            'action' => ['required', 'in:delete,set_default'],
        ]);

        $ids = collect($validated['ids'])->map(fn ($id) => (int) $id)->unique()->values();
        $roles = Role::query()->whereIn('id', $ids)->get();

        if ($roles->isEmpty()) {
            return $this->apiErrorResponse('No roles selected');
        }

        $action = (string) $validated['action'];
        $affected = 0;

        if ($action === 'set_default') {
            $defaultRoleId = (int) $ids->first();
            Role::query()->update(['is_default' => 0]);
            Role::query()->where('id', $defaultRoleId)->update(['is_default' => 1]);
            Helper::clearCache();

            return $this->apiSuccessResponse(['affected' => 1], 'Default role updated successfully');
        }

        foreach ($roles as $role) {
            $role->delete();
            $affected++;
        }

        Helper::clearCache();

        return $this->apiSuccessResponse(['affected' => $affected], 'Roles deleted successfully');
    }

    /**
     * @subgroup Admin Hub Permissions
     */
    public function permissions(Request $request): JsonResponse
    {
        $search = trim((string) $request->input('search', ''));
        $module = trim((string) $request->input('module', ''));
        $perPage = $this->resolvePerPageFromSettings($request, 1000);
        $page = max(1, (int) $request->input('page', 1));

        $available = $this->availablePermissions();
        $roles = Role::query()
            ->select(['id', 'name', 'permissions'])
            ->orderBy('name')
            ->get();

        $items = $available
            ->map(fn (array $permission, string $flag): array => $this->transformPermissionItem($flag, $permission, $roles))
            ->values();

        if ($module !== '') {
            $items = $items->filter(fn (array $item): bool => $item['module'] === $module)->values();
        }

        if ($search !== '') {
            $keyword = Str::lower($search);
            $items = $items->filter(function (array $item) use ($keyword): bool {
                $haystack = Str::lower(implode(' ', [
                    (string) $item['flag'],
                    (string) $item['name'],
                    (string) $item['module'],
                    (string) $item['parent_flag'],
                    implode(' ', $item['roles'] ?? []),
                ]));

                return Str::contains($haystack, $keyword);
            })->values();
        }

        $items = $items
            ->sortBy(fn (array $item): string => $item['module'] . '|' . $item['flag'])
            ->values();

        $paginator = new LengthAwarePaginator(
            $items->forPage($page, $perPage)->values(),
            $items->count(),
            $perPage,
            $page,
            [
                'path' => url()->current(),
                'query' => $request->query(),
            ]
        );

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $paginator,
            $paginator->items(),
            [
                'filters' => [
                    'modules' => $available
                        ->keys()
                        ->map(fn (string $flag): string => (string) (explode('.', $flag)[0] ?? 'general'))
                        ->unique()
                        ->sort()
                        ->values()
                        ->all(),
                    'roles' => $roles
                        ->map(fn (Role $role): array => [
                            'value' => (int) $role->id,
                            'label' => (string) $role->name,
                        ])
                        ->values()
                        ->all(),
                ],
            ]
        ), 'Permissions retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Permissions
     */
    public function showPermission(string $flag): JsonResponse
    {
        $normalizedFlag = $this->normalizePermissionFlag($flag);
        $available = $this->availablePermissions();
        $permission = $available->get($normalizedFlag);

        if (! is_array($permission)) {
            return $this->apiNotFoundResponse('Permission not found');
        }

        $roles = Role::query()
            ->select(['id', 'name', 'permissions'])
            ->orderBy('name')
            ->get();

        return $this->apiSuccessResponse([
            'permission' => $this->transformPermissionItem($normalizedFlag, $permission, $roles),
            'roles' => $roles
                ->map(fn (Role $role): array => [
                    'id' => (int) $role->id,
                    'name' => (string) $role->name,
                    'has_permission' => ! empty(((array) $role->permissions)[$normalizedFlag]),
                    'permissions_count' => collect((array) $role->permissions)
                        ->filter(fn ($enabled): bool => (bool) $enabled)
                        ->count(),
                ])
                ->values()
                ->all(),
        ], 'Permission retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Permissions
     */
    public function permissionRoles(string $flag): JsonResponse
    {
        $normalizedFlag = $this->normalizePermissionFlag($flag);
        $available = $this->availablePermissions();

        if (! $available->has($normalizedFlag)) {
            return $this->apiNotFoundResponse('Permission not found');
        }

        $roles = Role::query()
            ->select(['id', 'name', 'slug', 'permissions', 'is_default'])
            ->orderBy('name')
            ->get()
            ->filter(fn (Role $role): bool => ! empty(((array) $role->permissions)[$normalizedFlag]))
            ->map(fn (Role $role): array => [
                'id' => (int) $role->id,
                'name' => (string) $role->name,
                'slug' => (string) $role->slug,
                'is_default' => (bool) $role->is_default,
                'edit_url' => route('roles.edit', $role->id),
            ])
            ->values();

        return $this->apiSuccessResponse([
            'flag' => $normalizedFlag,
            'roles' => $roles->all(),
            'roles_count' => $roles->count(),
        ], 'Permission roles retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Permissions
     */
    public function updatePermission(Request $request, string $flag): JsonResponse
    {
        $normalizedFlag = $this->normalizePermissionFlag($flag);
        $available = $this->availablePermissions();
        $permission = $available->get($normalizedFlag);

        if (! is_array($permission)) {
            return $this->apiNotFoundResponse('Permission not found');
        }

        $validated = $request->validate([
            'role_ids' => ['nullable', 'array'],
            'role_ids.*' => ['integer', 'distinct', 'exists:roles,id'],
        ]);

        $targetRoleIds = collect($validated['role_ids'] ?? [])
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        $actorId = $this->resolveActorId($request);
        $roles = Role::query()->select(['id', 'name', 'permissions'])->get();
        $affectedRoles = 0;

        foreach ($roles as $role) {
            $permissions = (array) $role->permissions;
            $currentlyAssigned = ! empty($permissions[$normalizedFlag]);
            $shouldAssign = $targetRoleIds->contains((int) $role->id);

            if ($currentlyAssigned === $shouldAssign) {
                continue;
            }

            if ($shouldAssign) {
                $permissions[$normalizedFlag] = true;
            } else {
                unset($permissions[$normalizedFlag]);
            }

            $role->permissions = $permissions;
            $role->updated_by = $actorId;
            $role->save();

            event(new RoleUpdateEvent($role));
            $affectedRoles++;
        }

        Helper::clearCache();

        $roles = Role::query()
            ->select(['id', 'name', 'permissions'])
            ->orderBy('name')
            ->get();

        return $this->apiSuccessResponse([
            'permission' => $this->transformPermissionItem($normalizedFlag, $permission, $roles),
            'affected_roles' => $affectedRoles,
        ], 'Permission-role mapping updated successfully');
    }

    /**
     * @subgroup Admin Hub Permissions
     */
    public function destroyPermission(Request $request, string $flag): JsonResponse
    {
        $normalizedFlag = $this->normalizePermissionFlag($flag);
        $available = $this->availablePermissions();
        $permission = $available->get($normalizedFlag);

        if (! is_array($permission)) {
            return $this->apiNotFoundResponse('Permission not found');
        }

        $actorId = $this->resolveActorId($request);
        $roles = Role::query()->select(['id', 'permissions'])->get();
        $affectedRoles = 0;

        foreach ($roles as $role) {
            $permissions = (array) $role->permissions;

            if (! array_key_exists($normalizedFlag, $permissions)) {
                continue;
            }

            unset($permissions[$normalizedFlag]);
            $role->permissions = $permissions;
            $role->updated_by = $actorId;
            $role->save();

            event(new RoleUpdateEvent($role));
            $affectedRoles++;
        }

        Helper::clearCache();

        $roles = Role::query()
            ->select(['id', 'name', 'permissions'])
            ->orderBy('name')
            ->get();

        return $this->apiSuccessResponse([
            'permission' => $this->transformPermissionItem($normalizedFlag, $permission, $roles),
            'affected_roles' => $affectedRoles,
        ], 'Permission removed from all roles successfully');
    }

    /**
     * @subgroup Admin Hub Permissions
     */
    public function bulkPermissions(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'flags' => ['required', 'array', 'min:1'],
            'flags.*' => ['string'],
            'action' => ['required', 'in:grant,revoke,sync'],
            'role_ids' => ['nullable', 'array'],
            'role_ids.*' => ['integer', 'distinct', 'exists:roles,id'],
        ]);

        $available = $this->availablePermissions();
        $flags = collect($validated['flags'])
            ->map(fn ($flag): string => $this->normalizePermissionFlag((string) $flag))
            ->filter(fn (string $flag): bool => $flag !== '' && $available->has($flag))
            ->unique()
            ->values();

        if ($flags->isEmpty()) {
            return $this->apiErrorResponse('No valid permission flags provided');
        }

        $action = (string) $validated['action'];
        $targetRoleIds = collect($validated['role_ids'] ?? [])
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        if (in_array($action, ['grant', 'revoke'], true) && $targetRoleIds->isEmpty()) {
            return $this->apiErrorResponse('role_ids is required for grant/revoke actions');
        }

        $actorId = $this->resolveActorId($request);
        $roles = Role::query()->select(['id', 'permissions'])->get();
        $affectedRoles = 0;

        foreach ($roles as $role) {
            $permissions = (array) $role->permissions;
            $originalPermissions = $permissions;
            $isTargetRole = $targetRoleIds->contains((int) $role->id);

            if ($action === 'grant' && $isTargetRole) {
                foreach ($flags as $flag) {
                    $permissions[$flag] = true;
                }
            }

            if ($action === 'revoke' && $isTargetRole) {
                foreach ($flags as $flag) {
                    unset($permissions[$flag]);
                }
            }

            if ($action === 'sync') {
                foreach ($flags as $flag) {
                    if ($isTargetRole) {
                        $permissions[$flag] = true;
                    } else {
                        unset($permissions[$flag]);
                    }
                }
            }

            if ($permissions === $originalPermissions) {
                continue;
            }

            $role->permissions = $permissions;
            $role->updated_by = $actorId;
            $role->save();

            event(new RoleUpdateEvent($role));
            $affectedRoles++;
        }

        Helper::clearCache();

        return $this->apiSuccessResponse([
            'action' => $action,
            'flags' => $flags->all(),
            'target_role_ids' => $targetRoleIds->all(),
            'affected_roles' => $affectedRoles,
        ], 'Bulk permission action completed successfully');
    }

    /**
     * @subgroup Admin Hub Modules
     */
    public function modules(): JsonResponse
    {
        $definitions = collect($this->resourceDefinitions())
            ->filter(function (array $definition): bool {
                $modelClass = $definition['model'] ?? null;

                return is_string($modelClass) && class_exists($modelClass);
            })
            ->all();

        $items = collect($definitions)
            ->map(function (array $definition, string $key): array {
                return [
                    'key' => $key,
                    'label' => (string) ($definition['label'] ?? Str::headline($key)),
                    'group' => (string) ($definition['group'] ?? 'General'),
                    'capabilities' => [
                        'list' => true,
                        'show' => true,
                        'create' => (bool) ($definition['creatable'] ?? true),
                        'update' => (bool) ($definition['editable'] ?? true),
                        'delete' => (bool) ($definition['deletable'] ?? true),
                        'bulk' => (bool) ($definition['bulkable'] ?? true),
                    ],
                    'search_fields' => array_values($definition['search'] ?? []),
                    'filters' => array_values($definition['filters'] ?? []),
                    'statuses' => array_values($definition['statuses'] ?? []),
                ];
            })
            ->values();

        $items->push([
            'key' => 'plugins',
            'label' => 'Plugins',
            'group' => 'System',
            'capabilities' => [
                'list' => true,
                'show' => true,
                'create' => false,
                'update' => true,
                'delete' => false,
                'bulk' => true,
            ],
            'search_fields' => ['alias', 'name', 'description', 'author', 'version'],
            'filters' => ['status'],
            'statuses' => ['active', 'inactive'],
        ]);

        $items = $items->values();

        return $this->apiSuccessResponse([
            'items' => $items->all(),
            'groups' => $items->pluck('group')->unique()->values()->all(),
            'total_modules' => $items->count(),
        ], 'Admin hub module map retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Plugins
     */
    public function plugins(Request $request, PluginService $pluginService): JsonResponse
    {
        $perPage = $this->resolvePerPageFromSettings($request, 200);
        $page = max(1, (int) $request->input('page', 1));
        $search = trim((string) $request->input('search', ''));
        $status = strtolower(trim((string) $request->input('status', 'all')));
        $status = in_array($status, ['all', 'active', 'inactive'], true) ? $status : 'all';
        $sortBy = trim((string) $request->input('sort_by', 'name'));
        $sortDirection = strtolower(trim((string) $request->input('sort_direction', (string) $request->input('sort_order', 'asc'))));
        $sortDirection = in_array($sortDirection, ['asc', 'desc'], true) ? $sortDirection : 'asc';

        $allowedSorts = ['alias', 'name', 'status', 'version', 'author'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'name';
        }

        $installedAliases = collect(get_installed_plugins())
            ->map(fn ($alias): string => strtolower((string) $alias))
            ->unique()
            ->values()
            ->all();

        $activeAliases = collect(get_active_plugins())
            ->map(fn ($alias): string => strtolower((string) $alias))
            ->unique()
            ->values()
            ->all();

        $dependentsMap = $this->buildPluginDependentsMap($pluginService, $installedAliases, $activeAliases);

        $items = collect($installedAliases)
            ->map(function (string $alias) use ($pluginService, $activeAliases, $dependentsMap): array {
                $pluginInfo = $pluginService->getPluginInfo($alias);
                $isActive = in_array($alias, $activeAliases, true);
                $dependents = $dependentsMap[$alias] ?? [];

                return $this->transformPluginItem($alias, $pluginInfo, $isActive, $dependents);
            })
            ->values();

        if ($status !== 'all') {
            $items = $items->filter(fn (array $item): bool => (string) $item['status'] === $status)->values();
        }

        if ($search !== '') {
            $keyword = Str::lower($search);
            $items = $items->filter(function (array $item) use ($keyword): bool {
                $haystack = Str::lower(implode(' ', [
                    (string) ($item['alias'] ?? ''),
                    (string) ($item['id'] ?? ''),
                    (string) ($item['name'] ?? ''),
                    (string) ($item['author'] ?? ''),
                    (string) ($item['description'] ?? ''),
                    (string) ($item['version'] ?? ''),
                ]));

                return Str::contains($haystack, $keyword);
            })->values();
        }

        $items = $items
            ->sortBy(fn (array $item): string => Str::lower((string) ($item[$sortBy] ?? '')), SORT_NATURAL, $sortDirection === 'desc')
            ->values();

        $paginator = new LengthAwarePaginator(
            $items->forPage($page, $perPage)->values(),
            $items->count(),
            $perPage,
            $page,
            [
                'path' => url()->current(),
                'query' => $request->query(),
            ]
        );

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $paginator,
            $paginator->items(),
            [
                'filters' => [
                    'statuses' => ['active', 'inactive'],
                ],
                'protected_aliases' => $this->protectedPluginAliases(),
            ]
        ), 'Admin hub plugins retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Plugins
     */
    public function showPlugin(string $alias, PluginService $pluginService): JsonResponse
    {
        $normalizedAlias = strtolower(trim($alias));
        $installedAliases = collect(get_installed_plugins())
            ->map(fn ($item): string => strtolower((string) $item))
            ->values()
            ->all();

        if (! in_array($normalizedAlias, $installedAliases, true)) {
            return $this->apiNotFoundResponse('Plugin not found');
        }

        $activeAliases = collect(get_active_plugins())
            ->map(fn ($item): string => strtolower((string) $item))
            ->values()
            ->all();

        $dependentsMap = $this->buildPluginDependentsMap($pluginService, $installedAliases, $activeAliases);
        $pluginInfo = $pluginService->getPluginInfo($normalizedAlias);

        return $this->apiSuccessResponse(
            $this->transformPluginItem(
                $normalizedAlias,
                $pluginInfo,
                in_array($normalizedAlias, $activeAliases, true),
                $dependentsMap[$normalizedAlias] ?? []
            ),
            'Admin hub plugin retrieved successfully'
        );
    }

    /**
     * @subgroup Admin Hub Plugins
     */
    public function updatePlugin(Request $request, string $alias, PluginService $pluginService): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:active,inactive,activated,deactivated'],
            'force' => ['nullable', 'boolean'],
        ]);

        $normalizedAlias = strtolower(trim($alias));
        $installedAliases = collect(get_installed_plugins())
            ->map(fn ($item): string => strtolower((string) $item))
            ->values()
            ->all();

        if (! in_array($normalizedAlias, $installedAliases, true)) {
            return $this->apiNotFoundResponse('Plugin not found');
        }

        $activeAliases = collect(get_active_plugins())
            ->map(fn ($item): string => strtolower((string) $item))
            ->values()
            ->all();

        $targetStatus = strtolower((string) $validated['status']);
        $shouldActivate = in_array($targetStatus, ['active', 'activated'], true);
        $isActive = in_array($normalizedAlias, $activeAliases, true);

        if ($shouldActivate === $isActive) {
            return $this->apiSuccessResponse(
                $this->transformPluginItem(
                    $normalizedAlias,
                    $pluginService->getPluginInfo($normalizedAlias),
                    $isActive,
                    $this->buildPluginDependentsMap($pluginService, $installedAliases, $activeAliases)[$normalizedAlias] ?? []
                ),
                'Plugin status is unchanged'
            );
        }

        $force = (bool) ($validated['force'] ?? false);

        if (! $shouldActivate && in_array($normalizedAlias, $this->protectedPluginAliases(), true) && ! $force) {
            return $this->apiErrorResponse('Plugin này đang được bảo vệ, không thể tắt nếu không bật force.', 422);
        }

        if (! $shouldActivate) {
            $dependentsMap = $this->buildPluginDependentsMap($pluginService, $installedAliases, $activeAliases);
            $activeDependents = collect($dependentsMap[$normalizedAlias] ?? [])
                ->filter(fn (array $item): bool => (bool) ($item['is_active'] ?? false))
                ->values()
                ->all();

            if ($activeDependents !== []) {
                return $this->apiErrorResponse('Không thể tắt plugin vì đang được plugin khác sử dụng.', 422, [
                    'required_by' => $activeDependents,
                ]);
            }
        }

        $result = $shouldActivate
            ? $pluginService->activate($normalizedAlias)
            : $pluginService->deactivate($normalizedAlias);

        if ((bool) ($result['error'] ?? false)) {
            return $this->apiErrorResponse((string) ($result['message'] ?? 'Plugin update failed'), 422);
        }

        Helper::clearCache();

        $freshActiveAliases = collect(get_active_plugins())
            ->map(fn ($item): string => strtolower((string) $item))
            ->values()
            ->all();
        $freshDependentsMap = $this->buildPluginDependentsMap($pluginService, $installedAliases, $freshActiveAliases);

        return $this->apiSuccessResponse(
            $this->transformPluginItem(
                $normalizedAlias,
                $pluginService->getPluginInfo($normalizedAlias),
                in_array($normalizedAlias, $freshActiveAliases, true),
                $freshDependentsMap[$normalizedAlias] ?? []
            ),
            (string) ($result['message'] ?? 'Plugin status updated successfully')
        );
    }

    /**
     * @subgroup Admin Hub Plugins
     */
    public function bulkPlugins(Request $request, PluginService $pluginService): JsonResponse
    {
        $validated = $request->validate([
            'aliases' => ['required', 'array', 'min:1'],
            'aliases.*' => ['string', 'max:120'],
            'action' => ['required', 'in:activate,deactivate'],
            'force' => ['nullable', 'boolean'],
        ]);

        $installedAliases = collect(get_installed_plugins())
            ->map(fn ($item): string => strtolower((string) $item))
            ->values()
            ->all();

        $aliases = collect($validated['aliases'])
            ->map(fn ($alias): string => strtolower(trim((string) $alias)))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $action = (string) $validated['action'];
        $force = (bool) ($validated['force'] ?? false);
        $updated = [];
        $failed = [];
        $stateChanged = false;

        foreach ($aliases as $alias) {
            if (! in_array($alias, $installedAliases, true)) {
                $failed[] = [
                    'alias' => $alias,
                    'message' => 'Plugin not found',
                ];

                continue;
            }

            $activeAliases = collect(get_active_plugins())
                ->map(fn ($item): string => strtolower((string) $item))
                ->values()
                ->all();

            $isActive = in_array($alias, $activeAliases, true);

            if ($action === 'activate' && $isActive) {
                $updated[] = [
                    'alias' => $alias,
                    'message' => 'Plugin already active',
                ];

                continue;
            }

            if ($action === 'deactivate' && ! $isActive) {
                $updated[] = [
                    'alias' => $alias,
                    'message' => 'Plugin already inactive',
                ];

                continue;
            }

            if ($action === 'deactivate' && in_array($alias, $this->protectedPluginAliases(), true) && ! $force) {
                $failed[] = [
                    'alias' => $alias,
                    'message' => 'Plugin này đang được bảo vệ, không thể tắt nếu không bật force.',
                ];

                continue;
            }

            if ($action === 'deactivate') {
                $dependentsMap = $this->buildPluginDependentsMap($pluginService, $installedAliases, $activeAliases);
                $activeDependents = collect($dependentsMap[$alias] ?? [])
                    ->filter(fn (array $item): bool => (bool) ($item['is_active'] ?? false))
                    ->values()
                    ->all();

                if ($activeDependents !== []) {
                    $failed[] = [
                        'alias' => $alias,
                        'message' => 'Plugin đang được plugin khác sử dụng.',
                        'required_by' => $activeDependents,
                    ];

                    continue;
                }
            }

            $result = $action === 'activate'
                ? $pluginService->activate($alias)
                : $pluginService->deactivate($alias);

            if ((bool) ($result['error'] ?? false)) {
                $failed[] = [
                    'alias' => $alias,
                    'message' => (string) ($result['message'] ?? 'Plugin update failed'),
                ];

                continue;
            }

            $updated[] = [
                'alias' => $alias,
                'message' => (string) ($result['message'] ?? 'Plugin updated successfully'),
            ];
            $stateChanged = true;
        }

        if ($stateChanged) {
            Helper::clearCache();
        }

        return $this->apiSuccessResponse([
            'action' => $action,
            'updated' => $updated,
            'failed' => $failed,
            'summary' => [
                'requested' => count($aliases),
                'updated' => count($updated),
                'failed' => count($failed),
            ],
        ], 'Admin hub bulk plugin action completed');
    }

    /**
     * @subgroup Admin Hub Resources
     */
    public function listResource(Request $request, string $resource): JsonResponse
    {
        $definition = $this->resolveResourceDefinition($resource);
        $resolvedResource = $this->normalizeResourceKey($resource);

        if (! $definition) {
            if ($resolvedResource === 'discounts') {
                return $this->apiSuccessResponse(
                    $this->buildUnavailableResourcePayload(
                        $request,
                        $resource,
                        'Discounts',
                        'Discount module is unavailable in this environment.'
                    ),
                    'Discount module is unavailable in this environment.'
                );
            }

            return $this->apiNotFoundResponse('Resource module not found');
        }

        $featureCheck = $this->ensureResourceFeatureEnabled($request, $definition);
        if ($featureCheck instanceof JsonResponse) {
            return $featureCheck;
        }

        /** @var class-string<Model> $modelClass */
        $modelClass = $definition['model'];
        $table = (new $modelClass())->getTable();
        $perPage = $this->resolvePerPageFromSettings($request, 5000);
        $search = trim((string) $request->input('search', ''));
        $sortBy = trim((string) $request->input('sort_by', (string) ($definition['default_sort'] ?? 'id')));
        $sortDirection = strtolower(trim((string) $request->input(
            'sort_direction',
            (string) $request->input('sort_order', (string) ($definition['default_direction'] ?? 'desc'))
        )));
        $sortDirection = in_array($sortDirection, ['asc', 'desc'], true) ? $sortDirection : 'desc';

        $query = $modelClass::query();

        if (! empty($definition['with']) && is_array($definition['with'])) {
            $query->with($definition['with']);
        }

        $searchColumns = collect((array) ($definition['search'] ?? []))
            ->filter(fn ($column): bool => Schema::hasColumn($table, (string) $column))
            ->map(fn ($column): string => (string) $column)
            ->values()
            ->all();

        if ($search !== '' && $searchColumns !== []) {
            $query->where(function (Builder $builder) use ($searchColumns, $search): void {
                $isFirst = true;

                foreach ($searchColumns as $column) {
                    if ($isFirst) {
                        $builder->where($column, 'like', '%' . $search . '%');
                        $isFirst = false;
                    } else {
                        $builder->orWhere($column, 'like', '%' . $search . '%');
                    }
                }
            });
        }

        foreach ((array) ($definition['filters'] ?? []) as $filter) {
            $value = $request->input($filter);

            if ($value === null || $value === '') {
                continue;
            }

            if (! Schema::hasColumn($table, $filter)) {
                continue;
            }

            $isStatusFilter = ! empty($definition['status_field']) && $filter === (string) $definition['status_field'];

            if (
                $isStatusFilter
                && is_string($value)
                && strtolower(trim($value)) === 'all'
            ) {
                continue;
            }

            if (
                $isStatusFilter
                && (
                    $request->boolean('all_status')
                    || $request->boolean('all_' . $filter)
                )
            ) {
                continue;
            }

            if ($isStatusFilter && $resolvedResource === 'categories' && is_string($value)) {
                $value = match (strtolower(trim($value))) {
                    'published' => 'active',
                    'draft', 'pending' => 'inactive',
                    default => $value,
                };
            }

            $query->where($filter, $value);
        }

        if (! Schema::hasColumn($table, $sortBy)) {
            $sortBy = (string) ($definition['default_sort'] ?? 'id');
        }

        $query->orderBy($sortBy, $sortDirection);

        $paginator = $query
            ->paginate($perPage)
            ->appends($request->query());

        $items = $paginator->getCollection()
            ->map(fn (Model $model): array => $this->transformResourceRow($resolvedResource, $model, $definition))
            ->values()
            ->all();

        $filterPayload = [];

        if (! empty($definition['statuses']) && ! empty($definition['status_field'])) {
            $filterPayload['statuses'] = $definition['statuses'];
        }

        if (! empty($definition['filters'])) {
            $filterPayload['fields'] = array_values($definition['filters']);
        }

        return $this->apiSuccessResponse($this->buildPaginatedPayload(
            $paginator,
            $items,
            [
                'filters' => $filterPayload,
                'resource' => [
                    'key' => $resource,
                    'label' => (string) ($definition['label'] ?? Str::headline($resource)),
                    'capabilities' => [
                        'create' => (bool) ($definition['creatable'] ?? true),
                        'update' => (bool) ($definition['editable'] ?? true),
                        'delete' => (bool) ($definition['deletable'] ?? true),
                        'bulk' => (bool) ($definition['bulkable'] ?? true),
                    ],
                ],
            ]
        ), 'Resource list retrieved successfully');
    }

    protected function buildUnavailableResourcePayload(
        Request $request,
        string $resource,
        string $label,
        string $reason
    ): array {
        $perPage = $this->resolvePerPageFromSettings($request, 5000);
        $page = max((int) $request->input('page', 1), 1);

        $paginator = new LengthAwarePaginator(
            collect(),
            0,
            $perPage,
            $page,
            [
                'path' => url()->current(),
                'query' => $request->query(),
            ]
        );

        return $this->buildPaginatedPayload($paginator, [], [
            'filters' => [
                'fields' => [],
            ],
            'resource' => [
                'key' => $resource,
                'label' => $label,
                'available' => false,
                'capabilities' => [
                    'create' => false,
                    'update' => false,
                    'delete' => false,
                    'bulk' => false,
                ],
            ],
            'unavailable_reason' => $reason,
        ]);
    }

    /**
     * @subgroup Admin Hub Resources
     */
    public function showResource(Request $request, string $resource, int $id): JsonResponse
    {
        $definition = $this->resolveResourceDefinition($resource);

        if (! $definition) {
            return $this->apiNotFoundResponse('Resource module not found');
        }

        $featureCheck = $this->ensureResourceFeatureEnabled($request, $definition);
        if ($featureCheck instanceof JsonResponse) {
            return $featureCheck;
        }

        /** @var class-string<Model> $modelClass */
        $modelClass = $definition['model'];

        $query = $modelClass::query();
        if (! empty($definition['with']) && is_array($definition['with'])) {
            $query->with($definition['with']);
        }

        $model = $query->find($id);

        if (! $model) {
            return $this->apiNotFoundResponse('Resource not found');
        }

        return $this->apiSuccessResponse(
            $this->transformResourceRow($resource, $model, $definition, true),
            'Resource detail retrieved successfully'
        );
    }

    /**
     * @subgroup Admin Hub Resources
     */
    public function storeResource(Request $request, string $resource): JsonResponse
    {
        $definition = $this->resolveResourceDefinition($resource);

        if (! $definition) {
            return $this->apiNotFoundResponse('Resource module not found');
        }

        $featureCheck = $this->ensureResourceFeatureEnabled($request, $definition);
        if ($featureCheck instanceof JsonResponse) {
            return $featureCheck;
        }

        if (! ($definition['creatable'] ?? true)) {
            return $this->apiErrorResponse('This resource is read-only for create action', 405);
        }

        $rules = $this->buildResourceValidationRules($definition, false);
        $validated = $request->validate($rules);
        $payload = $this->sanitizeResourcePayload($validated, $definition, false);
        $persistableFields = $this->resolvePersistableFields($definition);
        $hasSlugField = in_array('slug', $persistableFields, true);

        $slugSourceField = (string) ($definition['slug_from'] ?? '');
        if ($slugSourceField === '') {
            foreach (['name', 'title'] as $candidate) {
                if (array_key_exists($candidate, $payload) && ! empty($payload[$candidate])) {
                    $slugSourceField = $candidate;

                    break;
                }
            }
        }

        if (
            $hasSlugField
            &&
            trim((string) ($payload['slug'] ?? '')) === ''
            && $slugSourceField !== ''
            && ! empty($payload[$slugSourceField])
        ) {
            $generatedSlug = Str::slug((string) $payload[$slugSourceField]);

            if ($generatedSlug !== '') {
                $payload['slug'] = $generatedSlug;
            }
        }

        if ($hasSlugField && trim((string) ($payload['slug'] ?? '')) !== '') {
            $payload['slug'] = $this->makeUniqueResourceSlug($definition, (string) $payload['slug']);
        }

        if (
            ! empty($definition['status_field'])
            && in_array((string) $definition['status_field'], $persistableFields, true)
            && ! isset($payload[$definition['status_field']])
        ) {
            $payload[$definition['status_field']] = $definition['default_status'] ?? (($definition['statuses'][0] ?? null));
        }

        $payload = $this->applyProductPriceAudit($resource, $payload);

        /** @var class-string<Model> $modelClass */
        $modelClass = $definition['model'];
        $model = $modelClass::query()->create($payload);

        return $this->apiSuccessResponse(
            $this->transformResourceRow($resource, $model->fresh(), $definition, true),
            'Resource created successfully',
            201
        );
    }

    /**
     * @subgroup Admin Hub Resources
     */
    public function updateResource(Request $request, string $resource, int $id): JsonResponse
    {
        $definition = $this->resolveResourceDefinition($resource);

        if (! $definition) {
            return $this->apiNotFoundResponse('Resource module not found');
        }

        $featureCheck = $this->ensureResourceFeatureEnabled($request, $definition);
        if ($featureCheck instanceof JsonResponse) {
            return $featureCheck;
        }

        if (! ($definition['editable'] ?? true)) {
            return $this->apiErrorResponse('This resource is read-only for update action', 405);
        }

        /** @var class-string<Model> $modelClass */
        $modelClass = $definition['model'];
        $model = $modelClass::query()->find($id);

        if (! $model) {
            return $this->apiNotFoundResponse('Resource not found');
        }

        $rules = $this->buildResourceValidationRules($definition, true, $id);
        $validated = $request->validate($rules);
        $payload = $this->sanitizeResourcePayload($validated, $definition, true);
        $persistableFields = $this->resolvePersistableFields($definition);
        $hasSlugField = in_array('slug', $persistableFields, true);
        $slugSourceField = (string) ($definition['slug_from'] ?? '');
        if ($slugSourceField === '') {
            foreach (['name', 'title'] as $candidate) {
                if (array_key_exists($candidate, $payload) && ! empty($payload[$candidate])) {
                    $slugSourceField = $candidate;

                    break;
                }
            }
        }

        if ($hasSlugField) {
            $incomingSlugProvided = array_key_exists('slug', $payload);
            $incomingSlug = trim((string) ($payload['slug'] ?? ''));

            if (
                ! $incomingSlugProvided
                && $slugSourceField !== ''
                && array_key_exists($slugSourceField, $payload)
                && ! empty($payload[$slugSourceField])
            ) {
                $generatedSlug = Str::slug((string) $payload[$slugSourceField]);

                if ($generatedSlug !== '') {
                    $payload['slug'] = $generatedSlug;
                }
            }

            if ($incomingSlugProvided && $incomingSlug === '' && $slugSourceField !== '') {
                $sourceRaw = array_key_exists($slugSourceField, $payload)
                    ? (string) ($payload[$slugSourceField] ?? '')
                    : (string) ($model->{$slugSourceField} ?? '');

                $generatedSlug = Str::slug($sourceRaw);

                if ($generatedSlug !== '') {
                    $payload['slug'] = $generatedSlug;
                }
            }

            if (array_key_exists('slug', $payload) && trim((string) ($payload['slug'] ?? '')) === '') {
                unset($payload['slug']);
            }

            if (array_key_exists('slug', $payload) && trim((string) ($payload['slug'] ?? '')) !== '') {
                $payload['slug'] = $this->makeUniqueResourceSlug($definition, (string) $payload['slug'], $id);
            }
        }

        $payload = $this->applyProductPriceAudit($resource, $payload, $model);

        $model->fill($payload)->save();

        return $this->apiSuccessResponse(
            $this->transformResourceRow($resource, $model->fresh(), $definition, true),
            'Resource updated successfully'
        );
    }

    /**
     * @subgroup Admin Hub Resources
     */
    public function destroyResource(Request $request, string $resource, int $id): JsonResponse
    {
        $definition = $this->resolveResourceDefinition($resource);

        if (! $definition) {
            return $this->apiNotFoundResponse('Resource module not found');
        }

        $featureCheck = $this->ensureResourceFeatureEnabled($request, $definition);
        if ($featureCheck instanceof JsonResponse) {
            return $featureCheck;
        }

        if (! ($definition['deletable'] ?? true)) {
            return $this->apiErrorResponse('This resource cannot be deleted from admin hub', 405);
        }

        /** @var class-string<Model> $modelClass */
        $modelClass = $definition['model'];
        $model = $modelClass::query()->find($id);

        if (! $model) {
            return $this->apiNotFoundResponse('Resource not found');
        }

        $model->delete();

        return $this->apiSuccessResponse(null, 'Resource deleted successfully');
    }

    /**
     * @subgroup Admin Hub Resources
     */
    public function bulkResource(Request $request, string $resource): JsonResponse
    {
        $definition = $this->resolveResourceDefinition($resource);

        if (! $definition) {
            return $this->apiNotFoundResponse('Resource module not found');
        }

        $featureCheck = $this->ensureResourceFeatureEnabled($request, $definition);
        if ($featureCheck instanceof JsonResponse) {
            return $featureCheck;
        }

        if (! ($definition['bulkable'] ?? true)) {
            return $this->apiErrorResponse('Bulk action is not supported for this resource', 405);
        }

        $allowedActions = ['delete'];
        if (! empty($definition['status_field']) && ! empty($definition['statuses'])) {
            $allowedActions[] = 'set_status';
        }

        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct'],
            'action' => ['required', 'in:' . implode(',', $allowedActions)],
            'status' => ['nullable', 'string'],
        ]);

        /** @var class-string<Model> $modelClass */
        $modelClass = $definition['model'];
        $ids = collect($validated['ids'])->map(fn ($id): int => (int) $id)->unique()->values();
        $models = $modelClass::query()->whereIn('id', $ids)->get();

        if ($models->isEmpty()) {
            return $this->apiNotFoundResponse('No resource found for selected ids');
        }

        $action = (string) $validated['action'];
        $affected = 0;

        if ($action === 'delete') {
            foreach ($models as $model) {
                $model->delete();
                $affected++;
            }

            return $this->apiSuccessResponse(['affected' => $affected], 'Bulk delete completed');
        }

        if ($action === 'set_status') {
            $statusField = (string) ($definition['status_field'] ?? '');
            $status = trim((string) ($validated['status'] ?? ''));

            if ($status === '' || ! in_array($status, (array) ($definition['statuses'] ?? []), true)) {
                return $this->apiValidationErrorResponse([
                    'status' => ['status is required and must be a valid status'],
                ]);
            }

            foreach ($models as $model) {
                $model->{$statusField} = $status;
                $model->save();
                $affected++;
            }

            return $this->apiSuccessResponse(['affected' => $affected], 'Bulk status update completed');
        }

        return $this->apiErrorResponse('Unsupported bulk action');
    }

    /**
     * @subgroup Admin Hub Settings
     */
    public function settings(): JsonResponse
    {
        return $this->apiSuccessResponse($this->resolveSettings(), 'Admin hub settings retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Settings
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page_title' => ['required', 'string', 'max:255'],
            'meta_title' => ['nullable', 'string', 'max:255'],
            'meta_description' => ['nullable', 'string', 'max:1000'],
            'default_per_page' => ['required', 'integer', 'min:1', 'max:500'],
            'available_per_page' => ['required', 'string', 'max:255'],
            'auto_search' => ['nullable', 'boolean'],
            'search_debounce_ms' => ['required', 'integer', 'min:100', 'max:5000'],
            'show_logs_widget' => ['nullable', 'boolean'],
        ]);

        $availablePerPage = $this->normalizePerPageOptions((string) $validated['available_per_page']);
        $defaultPerPage = (int) $validated['default_per_page'];

        $numericOptions = collect($availablePerPage)
            ->filter(fn ($item): bool => is_int($item))
            ->values()
            ->all();

        if (! in_array($defaultPerPage, $numericOptions, true)) {
            $availablePerPage[] = $defaultPerPage;
            $availablePerPage = collect($availablePerPage)->unique()->values()->all();
        }

        Setting::set('mer_admin_hub_page_title', (string) $validated['page_title']);
        Setting::set('mer_admin_hub_meta_title', (string) ($validated['meta_title'] ?? ''));
        Setting::set('mer_admin_hub_meta_description', (string) ($validated['meta_description'] ?? ''));
        Setting::set('mer_admin_hub_default_per_page', $defaultPerPage);
        Setting::set('mer_admin_hub_available_per_page', implode(',', $availablePerPage));
        Setting::set('mer_admin_hub_auto_search', (bool) ($validated['auto_search'] ?? false));
        Setting::set('mer_admin_hub_search_debounce_ms', (int) $validated['search_debounce_ms']);
        Setting::set('mer_admin_hub_show_logs_widget', (bool) ($validated['show_logs_widget'] ?? true));
        Setting::save();

        return $this->apiSuccessResponse($this->resolveSettings(), 'Admin hub settings updated successfully');
    }

    /**
     * @subgroup Admin Hub Features
     */
    public function features(Request $request): JsonResponse
    {
        $definitions = MerFeatureRegistry::definitions();
        $customerId = (int) $request->input('customer_id', 0);
        $customer = $customerId > 0 ? MerCustomer::query()->find($customerId) : null;
        $states = $customer instanceof MerCustomer
            ? $this->resolveFeatureStatesForCustomer($customer)
            : collect();

        $items = $definitions
            ->map(function (array $definition, string $key) use ($states): array {
                return [
                    ...$definition,
                    'is_enabled' => $states->has($key)
                        ? (bool) $states->get($key)
                        : (bool) ($definition['default_enabled'] ?? true),
                    'is_overridden' => $states->has($key),
                ];
            })
            ->values();

        return $this->apiSuccessResponse([
            'super_admin_email' => MerSuperAdmin::email(),
            'customer' => $customer ? [
                'id' => (int) $customer->getKey(),
                'email' => (string) $customer->email,
                'full_name' => (string) $customer->full_name,
                'exchange_id' => $customer->exchange_id !== null ? (int) $customer->exchange_id : null,
            ] : null,
            'items' => $items->all(),
            'stats' => [
                'total' => $items->count(),
                'enabled' => $items->where('is_enabled', true)->count(),
                'disabled' => $items->where('is_enabled', false)->count(),
                'overridden' => $items->where('is_overridden', true)->count(),
            ],
        ], 'Admin hub features retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Features
     */
    public function customerFeatures(int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        return $this->apiSuccessResponse($this->buildCustomerFeaturePayload($customer), 'Customer features retrieved successfully');
    }

    /**
     * @subgroup Admin Hub Features
     */
    public function updateCustomerFeatures(Request $request, int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $request->validate([
            'flags' => ['required', 'array', 'min:1'],
        ]);

        $normalizedFlags = $this->normalizeFeatureFlagPayload((array) $request->input('flags', []));
        if ($normalizedFlags->isEmpty()) {
            return $this->apiValidationErrorResponse([
                'flags' => ['At least one valid feature key is required'],
            ]);
        }

        $actorId = $this->resolveActorId($request);
        $this->upsertCustomerFeatureFlags($customer, $normalizedFlags, $actorId);

        return $this->apiSuccessResponse(
            $this->buildCustomerFeaturePayload($customer->fresh()),
            'Customer feature flags updated successfully'
        );
    }

    /**
     * @subgroup Admin Hub Features
     */
    public function bulkCustomerFeatures(Request $request): JsonResponse
    {
        $request->validate([
            'customer_ids' => ['required', 'array', 'min:1'],
            'customer_ids.*' => ['integer', 'distinct', 'exists:mer_customers,id'],
            'flags' => ['required', 'array', 'min:1'],
        ]);

        $normalizedFlags = $this->normalizeFeatureFlagPayload((array) $request->input('flags', []));
        if ($normalizedFlags->isEmpty()) {
            return $this->apiValidationErrorResponse([
                'flags' => ['At least one valid feature key is required'],
            ]);
        }

        $customerIds = collect((array) $request->input('customer_ids', []))
            ->map(fn (mixed $id): int => (int) $id)
            ->filter(fn (int $id): bool => $id > 0)
            ->unique()
            ->values();

        $customers = MerCustomer::query()
            ->whereIn('id', $customerIds->all())
            ->get();

        if ($customers->isEmpty()) {
            return $this->apiNotFoundResponse('No valid customer found');
        }

        $actorId = $this->resolveActorId($request);
        $affected = 0;

        foreach ($customers as $customer) {
            $this->upsertCustomerFeatureFlags($customer, $normalizedFlags, $actorId);
            $affected++;
        }

        return $this->apiSuccessResponse([
            'affected_customers' => $affected,
            'feature_keys' => $normalizedFlags->keys()->all(),
        ], 'Bulk customer feature flags updated successfully');
    }

    protected function safeTableCount(string $table, callable $resolver): int
    {
        if (! Schema::hasTable($table)) {
            return 0;
        }

        try {
            return (int) $resolver();
        } catch (Throwable) {
            return 0;
        }
    }

    protected function safeTableAmount(string $table, callable $resolver): float
    {
        if (! Schema::hasTable($table)) {
            return 0.0;
        }

        try {
            return (float) $resolver();
        } catch (Throwable) {
            return 0.0;
        }
    }

    protected function activityTypeFilterOptions(): array
    {
        return [
            'all',
            'order',
            'payment',
            'customer',
            'product',
            'category',
            'product_category',
            'catalog',
            'affiliate',
            'commerce',
        ];
    }

    protected function activitySourceKeys(): array
    {
        return ['order', 'payment', 'customer', 'product', 'category', 'product_category', 'affiliate'];
    }

    protected function resolveActivityFilters(Request $request, array $options = []): array
    {
        $defaultType = strtolower(trim((string) ($options['default_type'] ?? 'all')));
        $defaultLimit = max(1, (int) ($options['default_limit'] ?? 25));
        $maxLimit = max($defaultLimit, (int) ($options['max_limit'] ?? 500));

        $type = strtolower(trim((string) $request->input('type', $defaultType)));
        $sources = $this->normalizeActivitySources(
            $request->input('sources', $request->input('source', $type))
        );

        if ($sources === []) {
            $sources = $this->normalizeActivitySources($type);
        }

        if ($sources === []) {
            $sources = $this->activitySourceKeys();
        }

        $dateFilter = $this->resolveActivityDateInput($request, ['date']);
        $fromDate = $this->resolveActivityDateInput($request, ['from_date', 'start_date', 'date_from', 'from']);
        $toDate = $this->resolveActivityDateInput($request, ['to_date', 'end_date', 'date_to', 'to']);

        $fromAt = $fromDate?->startOfDay() ?? $dateFilter?->copy()->startOfDay();
        $toAt = $toDate?->endOfDay() ?? $dateFilter?->copy()->endOfDay();

        if ($fromAt && $toAt && $fromAt->greaterThan($toAt)) {
            [$fromAt, $toAt] = [$toAt, $fromAt];
        }

        $requestedLimit = (int) $request->input('limit', $request->input('per_page', $defaultLimit));
        if ($requestedLimit <= 0) {
            $requestedLimit = $defaultLimit;
        }

        return [
            'type' => $type,
            'sources' => $sources,
            'status' => $this->normalizeActivityStatus((string) $request->input('status', '')),
            'search' => trim((string) $request->input('search', $request->input('keyword', $request->input('q', '')))),
            'from_at' => $fromAt,
            'to_at' => $toAt,
            'limit' => max(1, min($maxLimit, $requestedLimit)),
            'page' => max(1, (int) $request->input('page', 1)),
        ];
    }

    protected function resolveActivityDateInput(Request $request, array $keys): ?Carbon
    {
        foreach ($keys as $key) {
            $raw = trim((string) $request->input($key, ''));
            if ($raw === '') {
                continue;
            }

            try {
                return Carbon::parse($raw);
            } catch (Throwable) {
                continue;
            }
        }

        return null;
    }

    protected function normalizeActivitySources(mixed $value): array
    {
        $rawValues = is_array($value) ? $value : explode(',', (string) $value);
        $allowed = $this->activitySourceKeys();
        $resolved = collect();

        foreach ($rawValues as $rawItem) {
            $item = strtolower(trim((string) $rawItem));
            $item = str_replace(['-', ' '], '_', $item);

            if ($item === '') {
                continue;
            }

            $aliases = match ($item) {
                'all', '*', 'audit', 'logs' => $allowed,
                'commerce' => ['order', 'payment'],
                'catalog' => ['product', 'category', 'product_category'],
                'orders' => ['order'],
                'payments' => ['payment'],
                'customers' => ['customer'],
                'products' => ['product'],
                'categories' => ['category'],
                'product_categories', 'product_category_logs', 'product_category_activity' => ['product_category'],
                'affiliates' => ['affiliate'],
                default => in_array($item, $allowed, true) ? [$item] : [],
            };

            foreach ($aliases as $alias) {
                $resolved->push($alias);
            }
        }

        return $resolved
            ->filter(fn ($item): bool => in_array((string) $item, $allowed, true))
            ->unique()
            ->values()
            ->all();
    }

    protected function collectAdminHubActivities(array $filters, int $limitPerSource = 120): Collection
    {
        $sources = (array) ($filters['sources'] ?? $this->activitySourceKeys());
        $limitPerSource = max(10, min(2000, $limitPerSource));
        $activities = collect();

        if (in_array('order', $sources, true) && Schema::hasTable('mer_order_logs')) {
            try {
                $activities = $activities->merge(
                    MerOrderLog::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'order_id', 'action', 'status', 'message', 'created_at'])
                        ->map(fn (MerOrderLog $log): array => $this->makeActivityItem(
                            id: 'order-log-' . $log->id,
                            source: 'order',
                            entity: 'order_log',
                            action: (string) ($log->action ?? ''),
                            status: (string) ($log->status ?? ''),
                            message: (string) ($log->message ?? ''),
                            reference: $log->order_id ? ('#' . $log->order_id) : '-',
                            occurredAt: $log->created_at,
                            context: [
                                'order_id' => $log->order_id ? (int) $log->order_id : null,
                                'log_id' => (int) $log->id,
                            ]
                        ))
                );
            } catch (Throwable) {
            }
        }

        if (in_array('payment', $sources, true) && Schema::hasTable('mer_payment_logs')) {
            try {
                $activities = $activities->merge(
                    MerPaymentLog::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'transaction_id', 'action', 'status', 'message', 'created_at'])
                        ->map(fn (MerPaymentLog $log): array => $this->makeActivityItem(
                            id: 'payment-log-' . $log->id,
                            source: 'payment',
                            entity: 'payment_log',
                            action: (string) ($log->action ?? ''),
                            status: (string) ($log->status ?? ''),
                            message: (string) ($log->message ?? ''),
                            reference: $log->transaction_id ? ('#' . $log->transaction_id) : '-',
                            occurredAt: $log->created_at,
                            context: [
                                'transaction_id' => $log->transaction_id ? (int) $log->transaction_id : null,
                                'log_id' => (int) $log->id,
                            ]
                        ))
                );
            } catch (Throwable) {
            }
        }

        if (in_array('customer', $sources, true) && Schema::hasTable('mer_customer_activity_logs')) {
            try {
                $activities = $activities->merge(
                    MerCustomerActivityLog::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'customer_id', 'action', 'description', 'created_at'])
                        ->map(function (MerCustomerActivityLog $log): array {
                            $action = (string) ($log->action ?? '');
                            $status = $this->inferStatusFromAction($action, 'info');

                            return $this->makeActivityItem(
                                id: 'customer-log-' . $log->id,
                                source: 'customer',
                                entity: 'customer_activity',
                                action: $action,
                                status: $status,
                                message: (string) ($log->description ?? ''),
                                reference: $log->customer_id ? ('#' . $log->customer_id) : '-',
                                occurredAt: $log->created_at,
                                context: [
                                    'customer_id' => $log->customer_id ? (int) $log->customer_id : null,
                                    'log_id' => (int) $log->id,
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        if (in_array('product', $sources, true) && Schema::hasTable('mer_product_activity_logs')) {
            try {
                $activities = $activities->merge(
                    MerProductActivityLog::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'product_id', 'action', 'description', 'created_at'])
                        ->map(function (MerProductActivityLog $log): array {
                            $action = (string) ($log->action ?? '');

                            return $this->makeActivityItem(
                                id: 'product-log-' . $log->id,
                                source: 'product',
                                entity: 'product_activity',
                                action: $action,
                                status: $this->inferStatusFromAction($action, 'info'),
                                message: (string) ($log->description ?? ''),
                                reference: $log->product_id ? ('#' . $log->product_id) : '-',
                                occurredAt: $log->created_at,
                                context: [
                                    'product_id' => $log->product_id ? (int) $log->product_id : null,
                                    'log_id' => (int) $log->id,
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        if (in_array('category', $sources, true) && Schema::hasTable('mer_category_activity_logs')) {
            try {
                $activities = $activities->merge(
                    MerCategoryActivityLog::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'category_id', 'action', 'description', 'created_at'])
                        ->map(function (MerCategoryActivityLog $log): array {
                            $action = (string) ($log->action ?? '');

                            return $this->makeActivityItem(
                                id: 'category-log-' . $log->id,
                                source: 'category',
                                entity: 'category_activity',
                                action: $action,
                                status: $this->inferStatusFromAction($action, 'info'),
                                message: (string) ($log->description ?? ''),
                                reference: $log->category_id ? ('#' . $log->category_id) : '-',
                                occurredAt: $log->created_at,
                                context: [
                                    'category_id' => $log->category_id ? (int) $log->category_id : null,
                                    'log_id' => (int) $log->id,
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        if (in_array('product_category', $sources, true) && Schema::hasTable('mer_product_category_activity_logs')) {
            try {
                $activities = $activities->merge(
                    MerProductCategoryActivityLog::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'category_id', 'action', 'description', 'created_at'])
                        ->map(function (MerProductCategoryActivityLog $log): array {
                            $action = (string) ($log->action ?? '');

                            return $this->makeActivityItem(
                                id: 'product-category-log-' . $log->id,
                                source: 'product_category',
                                entity: 'product_category_activity',
                                action: $action,
                                status: $this->inferStatusFromAction($action, 'info'),
                                message: (string) ($log->description ?? ''),
                                reference: $log->category_id ? ('#' . $log->category_id) : '-',
                                occurredAt: $log->created_at,
                                context: [
                                    'category_id' => $log->category_id ? (int) $log->category_id : null,
                                    'log_id' => (int) $log->id,
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        if (in_array('affiliate', $sources, true) && Schema::hasTable('mer_affiliate_commissions')) {
            try {
                $activities = $activities->merge(
                    MerAffiliateCommission::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get([
                            'id',
                            'order_id',
                            'buyer_id',
                            'beneficiary_id',
                            'commission_amount',
                            'status',
                            'approved_at',
                            'canceled_at',
                            'created_at',
                        ])
                        ->map(function (MerAffiliateCommission $commission): array {
                            $status = $this->normalizeActivityStatus((string) ($commission->status ?? 'pending'));
                            $action = 'commission_' . ($status !== '' ? $status : 'updated');
                            $occurredAt = $commission->canceled_at ?? $commission->approved_at ?? $commission->created_at;
                            $amount = (float) ($commission->commission_amount ?? 0);
                            $beneficiaryId = (int) ($commission->beneficiary_id ?? 0);

                            return $this->makeActivityItem(
                                id: 'affiliate-commission-' . $commission->id,
                                source: 'affiliate',
                                entity: 'commission',
                                action: $action,
                                status: $status,
                                message: 'Commission ' . ($status !== '' ? $status : 'updated') . ': ' . $amount . ' for beneficiary #' . $beneficiaryId,
                                reference: $commission->order_id ? ('#' . $commission->order_id) : ('#commission-' . $commission->id),
                                occurredAt: $occurredAt,
                                context: [
                                    'commission_id' => (int) $commission->id,
                                    'order_id' => $commission->order_id ? (int) $commission->order_id : null,
                                    'buyer_id' => $commission->buyer_id ? (int) $commission->buyer_id : null,
                                    'beneficiary_id' => $beneficiaryId > 0 ? $beneficiaryId : null,
                                    'amount' => $amount,
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        if (in_array('affiliate', $sources, true) && Schema::hasTable('mer_affiliate_payouts')) {
            try {
                $activities = $activities->merge(
                    MerAffiliatePayout::query()
                        ->latest('created_at')
                        ->limit($limitPerSource)
                        ->get([
                            'id',
                            'customer_id',
                            'amount',
                            'status',
                            'payment_method',
                            'reviewed_at',
                            'paid_at',
                            'created_at',
                        ])
                        ->map(function (MerAffiliatePayout $payout): array {
                            $status = $this->normalizeActivityStatus((string) ($payout->status ?? 'pending'));
                            $action = 'payout_' . ($status !== '' ? $status : 'updated');
                            $occurredAt = $payout->paid_at ?? $payout->reviewed_at ?? $payout->created_at;
                            $amount = (float) ($payout->amount ?? 0);

                            return $this->makeActivityItem(
                                id: 'affiliate-payout-' . $payout->id,
                                source: 'affiliate',
                                entity: 'payout',
                                action: $action,
                                status: $status,
                                message: 'Payout ' . ($status !== '' ? $status : 'updated') . ': ' . $amount . ' for customer #' . (int) ($payout->customer_id ?? 0),
                                reference: '#payout-' . $payout->id,
                                occurredAt: $occurredAt,
                                context: [
                                    'payout_id' => (int) $payout->id,
                                    'customer_id' => $payout->customer_id ? (int) $payout->customer_id : null,
                                    'amount' => $amount,
                                    'payment_method' => (string) ($payout->payment_method ?? ''),
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        if (in_array('affiliate', $sources, true) && Schema::hasTable('mer_affiliate_links')) {
            try {
                $activities = $activities->merge(
                    MerAffiliateLink::query()
                        ->latest('updated_at')
                        ->limit($limitPerSource)
                        ->get(['id', 'customer_id', 'name', 'short_code', 'is_active', 'updated_at', 'created_at'])
                        ->map(function (MerAffiliateLink $link): array {
                            $isActive = (bool) $link->is_active;
                            $action = $isActive ? 'link_active' : 'link_inactive';
                            $status = $isActive ? 'active' : 'inactive';
                            $name = trim((string) ($link->name ?? ''));

                            return $this->makeActivityItem(
                                id: 'affiliate-link-' . $link->id,
                                source: 'affiliate',
                                entity: 'link',
                                action: $action,
                                status: $status,
                                message: 'Affiliate link ' . ($name !== '' ? $name : ('#' . $link->id)) . ' updated',
                                reference: $link->short_code ? ('#' . $link->short_code) : ('#link-' . $link->id),
                                occurredAt: $link->updated_at ?? $link->created_at,
                                context: [
                                    'link_id' => (int) $link->id,
                                    'customer_id' => $link->customer_id ? (int) $link->customer_id : null,
                                    'short_code' => (string) ($link->short_code ?? ''),
                                ]
                            );
                        })
                );
            } catch (Throwable) {
            }
        }

        return $this->applyActivityFilters($activities, $filters);
    }

    protected function applyActivityFilters(Collection $items, array $filters): Collection
    {
        $status = $this->normalizeActivityStatus((string) ($filters['status'] ?? ''));
        $search = Str::lower(trim((string) ($filters['search'] ?? '')));
        $fromTimestamp = $filters['from_at'] instanceof Carbon ? $filters['from_at']->getTimestamp() : null;
        $toTimestamp = $filters['to_at'] instanceof Carbon ? $filters['to_at']->getTimestamp() : null;

        return $items
            ->filter(function (array $item) use ($status, $search, $fromTimestamp, $toTimestamp): bool {
                $itemStatus = $this->normalizeActivityStatus((string) ($item['status'] ?? ''));
                $itemTimestamp = (int) ($item['_ts'] ?? 0);

                if ($status !== '' && $itemStatus !== $status) {
                    return false;
                }

                if ($fromTimestamp !== null && ($itemTimestamp <= 0 || $itemTimestamp < $fromTimestamp)) {
                    return false;
                }

                if ($toTimestamp !== null && ($itemTimestamp <= 0 || $itemTimestamp > $toTimestamp)) {
                    return false;
                }

                if ($search === '') {
                    return true;
                }

                $context = '';
                if (isset($item['context'])) {
                    $encoded = json_encode($item['context'], JSON_UNESCAPED_UNICODE);
                    if (is_string($encoded)) {
                        $context = $encoded;
                    }
                }

                $haystack = Str::lower(implode(' ', [
                    (string) ($item['source'] ?? ''),
                    (string) ($item['entity'] ?? ''),
                    (string) ($item['action'] ?? ''),
                    (string) ($item['status'] ?? ''),
                    (string) ($item['message'] ?? ''),
                    (string) ($item['reference'] ?? ''),
                    $context,
                ]));

                return Str::contains($haystack, $search);
            })
            ->sortByDesc(fn (array $item): int => (int) ($item['_ts'] ?? 0))
            ->values()
            ->map(function (array $item): array {
                unset($item['_ts']);

                return $item;
            })
            ->values();
    }

    protected function buildActivitySummary(Collection $activities): array
    {
        $ordered = $activities
            ->sortByDesc(fn (array $item): int => (int) strtotime((string) ($item['created_at'] ?? '')))
            ->values();

        $latest = $ordered->first();

        return [
            'total' => $ordered->count(),
            'by_source' => $ordered
                ->groupBy(fn (array $item): string => (string) ($item['source'] ?? 'unknown'))
                ->map(fn (Collection $group): int => $group->count())
                ->all(),
            'by_status' => $ordered
                ->groupBy(fn (array $item): string => (string) ($item['status'] ?? 'unknown'))
                ->map(fn (Collection $group): int => $group->count())
                ->all(),
            'latest_at' => is_array($latest) ? ($latest['created_at'] ?? null) : null,
        ];
    }

    protected function resolveActivityStatuses(Collection $activities): array
    {
        $statuses = $activities
            ->map(fn (array $item): string => $this->normalizeActivityStatus((string) ($item['status'] ?? '')))
            ->filter(fn (string $status): bool => $status !== '')
            ->unique()
            ->values()
            ->all();

        if ($statuses !== []) {
            return $statuses;
        }

        return [
            'success',
            'warning',
            'error',
            'info',
            'pending',
            'processing',
            'paid',
            'completed',
            'approved',
            'rejected',
            'canceled',
            'inactive',
            'active',
        ];
    }

    protected function normalizeActivityStatus(mixed $status): string
    {
        $normalized = strtolower(trim((string) $status));

        return match ($normalized) {
            'cancelled' => 'canceled',
            'complete' => 'completed',
            'approve' => 'approved',
            'fail' => 'failed',
            default => $normalized,
        };
    }

    protected function inferStatusFromAction(string $action, string $fallback = 'info'): string
    {
        $normalized = strtolower(trim($action));

        if ($normalized === '') {
            return $fallback;
        }

        if (Str::contains($normalized, ['fail', 'error', 'reject', 'deny', 'block'])) {
            return 'failed';
        }

        if (Str::contains($normalized, ['cancel'])) {
            return 'canceled';
        }

        if (Str::contains($normalized, ['delete', 'remove', 'archive'])) {
            return 'warning';
        }

        if (Str::contains($normalized, ['pending', 'queue', 'process'])) {
            return 'pending';
        }

        if (Str::contains($normalized, [
            'create',
            'update',
            'approve',
            'login',
            'register',
            'paid',
            'complete',
            'publish',
            'active',
        ])) {
            return 'success';
        }

        return $fallback;
    }

    protected function makeActivityItem(
        string $id,
        string $source,
        string $entity,
        string $action,
        string $status,
        string $message,
        string $reference,
        mixed $occurredAt,
        array $context = []
    ): array {
        $normalizedStatus = $this->normalizeActivityStatus($status);
        if ($normalizedStatus === '') {
            $normalizedStatus = 'info';
        }

        $timestamp = $this->resolveActivityTimestamp($occurredAt);

        return [
            'id' => $id,
            'source' => $source,
            'entity' => $entity,
            'status' => $normalizedStatus,
            'action' => $action !== '' ? $action : 'updated',
            'message' => $message !== '' ? $message : '-',
            'reference' => $reference !== '' ? $reference : '-',
            'created_at' => $this->resolveActivityCreatedAt($occurredAt, $timestamp),
            'context' => $context,
            '_ts' => $timestamp,
        ];
    }

    protected function resolveActivityTimestamp(mixed $value): int
    {
        if ($value instanceof \DateTimeInterface) {
            return (int) $value->getTimestamp();
        }

        $rawValue = trim((string) $value);
        if ($rawValue === '') {
            return 0;
        }

        $timestamp = strtotime($rawValue);

        return $timestamp !== false ? (int) $timestamp : 0;
    }

    protected function resolveActivityCreatedAt(mixed $value, ?int $timestamp = null): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return Carbon::parse($value)->toIso8601String();
        }

        $resolvedTimestamp = $timestamp ?? $this->resolveActivityTimestamp($value);
        if ($resolvedTimestamp <= 0) {
            return null;
        }

        return Carbon::createFromTimestamp($resolvedTimestamp)->toIso8601String();
    }

    protected function resolveSettings(): array
    {
        $defaultPerPage = (int) Setting::get('mer_admin_hub_default_per_page', 10);
        $availablePerPage = $this->normalizePerPageOptions(
            Setting::get('mer_admin_hub_available_per_page', '5,10,20,30,50,all')
        );

        $numericOptions = collect($availablePerPage)->filter(fn ($item): bool => is_int($item))->all();

        if (! in_array($defaultPerPage, $numericOptions, true)) {
            $availablePerPage[] = $defaultPerPage;
            $availablePerPage = collect($availablePerPage)->unique()->values()->all();
        }

        return [
            'page_title' => (string) Setting::get('mer_admin_hub_page_title', 'MER Access & Security Hub'),
            'meta_title' => (string) Setting::get('mer_admin_hub_meta_title', 'MER Access & Security Hub'),
            'meta_description' => (string) Setting::get(
                'mer_admin_hub_meta_description',
                'Manage users, customers, roles, permissions, reports, and logs from one API-first admin workspace.'
            ),
            'default_per_page' => $defaultPerPage,
            'available_per_page' => $availablePerPage,
            'auto_search' => $this->parseBooleanSetting(Setting::get('mer_admin_hub_auto_search', true), true),
            'search_debounce_ms' => (int) Setting::get('mer_admin_hub_search_debounce_ms', 450),
            'show_logs_widget' => $this->parseBooleanSetting(Setting::get('mer_admin_hub_show_logs_widget', true), true),
            'super_admin_email' => MerSuperAdmin::email(),
        ];
    }

    protected function resolveFeatureStatesForCustomer(MerCustomer $customer): Collection
    {
        return MerCustomerFeatureFlag::query()
            ->where('customer_id', $customer->getKey())
            ->pluck('is_enabled', 'feature_key')
            ->map(fn (mixed $enabled): bool => (bool) $enabled);
    }

    protected function normalizeFeatureFlagPayload(array $payload): Collection
    {
        return collect($payload)
            ->mapWithKeys(function (mixed $value, mixed $key): array {
                $featureKey = MerFeatureRegistry::normalizeKey((string) $key);
                if ($featureKey === '' || ! MerFeatureRegistry::isKnown($featureKey)) {
                    return [];
                }

                $isEnabled = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if ($isEnabled === null) {
                    return [];
                }

                return [$featureKey => $isEnabled];
            });
    }

    protected function upsertCustomerFeatureFlags(MerCustomer $customer, Collection $flags, int $actorId): void
    {
        $timestamp = now();

        $rows = $flags
            ->map(fn (bool $isEnabled, string $featureKey): array => [
                'customer_id' => (int) $customer->getKey(),
                'feature_key' => $featureKey,
                'is_enabled' => $isEnabled,
                'created_by' => $actorId,
                'updated_by' => $actorId,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ])
            ->values()
            ->all();

        MerCustomerFeatureFlag::query()->upsert(
            $rows,
            ['customer_id', 'feature_key'],
            ['is_enabled', 'updated_by', 'updated_at']
        );
    }

    protected function buildCustomerFeaturePayload(MerCustomer $customer): array
    {
        $definitions = MerFeatureRegistry::definitions();
        $states = $this->resolveFeatureStatesForCustomer($customer);

        $features = $definitions
            ->map(function (array $definition, string $key) use ($states): array {
                return [
                    ...$definition,
                    'is_enabled' => $states->has($key)
                        ? (bool) $states->get($key)
                        : (bool) ($definition['default_enabled'] ?? true),
                    'is_overridden' => $states->has($key),
                ];
            })
            ->values()
            ->all();

        return [
            'super_admin_email' => MerSuperAdmin::email(),
            'customer' => [
                'id' => (int) $customer->getKey(),
                'email' => (string) $customer->email,
                'full_name' => (string) $customer->full_name,
                'exchange_id' => $customer->exchange_id !== null ? (int) $customer->exchange_id : null,
                'status' => (string) $customer->status,
            ],
            'features' => $features,
        ];
    }

    protected function ensureResourceFeatureEnabled(Request $request, array $definition): ?JsonResponse
    {
        $featureKey = MerFeatureRegistry::normalizeKey((string) ($definition['feature_key'] ?? ''));

        if ($featureKey === '') {
            $group = strtolower(trim((string) ($definition['group'] ?? '')));
            $featureKey = match ($group) {
                'crm' => 'mer.customers',
                'catalog' => 'mer.catalog',
                'orders' => 'mer.orders',
                'payments' => 'mer.payments',
                'content' => 'mer.content',
                'affiliate' => 'mer.affiliate',
                'real estate' => 'mer.real_estate',
                default => 'mer.admin_hub',
            };
        }

        if ($featureKey === '') {
            return null;
        }

        $admin = $this->resolveAuthenticatedAdmin($request);
        if (! $admin) {
            return $this->apiErrorResponse('Unauthenticated', 401);
        }

        if (MerSuperAdmin::isCustomer($admin)) {
            return null;
        }

        $state = $this->resolveFeatureStatesForCustomer($admin);
        $enabled = $state->has($featureKey)
            ? (bool) $state->get($featureKey)
            : MerFeatureRegistry::defaultEnabled($featureKey);

        if ($enabled) {
            return null;
        }

        return $this->apiErrorResponse(
            'Resource feature is disabled for this tenant: ' . $featureKey,
            403,
            null,
            ['error_code' => 'MER_FEATURE_DISABLED']
        );
    }

    protected function buildPaginatedPayload(LengthAwarePaginator $paginator, array $items, array $extra = []): array
    {
        $page = (int) $paginator->currentPage();
        $perPage = (int) $paginator->perPage();
        $total = (int) $paginator->total();
        $lastPage = (int) $paginator->lastPage();

        return array_merge([
            'items' => $items,
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'last_page' => $lastPage,
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => $lastPage,
            ],
        ], $extra);
    }

    protected function resolvePerPageFromSettings(Request $request, int $max = 5000): int
    {
        $settings = $this->resolveSettings();
        $default = (int) ($settings['default_per_page'] ?? 10);

        return $this->resolvePerPage($request, $default, $max);
    }

    protected function normalizePerPageOptions(mixed $rawValue): array
    {
        if (is_array($rawValue)) {
            $rawOptions = $rawValue;
        } else {
            $rawOptions = explode(',', (string) $rawValue);
        }

        $options = collect($rawOptions)
            ->map(function ($item): string|int|null {
                $value = strtolower(trim((string) $item));

                if ($value === '') {
                    return null;
                }

                if ($value === 'all') {
                    return 'all';
                }

                $numeric = (int) $value;
                if ($numeric <= 0) {
                    return null;
                }

                return $numeric;
            })
            ->filter(fn ($value): bool => $value !== null)
            ->unique()
            ->values()
            ->all();

        if ($options === []) {
            return [5, 10, 20, 30, 50, 'all'];
        }

        return $options;
    }

    protected function parseBooleanSetting(mixed $value, bool $default): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_numeric($value)) {
            return (int) $value === 1;
        }

        if (is_string($value)) {
            $normalized = strtolower(trim($value));

            if (in_array($normalized, ['1', 'true', 'yes', 'on'], true)) {
                return true;
            }

            if (in_array($normalized, ['0', 'false', 'no', 'off'], true)) {
                return false;
            }
        }

        return $default;
    }

    protected function protectedPluginAliases(): array
    {
        return ['ecommerce', 'mer'];
    }

    protected function normalizePluginDependencyAliases(array $pluginInfo): array
    {
        $required = array_merge(
            (array) ($pluginInfo['required_plugins'] ?? []),
            (array) ($pluginInfo['require'] ?? [])
        );

        return collect($required)
            ->map(fn ($item): string => strtolower(trim(Str::afterLast((string) $item, '/'))))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    protected function buildPluginDependentsMap(PluginService $pluginService, array $installedAliases, array $activeAliases): array
    {
        $map = [];

        foreach ($installedAliases as $alias) {
            $map[$alias] = [];
        }

        foreach ($installedAliases as $alias) {
            $pluginInfo = $pluginService->getPluginInfo($alias);
            $dependencies = $this->normalizePluginDependencyAliases($pluginInfo);
            $pluginName = (string) ($pluginInfo['name'] ?? Str::headline($alias));
            $isActive = in_array($alias, $activeAliases, true);

            foreach ($dependencies as $dependencyAlias) {
                if (! array_key_exists($dependencyAlias, $map)) {
                    continue;
                }

                $map[$dependencyAlias][] = [
                    'alias' => $alias,
                    'name' => $pluginName,
                    'is_active' => $isActive,
                ];
            }
        }

        foreach ($map as $alias => $dependents) {
            $map[$alias] = collect($dependents)
                ->sortBy(fn (array $item): string => Str::lower((string) ($item['name'] ?? $item['alias'] ?? '')))
                ->values()
                ->all();
        }

        return $map;
    }

    protected function transformPluginItem(string $alias, array $pluginInfo, bool $isActive, array $requiredBy = []): array
    {
        $requiredByActive = collect($requiredBy)
            ->filter(fn (array $item): bool => (bool) ($item['is_active'] ?? false))
            ->values()
            ->all();

        $isProtected = in_array($alias, $this->protectedPluginAliases(), true);

        return [
            'alias' => $alias,
            'id' => (string) ($pluginInfo['id'] ?? ''),
            'name' => (string) ($pluginInfo['name'] ?? Str::headline($alias)),
            'description' => (string) ($pluginInfo['description'] ?? ''),
            'version' => (string) ($pluginInfo['version'] ?? ''),
            'author' => (string) ($pluginInfo['author'] ?? ''),
            'url' => (string) ($pluginInfo['url'] ?? ''),
            'namespace' => (string) ($pluginInfo['namespace'] ?? ''),
            'provider' => (string) ($pluginInfo['provider'] ?? ''),
            'minimum_core_version' => (string) ($pluginInfo['minimum_core_version'] ?? ''),
            'status' => $isActive ? 'active' : 'inactive',
            'is_active' => $isActive,
            'required_plugins' => $this->normalizePluginDependencyAliases($pluginInfo),
            'required_by' => array_values($requiredBy),
            'required_by_active' => $requiredByActive,
            'is_protected' => $isProtected,
            'can_activate' => ! $isActive,
            'can_deactivate' => $isActive && ! $isProtected && $requiredByActive === [],
        ];
    }

    protected function resourceDefinitions(): array
    {
        return [
            'customers' => [
                'group' => 'CRM',
                'label' => 'Customers',
                'model' => MerCustomer::class,
                'search' => ['email', 'first_name', 'last_name', 'phone_number', 'city', 'country', 'referral_code'],
                'filters' => ['status', 'role', 'affiliate_status', 'exchange_id'],
                'statuses' => ['active', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'fillable' => [
                    'exchange_id',
                    'email',
                    'password',
                    'first_name',
                    'last_name',
                    'phone_number',
                    'city',
                    'address',
                    'country',
                    'zip_code',
                    'avatar_url',
                    'bank_name',
                    'bank_account_number',
                    'bank_account_holder',
                    'status',
                    'role',
                    'referral_code',
                    'affiliate_status',
                    'affiliate_requested_at',
                    'affiliate_approved_at',
                    'affiliate_rejected_at',
                    'affiliate_note',
                    'commission_minimum_bypass_by_admin',
                    'commission_minimum_bypass_at',
                    'parent_id',
                    'path',
                    'commission_pending_balance',
                    'commission_balance',
                    'lifetime_commission_earned',
                    'total_payout_amount',
                    'email_verified_at',
                ],
                'required' => ['email', 'password', 'first_name', 'last_name', 'status'],
                'integer_fields' => ['exchange_id', 'parent_id'],
                'decimal_fields' => ['commission_pending_balance', 'commission_balance', 'lifetime_commission_earned', 'total_payout_amount'],
                'datetime_fields' => ['affiliate_requested_at', 'affiliate_approved_at', 'affiliate_rejected_at', 'commission_minimum_bypass_at', 'email_verified_at'],
                'summary_fields' => [
                    'exchange_id',
                    'email',
                    'first_name',
                    'last_name',
                    'phone_number',
                    'city',
                    'country',
                    'status',
                    'role',
                    'affiliate_status',
                    'referral_code',
                    'commission_pending_balance',
                    'commission_balance',
                    'lifetime_commission_earned',
                    'updated_at',
                ],
                'edit_route' => 'mer.customers.edit',
                'create_route' => 'mer.customers.create',
            ],
            'categories' => [
                'group' => 'Catalog',
                'label' => 'Categories',
                'model' => MerCategory::class,
                'search' => ['name', 'slug', 'image_url', 'content', 'note'],
                'filters' => ['status'],
                'statuses' => ['active', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'fillable' => ['name', 'slug', 'image_url', 'content', 'note', 'status', 'order'],
                'required' => ['name'],
                'integer_fields' => ['order'],
                'summary_fields' => ['name', 'slug', 'image_url', 'content', 'note', 'status', 'order', 'updated_at'],
                'slug_from' => 'name',
                'edit_route' => 'mer.categories.edit',
                'create_route' => 'mer.categories.create',
            ],
            'category-activity-logs' => [
                'group' => 'Catalog',
                'label' => 'Category Activity Logs',
                'model' => MerCategoryActivityLog::class,
                'search' => ['action', 'description', 'ip_address', 'performed_by'],
                'filters' => ['action'],
                'creatable' => false,
                'editable' => false,
                'bulkable' => false,
                'fillable' => ['category_id', 'action', 'description', 'ip_address', 'performed_by'],
                'integer_fields' => ['category_id'],
                'summary_fields' => ['category_id', 'action', 'description', 'performed_by', 'created_at'],
            ],
            'products' => [
                'group' => 'Catalog',
                'label' => 'Products',
                'model' => MerProduct::class,
                'with' => ['category:id,name'],
                'search' => ['name', 'slug', 'sku', 'description'],
                'filters' => ['status', 'category_id', 'is_featured', 'exchange_id', 'exchange_block_id', 'exchange_building_id', 'real_estate_type'],
                'statuses' => ['published', 'draft', 'pending'],
                'status_field' => 'status',
                'default_status' => 'published',
                'fillable' => [
                    'exchange_id', 'exchange_block_id', 'exchange_building_id',
                    'name', 'slug', 'description', 'content', 'sku', 'price', 'sale_price', 'quantity',
                    'status', 'real_estate_type', 'width_m', 'length_m', 'height_m', 'area_m2',
                    'bedrooms', 'bathrooms', 'dining_rooms', 'direction', 'amenities', 'real_estate_attributes',
                    'is_featured', 'category_id', 'image', 'image_media_file_id', 'images', 'order',
                ],
                'required' => ['name', 'price', 'status'],
                'integer_fields' => ['exchange_id', 'exchange_block_id', 'exchange_building_id', 'quantity', 'bedrooms', 'bathrooms', 'dining_rooms', 'category_id', 'image_media_file_id', 'order'],
                'boolean_fields' => ['is_featured'],
                'decimal_fields' => ['price', 'sale_price', 'width_m', 'length_m', 'height_m', 'area_m2'],
                'json_fields' => ['images', 'amenities', 'real_estate_attributes'],
                'summary_fields' => [
                    'exchange_id', 'exchange_block_id', 'exchange_building_id',
                    'name', 'sku', 'price', 'sale_price', 'quantity', 'status', 'real_estate_type',
                    'area_m2', 'bedrooms', 'bathrooms', 'dining_rooms', 'direction',
                    'is_featured', 'category_id', 'last_price_update_at', 'updated_at',
                ],
                'slug_from' => 'name',
                'edit_route' => 'mer.products.edit',
                'create_route' => 'mer.products.create',
            ],
            'product-activity-logs' => [
                'group' => 'Catalog',
                'label' => 'Product Activity Logs',
                'model' => MerProductActivityLog::class,
                'search' => ['action', 'description', 'user_type'],
                'filters' => ['action'],
                'creatable' => false,
                'editable' => false,
                'bulkable' => false,
                'fillable' => ['product_id', 'action', 'description', 'user_type', 'user_id'],
                'integer_fields' => ['product_id', 'user_id'],
                'summary_fields' => ['product_id', 'action', 'description', 'user_type', 'created_at'],
            ],
            'orders' => [
                'group' => 'Orders',
                'label' => 'Orders',
                'model' => MerOrder::class,
                'search' => ['order_code', 'customer_name', 'customer_phone', 'customer_email', 'coupon_code', 'note'],
                'filters' => ['status', 'payment_status', 'commission_status', 'shipping_method', 'exchange_id'],
                'statuses' => ['pending', 'confirmed', 'processing', 'shipping', 'completed', 'canceled'],
                'status_field' => 'status',
                'default_status' => 'pending',
                'creatable' => false,
                'fillable' => [
                    'exchange_id',
                    'customer_name', 'customer_phone', 'customer_email', 'shipping_address', 'shipping_method',
                    'payment_method', 'coupon_code', 'payment_status', 'status', 'sub_total', 'shipping_fee', 'discount',
                    'total', 'commission_status', 'commission_notes', 'note', 'metadata',
                ],
                'integer_fields' => ['exchange_id'],
                'decimal_fields' => ['sub_total', 'shipping_fee', 'discount', 'total'],
                'json_fields' => ['metadata'],
                'summary_fields' => [
                    'exchange_id', 'order_code', 'customer_name', 'customer_phone', 'customer_email', 'status',
                    'payment_status', 'coupon_code', 'commission_status', 'total', 'created_at', 'updated_at',
                ],
                'edit_route' => 'mer-order-list.edit',
            ],
            'discounts' => [
                'group' => 'Orders',
                'label' => 'Discounts',
                'model' => MerDiscount::class,
                'search' => ['title', 'code', 'description'],
                'filters' => ['type', 'target', 'apply_via_url', 'display_at_checkout'],
                'fillable' => [
                    'title', 'code', 'start_date', 'end_date', 'quantity', 'total_used',
                    'value', 'type', 'can_use_with_promotion', 'can_use_with_flash_sale',
                    'type_option', 'target', 'min_order_price', 'discount_on', 'product_quantity',
                    'apply_via_url', 'display_at_checkout', 'description',
                ],
                'required' => ['title', 'type', 'value'],
                'integer_fields' => ['quantity', 'total_used', 'product_quantity'],
                'decimal_fields' => ['value', 'min_order_price'],
                'boolean_fields' => ['can_use_with_promotion', 'can_use_with_flash_sale', 'apply_via_url', 'display_at_checkout'],
                'datetime_fields' => ['start_date', 'end_date'],
                'summary_fields' => [
                    'title', 'code', 'type', 'target', 'value', 'quantity', 'total_used',
                    'apply_via_url', 'display_at_checkout', 'updated_at',
                ],
                'edit_route' => 'mer.system-access.discounts',
                'create_route' => 'mer.system-access.discounts',
            ],
            'order-items' => [
                'group' => 'Orders',
                'label' => 'Order Items',
                'model' => MerOrderItem::class,
                'with' => ['order:id,order_code', 'product:id,name,sku'],
                'search' => ['product_name', 'product_sku'],
                'filters' => ['order_id', 'product_id', 'exchange_id'],
                'creatable' => false,
                'editable' => false,
                'bulkable' => false,
                'fillable' => ['exchange_id', 'order_id', 'product_id', 'product_name', 'product_sku', 'qty', 'price', 'sub_total', 'metadata'],
                'integer_fields' => ['exchange_id', 'order_id', 'product_id', 'qty'],
                'decimal_fields' => ['price', 'sub_total'],
                'json_fields' => ['metadata'],
                'summary_fields' => ['exchange_id', 'order_id', 'product_id', 'product_name', 'product_sku', 'qty', 'sub_total', 'created_at'],
            ],
            'order-logs' => [
                'group' => 'Orders',
                'label' => 'Order Logs',
                'model' => MerOrderLog::class,
                'with' => ['order:id,order_code'],
                'search' => ['action', 'status', 'message'],
                'filters' => ['status', 'action', 'order_id', 'exchange_id'],
                'statuses' => ['success', 'warning', 'error', 'info'],
                'status_field' => 'status',
                'creatable' => false,
                'editable' => false,
                'bulkable' => false,
                'fillable' => ['exchange_id', 'order_id', 'action', 'status', 'message', 'metadata', 'ip_address', 'user_agent', 'user_id'],
                'integer_fields' => ['exchange_id', 'order_id', 'user_id'],
                'json_fields' => ['metadata'],
                'summary_fields' => ['exchange_id', 'order_id', 'action', 'status', 'message', 'created_at'],
            ],
            'order-settings' => [
                'group' => 'Orders',
                'label' => 'Order Settings',
                'model' => MerOrderSetting::class,
                'search' => ['key', 'description'],
                'filters' => ['key'],
                'fillable' => ['key', 'value', 'description'],
                'required' => ['key', 'value'],
                'json_fields' => ['value'],
                'summary_fields' => ['key', 'description', 'updated_at'],
            ],
            'carts' => [
                'group' => 'Orders',
                'label' => 'Carts',
                'model' => MerCart::class,
                'with' => ['user:id,first_name,last_name,email'],
                'search' => ['guest_token'],
                'filters' => ['user_id'],
                'creatable' => false,
                'editable' => false,
                'fillable' => ['user_id', 'guest_token'],
                'integer_fields' => ['user_id'],
                'summary_fields' => ['user_id', 'guest_token', 'created_at', 'updated_at'],
            ],
            'cart-items' => [
                'group' => 'Orders',
                'label' => 'Cart Items',
                'model' => MerCartItem::class,
                'with' => ['cart:id,user_id,guest_token', 'cart.user:id,first_name,last_name,email', 'product:id,name,sku'],
                'search' => ['quantity'],
                'filters' => ['cart_id', 'product_id'],
                'creatable' => false,
                'editable' => false,
                'fillable' => ['cart_id', 'product_id', 'quantity'],
                'integer_fields' => ['cart_id', 'product_id', 'quantity'],
                'summary_fields' => ['cart_id', 'product_id', 'quantity', 'created_at', 'updated_at'],
            ],
            'payment-methods' => [
                'group' => 'Payments',
                'label' => 'Payment Methods',
                'model' => MerPaymentMethod::class,
                'search' => ['name', 'slug', 'code', 'description'],
                'filters' => ['is_enabled', 'is_default'],
                'fillable' => ['name', 'slug', 'code', 'description', 'icon', 'is_default', 'is_enabled', 'settings', 'order'],
                'required' => ['name', 'code'],
                'boolean_fields' => ['is_default', 'is_enabled'],
                'integer_fields' => ['order'],
                'json_fields' => ['settings'],
                'summary_fields' => ['name', 'slug', 'code', 'is_default', 'is_enabled', 'order', 'updated_at'],
                'slug_from' => 'name',
            ],
            'payment-transactions' => [
                'group' => 'Payments',
                'label' => 'Payment Transactions',
                'model' => MerPaymentTransaction::class,
                'with' => ['paymentMethod:id,name'],
                'search' => ['order_code', 'transaction_id', 'currency'],
                'filters' => ['status', 'payment_method_id', 'exchange_id'],
                'statuses' => ['pending', 'processing', 'completed', 'paid', 'failed', 'cancelled'],
                'status_field' => 'status',
                'default_status' => 'pending',
                'fillable' => [
                    'exchange_id',
                    'order_code', 'payment_method_id', 'amount', 'currency', 'status', 'transaction_id',
                    'bank_info', 'qr_info', 'metadata', 'paid_at',
                ],
                'required' => ['order_code', 'payment_method_id', 'amount', 'status'],
                'integer_fields' => ['exchange_id', 'payment_method_id'],
                'decimal_fields' => ['amount'],
                'json_fields' => ['bank_info', 'qr_info', 'metadata'],
                'datetime_fields' => ['paid_at'],
                'summary_fields' => ['exchange_id', 'order_code', 'payment_method_id', 'amount', 'currency', 'status', 'transaction_id', 'paid_at', 'updated_at'],
            ],
            'payment-logs' => [
                'group' => 'Payments',
                'label' => 'Payment Logs',
                'model' => MerPaymentLog::class,
                'search' => ['action', 'status', 'message', 'ip_address'],
                'filters' => ['status', 'action', 'transaction_id', 'exchange_id'],
                'statuses' => ['success', 'warning', 'error', 'info'],
                'status_field' => 'status',
                'creatable' => false,
                'editable' => false,
                'bulkable' => false,
                'fillable' => ['exchange_id', 'transaction_id', 'action', 'status', 'message', 'request_data', 'response_data', 'ip_address'],
                'integer_fields' => ['exchange_id', 'transaction_id'],
                'json_fields' => ['request_data', 'response_data'],
                'summary_fields' => ['exchange_id', 'transaction_id', 'action', 'status', 'message', 'ip_address', 'created_at'],
            ],
            'payment-settings' => [
                'group' => 'Payments',
                'label' => 'Payment Settings',
                'model' => MerPaymentSetting::class,
                'search' => ['key', 'description'],
                'filters' => ['key'],
                'fillable' => ['key', 'value', 'description'],
                'required' => ['key', 'value'],
                'json_fields' => ['value'],
                'summary_fields' => ['key', 'description', 'updated_at'],
            ],
            'blog-posts' => [
                'group' => 'Content',
                'label' => 'Blog Posts',
                'model' => MerBlogPost::class,
                'search' => ['title', 'slug', 'excerpt', 'author_name'],
                'filters' => ['status', 'is_featured'],
                'statuses' => ['published', 'draft', 'pending'],
                'status_field' => 'status',
                'default_status' => 'draft',
                'fillable' => [
                    'title', 'slug', 'excerpt', 'content', 'thumbnail', 'author_name',
                    'is_featured', 'status', 'published_at', 'views',
                ],
                'required' => ['title'],
                'boolean_fields' => ['is_featured'],
                'integer_fields' => ['views'],
                'datetime_fields' => ['published_at'],
                'summary_fields' => ['title', 'slug', 'author_name', 'status', 'is_featured', 'published_at', 'views', 'updated_at'],
                'slug_from' => 'title',
                'edit_route' => 'mer.blog-posts.edit',
                'create_route' => 'mer.blog-posts.create',
            ],
            'blog-categories' => [
                'group' => 'Content',
                'label' => 'Blog Categories',
                'model' => MerBlogCategory::class,
                'search' => ['name', 'slug', 'description'],
                'filters' => ['status', 'parent_id'],
                'statuses' => ['published', 'draft', 'pending'],
                'status_field' => 'status',
                'default_status' => 'published',
                'fillable' => ['name', 'slug', 'description', 'parent_id', 'status'],
                'required' => ['name'],
                'integer_fields' => ['parent_id'],
                'summary_fields' => ['name', 'slug', 'status', 'parent_id', 'updated_at'],
                'slug_from' => 'name',
                'edit_route' => 'mer.blog-categories.edit',
                'create_route' => 'mer.blog-categories.create',
            ],
            'blog-tags' => [
                'group' => 'Content',
                'label' => 'Blog Tags',
                'model' => MerBlogTag::class,
                'search' => ['name', 'slug', 'description'],
                'filters' => ['status', 'parent_id'],
                'statuses' => ['published', 'draft', 'pending'],
                'status_field' => 'status',
                'default_status' => 'published',
                'fillable' => ['name', 'slug', 'description', 'parent_id', 'status'],
                'required' => ['name'],
                'integer_fields' => ['parent_id'],
                'summary_fields' => ['name', 'slug', 'status', 'parent_id', 'updated_at'],
                'slug_from' => 'name',
                'edit_route' => 'mer.blog-tags.edit',
                'create_route' => 'mer.blog-tags.create',
            ],
            'blog-post-categories' => [
                'group' => 'Content',
                'label' => 'Blog Post Categories',
                'model' => MerBlogPostCategory::class,
                'with' => ['post:id,title,slug', 'category:id,name,slug'],
                'search' => [],
                'filters' => ['post_id', 'category_id'],
                'default_sort' => 'post_id',
                'default_direction' => 'desc',
                'creatable' => false,
                'editable' => false,
                'deletable' => false,
                'bulkable' => false,
                'fillable' => ['post_id', 'category_id'],
                'required' => ['post_id', 'category_id'],
                'integer_fields' => ['post_id', 'category_id'],
                'summary_fields' => ['post_id', 'category_id'],
            ],
            'blog-post-tags' => [
                'group' => 'Content',
                'label' => 'Blog Post Tags',
                'model' => MerBlogPostTag::class,
                'with' => ['post:id,title,slug', 'tag:id,name,slug'],
                'search' => [],
                'filters' => ['post_id', 'tag_id'],
                'default_sort' => 'post_id',
                'default_direction' => 'desc',
                'creatable' => false,
                'editable' => false,
                'deletable' => false,
                'bulkable' => false,
                'fillable' => ['post_id', 'tag_id'],
                'required' => ['post_id', 'tag_id'],
                'integer_fields' => ['post_id', 'tag_id'],
                'summary_fields' => ['post_id', 'tag_id'],
            ],
            'frontend-pages' => [
                'group' => 'Content',
                'label' => 'Frontend Pages',
                'model' => MerFrontendPage::class,
                'search' => ['page_key', 'group_key', 'name', 'route_path', 'notes'],
                'filters' => ['status', 'group_key', 'page_key'],
                'statuses' => ['active', 'draft', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'fillable' => [
                    'page_key',
                    'group_key',
                    'name',
                    'route_path',
                    'status',
                    'sort_order',
                    'preview_image',
                    'config',
                    'meta',
                    'notes',
                    'created_by',
                    'updated_by',
                ],
                'required' => ['page_key', 'name'],
                'integer_fields' => ['sort_order', 'created_by', 'updated_by'],
                'json_fields' => ['config', 'meta'],
                'summary_fields' => ['page_key', 'group_key', 'name', 'route_path', 'status', 'sort_order', 'updated_at'],
            ],
            'media-albums' => [
                'group' => 'Catalog',
                'label' => 'Media Albums',
                'model' => MerMediaAlbum::class,
                'search' => ['name', 'slug', 'description', 'entity_type'],
                'filters' => ['entity_type', 'entity_id'],
                'fillable' => ['name', 'slug', 'description', 'media_folder_id', 'entity_type', 'entity_id', 'created_by'],
                'required' => ['name'],
                'integer_fields' => ['media_folder_id', 'entity_id', 'created_by'],
                'summary_fields' => ['name', 'slug', 'description', 'entity_type', 'entity_id', 'media_folder_id', 'created_at', 'updated_at'],
                'slug_from' => 'name',
            ],
            'media-album-items' => [
                'group' => 'Catalog',
                'label' => 'Media Album Items',
                'model' => MerMediaAlbumItem::class,
                'search' => ['path'],
                'filters' => ['album_id', 'media_file_id'],
                'fillable' => ['album_id', 'media_file_id', 'path', 'position', 'metadata'],
                'required' => ['album_id'],
                'integer_fields' => ['album_id', 'media_file_id', 'position'],
                'json_fields' => ['metadata'],
                'summary_fields' => ['album_id', 'media_file_id', 'path', 'position', 'created_at', 'updated_at'],
            ],
            'media-usages' => [
                'group' => 'Catalog',
                'label' => 'Media Usages',
                'model' => MerMediaUsage::class,
                'search' => ['entity_type', 'usage_type', 'path'],
                'filters' => ['entity_type', 'entity_id', 'usage_type', 'media_file_id'],
                'fillable' => ['entity_type', 'entity_id', 'usage_type', 'media_file_id', 'path', 'position', 'created_by'],
                'required' => ['entity_type', 'entity_id', 'usage_type'],
                'integer_fields' => ['entity_id', 'media_file_id', 'position', 'created_by'],
                'summary_fields' => ['entity_type', 'entity_id', 'usage_type', 'media_file_id', 'path', 'position', 'created_at', 'updated_at'],
            ],
            'exchanges' => [
                'group' => 'Real Estate',
                'label' => 'Exchanges',
                'model' => MerExchange::class,
                'search' => ['name', 'slug', 'code', 'description'],
                'filters' => ['status'],
                'statuses' => ['active', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'feature_key' => 'mer.real_estate',
                'fillable' => ['name', 'slug', 'code', 'description', 'status', 'metadata'],
                'required' => ['name', 'code'],
                'json_fields' => ['metadata'],
                'summary_fields' => ['name', 'slug', 'code', 'status', 'updated_at'],
                'slug_from' => 'name',
            ],
            'exchange-blocks' => [
                'group' => 'Real Estate',
                'label' => 'Exchange Blocks',
                'model' => MerExchangeBlock::class,
                'search' => ['name', 'code', 'description'],
                'filters' => ['exchange_id', 'status'],
                'statuses' => ['active', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'feature_key' => 'mer.real_estate',
                'fillable' => ['exchange_id', 'name', 'code', 'description', 'status', 'metadata'],
                'required' => ['exchange_id', 'name', 'code'],
                'integer_fields' => ['exchange_id'],
                'json_fields' => ['metadata'],
                'summary_fields' => ['exchange_id', 'name', 'code', 'status', 'updated_at'],
            ],
            'exchange-buildings' => [
                'group' => 'Real Estate',
                'label' => 'Exchange Buildings',
                'model' => MerExchangeBuilding::class,
                'search' => ['name', 'code', 'description'],
                'filters' => ['exchange_id', 'exchange_block_id', 'status'],
                'statuses' => ['active', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'feature_key' => 'mer.real_estate',
                'fillable' => ['exchange_id', 'exchange_block_id', 'name', 'code', 'floors', 'description', 'status', 'metadata'],
                'required' => ['exchange_id', 'name', 'code'],
                'integer_fields' => ['exchange_id', 'exchange_block_id', 'floors'],
                'json_fields' => ['metadata'],
                'summary_fields' => ['exchange_id', 'exchange_block_id', 'name', 'code', 'floors', 'status', 'updated_at'],
            ],
            'exchange-prices' => [
                'group' => 'Real Estate',
                'label' => 'Exchange Prices',
                'model' => MerExchangePrice::class,
                'search' => ['name', 'currency'],
                'filters' => ['exchange_id', 'exchange_block_id', 'exchange_building_id', 'status'],
                'statuses' => ['active', 'inactive'],
                'status_field' => 'status',
                'default_status' => 'active',
                'feature_key' => 'mer.real_estate',
                'fillable' => [
                    'exchange_id', 'exchange_block_id', 'exchange_building_id',
                    'name', 'price', 'currency', 'effective_from', 'effective_to', 'status', 'metadata',
                ],
                'required' => ['exchange_id', 'name', 'price'],
                'integer_fields' => ['exchange_id', 'exchange_block_id', 'exchange_building_id'],
                'decimal_fields' => ['price'],
                'datetime_fields' => ['effective_from', 'effective_to'],
                'json_fields' => ['metadata'],
                'summary_fields' => [
                    'exchange_id', 'exchange_block_id', 'exchange_building_id',
                    'name', 'price', 'currency', 'effective_from', 'effective_to', 'status', 'updated_at',
                ],
            ],
            'contacts' => [
                'group' => 'CRM',
                'label' => 'Contact Submissions',
                'model' => Contact::class,
                'search' => ['name', 'email', 'phone', 'subject', 'content'],
                'filters' => ['status'],
                'statuses' => ['unread', 'read'],
                'status_field' => 'status',
                'default_status' => 'unread',
                'fillable' => ['name', 'email', 'phone', 'address', 'subject', 'content', 'status', 'custom_fields'],
                'required' => ['name', 'email', 'subject', 'content'],
                'email_fields' => ['email'],
                'json_fields' => ['custom_fields'],
                'summary_fields' => ['name', 'email', 'phone', 'subject', 'status', 'created_at', 'updated_at'],
                'edit_route' => 'mer.contact.edit',
                'create_route' => 'mer.contact.create',
            ],
            'customer-activity-logs' => [
                'group' => 'CRM',
                'label' => 'Customer Activity Logs',
                'model' => MerCustomerActivityLog::class,
                'with' => ['customer:id,first_name,last_name,email'],
                'search' => ['action', 'description', 'ip_address', 'user_agent'],
                'filters' => ['action', 'customer_id'],
                'creatable' => false,
                'editable' => false,
                'bulkable' => false,
                'fillable' => ['customer_id', 'action', 'ip_address', 'user_agent', 'description', 'metadata', 'created_at'],
                'integer_fields' => ['customer_id'],
                'json_fields' => ['metadata'],
                'datetime_fields' => ['created_at'],
                'summary_fields' => ['customer_id', 'action', 'description', 'ip_address', 'created_at'],
            ],
            'affiliate-links' => [
                'group' => 'Affiliate',
                'label' => 'Affiliate Links',
                'model' => MerAffiliateLink::class,
                'with' => ['customer:id,first_name,last_name,email'],
                'search' => ['name', 'referral_code', 'slug', 'short_code', 'coupon_code', 'destination_url'],
                'filters' => ['is_active', 'customer_id'],
                'fillable' => [
                    'customer_id', 'name', 'referral_code', 'slug', 'short_code', 'destination_url',
                    'coupon_code', 'is_active', 'clicks', 'conversions', 'last_clicked_at', 'metadata',
                ],
                'required' => ['customer_id', 'name'],
                'integer_fields' => ['customer_id', 'clicks', 'conversions'],
                'boolean_fields' => ['is_active'],
                'datetime_fields' => ['last_clicked_at'],
                'json_fields' => ['metadata'],
                'url_fields' => ['destination_url'],
                'summary_fields' => [
                    'customer_id', 'name', 'referral_code', 'slug', 'short_code', 'coupon_code',
                    'is_active', 'clicks', 'conversions', 'updated_at',
                ],
                'slug_from' => 'name',
                'edit_route' => 'mer-affiliate-links.index',
            ],
            'affiliate-commissions' => [
                'group' => 'Affiliate',
                'label' => 'Affiliate Commissions',
                'model' => MerAffiliateCommission::class,
                'with' => ['order:id,order_code', 'buyer:id,first_name,last_name,email', 'beneficiary:id,first_name,last_name,email'],
                'search' => ['status', 'notes'],
                'filters' => ['status', 'buyer_id', 'beneficiary_id', 'affiliate_link_id'],
                'statuses' => ['pending', 'approved', 'paid', 'rejected', 'canceled'],
                'status_field' => 'status',
                'default_status' => 'pending',
                'creatable' => false,
                'deletable' => false,
                'fillable' => [
                    'order_id', 'buyer_id', 'beneficiary_id', 'affiliate_link_id', 'level_distance',
                    'percentage', 'base_amount', 'commission_amount', 'status', 'notes', 'approved_at', 'canceled_at',
                ],
                'integer_fields' => ['order_id', 'buyer_id', 'beneficiary_id', 'affiliate_link_id', 'level_distance'],
                'decimal_fields' => ['percentage', 'base_amount', 'commission_amount'],
                'datetime_fields' => ['approved_at', 'canceled_at'],
                'summary_fields' => [
                    'order_id', 'buyer_id', 'beneficiary_id', 'affiliate_link_id', 'level_distance',
                    'commission_amount', 'status', 'notes', 'updated_at',
                ],
                'edit_route' => 'mer-affiliate-commissions.index',
            ],
            'affiliate-payouts' => [
                'group' => 'Affiliate',
                'label' => 'Affiliate Payouts',
                'model' => MerAffiliatePayout::class,
                'with' => ['customer:id,first_name,last_name,email'],
                'search' => ['payment_method', 'note', 'status'],
                'filters' => ['status', 'customer_id'],
                'statuses' => ['pending', 'approved', 'paid', 'rejected'],
                'status_field' => 'status',
                'default_status' => 'pending',
                'creatable' => false,
                'deletable' => false,
                'fillable' => [
                    'customer_id', 'amount', 'payment_method', 'account_snapshot', 'status',
                    'note', 'reviewed_by', 'reviewed_at', 'paid_at',
                ],
                'integer_fields' => ['customer_id', 'reviewed_by'],
                'decimal_fields' => ['amount'],
                'json_fields' => ['account_snapshot'],
                'datetime_fields' => ['reviewed_at', 'paid_at'],
                'summary_fields' => ['customer_id', 'amount', 'payment_method', 'status', 'note', 'updated_at'],
                'edit_route' => 'mer-affiliate-payouts.index',
            ],
            'affiliate-rates' => [
                'group' => 'Affiliate',
                'label' => 'Affiliate Commission Rates',
                'model' => MerAffiliateCommissionRate::class,
                'search' => ['description'],
                'filters' => ['is_active', 'level'],
                'fillable' => ['level', 'percentage', 'is_active', 'description'],
                'required' => ['level', 'percentage'],
                'integer_fields' => ['level'],
                'decimal_fields' => ['percentage'],
                'boolean_fields' => ['is_active'],
                'summary_fields' => ['level', 'percentage', 'is_active', 'description', 'updated_at'],
            ],
            'affiliate-settings' => [
                'group' => 'Affiliate',
                'label' => 'Affiliate Settings',
                'model' => MerAffiliateSetting::class,
                'search' => ['key', 'description'],
                'filters' => ['key'],
                'fillable' => ['key', 'value', 'description'],
                'required' => ['key', 'value'],
                'json_fields' => ['value'],
                'summary_fields' => ['key', 'description', 'updated_at'],
            ],
        ];
    }

    protected function resolveResourceDefinition(string $resource): ?array
    {
        $resource = $this->normalizeResourceKey($resource);
        $definitions = $this->resourceDefinitions();

        if (! array_key_exists($resource, $definitions)) {
            return null;
        }

        $definition = $definitions[$resource];
        $modelClass = $definition['model'] ?? null;

        if (! is_string($modelClass) || ! class_exists($modelClass)) {
            return null;
        }

        return $definition;
    }

    protected function normalizeResourceKey(string $resource): string
    {
        $resource = strtolower(trim($resource));

        return match ($resource) {
            'product-categories' => 'categories',
            'product-category-activity-logs' => 'category-activity-logs',
            default => $resource,
        };
    }

    protected function buildResourceValidationRules(array $definition, bool $isUpdate = false, ?int $id = null): array
    {
        $fillable = $this->resolvePersistableFields($definition);
        $required = collect((array) ($definition['required'] ?? []));
        $rules = [];

        foreach ($fillable as $field) {
            $fieldRules = [];
            $isRequiredField = $required->contains($field);

            if ($isUpdate) {
                $fieldRules[] = 'sometimes';

                if (! $isRequiredField) {
                    $fieldRules[] = 'nullable';
                }
            } elseif ($isRequiredField) {
                $fieldRules[] = 'required';
            } else {
                $fieldRules[] = 'nullable';
            }

            if (in_array($field, (array) ($definition['integer_fields'] ?? []), true)) {
                $fieldRules[] = 'integer';
            } elseif (in_array($field, (array) ($definition['decimal_fields'] ?? []), true)) {
                $fieldRules[] = 'numeric';
            } elseif (in_array($field, (array) ($definition['boolean_fields'] ?? []), true)) {
                $fieldRules[] = 'boolean';
            } elseif (in_array($field, (array) ($definition['json_fields'] ?? []), true)) {
                $fieldRules[] = 'array';
            } elseif (in_array($field, (array) ($definition['datetime_fields'] ?? []), true)) {
                $fieldRules[] = 'date';
            } elseif (in_array($field, (array) ($definition['email_fields'] ?? []), true)) {
                $fieldRules[] = 'email';
            } elseif (in_array($field, (array) ($definition['url_fields'] ?? []), true)) {
                $fieldRules[] = 'url';
            } else {
                $fieldRules[] = 'string';
            }

            if ($field === 'slug') {
                /** @var class-string<Model> $modelClass */
                $modelClass = $definition['model'];
                $table = (new $modelClass())->getTable();
                $fieldRules[] = 'max:255';
                $fieldRules[] = 'unique:' . $table . ',slug' . ($isUpdate && $id ? ',' . $id : '');
            }

            $rules[$field] = $fieldRules;
        }

        if (! empty($definition['status_field']) && ! empty($definition['statuses'])) {
            $statusField = (string) $definition['status_field'];
            $statusRules = $rules[$statusField] ?? ($isUpdate ? ['sometimes'] : ['nullable']);
            $statusRules[] = 'in:' . implode(',', (array) $definition['statuses']);
            $rules[$statusField] = array_values(array_unique($statusRules));
        }

        return $rules;
    }

    protected function sanitizeResourcePayload(array $validated, array $definition, bool $isUpdate): array
    {
        $payload = [];
        $fillable = $this->resolvePersistableFields($definition);

        foreach ($fillable as $field) {
            if (! array_key_exists($field, $validated)) {
                continue;
            }

            $value = $validated[$field];

            if (in_array($field, (array) ($definition['integer_fields'] ?? []), true)) {
                $normalizedInteger = $value === null || $value === '' ? null : (int) $value;

                if ($field === 'parent_id' && $normalizedInteger !== null && $normalizedInteger <= 0) {
                    $normalizedInteger = null;
                }

                $payload[$field] = $normalizedInteger;

                continue;
            }

            if (in_array($field, (array) ($definition['decimal_fields'] ?? []), true)) {
                $payload[$field] = $value === null || $value === '' ? null : (float) $value;

                continue;
            }

            if (in_array($field, (array) ($definition['boolean_fields'] ?? []), true)) {
                $payload[$field] = (bool) $value;

                continue;
            }

            if (in_array($field, (array) ($definition['json_fields'] ?? []), true)) {
                if (is_string($value)) {
                    $decoded = json_decode($value, true);
                    $payload[$field] = json_last_error() === JSON_ERROR_NONE && is_array($decoded) ? $decoded : [];
                } else {
                    $payload[$field] = is_array($value) ? $value : [];
                }

                continue;
            }

            if (in_array($field, (array) ($definition['datetime_fields'] ?? []), true)) {
                $payload[$field] = $value ?: null;

                continue;
            }

            if (is_string($value)) {
                $payload[$field] = trim($value);

                continue;
            }

            $payload[$field] = $value;
        }

        if (! $isUpdate && ! empty($definition['default_status']) && ! empty($definition['status_field'])) {
            $statusField = (string) $definition['status_field'];

            if (! array_key_exists($statusField, $payload) || $payload[$statusField] === null || $payload[$statusField] === '') {
                $payload[$statusField] = $definition['default_status'];
            }
        }

        return $payload;
    }

    protected function applyProductPriceAudit(string $resource, array $payload, ?Model $currentModel = null): array
    {
        if ($resource !== 'products') {
            return $payload;
        }

        if (! Schema::hasColumn('mer_products', 'last_price_update_at')) {
            return $payload;
        }

        if (! array_key_exists('price', $payload) && ! array_key_exists('sale_price', $payload)) {
            return $payload;
        }

        if (! $currentModel instanceof MerProduct) {
            $payload['last_price_update_at'] = now();

            return $payload;
        }

        $currentPrice = $this->normalizeResourcePrice($currentModel->price);
        $nextPrice = array_key_exists('price', $payload)
            ? $this->normalizeResourcePrice($payload['price'])
            : $currentPrice;

        $currentSalePrice = $this->normalizeResourcePrice($currentModel->sale_price);
        $nextSalePrice = array_key_exists('sale_price', $payload)
            ? $this->normalizeResourcePrice($payload['sale_price'])
            : $currentSalePrice;

        if ($currentPrice !== $nextPrice || $currentSalePrice !== $nextSalePrice) {
            $payload['last_price_update_at'] = now();
        }

        return $payload;
    }

    protected function resolvePersistableFields(array $definition): array
    {
        $fillable = array_values(array_map('strval', (array) ($definition['fillable'] ?? [])));
        $modelClass = $definition['model'] ?? null;

        if (! is_string($modelClass) || ! class_exists($modelClass) || $fillable === []) {
            return $fillable;
        }

        /** @var Model $model */
        $model = new $modelClass();
        $table = $model->getTable();

        return array_values(array_filter(
            $fillable,
            static fn (string $field): bool => Schema::hasColumn($table, $field)
        ));
    }

    protected function normalizeResourcePrice(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return number_format((float) $value, 4, '.', '');
    }

    protected function makeUniqueResourceSlug(array $definition, string $slug, ?int $ignoreId = null): string
    {
        $normalized = trim(Str::slug($slug));

        if ($normalized === '') {
            return '';
        }

        $modelClass = $definition['model'] ?? null;

        if (! is_string($modelClass) || ! class_exists($modelClass)) {
            return $normalized;
        }

        /** @var class-string<Model> $modelClass */
        $primaryKey = (new $modelClass())->getKeyName();
        $candidate = $normalized;
        $counter = 2;

        while ($modelClass::query()
            ->when(
                $ignoreId !== null && $ignoreId > 0,
                fn (Builder $query) => $query->where($primaryKey, '!=', $ignoreId)
            )
            ->where('slug', $candidate)
            ->exists()
        ) {
            $candidate = $normalized . '-' . $counter;
            $counter++;
        }

        return $candidate;
    }

    protected function transformResourceRow(string $resource, Model $model, array $definition, bool $full = false): array
    {
        $fields = $full
            ? array_values(array_unique(array_merge(
                ['id'],
                (array) ($definition['summary_fields'] ?? []),
                (array) ($definition['fillable'] ?? []),
                ['created_at', 'updated_at']
            )))
            : array_values(array_unique(array_merge(
                ['id'],
                (array) ($definition['summary_fields'] ?? []),
                ['created_at', 'updated_at']
            )));

        $item = [];
        foreach ($fields as $field) {
            if ($field === 'id') {
                $item['id'] = (int) $model->getKey();

                continue;
            }

            $item[$field] = $this->normalizeResourceValue($model->{$field} ?? null);
        }

        if ($resource === 'customers') {
            $fullName = trim(implode(' ', array_filter([
                (string) ($model->first_name ?? ''),
                (string) ($model->last_name ?? ''),
            ])));

            $item['full_name'] = $fullName !== '' ? $fullName : null;
        }

        if ($resource === 'products' && $model->relationLoaded('category')) {
            $item['category_name'] = (string) optional($model->category)->name;
        }

        if ($resource === 'payment-transactions' && $model->relationLoaded('paymentMethod')) {
            $item['payment_method_name'] = (string) optional($model->paymentMethod)->name;
        }

        if ($resource === 'affiliate-links' && $model->relationLoaded('customer')) {
            $item['customer_name'] = (string) optional($model->customer)->full_name;
            $item['customer_email'] = (string) optional($model->customer)->email;
        }

        if ($resource === 'affiliate-payouts' && $model->relationLoaded('customer')) {
            $item['customer_name'] = (string) optional($model->customer)->full_name;
            $item['customer_email'] = (string) optional($model->customer)->email;
        }

        if ($resource === 'affiliate-commissions') {
            if ($model->relationLoaded('order')) {
                $item['order_code'] = (string) optional($model->order)->order_code;
            }

            if ($model->relationLoaded('buyer')) {
                $item['buyer_name'] = (string) optional($model->buyer)->full_name;
            }

            if ($model->relationLoaded('beneficiary')) {
                $item['beneficiary_name'] = (string) optional($model->beneficiary)->full_name;
            }
        }

        if ($resource === 'blog-post-categories') {
            if ($model->relationLoaded('post')) {
                $item['post'] = $model->post ? [
                    'id' => (int) $model->post->getKey(),
                    'title' => (string) ($model->post->title ?? ''),
                    'slug' => (string) ($model->post->slug ?? ''),
                ] : null;
                $item['post_title'] = (string) optional($model->post)->title;
                $item['post_slug'] = (string) optional($model->post)->slug;
            }

            if ($model->relationLoaded('category')) {
                $item['category'] = $model->category ? [
                    'id' => (int) $model->category->getKey(),
                    'name' => (string) ($model->category->name ?? ''),
                    'slug' => (string) ($model->category->slug ?? ''),
                ] : null;
                $item['category_name'] = (string) optional($model->category)->name;
                $item['category_slug'] = (string) optional($model->category)->slug;
            }
        }

        if ($resource === 'blog-post-tags') {
            if ($model->relationLoaded('post')) {
                $item['post'] = $model->post ? [
                    'id' => (int) $model->post->getKey(),
                    'title' => (string) ($model->post->title ?? ''),
                    'slug' => (string) ($model->post->slug ?? ''),
                ] : null;
                $item['post_title'] = (string) optional($model->post)->title;
                $item['post_slug'] = (string) optional($model->post)->slug;
            }

            if ($model->relationLoaded('tag')) {
                $item['tag'] = $model->tag ? [
                    'id' => (int) $model->tag->getKey(),
                    'name' => (string) ($model->tag->name ?? ''),
                    'slug' => (string) ($model->tag->slug ?? ''),
                ] : null;
                $item['tag_name'] = (string) optional($model->tag)->name;
                $item['tag_slug'] = (string) optional($model->tag)->slug;
            }
        }

        if ($resource === 'carts') {
            $displayName = null;
            $customerEmail = null;

            if ($model->relationLoaded('user') && $model->user instanceof MerCustomer) {
                $user = $model->user;
                $fullName = trim((string) $user->full_name);
                $email = trim((string) $user->email);

                $item['user'] = [
                    'id' => (int) $user->getKey(),
                    'full_name' => $fullName !== '' ? $fullName : null,
                    'email' => $email !== '' ? $email : null,
                ];

                $displayName = $fullName !== '' ? $fullName : ($email !== '' ? $email : null);
                $customerEmail = $email !== '' ? $email : null;
            }

            if ($displayName === null || $displayName === '') {
                $guestToken = trim((string) ($model->guest_token ?? ''));
                if ($guestToken !== '') {
                    $displayName = 'Guest';
                } elseif (! empty($model->user_id)) {
                    $displayName = '#' . (int) $model->user_id;
                }
            }

            $item['user_id'] = $displayName;
            $item['customer_name'] = $displayName;
            $item['customer_email'] = $customerEmail;
        }

        if ($resource === 'cart-items') {
            $cartOwnerName = null;
            $cartOwnerEmail = null;

            if ($model->relationLoaded('cart') && $model->cart instanceof MerCart) {
                $cart = $model->cart;
                $cartPayload = [
                    'id' => (int) $cart->getKey(),
                    'user_id' => $cart->user_id !== null ? (int) $cart->user_id : null,
                    'guest_token' => $cart->guest_token !== null ? (string) $cart->guest_token : null,
                ];

                if ($cart->relationLoaded('user') && $cart->user instanceof MerCustomer) {
                    $user = $cart->user;
                    $fullName = trim((string) $user->full_name);
                    $email = trim((string) $user->email);

                    $cartPayload['user'] = [
                        'id' => (int) $user->getKey(),
                        'full_name' => $fullName !== '' ? $fullName : null,
                        'email' => $email !== '' ? $email : null,
                    ];

                    $cartOwnerName = $fullName !== '' ? $fullName : ($email !== '' ? $email : null);
                    $cartOwnerEmail = $email !== '' ? $email : null;

                    if ($cartOwnerName !== null && $cartOwnerName !== '') {
                        $cartPayload['user_id'] = $cartOwnerName;
                    }
                }

                if (($cartOwnerName === null || $cartOwnerName === '') && ! empty($cartPayload['guest_token'])) {
                    $cartOwnerName = 'Guest';
                }

                $item['cart'] = $cartPayload;
            }

            if ($model->relationLoaded('product') && $model->product instanceof MerProduct) {
                $product = $model->product;
                $productName = trim((string) $product->name);
                $productSku = trim((string) $product->sku);

                $item['product'] = [
                    'id' => (int) $product->getKey(),
                    'name' => $productName !== '' ? $productName : null,
                    'sku' => $productSku !== '' ? $productSku : null,
                ];

                if ($productName !== '') {
                    $item['product_id'] = $productName;
                    $item['product_name'] = $productName;
                }

                if ($productSku !== '') {
                    $item['product_sku'] = $productSku;
                }
            }

            $item['cart_owner_name'] = $cartOwnerName;
            $item['cart_owner_email'] = $cartOwnerEmail;
        }

        $editRoute = $definition['edit_route'] ?? null;
        $createRoute = $definition['create_route'] ?? null;

        $item['edit_url'] = $editRoute ? $this->safeRoute((string) $editRoute, [$model->getKey()]) : null;
        $item['create_url'] = $createRoute ? $this->safeRoute((string) $createRoute) : null;

        return $item;
    }

    protected function normalizeResourceValue(mixed $value): mixed
    {
        if ($value === null) {
            return null;
        }

        if ($value instanceof \DateTimeInterface) {
            return $value->format(DATE_ATOM);
        }

        if (is_object($value) && method_exists($value, 'getValue')) {
            try {
                return $value->getValue();
            } catch (Throwable) {
                return (string) $value;
            }
        }

        if (is_scalar($value) || is_array($value)) {
            return $value;
        }

        return (string) $value;
    }

    protected function safeRoute(string $routeName, mixed $parameters = []): ?string
    {
        try {
            return route($routeName, $parameters);
        } catch (Throwable) {
            try {
                return route($routeName);
            } catch (Throwable) {
                return null;
            }
        }
    }

    protected function resolveActorId(Request $request): int
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        if ($admin) {
            return (int) $admin->getKey();
        }

        return (int) (User::query()->value('id') ?: 1);
    }

    protected function canManageSuperUsers(Request $request): bool
    {
        $admin = $this->resolveAuthenticatedAdmin($request);

        return $admin ? $this->isMerSuperAdmin($admin) : false;
    }

    protected function availablePermissions(): Collection
    {
        try {
            return collect((new Role())->getAvailablePermissions());
        } catch (Throwable) {
            return collect();
        }
    }

    protected function normalizePermissionFlag(string $flag): string
    {
        return trim(rawurldecode($flag));
    }

    protected function transformPermissionItem(string $flag, array $permission, Collection $roles): array
    {
        $module = (string) (explode('.', $flag)[0] ?? 'general');

        $assignedRoles = $roles
            ->filter(fn (Role $role): bool => ! empty(((array) $role->permissions)[$flag]))
            ->map(fn (Role $role): array => [
                'id' => (int) $role->id,
                'name' => (string) $role->name,
            ])
            ->values();

        $encodedFlag = rawurlencode($flag);

        return [
            'id' => $flag,
            'flag' => $flag,
            'name' => (string) ($permission['name'] ?? $flag),
            'module' => $module,
            'parent_flag' => (string) ($permission['parent_flag'] ?? ''),
            'roles_count' => $assignedRoles->count(),
            'roles' => $assignedRoles->pluck('name')->all(),
            'role_ids' => $assignedRoles->pluck('id')->all(),
            'roles_detail' => $assignedRoles->all(),
            'api' => [
                'show' => url('/api/v1/mer/admin-hub/permissions/' . $encodedFlag),
                'update' => url('/api/v1/mer/admin-hub/permissions/' . $encodedFlag),
                'roles' => url('/api/v1/mer/admin-hub/permissions/' . $encodedFlag . '/roles'),
            ],
        ];
    }

    protected function resolvePermissionFlags(Request $request, string $inputKey = 'permission_flags'): array
    {
        $flags = $request->input($inputKey);

        if (is_string($flags)) {
            $flags = collect(explode(',', $flags))
                ->map(fn (string $flag): string => $this->normalizePermissionFlag($flag))
                ->filter()
                ->values()
                ->all();
        }

        if (! is_array($flags)) {
            return [];
        }

        $availableFlags = $this->availablePermissions()->keys()->flip();

        return collect($flags)
            ->map(fn ($flag): string => $this->normalizePermissionFlag((string) $flag))
            ->filter(fn (string $flag): bool => $flag !== '' && $availableFlags->has($flag))
            ->unique()
            ->mapWithKeys(fn (string $flag): array => [$flag => true])
            ->all();
    }

    protected function resolveAuthenticatedAdmin(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if (! $user instanceof MerCustomer) {
            $user = app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
        }

        if (! $user instanceof MerCustomer) {
            return null;
        }

        return $this->isMerAdmin($user) ? $user : null;
    }

    protected function isMerAdmin(MerCustomer $customer): bool
    {
        if (MerSuperAdmin::isCustomer($customer)) {
            return true;
        }

        $status = Str::lower(trim((string) $customer->status));
        $role = Str::lower(trim((string) $customer->role));

        $isActive = in_array($status, ['active', 'activated'], true);
        $isAdminRole = str_contains($role, 'admin') || str_contains($role, 'super');

        return $isActive && $isAdminRole;
    }

    protected function isMerSuperAdmin(MerCustomer $customer): bool
    {
        return MerSuperAdmin::isCustomer($customer);
    }

    protected function transformMerAdmin(MerCustomer $admin): array
    {
        return [
            'id' => (int) $admin->id,
            'first_name' => (string) ($admin->first_name ?? ''),
            'last_name' => (string) ($admin->last_name ?? ''),
            'name' => (string) $admin->full_name,
            'email' => (string) ($admin->email ?? ''),
            'phone' => (string) ($admin->phone_number ?? ''),
            'phone_number' => (string) ($admin->phone_number ?? ''),
            'city' => (string) ($admin->city ?? ''),
            'country' => (string) ($admin->country ?? ''),
            'zip_code' => (string) ($admin->zip_code ?? ''),
            'address' => (string) ($admin->address ?? ''),
            'status' => (string) ($admin->status ?? 'inactive'),
            'role' => (string) ($admin->role ?? 'admin'),
            'super_user' => $this->isMerSuperAdmin($admin),
            'avatar_url' => $this->resolveMediaPublicUrl($admin->avatar_url),
            'last_login' => optional($admin->last_login_at)->toIso8601String(),
            'created_at' => optional($admin->created_at)->toIso8601String(),
            'updated_at' => optional($admin->updated_at)->toIso8601String(),
        ];
    }

    protected function resolveMediaPublicUrl(?string $rawValue): ?string
    {
        $value = trim((string) $rawValue);

        if ($value === '') {
            return null;
        }

        if (preg_match('/^https?:\\/\\//i', $value)) {
            return $value;
        }

        $normalizedPath = MerMediaStorage::normalizePath($value);

        if (! $normalizedPath) {
            return null;
        }

        return MerMediaStorage::toPublicUrl($normalizedPath) ?? url('/' . ltrim($normalizedPath, '/'));
    }

    protected function transformUser(User $user, bool $withProfileMeta = false): array
    {
        $role = $user->roles->first();

        $payload = [
            'id' => (int) $user->id,
            'first_name' => (string) ($user->first_name ?? ''),
            'last_name' => (string) ($user->last_name ?? ''),
            'name' => (string) $user->name,
            'username' => (string) ($user->username ?? ''),
            'email' => (string) ($user->email ?? ''),
            'phone' => (string) ($user->phone ?? ''),
            'status' => $user->activated ? 'activated' : 'deactivated',
            'super_user' => (bool) $user->isSuperUser(),
            'role_id' => $role ? (int) $role->id : null,
            'role_name' => $role ? (string) $role->name : '',
            'edit_url' => route('users.profile.view', $user->id),
            'created_at' => optional($user->created_at)->toIso8601String(),
            'last_login' => optional($user->last_login)->toIso8601String(),
        ];

        if (! $withProfileMeta) {
            return $payload;
        }

        $payload['avatar_id'] = $user->avatar_id ? (int) $user->avatar_id : null;
        $payload['avatar_url'] = (string) ($user->avatar_url ?? '');
        $payload['designation'] = (string) ($user->getMeta('designation', '') ?? '');
        $payload['city'] = (string) ($user->getMeta('city', '') ?? '');
        $payload['country'] = (string) ($user->getMeta('country', '') ?? '');
        $payload['zip_code'] = (string) ($user->getMeta('zip_code', '') ?? '');

        return $payload;
    }

    protected function normalizeNullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim((string) $value);

        return $normalized !== '' ? $normalized : null;
    }

    protected function normalizeTokenDeviceName(string $name): string
    {
        $normalized = trim($name);
        $lower = Str::lower($normalized);

        if ($normalized === '' || in_array($lower, ['auth-token', 'auth_token'], true)) {
            return 'Web Browser';
        }

        return $normalized;
    }

    protected function transformCustomer(MerCustomer $customer): array
    {
        return [
            'id' => (int) $customer->id,
            'email' => (string) $customer->email,
            'first_name' => (string) ($customer->first_name ?? ''),
            'last_name' => (string) ($customer->last_name ?? ''),
            'full_name' => (string) $customer->full_name,
            'phone_number' => (string) ($customer->phone_number ?? ''),
            'city' => (string) ($customer->city ?? ''),
            'status' => (string) ($customer->status ?? 'inactive'),
            'role' => (string) ($customer->role ?? 'customer'),
            'affiliate_status' => (string) ($customer->affiliate_status ?? 'inactive'),
            'referral_code' => (string) ($customer->referral_code ?? ''),
            'edit_url' => route('mer.customers.edit', $customer->id),
            'created_at' => optional($customer->created_at)->toIso8601String(),
        ];
    }

    protected function transformRole(Role $role): array
    {
        $permissions = collect((array) $role->permissions)
            ->filter(fn ($value): bool => (bool) $value)
            ->keys()
            ->values();

        return [
            'id' => (int) $role->id,
            'name' => (string) $role->name,
            'slug' => (string) $role->slug,
            'description' => (string) ($role->description ?? ''),
            'is_default' => (bool) $role->is_default,
            'permissions_count' => $permissions->count(),
            'permissions' => $permissions->all(),
            'users_count' => (int) ($role->users_count ?? $role->users()->count()),
            'created_by' => (string) optional($role->author)->name,
            'edit_url' => route('roles.edit', $role->id),
            'permissions_api_url' => url('/api/v1/mer/admin-hub/roles/' . $role->id . '/permissions'),
            'api' => [
                'show' => url('/api/v1/mer/admin-hub/roles/' . $role->id),
                'update' => url('/api/v1/mer/admin-hub/roles/' . $role->id),
                'permissions' => url('/api/v1/mer/admin-hub/roles/' . $role->id . '/permissions'),
            ],
            'created_at' => optional($role->created_at)->toIso8601String(),
            'updated_at' => optional($role->updated_at)->toIso8601String(),
        ];
    }

    protected function applyUserActivation(User $user, string $status, ActivateUserService $activateUserService): void
    {
        if ($status === 'activated') {
            $activateUserService->activate($user);

            return;
        }

        if ($status === 'deactivated') {
            $activateUserService->remove($user);
        }
    }

    protected function applyUserSuper(User $user, bool $isSuperUser): void
    {
        $user->super_user = $isSuperUser ? 1 : 0;
        $user->manage_supers = $isSuperUser ? 1 : 0;
        $user->updatePermission(ACL_ROLE_SUPER_USER, $isSuperUser, true);
        $user->updatePermission(ACL_ROLE_MANAGE_SUPERS, $isSuperUser, true);
        $user->save();
    }

    protected function syncCustomerAffiliateState(
        MerCustomer $customer,
        array $data,
        AffiliateService $affiliateService
    ): void {
        $status = (string) ($data['affiliate_status'] ?? $customer->affiliate_status ?? 'inactive');
        $note = isset($data['affiliate_note']) ? (string) $data['affiliate_note'] : null;
        $role = (string) ($data['role'] ?? $customer->role ?? 'customer');

        if ($status === 'active' || ($role === 'affiliate' && $status !== 'rejected')) {
            $affiliateService->approveAffiliate($customer, $note);

            return;
        }

        if ($status === 'pending') {
            $affiliateService->submitAffiliateApplication($customer, $note);

            return;
        }

        if ($status === 'rejected') {
            $affiliateService->rejectAffiliate($customer, $note);

            return;
        }

        $affiliateService->deactivateAffiliate($customer, $note);
    }
}
