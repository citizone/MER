<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;

class MerPaymentSetting extends Model
{
    protected $table = 'mer_payment_settings';

    protected $fillable = ['key', 'value', 'description'];

    protected $casts = ['value' => 'array'];

    public static function get(string $key, $default = null)
    {
        $setting = self::where('key', $key)->first();
        return $setting ? $setting->value : $default;
    }

    public static function set(string $key, $value, ?string $description = null): void
    {
        self::updateOrCreate(
            ['key' => $key],
            ['value' => $value, 'description' => $description]
        );
    }
}
