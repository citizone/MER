<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Marketplace\Enums\WithdrawalStatusEnum;
use Botble\Marketplace\Models\Revenue;
use Botble\Marketplace\Models\Store;
use Botble\Marketplace\Models\Withdrawal;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ApiMarketplaceController extends Controller
{
    // ── Stores Management ──
    public function getStores(Request $request): JsonResponse
    {
        $query = Store::query()->with(['customer:id,name,email,phone']);

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('email', 'LIKE', "%{$search}%")
                    ->orWhere('phone', 'LIKE', "%{$search}%");
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $stores = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $stores->items(),
            'pagination' => [
                'total' => $stores->total(),
                'per_page' => $stores->perPage(),
                'current_page' => $stores->currentPage(),
                'last_page' => $stores->lastPage(),
            ],
        ]);
    }

    public function getStore(int|string $id): JsonResponse
    {
        $store = Store::query()->with(['customer:id,name,email,phone'])->find($id);
        if (! $store) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.store_not_found')], 404);
        }

        $productsCount = $store->products()->count();
        $ordersCount = $store->orders()->count();

        return response()->json([
            'status' => 'success',
            'data' => array_merge($store->toArray(), [
                'total_products' => $productsCount,
                'total_orders' => $ordersCount,
            ]),
        ]);
    }

    public function createStore(Request $request): JsonResponse
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'customer_id' => ['nullable', 'integer'],
        ]);

        $store = Store::query()->create([
            'name' => $request->input('name'),
            'email' => $request->input('email'),
            'phone' => $request->input('phone'),
            'address' => $request->input('address'),
            'city' => $request->input('city'),
            'state' => $request->input('state'),
            'country' => $request->input('country'),
            'customer_id' => $request->input('customer_id'),
            'logo' => $request->input('logo'),
            'description' => $request->input('description'),
            'content' => $request->input('content'),
            'status' => $request->input('status', 'published'),
            'is_verified' => $request->boolean('is_verified', false),
        ]);

        if (class_exists(SlugHelper::class)) {
            Slug::query()->create([
                'key' => Str::slug($store->name) . '-' . time(),
                'reference_type' => Store::class,
                'reference_id' => $store->id,
                'prefix' => SlugHelper::getPrefix(Store::class),
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_store_success'),
            'data' => $store,
        ], 201);
    }

    public function updateStore(int|string $id, Request $request): JsonResponse
    {
        $store = Store::query()->find($id);
        if (! $store) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.store_not_found')], 404);
        }

        $fillable = [
            'name', 'email', 'phone', 'address', 'city', 'state', 'country',
            'logo', 'description', 'content', 'status', 'is_verified',
            'vacation_mode', 'vacation_message',
        ];

        foreach ($fillable as $field) {
            if ($request->has($field)) {
                $store->{$field} = $request->input($field);
            }
        }
        $store->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_store_success'),
            'data' => $store,
        ]);
    }

    public function deleteStore(int|string $id): JsonResponse
    {
        $store = Store::query()->find($id);
        if (! $store) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.store_not_found')], 404);
        }

        $store->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_store_success'),
        ]);
    }

    // ── Withdrawals Management ──
    public function getWithdrawals(Request $request): JsonResponse
    {
        $query = Withdrawal::query()->with(['customer:id,name,email,phone']);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($customerId = $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $withdrawals = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $withdrawals->items(),
            'pagination' => [
                'total' => $withdrawals->total(),
                'per_page' => $withdrawals->perPage(),
                'current_page' => $withdrawals->currentPage(),
                'last_page' => $withdrawals->lastPage(),
            ],
        ]);
    }

    public function getWithdrawal(int|string $id): JsonResponse
    {
        $withdrawal = Withdrawal::query()->with(['customer:id,name,email,phone'])->find($id);
        if (! $withdrawal) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.payout_request_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $withdrawal,
        ]);
    }

    public function approveWithdrawal(int|string $id): JsonResponse
    {
        $withdrawal = Withdrawal::query()->find($id);
        if (! $withdrawal) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.payout_request_not_found')], 404);
        }

        $withdrawal->status = WithdrawalStatusEnum::COMPLETED;
        $withdrawal->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.approve_payout_request_success'),
            'data' => $withdrawal,
        ]);
    }

    public function rejectWithdrawal(int|string $id, Request $request): JsonResponse
    {
        $withdrawal = Withdrawal::query()->find($id);
        if (! $withdrawal) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.payout_request_not_found')], 404);
        }

        $withdrawal->status = WithdrawalStatusEnum::REFUSED;
        if ($reason = $request->input('reason')) {
            $withdrawal->description = ($withdrawal->description ? $withdrawal->description . ' | ' : '') . trans('plugins/mer::mer.reject_reason_prefix') . $reason;
        }
        $withdrawal->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.reject_payout_request_success'),
            'data' => $withdrawal,
        ]);
    }

    // ── Marketplace Revenues ──
    public function getRevenues(Request $request): JsonResponse
    {
        $totalBalance = Revenue::query()->sum('amount');
        $totalFee = Revenue::query()->sum('fee');

        $query = Revenue::query()->with(['customer:id,name,email']);
        if ($customerId = $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $revenues = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'summary' => [
                'total_revenue' => $totalBalance,
                'total_fee' => $totalFee,
            ],
            'data' => $revenues->items(),
            'pagination' => [
                'total' => $revenues->total(),
                'per_page' => $revenues->perPage(),
                'current_page' => $revenues->currentPage(),
                'last_page' => $revenues->lastPage(),
            ],
        ]);
    }
}
