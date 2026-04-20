<?php

namespace Botble\Mer\Repositories\Interfaces;

use Botble\Ecommerce\Models\Discount;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

interface MerDiscountRepositoryInterface
{
    public function paginateForAdmin(array $filters, int $perPage): LengthAwarePaginator;

    public function findById(int $id): ?Discount;

    public function findByIds(array $ids): Collection;

    public function create(array $attributes): Discount;

    public function update(Discount $discount, array $attributes): Discount;

    public function delete(Discount $discount): void;

    public function stats(): array;
}

