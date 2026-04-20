<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class MerRole extends BaseModel
{
    protected $table = 'mer_roles';

    protected $fillable = [
        'name',
        'slug',
        'description',
        'is_system',
    ];

    protected $casts = [
        'is_system' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(
            MerPermission::class,
            'mer_role_permissions',
            'role_id',
            'permission_id'
        )->withTimestamps();
    }

    public function customers(): BelongsToMany
    {
        return $this->belongsToMany(
            MerCustomer::class,
            'mer_customer_roles',
            'role_id',
            'customer_id'
        )->withTimestamps();
    }
}
