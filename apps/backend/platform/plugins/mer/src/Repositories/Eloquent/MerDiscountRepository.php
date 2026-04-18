<?php

namespace Botble\Mer\Repositories\Eloquent;

use Botble\Ecommerce\Models\Discount;
use Botble\Mer\Repositories\Interfaces\MerDiscountRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class MerDiscountRepository implements MerDiscountRepositoryInterface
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

    public function findById(int $id): ?Discount
    {
        return Discount::query()->find($id);
    }

    public function findByIds(array $ids): Collection
    {
        return Discount::query()
            ->whereIn('id', collect($ids)->map(fn ($id) => (int) $id)->filter()->values())
            ->get();
    }

    public function create(array $attributes): Discount
    {
        return Discount::query()->create($attributes);
    }

    public function update(Discount $discount, array $attributes): Discount
    {
        $discount->fill($attributes)->save();

        return $discount;
    }

    public function delete(Discount $discount): void
    {
        $discount->delete();
    }

    public function stats(): array
    {
        $query = Discount::query();
        $activeQuery = $this->applyActiveScope(Discount::query());
        $expiredQuery = Discount::query()
            ->whereNotNull('end_date')
            ->where('end_date', '<', now());

        return [
            'total' => (int) (clone $query)->count(),
            'active' => (int) (clone $activeQuery)->count(),
            'expired' => (int) (clone $expiredQuery)->count(),
            'coupon' => (int) (clone $query)->where('type', 'coupon')->count(),
            'promotion' => (int) (clone $query)->where('type', 'promotion')->count(),
            'display_at_checkout' => (int) (clone $query)->where('display_at_checkout', true)->count(),
            'apply_via_url' => (int) (clone $query)->where('apply_via_url', true)->count(),
        ];
    }

    protected function buildFilteredQuery(array $filters): Builder
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $type = trim((string) ($filters['type'] ?? ''));
        $target = trim((string) ($filters['target'] ?? ''));
        $isActive = trim((string) ($filters['is_active'] ?? ''));

        $query = Discount::query()
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $builder) use ($search): void {
                    $builder
                        ->where('title', 'like', '%' . $search . '%')
                        ->orWhere('code', 'like', '%' . $search . '%')
                        ->orWhere('description', 'like', '%' . $search . '%');
                });
            })
            ->when($type !== '', fn (Builder $query) => $query->where('type', $type))
            ->when($target !== '', fn (Builder $query) => $query->where('target', $target));

        if ($isActive === 'active') {
            $query = $this->applyActiveScope($query);
        }

        if ($isActive === 'inactive') {
            $query->where(function (Builder $builder): void {
                $builder
                    ->where(function (Builder $query): void {
                        $query
                            ->whereNotNull('end_date')
                            ->where('end_date', '<', now());
                    })
                    ->orWhere(function (Builder $query): void {
                        $query->where('start_date', '>', now());
                    })
                    ->orWhere(function (Builder $query): void {
                        $query
                            ->whereNotNull('quantity')
                            ->whereColumn('total_used', '>=', 'quantity');
                    });
            });
        }

        return $query;
    }

    protected function applyActiveScope(Builder $query): Builder
    {
        return $query
            ->where('start_date', '<=', now())
            ->where(function (Builder $builder): void {
                $builder
                    ->whereNull('end_date')
                    ->orWhere('end_date', '>=', now());
            })
            ->where(function (Builder $builder): void {
                $builder
                    ->whereNull('quantity')
                    ->orWhereColumn('total_used', '<', 'quantity');
            });
    }

    protected function resolveSortBy(?string $sortBy): string
    {
        $allowedSorts = [
            'id',
            'title',
            'code',
            'type',
            'target',
            'value',
            'quantity',
            'total_used',
            'start_date',
            'end_date',
            'created_at',
            'updated_at',
        ];
        $sortBy = strtolower(trim((string) $sortBy));

        return in_array($sortBy, $allowedSorts, true) ? $sortBy : 'id';
    }

    protected function resolveSortDirection(?string $sortDirection): string
    {
        return strtolower(trim((string) $sortDirection)) === 'asc' ? 'asc' : 'desc';
    }
}

