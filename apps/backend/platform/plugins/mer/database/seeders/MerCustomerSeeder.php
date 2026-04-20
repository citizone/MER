<?php

namespace Botble\Mer\Database\Seeders;

use Botble\ACL\Models\User;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerCustomerSeeder extends Seeder
{
    public function run(): void
    {
        MerCustomerActivityLog::query()->delete();

        MerCustomer::query()->withTrashed()->get()->each(function (MerCustomer $customer): void {
            $customer->forceDelete();
        });

        $customers = [
            ['email' => 'anh.nguyen@mer.demo', 'first_name' => 'Anh', 'last_name' => 'Nguyễn', 'phone_number' => '0901000001', 'city' => 'Hà Nội', 'address' => '171 Hoàng Hoa Thám, Ngọc Hà, Ba Đình', 'country' => 'Việt Nam', 'zip_code' => '100000', 'status' => 'active'],
            ['email' => 'binh.tran@mer.demo', 'first_name' => 'Bình', 'last_name' => 'Trần', 'phone_number' => '0901000002', 'city' => 'Hồ Chí Minh', 'address' => '18 Nguyễn Huệ, Quận 1', 'country' => 'Việt Nam', 'zip_code' => '700000', 'status' => 'active'],
            ['email' => 'chi.le@mer.demo', 'first_name' => 'Chi', 'last_name' => 'Lê', 'phone_number' => '0901000003', 'city' => 'Đà Nẵng', 'address' => '20 Bạch Đằng, Hải Châu', 'country' => 'Việt Nam', 'zip_code' => '550000', 'status' => 'active'],
            ['email' => 'dung.pham@mer.demo', 'first_name' => 'Dung', 'last_name' => 'Phạm', 'phone_number' => '0901000004', 'city' => 'Cần Thơ', 'address' => '12 Hòa Bình, Ninh Kiều', 'country' => 'Việt Nam', 'zip_code' => '900000', 'status' => 'active'],
            ['email' => 'hieu.hoang@mer.demo', 'first_name' => 'Hiếu', 'last_name' => 'Hoàng', 'phone_number' => '0901000005', 'city' => 'Hải Phòng', 'address' => '9 Lạch Tray, Ngô Quyền', 'country' => 'Việt Nam', 'zip_code' => '180000', 'status' => 'active'],
            ['email' => 'khanh.do@mer.demo', 'first_name' => 'Khánh', 'last_name' => 'Đỗ', 'phone_number' => '0901000006', 'city' => 'Nha Trang', 'address' => '77 Trần Phú, Lộc Thọ', 'country' => 'Việt Nam', 'zip_code' => '650000', 'status' => 'active'],
            ['email' => 'linh.vo@mer.demo', 'first_name' => 'Linh', 'last_name' => 'Võ', 'phone_number' => '0901000007', 'city' => 'Huế', 'address' => '41 Lê Lợi, Phú Hội', 'country' => 'Việt Nam', 'zip_code' => '530000', 'status' => 'active'],
            ['email' => 'minh.bui@mer.demo', 'first_name' => 'Minh', 'last_name' => 'Bùi', 'phone_number' => '0901000008', 'city' => 'Quảng Ninh', 'address' => '22 Hạ Long, Bãi Cháy', 'country' => 'Việt Nam', 'zip_code' => '200000', 'status' => 'active'],
            ['email' => 'nam.dang@mer.demo', 'first_name' => 'Nam', 'last_name' => 'Đặng', 'phone_number' => '0901000009', 'city' => 'Bắc Ninh', 'address' => '68 Kinh Dương Vương, Võ Cường', 'country' => 'Việt Nam', 'zip_code' => '220000', 'status' => 'active'],
            ['email' => 'oanh.ly@mer.demo', 'first_name' => 'Oanh', 'last_name' => 'Lý', 'phone_number' => '0901000010', 'city' => 'Vũng Tàu', 'address' => '5 Thùy Vân, Phường 2', 'country' => 'Việt Nam', 'zip_code' => '790000', 'status' => 'inactive'],
            ['email' => 'phuc.truong@mer.demo', 'first_name' => 'Phúc', 'last_name' => 'Trương', 'phone_number' => '0901000011', 'city' => 'Bình Dương', 'address' => '32 Đại lộ Bình Dương, Thủ Dầu Một', 'country' => 'Việt Nam', 'zip_code' => '820000', 'status' => 'active'],
            ['email' => 'quynh.ngo@mer.demo', 'first_name' => 'Quỳnh', 'last_name' => 'Ngô', 'phone_number' => '0901000012', 'city' => 'Đồng Nai', 'address' => '15 Phạm Văn Thuận, Biên Hòa', 'country' => 'Việt Nam', 'zip_code' => '810000', 'status' => 'inactive'],
        ];

        $password = Hash::make('Mer@12345');
        $superAdminPassword = (string) env('MER_SUPER_ADMIN_PASSWORD', 'Phuc.Dev@Mer#2026!X7qL9vT2');
        $activityTimestamp = now();

        $appendActivityLog = static function (
            MerCustomer $customer,
            string $action,
            string $description,
            array $metadata = []
        ) use (&$activityTimestamp): void {
            MerCustomerActivityLog::query()->create([
                'customer_id' => $customer->id,
                'action' => $action,
                'ip_address' => '127.0.0.1',
                'user_agent' => 'MerSeeder/Customer',
                'description' => $description,
                'metadata' => array_merge(['source' => 'mer_customer_seeder'], $metadata),
                'created_at' => $activityTimestamp,
            ]);

            $activityTimestamp = $activityTimestamp->copy()->subSeconds(40);
        };

        $generatedCustomers = [];
        $firstNames = ['An', 'Bao', 'Cuong', 'Diep', 'Giang', 'Ha', 'Khoa', 'Lam', 'Nhi', 'Phuong', 'Quang', 'Trang'];
        $lastNames = ['Do', 'Nguyen', 'Tran', 'Le', 'Pham', 'Vu', 'Ho', 'Bui', 'Ngo', 'Dang', 'Ly', 'Vo'];
        $cities = ['Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ', 'Nha Trang', 'Huế', 'Bình Dương', 'Đồng Nai', 'Quảng Ninh'];
        $streets = ['Nguyễn Huệ', 'Lê Lợi', 'Trần Phú', 'Hai Bà Trưng', 'Phan Chu Trinh', 'Điện Biên Phủ', 'Lý Thường Kiệt', 'Pasteur'];

        for ($i = 1; $i <= 28; $i++) {
            $firstName = $firstNames[$i % count($firstNames)];
            $lastName = $lastNames[($i * 2) % count($lastNames)];
            $city = $cities[$i % count($cities)];
            $role = $i % 9 === 0 ? 'affiliate' : 'customer';
            $affiliateStatus = $role === 'affiliate'
                ? ($i % 3 === 0 ? 'pending' : 'active')
                : 'inactive';

            $generatedCustomers[] = [
                'email' => strtolower(sprintf('%s.%s.%02d@mer.demo', $firstName, $lastName, $i)),
                'first_name' => $firstName,
                'last_name' => $lastName,
                'phone_number' => sprintf('0912%06d', $i),
                'city' => $city,
                'address' => sprintf('%d %s, %s', 80 + $i, $streets[$i % count($streets)], $city),
                'country' => 'Việt Nam',
                'zip_code' => sprintf('%06d', 100000 + ($i * 173)),
                'status' => $i % 7 === 0 ? 'inactive' : 'active',
                'role' => $role,
                'affiliate_status' => $affiliateStatus,
                'referral_code' => $role === 'affiliate' ? strtoupper(sprintf('AFFMER%03d', $i)) : null,
                'commission_pending_balance' => $role === 'affiliate' ? (float) (($i % 5 + 1) * 45000) : 0,
                'commission_balance' => $role === 'affiliate' ? (float) (($i % 4 + 1) * 120000) : 0,
                'lifetime_commission_earned' => $role === 'affiliate' ? (float) (550000 + ($i * 28000)) : 0,
                'total_payout_amount' => $role === 'affiliate' ? (float) (($i % 3) * 180000) : 0,
            ];
        }

        $customers = array_merge($customers, $generatedCustomers);

        $admin = MerCustomer::query()->create([
            'email' => 'admin@mer.demo',
            'first_name' => 'MER',
            'last_name' => 'Admin',
            'phone_number' => '0901999999',
            'city' => 'Hà Nội',
            'address' => 'MER Admin Workspace',
            'country' => 'Việt Nam',
            'zip_code' => '100000',
            'password' => $password,
            'status' => 'active',
            'role' => 'admin',
            'affiliate_status' => 'inactive',
            'commission_pending_balance' => 0,
            'commission_balance' => 0,
            'lifetime_commission_earned' => 0,
            'total_payout_amount' => 0,
        ]);

        $superAdmin = MerCustomer::query()->create([
            'email' => 'phuc.pham.dev@gmail.com',
            'first_name' => 'Phuc',
            'last_name' => 'Pham',
            'phone_number' => '0901888999',
            'city' => 'Hà Nội',
            'address' => 'MER Super Admin Workspace',
            'country' => 'Việt Nam',
            'zip_code' => '100000',
            'password' => Hash::make($superAdminPassword),
            'status' => 'active',
            'role' => 'super_admin',
            'affiliate_status' => 'active',
            'referral_code' => 'SUPERPHUC26',
            'commission_pending_balance' => 250000,
            'commission_balance' => 1500000,
            'lifetime_commission_earned' => 3200000,
            'total_payout_amount' => 900000,
        ]);

        $this->syncBotbleSuperAdminUser(
            email: 'phuc.pham.dev@gmail.com',
            password: $superAdminPassword
        );

        $appendActivityLog(
            $superAdmin,
            'seeded_super_admin',
            'MER super admin account seeded for secured API workspace login',
            ['role' => 'super_admin']
        );
        $appendActivityLog(
            $admin,
            'seeded_admin',
            'MER admin account seeded for API workspace login',
            ['role' => 'admin']
        );

        foreach ($customers as $index => $customerData) {
            $customer = MerCustomer::query()->create(array_merge($customerData, [
                'password' => $password,
                'role' => (string) ($customerData['role'] ?? 'customer'),
                'affiliate_status' => (string) ($customerData['affiliate_status'] ?? 'inactive'),
                'commission_pending_balance' => (float) ($customerData['commission_pending_balance'] ?? 0),
                'commission_balance' => (float) ($customerData['commission_balance'] ?? 0),
                'lifetime_commission_earned' => (float) ($customerData['lifetime_commission_earned'] ?? 0),
                'total_payout_amount' => (float) ($customerData['total_payout_amount'] ?? 0),
            ]));

            $appendActivityLog(
                $customer,
                'seeded',
                'Customer seeded from MER dataset #' . ($index + 1),
                ['role' => (string) ($customerData['role'] ?? 'customer')]
            );
        }

        $this->command?->info(sprintf(
            'Seeded Mer customers: %d items (includes admin + super admin). Super admin email: phuc.pham.dev@gmail.com',
            count($customers) + 2
        ));
    }

    protected function syncBotbleSuperAdminUser(string $email, string $password): void
    {
        if (! class_exists(User::class) || ! Schema::hasTable('users')) {
            return;
        }

        /** @var User $user */
        $user = User::query()->where('email', $email)->first() ?? new User();

        if (! $user->exists) {
            $user->email = $email;
            $user->username = 'phuc-mer-super-admin';
        }

        $user->first_name = 'Phuc';
        $user->last_name = 'Pham';
        $user->super_user = 1;
        $user->manage_supers = 1;

        $permissions = is_array($user->permissions) ? $user->permissions : [];
        $permissions['superuser'] = true;
        $user->permissions = $permissions;

        if (! $user->exists || ! Hash::check($password, (string) $user->password)) {
            $user->password = Hash::make($password);
        }

        $user->save();

        if (Schema::hasTable('activations')) {
            $activation = DB::table('activations')
                ->where('user_id', $user->getKey())
                ->orderByDesc('id')
                ->first();

            $payload = [
                'code' => Str::random(48),
                'completed' => 1,
                'completed_at' => now(),
                'updated_at' => now(),
            ];

            if ($activation) {
                DB::table('activations')
                    ->where('id', $activation->id)
                    ->update($payload);
            } else {
                DB::table('activations')->insert(array_merge($payload, [
                    'user_id' => $user->getKey(),
                    'created_at' => now(),
                ]));
            }
        }
    }
}
