<?php

namespace Botble\Mer\Repositories\Eloquent;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Repositories\Interfaces\MerCustomerRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class MerCustomerRepository implements MerCustomerRepositoryInterface
{
    public function paginateForAdmin(array $filters, int $perPage): LengthAwarePaginator
    {
        $query = $this->buildFilteredQuery($filters);

        $sortBy = $this->resolveSortBy($filters['sort_by'] ?? null);
        $sortDirection = $this->resolveSortDirection($filters['sort_direction'] ?? null);

        return $query
            ->orderBy($sortBy, $sortDirection)
            ->paginate($perPage)
            ->appends($filters);
    }

    public function findById(int $id): ?MerCustomer
    {
        return MerCustomer::query()->find($id);
    }

    public function findByIds(array $ids): Collection
    {
        return MerCustomer::query()
            ->whereIn('id', collect($ids)->map(fn ($id) => (int) $id)->filter()->values())
            ->get();
    }

    public function create(array $attributes): MerCustomer
    {
        return MerCustomer::query()->create($attributes);
    }

    public function update(MerCustomer $customer, array $attributes): MerCustomer
    {
        $customer->fill($attributes)->save();

        return $customer;
    }

    public function delete(MerCustomer $customer): void
    {
        $customer->delete();
    }

    public function stats(): array
    {
        $query = MerCustomer::query();

        return [
            'total' => (int) (clone $query)->count(),
            'active' => (int) (clone $query)->where('status', 'active')->count(),
            'inactive' => (int) (clone $query)->where('status', 'inactive')->count(),
            'affiliate_active' => (int) (clone $query)->where('affiliate_status', 'active')->count(),
            'affiliate_pending' => (int) (clone $query)->where('affiliate_status', 'pending')->count(),
            'new_today' => (int) (clone $query)->whereDate('created_at', now()->toDateString())->count(),
            'new_7_days' => (int) (clone $query)->where('created_at', '>=', now()->subDays(7))->count(),
        ];
    }

    protected function buildFilteredQuery(array $filters): Builder
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $status = trim((string) ($filters['status'] ?? ''));
        $role = trim((string) ($filters['role'] ?? ''));
        $affiliateStatus = trim((string) ($filters['affiliate_status'] ?? ''));

        return MerCustomer::query()
            ->withCount('orders')
            ->withSum('orders as total_spent', 'total')
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $builder) use ($search): void {
                    $builder
                        ->where('email', 'like', '%' . $search . '%')
                        ->orWhere('first_name', 'like', '%' . $search . '%')
                        ->orWhere('last_name', 'like', '%' . $search . '%')
                        ->orWhere('phone_number', 'like', '%' . $search . '%')
                        ->orWhere('city', 'like', '%' . $search . '%')
                        ->orWhere('referral_code', 'like', '%' . $search . '%');
                });
            })
            ->when($status !== '', fn (Builder $query) => $query->where('status', $status))
            ->when($role !== '', fn (Builder $query) => $query->where('role', $role))
            ->when($affiliateStatus !== '', fn (Builder $query) => $query->where('affiliate_status', $affiliateStatus));
    }

    protected function resolveSortBy(?string $sortBy): string
    {
        $allowedSorts = ['id', 'email', 'first_name', 'last_name', 'status', 'role', 'affiliate_status', 'orders_count', 'total_spent', 'created_at', 'updated_at'];
        $sortBy = strtolower(trim((string) $sortBy));

        return in_array($sortBy, $allowedSorts, true) ? $sortBy : 'id';
    }

    protected function resolveSortDirection(?string $sortDirection): string
    {
        return strtolower(trim((string) $sortDirection)) === 'asc' ? 'asc' : 'desc';
    }
}
