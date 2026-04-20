<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerDiscountAdminResource;
use Botble\Mer\Models\MerDiscount;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\MerDiscountAdminService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

/**
     * @group MER
     * @subgroup Discount Management
 *
     * Admin CRUD API for discounts/coupons (super admin included).
     * @authenticated
 */
class MerDiscountAdminController extends BaseApiController
{
    public function __construct(protected MerDiscountAdminService $discountService)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $perPage = $this->resolvePerPage($request, 20, 100);

        if (! $this->isDiscountStorageAvailable()) {
            if (! $this->hasAdminPrivileges($request)) {
                return $this->apiSuccessResponse(
                    $this->emptyDiscountPayload($perPage),
                    'Checkout discounts retrieved successfully'
                );
            }

            return $this->apiSuccessResponse(
                array_merge($this->emptyDiscountPayload($perPage), [
                    'summary' => $this->emptyDiscountSummary(),
                    'filters' => $this->emptyDiscountFilters(),
                ]),
                'Admin discounts retrieved successfully'
            );
        }

        if (! $this->hasAdminPrivileges($request)) {
            $discounts = $this->buildCheckoutQuery($request)
                ->orderByDesc('start_date')
                ->orderByDesc('id')
                ->paginate($perPage)
                ->appends($request->query());

            return $this->apiPaginatedResponse(
                $discounts,
                $discounts->getCollection()->map(fn (MerDiscount $discount): array => $this->transformDiscount($discount))->values(),
                'Checkout discounts retrieved successfully'
            );
        }

        $filters = [
            'search' => trim((string) $request->input('search', $request->input('q', ''))),
            'type' => trim((string) $request->input('type', '')),
            'target' => trim((string) $request->input('target', '')),
            'is_active' => trim((string) $request->input('is_active', '')),
            'sort_by' => (string) $request->input('sort_by', 'id'),
            'sort_direction' => (string) $request->input('sort_direction', $request->input('sort_order', 'desc')),
        ];

        $discounts = $this->discountService->paginate($filters, $perPage);

