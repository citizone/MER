<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderItem;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerOrderSetting;
use Botble\Mer\Models\MerProduct;
use Illuminate\Database\Seeder;

class MerOrderSeeder extends Seeder
{
    public function run(): void
    {
        MerOrderLog::query()->delete();
        MerOrderItem::query()->delete();
        MerOrder::query()->delete();

        MerOrderSetting::query()->updateOrCreate(
            ['key' => 'shipping_config'],
            [
                'value' => [
                    'default_fee' => 20000,
                    'free_shipping_threshold' => 500000,
                    'store_address' => 'Số 171 Hoàng Hoa Thám, Phường Ngọc Hà, Quận Ba Đình, Hà Nội',
                ],
                'description' => 'Shipping configuration',
            ]
        );

        MerOrderSetting::query()->updateOrCreate(
            ['key' => 'fulfillment_config'],
            [
                'value' => [
                    'auto_confirm_minutes' => 30,
                    'allow_store_pickup' => true,
                ],
                'description' => 'Order fulfillment defaults',
            ]
        );

        MerOrderSetting::query()->updateOrCreate(
            ['key' => 'notification_config'],
            [
                'value' => [
                    'sms_enabled' => true,
                    'email_enabled' => true,
                ],
                'description' => 'Order notification defaults',
            ]
        );

        $products = MerProduct::query()->where('status', 'published')->take(30)->get();

        if ($products->count() < 10) {
            $this->call(MerProductSeeder::class);
            $products = MerProduct::query()->where('status', 'published')->take(30)->get();
        }

        if ($products->isEmpty()) {
            $this->command?->warn('No products found. Skip MerOrderSeeder.');
            return;
        }

        $customers = MerCustomer::query()
            ->whereNotIn('role', ['admin', 'super_admin'])
            ->orderBy('id')
            ->take(60)
            ->get();

        if ($customers->count() < 20) {
            $this->call(MerCustomerSeeder::class);
            $customers = MerCustomer::query()
                ->whereNotIn('role', ['admin', 'super_admin'])
                ->orderBy('id')
                ->take(60)
                ->get();
        }

        if ($customers->isEmpty()) {
            $this->command?->warn('No customers found. Skip MerOrderSeeder.');
            return;
        }

        $statuses = ['pending', 'confirmed', 'processing', 'shipping', 'completed', 'canceled'];
        $paymentStatuses = ['unpaid', 'paid'];
        $shippingMethods = ['delivery', 'store_pickup'];
        $paymentMethods = [
            'Chuyển khoản Techcombank',
            'Chuyển khoản Vietcombank',
            'Chuyển khoản MBBank',
            'Thanh toán khi nhận hàng',
            'Ví Momo',
        ];

        $streets = ['Hoàng Hoa Thám', 'Láng Hạ', 'Nguyễn Trãi', 'Trần Duy Hưng', 'Bạch Mai', 'Phạm Văn Đồng'];
        $cities = ['Hà Nội', 'Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ'];
        $notes = [
            null,
            'Giao giờ hành chính',
            'Liên hệ trước khi giao',
            'Để hàng tại quầy lễ tân',
            'Khách kiểm hàng trước khi thanh toán',
        ];

        for ($i = 1; $i <= 72; $i++) {
            $customer = $customers->random();
            $status = $statuses[array_rand($statuses)];
            $paymentStatus = $paymentStatuses[array_rand($paymentStatuses)];
            $shippingMethod = $shippingMethods[array_rand($shippingMethods)];
            $paymentMethod = $paymentMethods[array_rand($paymentMethods)];

            $itemCount = random_int(1, min(4, $products->count()));
            $orderProducts = $products->random($itemCount);

            if ($orderProducts instanceof MerProduct) {
                $orderProducts = collect([$orderProducts]);
            }

            $subTotal = 0;
            $items = [];

            foreach ($orderProducts as $product) {
                $qty = random_int(1, 3);
                $unitPrice = $product->sale_price !== null ? (float) $product->sale_price : (float) $product->price;
                $lineTotal = $unitPrice * $qty;

                $subTotal += $lineTotal;

                $items[] = [
                    'product' => $product,
                    'qty' => $qty,
                    'price' => $unitPrice,
                    'sub_total' => $lineTotal,
                ];
            }

            $shippingFee = $shippingMethod === 'store_pickup' ? 0 : 20000;
            $discount = $subTotal >= 1500000 ? 80000 : ($subTotal >= 800000 ? 40000 : 0);
            $total = max(0, $subTotal + $shippingFee - $discount);

            $createdAt = now()->subDays(random_int(0, 90))->subHours(random_int(0, 23));
            $confirmedAt = in_array($status, ['confirmed', 'processing', 'shipping', 'completed'], true)
                ? $createdAt->copy()->addHours(random_int(1, 8))
                : null;
            $completedAt = $status === 'completed' ? $createdAt->copy()->addDays(random_int(1, 3)) : null;
            $canceledAt = $status === 'canceled' ? $createdAt->copy()->addHours(random_int(2, 10)) : null;

            $order = MerOrder::query()->create([
                'order_code' => sprintf('MER-ODR-%05d', $i),
                'customer_id' => $customer->id,
                'customer_name' => $customer->full_name ?: $customer->email,
                'customer_phone' => $customer->phone_number ?: '0900000000',
                'customer_email' => $customer->email,
                'shipping_address' => sprintf('Số %d %s, %s', random_int(1, 999), $streets[array_rand($streets)], $cities[array_rand($cities)]),
                'shipping_method' => $shippingMethod,
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentStatus,
                'status' => $status,
                'sub_total' => $subTotal,
                'shipping_fee' => $shippingFee,
                'discount' => $discount,
                'total' => $total,
                'note' => $notes[array_rand($notes)],
                'confirmed_at' => $confirmedAt,
                'completed_at' => $completedAt,
                'canceled_at' => $canceledAt,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

            foreach ($items as $line) {
                /** @var MerProduct $product */
                $product = $line['product'];

                MerOrderItem::query()->create([
                    'order_id' => $order->id,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_sku' => $product->sku,
                    'qty' => $line['qty'],
                    'price' => $line['price'],
                    'sub_total' => $line['sub_total'],
                    'created_at' => $createdAt,
                    'updated_at' => $createdAt,
                ]);
            }

            MerOrderLog::query()->create([
                'order_id' => $order->id,
                'action' => 'order_created',
                'status' => 'success',
                'message' => 'Order created by seeder',
                'ip_address' => '127.0.0.1',
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ]);

            if ($confirmedAt) {
                MerOrderLog::query()->create([
                    'order_id' => $order->id,
                    'action' => 'status_updated',
                    'status' => 'success',
                    'message' => 'Status changed to ' . $status,
                    'ip_address' => '127.0.0.1',
                    'created_at' => $confirmedAt,
                    'updated_at' => $confirmedAt,
                ]);
            }

            if ($paymentStatus === 'paid') {
                $paidAt = $confirmedAt ?: $createdAt->copy()->addHours(1);

                MerOrderLog::query()->create([
                    'order_id' => $order->id,
                    'action' => 'payment_updated',
                    'status' => 'success',
                    'message' => 'Payment status changed to paid',
                    'ip_address' => '127.0.0.1',
                    'created_at' => $paidAt,
                    'updated_at' => $paidAt,
                ]);
            }
        }

        $this->command?->info('Seeded Mer orders: 72 items with order details and logs.');
    }
}
