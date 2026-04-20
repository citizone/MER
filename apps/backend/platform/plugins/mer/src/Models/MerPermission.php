<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class MerPermission extends BaseModel
{
    protected $table = 'mer_permissions';

    protected $fillable = [
        'name',
        'flag',
        'description',
        'group_name',
        'is_system',
    ];

    protected $casts = [
        'is_system' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(
            MerRole::class,
            'mer_role_permissions',
            'permission_id',
            'role_id'
        )->withTimestamps();
    }

    public function customers(): BelongsToMany
    {
        return $this->belongsToMany(
            MerCustomer::class,
            'mer_customer_permissions',
            'permission_id',
            'customer_id'
        )->withTimestamps();
    }
}
