<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class MerPaymentMethod extends Model
{
    protected $table = 'mer_payment_methods';

    protected $fillable = [
        'name',
        'slug',
        'code',
        'description',
        'icon',
        'is_default',
        'is_enabled',
        'settings',
        'order',
    ];

    protected $casts = [
        'is_default' => 'boolean',
        'is_enabled' => 'boolean',
        'settings' => 'array',
        'order' => 'integer',
    ];

    protected static function boot()
    {
        parent::boot();
        
        static::creating(function ($model) {
            if (empty($model->slug)) {
                $model->slug = Str::slug($model->name);
            }
        });
        
        static::updating(function ($model) {
            if ($model->isDirty('name') && empty($model->slug)) {
                $model->slug = Str::slug($model->name);
            }
        });
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(MerPaymentTransaction::class, 'payment_method_id');
    }
}
