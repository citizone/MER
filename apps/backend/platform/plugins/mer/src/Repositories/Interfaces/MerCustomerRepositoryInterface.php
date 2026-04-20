<?php

namespace Botble\Mer\Repositories\Interfaces;

use Botble\Mer\Models\MerCustomer;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;

interface MerCustomerRepositoryInterface
{
    public function paginateForAdmin(array $filters, int $perPage): LengthAwarePaginator;

    public function findById(int $id): ?MerCustomer;

    public function findByIds(array $ids): Collection;

    public function create(array $attributes): MerCustomer;

    public function update(MerCustomer $customer, array $attributes): MerCustomer;

    public function delete(MerCustomer $customer): void;

    public function stats(): array;
}
