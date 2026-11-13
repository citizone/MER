<?php

namespace Database\Seeders;

use Botble\ACL\Models\User;
use Botble\Base\Supports\BaseSeeder;
use Botble\Setting\Facades\Setting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

class ApiSeeder extends BaseSeeder
{
    public function run(): void
    {
        // 1. Kích hoạt tính năng RESTful API trong hệ thống Botble
        Setting::set(['api_enabled' => '1'])->save();

        // 2. Bảo mật tài khoản Superadmin cấp cao
        $adminEmail = env('ADMIN_EMAIL', 'admin@mercms.shop');
        $adminUsername = env('CMS_DEMO_ACCOUNT_USERNAME', env('ADMIN_USERNAME', 'admin'));
        $adminPassword = env('CMS_DEMO_ACCOUNT_PASSWORD', env('ADMIN_PASSWORD', 'MerCMS_2026!Sec_61301303E0E2677325E502EED01285F2#'));

        $user = User::query()->first();
        if ($user) {
            $user->update([
                'email' => $adminEmail,
                'username' => $adminUsername,
                'password' => Hash::make($adminPassword),
                'super_user' => 1,
                'manage_supers' => 1,
            ]);
        }

        // 3. Tạo API Key chuẩn hóa trong bảng personal_access_tokens (Sanctum) với entropy cao
        if (Schema::hasTable('personal_access_tokens')) {
            $userId = $user ? $user->getKey() : 1;
            $userType = $user ? get_class($user) : 'Botble\ACL\Models\User';

            $tokenKey = env('KEY_API', 'mer_live_sec_5d6dbd1b146025d282b0154a7dc6e793b53be04e432c9ab1e7d7948713b0ef2e');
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
