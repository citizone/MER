<?php

namespace Botble\Mer\Repositories\Interfaces;

use Botble\Mer\Models\MerDiscount;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

interface MerDiscountRepositoryInterface
{
    public function paginateForAdmin(array $filters, int $perPage): LengthAwarePaginator;

    public function findById(int $id): ?MerDiscount;

    public function findByIds(array $ids): Collection;

    public function create(array $attributes): MerDiscount;

    public function update(MerDiscount $discount, array $attributes): MerDiscount;

    public function delete(MerDiscount $discount): void;

    public function stats(): array;
}
