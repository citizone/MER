<?php

namespace Botble\Mer\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MerCheckoutDiscountService
{
    protected ?bool $discountStorageAvailable = null;

    public function normalizeCouponCode(?string $couponCode): ?string
    {
        $normalized = strtoupper(trim((string) $couponCode));

        return $normalized !== '' ? $normalized : null;
    }

    public function previewCoupon(?string $couponCode, float $subTotal): array
    {
        $code = $this->normalizeCouponCode($couponCode);

        if (! $code) {
            return $this->emptyResult();
        }

        $discount = $this->findDiscountByCode($code, false);

        if (! $discount) {
            return $this->invalidResult($code, 'Mã giảm giá không tồn tại.');
        }

        return $this->evaluateDiscount($discount, $subTotal, $code);
    }

    public function consumeCoupon(?string $couponCode, float $subTotal): array
    {
        $code = $this->normalizeCouponCode($couponCode);

        if (! $code) {
            return $this->emptyResult();
        }

        $discount = $this->findDiscountByCode($code, true);

        if (! $discount) {
            return $this->invalidResult($code, 'Mã giảm giá không tồn tại.');
        }

        $evaluation = $this->evaluateDiscount($discount, $subTotal, $code);

        if (! ($evaluation['is_valid'] ?? false)) {
            return $evaluation;
        }

        if ($discount->quantity !== null) {
            DB::table('mer_discounts')
                ->where('id', (int) $discount->id)
                ->update([
                    'total_used' => DB::raw('total_used + 1'),
                    'updated_at' => now(),
                ]);

            $currentLeft = $evaluation['left_quantity'];
            $evaluation['left_quantity'] = is_int($currentLeft) ? max($currentLeft - 1, 0) : $currentLeft;
            $evaluation['total_used'] = (int) ($evaluation['total_used'] ?? 0) + 1;
        }

        return $evaluation;
    }

    protected function findDiscountByCode(string $code, bool $lockForUpdate): ?object
    {
        if (! $this->isDiscountStorageAvailable()) {
            return null;
        }

        $query = DB::table('mer_discounts')
            ->select([
                'id',
                'title',
                'code',
                'type',
                'type_option',
                'value',
                'quantity',
                'total_used',
                'min_order_price',
                'start_date',
                'end_date',
                'display_at_checkout',
            ])
            ->whereRaw('UPPER(code) = ?', [$code])
            ->limit(1);

        if ($lockForUpdate) {
            $query->lockForUpdate();
        }

        return $query->first();
    }

    protected function isDiscountStorageAvailable(): bool
    {
        if ($this->discountStorageAvailable !== null) {
            return $this->discountStorageAvailable;
        }

        $this->discountStorageAvailable = Schema::hasTable('mer_discounts');

        return $this->discountStorageAvailable;
    }

    protected function evaluateDiscount(object $discount, float $subTotal, string $normalizedCode): array
    {
        $safeSubTotal = max(0, round((float) $subTotal, 2));
        $now = now();
        $startDate = $discount->start_date ? Carbon::parse($discount->start_date) : null;
        $endDate = $discount->end_date ? Carbon::parse($discount->end_date) : null;
        $quantity = $discount->quantity !== null ? (int) $discount->quantity : null;
        $totalUsed = (int) ($discount->total_used ?? 0);
        $leftQuantity = $quantity === null ? null : max($quantity - $totalUsed, 0);
        $minOrderPrice = $discount->min_order_price !== null ? (float) $discount->min_order_price : 0;

        if (! (bool) ($discount->display_at_checkout ?? false)) {
            return $this->invalidResult($normalizedCode, 'Mã giảm giá chưa được bật tại checkout.');
        }

        if ($startDate && $startDate->greaterThan($now)) {
            return $this->invalidResult($normalizedCode, 'Mã giảm giá chưa tới thời gian áp dụng.');
        }

        if ($endDate && $endDate->lessThan($now)) {
            return $this->invalidResult($normalizedCode, 'Mã giảm giá đã hết hạn.');
        }

        if ($quantity !== null && $totalUsed >= $quantity) {
            return $this->invalidResult($normalizedCode, 'Mã giảm giá đã hết lượt sử dụng.');
        }

        if ($minOrderPrice > 0 && $safeSubTotal < $minOrderPrice) {
            return $this->invalidResult(
                $normalizedCode,
                sprintf(
                    'Đơn hàng cần tối thiểu %s để áp dụng mã này.',
                    number_format($minOrderPrice, 0, ',', '.')
                )
            );
        }

        $discountAmount = $this->calculateDiscountAmount(
            (string) ($discount->type_option ?? 'amount'),
            (float) ($discount->value ?? 0),
            $safeSubTotal
        );

        if ($discountAmount <= 0) {
            return $this->invalidResult($normalizedCode, 'Mã giảm giá không hợp lệ.');
        }

        return [
            'is_valid' => true,
            'message' => null,
            'discount_id' => (int) $discount->id,
            'code' => $normalizedCode,
            'title' => (string) ($discount->title ?? ''),
            'type' => (string) ($discount->type ?? ''),
            'type_option' => (string) ($discount->type_option ?? 'amount'),
            'value' => (float) ($discount->value ?? 0),
            'min_order_price' => $minOrderPrice,
            'quantity' => $quantity,
            'total_used' => $totalUsed,
            'left_quantity' => $leftQuantity,
            'discount_amount' => $discountAmount,
        ];
    }

    protected function calculateDiscountAmount(string $typeOption, float $value, float $subTotal): float
    {
        $safeSubTotal = max(0, round((float) $subTotal, 2));
        $safeValue = max(0, (float) $value);
        $normalizedType = strtolower(trim($typeOption));

        if (in_array($normalizedType, ['percentage', 'percent'], true)) {
            $calculated = ($safeSubTotal * $safeValue) / 100;
        } else {
            $calculated = $safeValue;
        }

        return round(max(0, min($calculated, $safeSubTotal)), 2);
    }

    protected function emptyResult(): array
    {
        return [
            'is_valid' => false,
            'message' => null,
            'discount_id' => null,
            'code' => null,
            'title' => null,
            'type' => null,
            'type_option' => null,
            'value' => 0,
            'min_order_price' => 0,
            'quantity' => null,
            'total_used' => 0,
            'left_quantity' => null,
            'discount_amount' => 0,
        ];
    }

    protected function invalidResult(string $code, string $message): array
    {
        $result = $this->emptyResult();
        $result['code'] = $code;
        $result['message'] = $message;

        return $result;
    }
}
