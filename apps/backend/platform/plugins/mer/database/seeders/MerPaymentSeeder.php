<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentMethod;
use Botble\Mer\Models\MerPaymentSetting;
use Botble\Mer\Models\MerPaymentTransaction;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class MerPaymentSeeder extends Seeder
{
    public function run(): void
    {
        MerPaymentLog::query()->delete();
        MerPaymentTransaction::query()->delete();
        MerPaymentMethod::query()->delete();

        $methods = [
            ['name' => 'Chuyển khoản Techcombank', 'code' => 'bank_transfer_tcb', 'description' => 'Chuyển khoản nhanh qua Techcombank, hỗ trợ QR 24/7.', 'icon' => 'https://api.vietqr.io/img/TCB.png', 'is_default' => true, 'settings' => ['bank_id' => 'TCB', 'bank_name' => 'Techcombank', 'support_qr' => true]],
            ['name' => 'Chuyển khoản Vietcombank', 'code' => 'bank_transfer_vcb', 'description' => 'Chuyển khoản qua Vietcombank với mã đối soát tự động.', 'icon' => 'https://api.vietqr.io/img/VCB.png', 'is_default' => false, 'settings' => ['bank_id' => 'VCB', 'bank_name' => 'Vietcombank', 'support_qr' => true]],
            ['name' => 'Chuyển khoản MBBank', 'code' => 'bank_transfer_mb', 'description' => 'Kênh chuyển khoản MBBank phù hợp đơn hàng giá trị cao.', 'icon' => 'https://api.vietqr.io/img/MB.png', 'is_default' => false, 'settings' => ['bank_id' => 'MB', 'bank_name' => 'MBBank', 'support_qr' => true]],
            ['name' => 'Chuyển khoản ACB', 'code' => 'bank_transfer_acb', 'description' => 'Thanh toán qua ACB, xác nhận giao dịch linh hoạt.', 'icon' => 'https://api.vietqr.io/img/ACB.png', 'is_default' => false, 'settings' => ['bank_id' => 'ACB', 'bank_name' => 'ACB', 'support_qr' => true]],
            ['name' => 'Chuyển khoản VPBank', 'code' => 'bank_transfer_vpb', 'description' => 'Kênh VPBank cho các đơn hàng bán lẻ toàn quốc.', 'icon' => 'https://api.vietqr.io/img/VPB.png', 'is_default' => false, 'settings' => ['bank_id' => 'VPB', 'bank_name' => 'VPBank', 'support_qr' => true]],
            ['name' => 'Chuyển khoản TPBank', 'code' => 'bank_transfer_tpb', 'description' => 'Chuyển khoản TPBank có thông tin mã đơn tự động.', 'icon' => 'https://api.vietqr.io/img/TPB.png', 'is_default' => false, 'settings' => ['bank_id' => 'TPB', 'bank_name' => 'TPBank', 'support_qr' => true]],
            ['name' => 'Thanh toán khi nhận hàng (COD)', 'code' => 'cod', 'description' => 'Thanh toán tiền mặt khi nhận hàng.', 'icon' => '/images/payment-icons/cod.png', 'is_default' => false, 'settings' => ['max_amount' => 10000000, 'fee_percent' => 2]],
            ['name' => 'Nhận tại cửa hàng', 'code' => 'store_pickup', 'description' => 'Đặt trước và thanh toán tại điểm nhận.', 'icon' => '/images/payment-icons/store-pickup.png', 'is_default' => false, 'settings' => ['store_address' => '171 Hoàng Hoa Thám, Ba Đình, Hà Nội', 'store_hours' => '08:00 - 20:00']],
            ['name' => 'Ví Momo', 'code' => 'wallet_momo', 'description' => 'Thanh toán ví điện tử Momo.', 'icon' => '/images/payment-icons/momo.png', 'is_default' => false, 'settings' => ['provider' => 'momo', 'support_qr' => true]],
            ['name' => 'Ví ZaloPay', 'code' => 'wallet_zalopay', 'description' => 'Thanh toán nhanh bằng ZaloPay.', 'icon' => '/images/payment-icons/zalopay.png', 'is_default' => false, 'settings' => ['provider' => 'zalopay', 'support_qr' => true]],
            ['name' => 'VNPAY QR', 'code' => 'gateway_vnpay', 'description' => 'Thanh toán qua cổng VNPAY QR.', 'icon' => '/images/payment-icons/vnpay.png', 'is_default' => false, 'settings' => ['provider' => 'vnpay', 'support_qr' => true]],
        ];

        $createdMethods = [];

        foreach ($methods as $index => $methodData) {
            $method = MerPaymentMethod::query()->create([
                'name' => $methodData['name'],
                'slug' => Str::slug($methodData['name']),
                'code' => $methodData['code'],
                'description' => $methodData['description'],
                'icon' => $methodData['icon'],
                'is_default' => (bool) $methodData['is_default'],
                'is_enabled' => true,
                'settings' => $methodData['settings'],
                'order' => $index + 1,
            ]);

            $createdMethods[$methodData['code']] = $method;
        }

        MerPaymentSetting::set('bank_info', [
            'bank_id' => 'TCB',
            'bank_name' => 'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)',
            'bank_logo' => 'https://api.vietqr.io/img/TCB.png',
            'account_name' => 'CONG TY CO PHAN ALBA BIO',
            'account_number' => '1125449999',
            'branch' => 'Chi nhánh Hà Nội',
        ], 'Thông tin tài khoản chính nhận thanh toán');

        MerPaymentSetting::set('payment_config', [
            'auto_confirm_timeout' => 3600,
            'allow_partial_payment' => false,
            'require_payment_proof' => true,
            'min_order_amount' => 10000,
            'max_order_amount' => 100000000,
            'retry_window_minutes' => 60,
            'supported_currencies' => ['VND'],
        ], 'Cấu hình chung cho thanh toán Mer');

        $sampleTransactions = [
            ['order_code' => 'ORD-SEN-0001', 'method' => 'bank_transfer_tcb', 'amount' => 1500000, 'status' => 'completed', 'paid_at' => now()->subDays(1)],
            ['order_code' => 'ORD-SEN-0002', 'method' => 'bank_transfer_vcb', 'amount' => 2300000, 'status' => 'completed', 'paid_at' => now()->subDays(2)],
            ['order_code' => 'ORD-SEN-0003', 'method' => 'bank_transfer_mb', 'amount' => 850000, 'status' => 'pending', 'paid_at' => null],
            ['order_code' => 'ORD-SEN-0004', 'method' => 'cod', 'amount' => 450000, 'status' => 'processing', 'paid_at' => null],
            ['order_code' => 'ORD-SEN-0005', 'method' => 'store_pickup', 'amount' => 1200000, 'status' => 'completed', 'paid_at' => now()->subHours(5)],
            ['order_code' => 'ORD-SEN-0006', 'method' => 'wallet_momo', 'amount' => 680000, 'status' => 'completed', 'paid_at' => now()->subHours(9)],
            ['order_code' => 'ORD-SEN-0007', 'method' => 'wallet_zalopay', 'amount' => 520000, 'status' => 'pending', 'paid_at' => null],
            ['order_code' => 'ORD-SEN-0008', 'method' => 'gateway_vnpay', 'amount' => 2990000, 'status' => 'completed', 'paid_at' => now()->subHours(20)],
            ['order_code' => 'ORD-SEN-0009', 'method' => 'bank_transfer_tpb', 'amount' => 780000, 'status' => 'failed', 'paid_at' => null],
            ['order_code' => 'ORD-SEN-0010', 'method' => 'bank_transfer_acb', 'amount' => 960000, 'status' => 'completed', 'paid_at' => now()->subDays(3)],
            ['order_code' => 'ORD-SEN-0011', 'method' => 'bank_transfer_vpb', 'amount' => 415000, 'status' => 'refunded', 'paid_at' => now()->subDays(4)],
            ['order_code' => 'ORD-SEN-0012', 'method' => 'wallet_momo', 'amount' => 1350000, 'status' => 'processing', 'paid_at' => null],
        ];

        $methodCodes = array_keys($createdMethods);
        $statusPool = ['pending', 'processing', 'completed', 'failed', 'refunded'];

        for ($i = 13; $i <= 48; $i++) {
            $status = $statusPool[$i % count($statusPool)];

            $sampleTransactions[] = [
                'order_code' => sprintf('ORD-SEN-%04d', $i),
                'method' => $methodCodes[$i % count($methodCodes)],
                'amount' => (float) (250000 + (($i * 137000) % 4100000)),
                'status' => $status,
                'paid_at' => in_array($status, ['completed', 'refunded'], true)
                    ? now()->subDays(($i % 45) + 1)->subHours($i % 20)
                    : null,
            ];
        }

        foreach ($sampleTransactions as $index => $txnData) {
            $method = $createdMethods[$txnData['method']] ?? null;

            if (! $method) {
                continue;
            }

            $transaction = MerPaymentTransaction::query()->create([
                'order_code' => $txnData['order_code'],
                'payment_method_id' => $method->id,
                'amount' => (float) $txnData['amount'],
                'currency' => 'VND',
                'status' => $txnData['status'],
                'transaction_id' => 'TXN-SEN-' . strtoupper(Str::random(10)),
                'bank_info' => [
                    'method_code' => $method->code,
                    'method_name' => $method->name,
                ],
                'qr_info' => [
                    'enabled' => (bool) data_get($method->settings, 'support_qr', false),
                ],
                'metadata' => [
                    'seed_source' => 'mer_payment_seeder',
                    'sample_index' => $index + 1,
                ],
                'paid_at' => $txnData['paid_at'],
            ]);

            MerPaymentLog::query()->create([
                'transaction_id' => $transaction->id,
                'action' => 'transaction_created',
                'status' => 'success',
                'message' => 'Seeded payment transaction for order ' . $txnData['order_code'],
                'ip_address' => '127.0.0.1',
            ]);

            if (in_array($txnData['status'], ['completed', 'refunded'], true)) {
                MerPaymentLog::query()->create([
                    'transaction_id' => $transaction->id,
                    'action' => $txnData['status'] === 'completed' ? 'payment_confirmed' : 'payment_refunded',
                    'status' => 'success',
                    'message' => $txnData['status'] === 'completed'
                        ? 'Payment confirmed and completed'
                        : 'Payment refunded to customer',
                    'ip_address' => '127.0.0.1',
                ]);
            }
        }

        $this->command?->info(sprintf(
            'Seeded payment data: %d methods, %d transactions, %d logs.',
            count($methods),
            count($sampleTransactions),
            MerPaymentLog::query()->count()
        ));
    }
}
