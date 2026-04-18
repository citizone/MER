<?php

namespace Botble\Mer\Http\Controllers\Admin;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class CustomerController extends BaseController
{
    public function index(Request $request)
    {
        $query = MerCustomer::query();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('email', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('phone_number', 'like', "%{$search}%");
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $customers = $query->latest()->paginate(20);

        return view('plugins/mer::customers.index', compact('customers'));
    }

    public function create()
    {
        return view('plugins/mer::customers.create');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email|unique:mer_customers,email',
            'password' => 'required|min:6',
            'first_name' => 'nullable|string|max:255',
            'last_name' => 'nullable|string|max:255',
            'phone_number' => 'nullable|string|max:20',
            'city' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'country' => 'nullable|string|max:255',
            'zip_code' => 'nullable|string|max:20',
            'avatar_url' => 'nullable|url',
            'status' => 'required|in:active,inactive',
        ]);

        $validated['password'] = Hash::make($validated['password']);

        $customer = MerCustomer::create($validated);

        MerCustomerActivityLog::log('admin_created', $customer->id, 'Customer created by admin');

        return redirect()->route('mer.customers.index')
            ->with('success', 'Customer created successfully');
    }

    public function edit($id)
    {
        $customer = MerCustomer::findOrFail($id);
        return view('plugins/mer::customers.edit', compact('customer'));
    }

    public function update(Request $request, $id)
    {
        $customer = MerCustomer::findOrFail($id);

        $validated = $request->validate([
            'email' => 'required|email|unique:mer_customers,email,' . $id,
            'password' => 'nullable|min:6',
            'first_name' => 'nullable|string|max:255',
            'last_name' => 'nullable|string|max:255',
            'phone_number' => 'nullable|string|max:20',
            'city' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'country' => 'nullable|string|max:255',
            'zip_code' => 'nullable|string|max:20',
            'avatar_url' => 'nullable|url',
            'status' => 'required|in:active,inactive',
        ]);

        if (!empty($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        } else {
            unset($validated['password']);
        }

        $customer->update($validated);

        MerCustomerActivityLog::log('admin_updated', $customer->id, 'Customer updated by admin');

        return redirect()->route('mer.customers.index')
            ->with('success', 'Customer updated successfully');
    }

    public function destroy($id)
    {
        $customer = MerCustomer::findOrFail($id);
        
        MerCustomerActivityLog::log('admin_deleted', $customer->id, 'Customer deleted by admin');
        
        $customer->delete();

        return redirect()->route('mer.customers.index')
            ->with('success', 'Customer deleted successfully');
    }

    public function logs(Request $request)
    {
        $query = MerCustomerActivityLog::with('customer')->latest('created_at');

        if ($action = $request->input('action')) {
            $query->where('action', $action);
        }

        if ($customerId = $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        $logs = $query->paginate(50);

        return view('plugins/mer::customers.logs', compact('logs'));
    }

    public function reports()
    {
        $totalCustomers = MerCustomer::count();
        $activeCustomers = MerCustomer::where('status', 'active')->count();
        $inactiveCustomers = MerCustomer::where('status', 'inactive')->count();
        $newCustomersToday = MerCustomer::whereDate('created_at', today())->count();
        $newCustomersThisWeek = MerCustomer::whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()])->count();
        $newCustomersThisMonth = MerCustomer::whereMonth('created_at', now()->month)->count();

        $recentActivities = MerCustomerActivityLog::with('customer')
            ->latest('created_at')
            ->limit(20)
            ->get();

        $activityStats = MerCustomerActivityLog::selectRaw('action, COUNT(*) as count')
            ->groupBy('action')
            ->get()
            ->pluck('count', 'action');

        return view('plugins/mer::customers.reports', compact(
            'totalCustomers',
            'activeCustomers',
            'inactiveCustomers',
            'newCustomersToday',
            'newCustomersThisWeek',
            'newCustomersThisMonth',
            'recentActivities',
            'activityStats'
        ));
    }
}
