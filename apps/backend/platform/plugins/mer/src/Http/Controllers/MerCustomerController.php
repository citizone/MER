<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Botble\Mer\Http\Requests\MerCustomerRequest;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class MerCustomerController extends BaseController
{
    public function index()
    {
        $this->pageTitle(trans('MER Customers'));

        return view('plugins/mer::customers.index');
    }

    public function create()
    {
        $this->pageTitle(trans('Create Customer'));

        $customer = new MerCustomer();

        return view('plugins/mer::customers.create', compact('customer'));
    }

    public function store(MerCustomerRequest $request, AffiliateService $affiliateService)
    {
        $data = $request->validated();
        $data['password'] = Hash::make($data['password']);
        $data['referral_code'] = ! empty($data['referral_code']) ? Str::upper($data['referral_code']) : null;

        $customer = MerCustomer::create($data);
        $this->syncAffiliateState($customer, $data, $affiliateService);

        MerCustomerActivityLog::log('created', $customer->id, 'Customer created by admin');

        if ($request->input('submit') === 'save_exit') {
            return redirect()->route('mer.customers.index')
                ->with('success_msg', trans('core/base::notices.create_success_message'));
        }

        return redirect()->route('mer.customers.edit', $customer->id)
            ->with('success_msg', trans('core/base::notices.create_success_message'));
    }

    public function edit(MerCustomer $customer)
    {
        $this->pageTitle(trans('Edit Customer: :name', ['name' => $customer->full_name]));

        return view('plugins/mer::customers.edit', compact('customer'));
    }

    public function update(MerCustomerRequest $request, MerCustomer $customer, AffiliateService $affiliateService)
    {
        $data = $request->validated();
        $data['referral_code'] = ! empty($data['referral_code']) ? Str::upper($data['referral_code']) : null;
        
        if (empty($data['password'])) {
            unset($data['password']);
        } else {
            $data['password'] = Hash::make($data['password']);
        }

        $customer->update($data);
        $this->syncAffiliateState($customer, $data, $affiliateService);

        MerCustomerActivityLog::log('updated', $customer->id, 'Customer updated by admin');

        $previousUrl = $request->input('submit') === 'save_exit'
            ? route('mer.customers.index')
            : route('mer.customers.edit', $customer->id);

        return $this
            ->httpResponse()
            ->setPreviousUrl($previousUrl)
            ->setMessage(trans('core/base::notices.update_success_message'));
    }

    public function destroy(MerCustomer $customer)
    {
        MerCustomerActivityLog::log('deleted', $customer->id, 'Customer deleted by admin');
        
        $customer->delete();

        return $this
            ->httpResponse()
            ->setMessage(trans('core/base::notices.delete_success_message'));
    }

    protected function syncAffiliateState(MerCustomer $customer, array $data, AffiliateService $affiliateService): void
    {
        $customer = $affiliateService->ensureReferralCode($customer);
        $status = $data['affiliate_status'] ?? 'inactive';
        $note = $data['affiliate_note'] ?? null;

        if ($status === 'active' || (($data['role'] ?? $customer->role) === 'affiliate' && $status !== 'rejected')) {
            $affiliateService->approveAffiliate($customer, $note);

            return;
        }

        if ($status === 'pending') {
            $affiliateService->submitAffiliateApplication($customer, $note);

            return;
        }

        if ($status === 'rejected') {
            $affiliateService->rejectAffiliate($customer, $note);

            return;
        }

        $affiliateService->deactivateAffiliate($customer, $note);
    }
}
