<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerDiscount;
use Botble\Mer\Repositories\Interfaces\MerDiscountRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;

class MerDiscountAdminService
{
    public function __construct(protected MerDiscountRepositoryInterface $discounts)
    {
    }

    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->discounts->paginateForAdmin($filters, $perPage);
    }

    public function findById(int $id): ?MerDiscount
    {
        return $this->discounts->findById($id);
    }

    public function create(array $payload): MerDiscount
    {
        return $this->discounts->create($this->normalizePayload($payload, false));
    }

    public function update(MerDiscount $discount, array $payload): MerDiscount
    {
        return $this->discounts->update($discount, $this->normalizePayload($payload, true));
    }

    public function delete(MerDiscount $discount): void
    {
        $this->discounts->delete($discount);
    }

    public function bulk(array $ids, string $action): int
    {
        $discounts = $this->discounts->findByIds($ids);
        $affected = 0;

        foreach ($discounts as $discount) {
            if ($action === 'delete') {
                $this->delete($discount);
                $affected++;

                continue;
            }

            if ($action === 'enable_checkout') {
                $this->discounts->update($discount, ['display_at_checkout' => true]);
                $affected++;

                continue;
            }

            if ($action === 'disable_checkout') {
                $this->discounts->update($discount, ['display_at_checkout' => false]);
                $affected++;

                continue;
            }

            if ($action === 'enable_apply_via_url') {
                $this->discounts->update($discount, ['apply_via_url' => true]);
                $affected++;

                continue;
            }

            if ($action === 'disable_apply_via_url') {
                $this->discounts->update($discount, ['apply_via_url' => false]);
                $affected++;
            }
        }

        return $affected;
    }

    public function stats(): array
    {
        return $this->discounts->stats();
    }

    protected function normalizePayload(array $payload, bool $isUpdate): array
    {
        $attributes = $payload;

        if (array_key_exists('code', $attributes)) {
            $code = trim((string) $attributes['code']);
            $attributes['code'] = $code !== '' ? Str::upper($code) : null;
        }

        if (! $isUpdate) {
            if (! array_key_exists('total_used', $attributes)) {
                $attributes['total_used'] = 0;
            }

            if (! array_key_exists('can_use_with_promotion', $attributes)) {
                $attributes['can_use_with_promotion'] = false;
            }

            if (! array_key_exists('can_use_with_flash_sale', $attributes)) {
                $attributes['can_use_with_flash_sale'] = false;
            }

            if (! array_key_exists('apply_via_url', $attributes)) {
                $attributes['apply_via_url'] = false;
            }

            if (! array_key_exists('display_at_checkout', $attributes)) {
                $attributes['display_at_checkout'] = false;
            }
        }

        return $attributes;
    }
}
