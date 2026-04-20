<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerAffiliateSetting extends BaseModel
{
    protected $table = 'mer_affiliate_settings';

    protected $fillable = [
        'key',
        'value',
        'description',
    ];

    protected $casts = [
        'value' => 'array',
    ];

    public static function get(string $key, $default = null)
    {
        $setting = self::query()->where('key', $key)->first();

        return $setting ? $setting->value : $default;
    }

    public static function set(string $key, $value, ?string $description = null): void
    {
        self::query()->updateOrCreate(
            ['key' => $key],
            [
                'value' => $value,
                'description' => $description,
            ]
        );
    }
}
