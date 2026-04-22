<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Botble\Mer\Support\MerSuperAdmin;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Schema;

class MerCustomer extends BaseModel implements AuthenticatableContract
{
    use Notifiable, SoftDeletes, Authenticatable, HasMerExchangeScope;

    protected $table = 'mer_customers';

    protected $fillable = [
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
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'email_verified_at' => 'datetime',
        'last_login_at' => 'datetime',
        'affiliate_requested_at' => 'datetime',
        'affiliate_approved_at' => 'datetime',
        'affiliate_rejected_at' => 'datetime',
        'commission_minimum_bypass_by_admin' => 'boolean',
        'commission_minimum_bypass_at' => 'datetime',
        'commission_pending_balance' => 'decimal:2',
        'commission_balance' => 'decimal:2',
        'lifetime_commission_earned' => 'decimal:2',
        'total_payout_amount' => 'decimal:2',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'deleted_at' => 'datetime',
    ];

    protected ?MerAccessToken $currentAccessToken = null;
    protected static ?bool $supportsMerIamTables = null;

    public function activityLogs(): HasMany
    {
        return $this->hasMany(MerCustomerActivityLog::class, 'customer_id');
    }

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function referrals(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function affiliateLinks(): HasMany
    {
        return $this->hasMany(MerAffiliateLink::class, 'customer_id');
    }

    public function affiliateCommissions(): HasMany
    {
        return $this->hasMany(MerAffiliateCommission::class, 'beneficiary_id');
    }

    public function purchasedCommissions(): HasMany
    {
        return $this->hasMany(MerAffiliateCommission::class, 'buyer_id');
    }

    public function affiliatePayouts(): HasMany
    {
        return $this->hasMany(MerAffiliatePayout::class, 'customer_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(MerOrder::class, 'customer_id');
    }

    public function tokens(): HasMany
    {
        return $this->hasMany(MerAccessToken::class, 'customer_id');
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(
            MerRole::class,
            'mer_customer_roles',
            'customer_id',
            'role_id'
        )->withTimestamps();
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(
            MerPermission::class,
            'mer_customer_permissions',
            'customer_id',
            'permission_id'
        )->withTimestamps();
    }

    public function cart(): HasOne
    {
        return $this->hasOne(MerCart::class, 'user_id');
    }

    public function getFullNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    public function getAffiliateStatusLabelAttribute(): string
    {
        return match ($this->affiliate_status) {
            'pending' => 'Pending Approval',
            'active' => 'Active Affiliate',
            'rejected' => 'Rejected',
            default => 'Inactive',
        };
    }

    public function getIsAffiliateActiveAttribute(): bool
    {
        return $this->status === 'active'
            && in_array($this->role, ['affiliate', 'admin'], true)
            && $this->affiliate_status === 'active';
    }

    public function touchLastLoginAt(): void
    {
        if (! static::supportsLastLoginAtColumn()) {
            return;
        }

        $this->forceFill([
            'last_login_at' => now(),
        ])->save();
    }

    protected static function supportsLastLoginAtColumn(): bool
    {
        static $supportsLastLoginAt;

        if ($supportsLastLoginAt !== null) {
            return $supportsLastLoginAt;
        }

        return $supportsLastLoginAt = Schema::hasTable('mer_customers')
            && Schema::hasColumn('mer_customers', 'last_login_at');
    }

    public function currentAccessToken(): ?MerAccessToken
    {
        return $this->currentAccessToken;
    }

    public function isActiveMerAccount(): bool
    {
        $status = strtolower(trim((string) $this->status));

        return in_array($status, ['active', 'activated'], true);
    }

    public function isMerAdmin(): bool
    {
        if (! $this->isActiveMerAccount()) {
            return false;
        }

        if (MerSuperAdmin::isCustomer($this)) {
            return true;
        }

        if ($this->hasAnyRoleSlug(['mer_admin', 'mer_super_admin'])) {
            return true;
        }

        $legacyRole = strtolower(trim((string) $this->role));

        return $legacyRole === 'admin'
            || $legacyRole === 'super_admin'
            || str_contains($legacyRole, 'admin')
            || str_contains($legacyRole, 'super');
    }

    public function hasAnyRoleSlug(array $roleSlugs): bool
    {
        $normalizedSlugs = collect($roleSlugs)
            ->map(fn (mixed $slug): string => strtolower(trim((string) $slug)))
            ->filter()
            ->values()
            ->all();

        if ($normalizedSlugs === []) {
            return false;
        }

        if (static::supportsMerIamTables()) {
            $loadedRoles = $this->relationLoaded('roles')
                ? $this->roles
                : $this->roles()->get(['slug']);

            $roleSlugSet = $loadedRoles
                ->pluck('slug')
                ->map(fn (mixed $slug): string => strtolower(trim((string) $slug)))
                ->filter()
                ->values()
                ->all();

            if (array_intersect($normalizedSlugs, $roleSlugSet) !== []) {
                return true;
            }
        }

        $legacyRole = strtolower(trim((string) $this->role));

        return in_array($legacyRole, $normalizedSlugs, true);
    }

    public function hasMerPermission(string $permissionFlag): bool
    {
        $normalizedFlag = strtolower(trim($permissionFlag));

        if ($normalizedFlag === '') {
            return false;
        }

        if (! $this->isActiveMerAccount()) {
            return false;
        }

        if ($this->isMerAdmin()) {
            return true;
        }

        if (! static::supportsMerIamTables()) {
            return false;
        }

        if ($this->relationLoaded('permissions') && $this->permissions->contains(
            fn (MerPermission $permission): bool => strtolower(trim((string) $permission->flag)) === $normalizedFlag
        )) {
            return true;
        }

        $hasDirectPermission = $this->permissions()
            ->whereRaw('LOWER(flag) = ?', [$normalizedFlag])
            ->exists();

        if ($hasDirectPermission) {
            return true;
        }

        return $this->roles()
            ->whereHas('permissions', fn ($query) => $query->whereRaw('LOWER(flag) = ?', [$normalizedFlag]))
            ->exists();
    }

    public function setCurrentAccessToken(?MerAccessToken $accessToken): self
    {
        $this->currentAccessToken = $accessToken;

        return $this;
    }

    protected static function supportsMerIamTables(): bool
    {
        if (static::$supportsMerIamTables !== null) {
            return static::$supportsMerIamTables;
        }

        return static::$supportsMerIamTables = Schema::hasTable('mer_roles')
            && Schema::hasTable('mer_permissions')
            && Schema::hasTable('mer_customer_roles')
            && Schema::hasTable('mer_customer_permissions')
            && Schema::hasTable('mer_role_permissions');
    }
}
