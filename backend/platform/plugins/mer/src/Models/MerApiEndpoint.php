<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class MerApiEndpoint extends BaseModel
{
    protected $table = 'mer_api_endpoints';

    protected $fillable = [
        'name',
        'group',
        'method',
        'path',
        'description',
        'permission',
        'parameters',
        'response_sample',
        'is_active',
        'rate_limit',
    ];

    protected $casts = [
        'parameters' => 'array',
        'response_sample' => 'array',
        'is_active' => 'boolean',
        'rate_limit' => 'integer',
    ];

    /**
     * Tự động tạo bảng & nạp các endpoints mặc định nếu chưa có
     */
    public static function ensureTableAndDefaults(): void
    {
        try {
            if (! Schema::hasTable('mer_api_endpoints')) {
                Schema::create('mer_api_endpoints', function (Blueprint $table): void {
                    $table->id();
                    $table->string('name', 255);
                    $table->string('group', 100)->default('general');
                    $table->string('method', 10)->default('GET');
                    $table->string('path', 255);
                    $table->text('description')->nullable();
                    $table->string('permission', 50)->default('read');
                    $table->text('parameters')->nullable();
                    $table->longText('response_sample')->nullable();
                    $table->boolean('is_active')->default(true);
                    $table->integer('rate_limit')->default(60);
                    $table->timestamps();

                    $table->index('group');
                    $table->index('method');
                    $table->index('is_active');
                });
            }

            $defaults = static::getDefaultEndpoints();
            $currentCount = static::query()->count();
            if ($currentCount < count($defaults)) {
                static::seedDefaultEndpoints();
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('[MerApiEndpoint] ensureTableAndDefaults error: ' . $e->getMessage());
        }
    }

    public static function seedDefaultEndpoints(): void
    {
        $defaults = static::getDefaultEndpoints();
        foreach ($defaults as $item) {
            static::query()->updateOrCreate(
                ['method' => $item['method'], 'path' => $item['path']],
                $item
            );
        }
    }

    public static function getDefaultEndpoints(): array
    {
        return \Botble\Mer\Services\DefaultEndpointsService::getAll();
    }
}
