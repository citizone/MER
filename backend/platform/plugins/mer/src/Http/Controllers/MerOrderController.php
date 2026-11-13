<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Ecommerce\Models\Order;
use Botble\Ecommerce\Models\OrderAddress;
use Botble\Ecommerce\Models\OrderProduct;
use Botble\Ecommerce\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MerOrderController extends BaseController
{
    public function quickCreate(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_phone' => ['required', 'string', 'max:20'],
            'customer_address' => ['required', 'string', 'max:500'],
            'product_name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric', 'min:0'],
            'qty' => ['required', 'integer', 'min:1'],
            'shipping_amount' => ['nullable', 'numeric', 'min:0'],
            'discount_amount' => ['nullable', 'numeric', 'min:0'],
            'note' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'string', 'in:pending,processing,completed'],
        ]);

        try {
            DB::beginTransaction();

            $price = (float) $validated['price'];
            $qty = (int) $validated['qty'];
            $shippingAmount = (float) ($validated['shipping_amount'] ?? 0);
            $discountAmount = (float) ($validated['discount_amount'] ?? 0);
            $subTotal = $price * $qty;
            $amount = max(0, $subTotal + $shippingAmount - $discountAmount);

            // Tìm hoặc tạo order code
            $code = '#' . (100000 + (Order::query()->max('id') ?? 0) + 1);

            $order = new Order();
            $order->code = $code;
            $order->user_id = 0;
            $order->amount = $amount;
            $order->sub_total = $subTotal;
            $order->shipping_amount = $shippingAmount;
            $order->discount_amount = $discountAmount;
            $order->status = $validated['status'] ?? 'pending';
            $order->description = $validated['note'] ?? null;
            $order->is_finished = true;
            $order->is_confirmed = true;
            $order->token = Str::random(32);
            $order->save();

            // Địa chỉ nhận hàng
            $address = new OrderAddress();
            $address->order_id = $order->id;
            $address->name = $validated['customer_name'];
            $address->phone = $validated['customer_phone'];
            $address->address = $validated['customer_address'];
            $address->country = 'VN';
            $address->city = 'Hồ Chí Minh';
            $address->save();

            // Sản phẩm trong đơn
            $orderProduct = new OrderProduct();
            $orderProduct->order_id = $order->id;
            $orderProduct->product_name = $validated['product_name'];
            $orderProduct->qty = $qty;
            $orderProduct->price = $price;

            // Nếu tìm thấy product tương ứng trong hệ thống
            $existingProduct = Product::query()->where('name', $validated['product_name'])->first();
            if ($existingProduct) {
                $orderProduct->product_id = $existingProduct->id;
                $orderProduct->product_image = $existingProduct->image;
            }
            $orderProduct->save();

            DB::commit();

            return $response
                ->setData(['order_id' => $order->id, 'code' => $order->code])
                ->setMessage(trans('plugins/mer::mer.order_create_success', ['code' => $order->code]));
        } catch (\Throwable $e) {
            DB::rollBack();
            report($e);
            return $response
                ->setError()
                ->setMessage(trans('plugins/mer::mer.order_create_error', ['error' => $e->getMessage()]));
        }
    }

    public function updateStatus(int $id, Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $status = $request->input('status');
        if (!in_array($status, ['pending', 'processing', 'delivering', 'completed', 'canceled'])) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.order_invalid_status'));
        }

        $order = Order::query()->find($id);
        if (!$order) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.order_not_found', ['id' => $id]));
        }

        $order->status = $status;
        if ($status === 'completed') {
            $order->completed_at = now();
        }
        $order->save();

        return $response->setMessage(trans('plugins/mer::mer.order_status_updated', ['code' => $order->code, 'status' => $status]));
    }
}