        return $this->apiPaginatedResponse(
            $discounts,
            $discounts->getCollection()->map(fn (MerDiscount $discount): array => $this->transformDiscount($discount))->values(),
            'Admin discounts retrieved successfully',
            [
                'summary' => $this->discountService->stats(),
                'filters' => $this->filterOptions(),
            ]
        );
    }

    public function show(Request $request, int $id): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->apiNotFoundResponse('Discount not found');
        }

        if (! $this->hasAdminPrivileges($request)) {
            $discount = $this->buildCheckoutQuery($request)
                ->whereKey($id)
                ->first();

            if (! $discount) {
                return $this->apiNotFoundResponse('Discount not found');
            }

            return $this->apiSuccessResponse(
                $this->transformDiscount($discount),
                'Checkout discount retrieved successfully'
            );
        }

        $discount = $this->discountService->findById($id);

        if (! $discount) {
            return $this->apiNotFoundResponse('Discount not found');
        }

        return $this->apiSuccessResponse(
            $this->transformDiscount($discount),
            'Admin discount retrieved successfully'
        );
    }

    public function store(Request $request): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->discountStorageUnavailableResponse();
        }

        $validated = $this->validatePayload($request);

        if (($validated['type'] ?? '') === 'coupon' && empty($validated['code'])) {
            return $this->apiValidationErrorResponse(['code' => ['code is required when type is coupon']]);
        }

        $discount = $this->discountService->create($validated);

        return $this->apiSuccessResponse(
            $this->transformDiscount($discount),
            'Admin discount created successfully',
            201
        );
    }

    public function update(Request $request, int $id): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->discountStorageUnavailableResponse();
        }

        $discount = $this->discountService->findById($id);

        if (! $discount) {
            return $this->apiNotFoundResponse('Discount not found');
        }

        $validated = $this->validatePayload($request, true, $id);
        $effectiveType = (string) ($validated['type'] ?? $discount->type);
        $effectiveCode = array_key_exists('code', $validated)
            ? trim((string) ($validated['code'] ?? ''))
            : trim((string) ($discount->code ?? ''));

        if ($effectiveType === 'coupon' && $effectiveCode === '') {
            return $this->apiValidationErrorResponse(['code' => ['code is required when type is coupon']]);
        }

        $updated = $this->discountService->update($discount, $validated);

        return $this->apiSuccessResponse(
            $this->transformDiscount($updated),
            'Admin discount updated successfully'
        );
    }

    public function destroy(int $id): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->discountStorageUnavailableResponse();
        }

        $discount = $this->discountService->findById($id);

        if (! $discount) {
            return $this->apiNotFoundResponse('Discount not found');
        }

        $this->discountService->delete($discount);

        return $this->apiSuccessResponse(null, 'Admin discount deleted successfully');
    }

    public function bulk(Request $request): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->discountStorageUnavailableResponse();
        }

        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct', 'exists:mer_discounts,id'],
            'action' => ['required', 'in:delete,enable_checkout,disable_checkout,enable_apply_via_url,disable_apply_via_url'],
        ]);

        $action = (string) $validated['action'];
        $affected = $this->discountService->bulk($validated['ids'], $action);

        return $this->apiSuccessResponse([
            'affected' => $affected,
            'action' => $action,
        ], 'Admin discount bulk action completed');
    }

    public function stats(): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->apiSuccessResponse([
                'summary' => $this->emptyDiscountSummary(),
            ], 'Admin discount stats retrieved successfully');
        }

        return $this->apiSuccessResponse([
            'summary' => $this->discountService->stats(),
        ], 'Admin discount stats retrieved successfully');
    }

    public function options(): JsonResponse
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->apiSuccessResponse([
                'filters' => $this->emptyDiscountFilters(),
            ], 'Admin discount filter options retrieved successfully');
        }

        return $this->apiSuccessResponse([
            'filters' => $this->filterOptions(),
        ], 'Admin discount filter options retrieved successfully');
    }

    protected function hasAdminPrivileges(Request $request): bool
    {
        return $this->isActiveAdminCustomer($request->user());
    }

    protected function isActiveAdminCustomer(mixed $user): bool
    {
        if (! $user instanceof MerCustomer) {
            return false;
        }

        $status = strtolower(trim((string) $user->status));
        $role = strtolower(trim((string) $user->role));

        $isActive = in_array($status, ['active', 'activated'], true);
        $isAdminRole = str_contains($role, 'admin') || str_contains($role, 'super');

        return $isActive && $isAdminRole;
    }

    protected function buildCheckoutQuery(Request $request): Builder
    {
        $search = trim((string) $request->input('search', $request->input('q', '')));

        return MerDiscount::query()
            ->where('display_at_checkout', true)
            ->whereNotNull('code')
            ->where('code', '!=', '')
            ->where(function (Builder $query): void {
                $query
                    ->whereNull('start_date')
                    ->orWhere('start_date', '<=', now());
            })
            ->where(function (Builder $query): void {
                $query
                    ->whereNull('end_date')
                    ->orWhere('end_date', '>=', now());
            })
            ->where(function (Builder $query): void {
                $query
                    ->whereNull('quantity')
                    ->orWhereColumn('total_used', '<', 'quantity');
            })
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $builder) use ($search): void {
                    $builder
                        ->where('title', 'like', '%' . $search . '%')
                        ->orWhere('code', 'like', '%' . $search . '%')
                        ->orWhere('description', 'like', '%' . $search . '%');
                });
            });
    }

    protected function validatePayload(Request $request, bool $isUpdate = false, ?int $id = null): array
    {
        $codeUniqueRule = Rule::unique('mer_discounts', 'code');

        if ($isUpdate && $id) {
            $codeUniqueRule = $codeUniqueRule->ignore($id);
        }

        return $request->validate([
            'title' => [$isUpdate ? 'sometimes' : 'required', 'string', 'max:120'],
            'code' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:20', $codeUniqueRule],
            'type' => [$isUpdate ? 'sometimes' : 'required', 'in:coupon,promotion'],
            'value' => [$isUpdate ? 'sometimes' : 'required', 'numeric', 'min:0'],
            'quantity' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
            'total_used' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
            'start_date' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'date'],
            'end_date' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'date', 'after_or_equal:start_date'],
            'can_use_with_promotion' => [$isUpdate ? 'sometimes' : 'nullable', 'boolean'],
            'can_use_with_flash_sale' => [$isUpdate ? 'sometimes' : 'nullable', 'boolean'],
            'type_option' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:100'],
            'target' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:100'],
            'min_order_price' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'discount_on' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:20'],
            'product_quantity' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
            'apply_via_url' => [$isUpdate ? 'sometimes' : 'nullable', 'boolean'],
            'display_at_checkout' => [$isUpdate ? 'sometimes' : 'nullable', 'boolean'],
            'description' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:400'],
        ]);
    }

    protected function filterOptions(): array
    {
        if (! $this->isDiscountStorageAvailable()) {
            return $this->emptyDiscountFilters();
        }

        $targets = MerDiscount::query()
            ->whereNotNull('target')
            ->where('target', '!=', '')
            ->distinct()
            ->orderBy('target')
            ->pluck('target')
            ->values()
            ->all();

        return [
            'types' => ['coupon', 'promotion'],
            'targets' => $targets,
            'active_options' => ['active', 'inactive'],
            'sorts' => ['id', 'title', 'code', 'type', 'target', 'value', 'quantity', 'total_used', 'start_date', 'end_date', 'created_at', 'updated_at'],
            'sort_directions' => ['asc', 'desc'],
        ];
    }

    protected function transformDiscount(MerDiscount $discount): array
    {
        return (new MerDiscountAdminResource($discount))->resolve();
    }

    protected function isDiscountStorageAvailable(): bool
    {
        return class_exists(MerDiscount::class) && Schema::hasTable('mer_discounts');
    }

    protected function discountStorageUnavailableResponse(): JsonResponse
    {
        return $this->apiValidationErrorResponse([
            'discount' => ['Discount storage is not available.'],
        ], 'Discount module is not available');
    }

    protected function emptyDiscountPayload(int $perPage): array
    {
        return [
            'items' => [],
            'page' => 1,
            'per_page' => $perPage,
            'total' => 0,
            'last_page' => 1,
        ];
    }

    protected function emptyDiscountSummary(): array
    {
        return [
            'total' => 0,
            'active' => 0,
            'expired' => 0,
            'coupon' => 0,
            'promotion' => 0,
            'display_at_checkout' => 0,
            'apply_via_url' => 0,
        ];
    }

    protected function emptyDiscountFilters(): array
    {
        return [
            'types' => ['coupon', 'promotion'],
            'targets' => [],
            'active_options' => ['active', 'inactive'],
            'sorts' => ['id', 'title', 'code', 'type', 'target', 'value', 'quantity', 'total_used', 'start_date', 'end_date', 'created_at', 'updated_at'],
            'sort_directions' => ['asc', 'desc'],
        ];
    }
}
