<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Botble\Mer\Repositories\Interfaces\MerCustomerRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class MerCustomerAdminService
{
    public function __construct(
        protected MerCustomerRepositoryInterface $customers,
        protected AffiliateService $affiliateService
    ) {
    }

    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->customers->paginateForAdmin($filters, $perPage);
    }

    public function findById(int $id): ?MerCustomer
    {
        return $this->customers->findById($id);
    }

    public function create(array $payload): MerCustomer
    {
        $attributes = $this->normalizePayloadForCreate($payload);
        $referralInput = $attributes['ref'] ?? null;
        unset($attributes['ref']);

        $customer = $this->customers->create($attributes);
        $customer = $this->affiliateService->ensureReferralCode($customer);

        if ($referralInput) {
            $customer = $this->affiliateService->assignReferralHierarchy($customer, (string) $referralInput);
        }

        $customer = $this->syncAffiliateState($customer, $attributes);
        MerCustomerActivityLog::log('api_admin_created', $customer->id, 'Customer created via admin customer API');

        return $customer->fresh();
    }

    public function update(MerCustomer $customer, array $payload): MerCustomer
    {
        $attributes = $this->normalizePayloadForUpdate($payload);
        $referralInput = $attributes['ref'] ?? null;
        unset($attributes['ref']);

        $customer = $this->customers->update($customer, $attributes);
        $customer = $this->affiliateService->ensureReferralCode($customer);

        if ($referralInput) {
            $customer = $this->affiliateService->assignReferralHierarchy($customer, (string) $referralInput);
        }

        $customer = $this->syncAffiliateState($customer, $attributes);
        MerCustomerActivityLog::log('api_admin_updated', $customer->id, 'Customer updated via admin customer API');

        return $customer->fresh();
    }

    public function delete(MerCustomer $customer): void
    {
        $id = (int) $customer->getKey();

        $customer->tokens()->delete();
        $this->customers->delete($customer);

        MerCustomerActivityLog::log('api_admin_deleted', $id, 'Customer deleted via admin customer API');
    }

    public function bulk(array $ids, string $action, array $payload = []): int
    {
        $customers = $this->customers->findByIds($ids);
        $affected = 0;

        foreach ($customers as $customer) {
            if ($action === 'delete') {
                $this->delete($customer);
                $affected++;

                continue;
            }

            if ($action === 'activate') {
                $this->customers->update($customer, ['status' => 'active']);
                MerCustomerActivityLog::log('api_admin_status_active', $customer->id, 'Customer activated via admin customer API');
                $affected++;

                continue;
            }

            if ($action === 'deactivate') {
                $this->customers->update($customer, ['status' => 'inactive']);
                MerCustomerActivityLog::log('api_admin_status_inactive', $customer->id, 'Customer deactivated via admin customer API');
                $affected++;

                continue;
            }

            if ($action === 'set_role') {
                $role = (string) ($payload['role'] ?? 'customer');
                $updated = $this->customers->update($customer, ['role' => $role]);
                $this->syncAffiliateState($updated, [
                    'role' => $role,
                    'affiliate_status' => (string) ($updated->affiliate_status ?? 'inactive'),
                ]);
                MerCustomerActivityLog::log('api_admin_role_updated', $customer->id, 'Customer role updated via admin customer API');
                $affected++;

                continue;
            }

            if ($action === 'set_affiliate_status') {
                $affiliateStatus = (string) ($payload['affiliate_status'] ?? 'inactive');
                $note = $payload['affiliate_note'] ?? null;
                $updated = $this->customers->update($customer, [
                    'affiliate_status' => $affiliateStatus,
                    'affiliate_note' => $note,
                ]);
                $this->syncAffiliateState($updated, [
                    'role' => (string) ($updated->role ?? 'customer'),
                    'affiliate_status' => $affiliateStatus,
                    'affiliate_note' => $note,
                ]);
                MerCustomerActivityLog::log('api_admin_affiliate_updated', $customer->id, 'Customer affiliate status updated via admin customer API');
                $affected++;
            }
        }

        return $affected;
    }

    public function stats(): array
    {
        return $this->customers->stats();
    }

    protected function normalizePayloadForCreate(array $payload): array
    {
        $attributes = $payload;

        $attributes['password'] = Hash::make((string) $attributes['password']);
        $attributes['status'] = (string) ($attributes['status'] ?? 'active');
        $attributes['role'] = (string) ($attributes['role'] ?? 'customer');
        $attributes['affiliate_status'] = (string) ($attributes['affiliate_status'] ?? 'inactive');

        if (array_key_exists('referral_code', $attributes)) {
            $attributes['referral_code'] = ! empty($attributes['referral_code'])
                ? Str::upper((string) $attributes['referral_code'])
                : null;
        } else {
            $attributes['referral_code'] = null;
        }

        return $attributes;
    }

    protected function normalizePayloadForUpdate(array $payload): array
    {
        $attributes = $payload;

        if (array_key_exists('password', $attributes)) {
            if (! empty($attributes['password'])) {
                $attributes['password'] = Hash::make((string) $attributes['password']);
            } else {
                unset($attributes['password']);
            }
        }

        if (array_key_exists('referral_code', $attributes)) {
            $attributes['referral_code'] = ! empty($attributes['referral_code'])
                ? Str::upper((string) $attributes['referral_code'])
                : null;
        }

        return $attributes;
    }

    protected function syncAffiliateState(MerCustomer $customer, array $payload): MerCustomer
    {
        $status = (string) ($payload['affiliate_status'] ?? $customer->affiliate_status ?? 'inactive');
        $role = (string) ($payload['role'] ?? $customer->role ?? 'customer');
        $note = $payload['affiliate_note'] ?? null;

        if ($status === 'active' || ($role === 'affiliate' && $status !== 'rejected')) {
            return $this->affiliateService->approveAffiliate($customer, $note);
        }

        if ($status === 'pending') {
            return $this->affiliateService->submitAffiliateApplication($customer, $note);
        }

        if ($status === 'rejected') {
            return $this->affiliateService->rejectAffiliate($customer, $note);
        }

        return $this->affiliateService->deactivateAffiliate($customer, $note);
    }
}
