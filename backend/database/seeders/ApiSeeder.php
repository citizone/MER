<?php

namespace Database\Seeders;

use Botble\ACL\Models\User;
use Botble\Base\Supports\BaseSeeder;
use Botble\Setting\Facades\Setting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ApiSeeder extends BaseSeeder
{
    public function run(): void
    {
        // 1. Kích hoạt tính năng RESTful API trong hệ thống Botble
        Setting::set(['api_enabled' => '1'])->save();

        // 2. Tạo API Key chuẩn hóa trong bảng personal_access_tokens (Sanctum)
        if (Schema::hasTable('personal_access_tokens')) {
            $user = User::query()->first();
            $userId = $user ? $user->getKey() : 1;
            $userType = $user ? get_class($user) : 'Botble\ACL\Models\User';

            $tokenKey = env('KEY_API', 'mer_api_key_2026_secret_mercms_shop');
            $tokenHash = hash('sha256', $tokenKey);

            DB::table('personal_access_tokens')->updateOrInsert(
                ['name' => 'MER CMS API Gateway Token'],
                [
                    'tokenable_type' => $userType,
                    'tokenable_id' => $userId,
                    'token' => $tokenHash,
                    'abilities' => json_encode(['*']),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]
            );
        }
    }
}

