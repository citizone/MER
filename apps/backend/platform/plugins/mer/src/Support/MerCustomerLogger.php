<?php

namespace Botble\Mer\Support;

use Botble\Base\Facades\BaseHelper;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Throwable;

class MerCustomerLogger
{
    public static function info(string $action, ?MerCustomer $customer = null, ?Request $request = null, ?string $description = null, array $context = [], ?string $referenceType = null, ?int $referenceId = null): void
    {
        self::write('info', $action, $customer, $request, $description, $context, $referenceType, $referenceId);
    }

    public static function error(string $action, ?MerCustomer $customer = null, ?Request $request = null, ?Throwable $exception = null, ?string $description = null, array $context = [], ?string $referenceType = null, ?int $referenceId = null): void
    {
        if ($exception) {
            $context = array_merge($context, [
                'exception' => $exception->getMessage(),
                'file' => $exception->getFile(),
                'line' => $exception->getLine(),
            ]);
        }

        self::write('error', $action, $customer, $request, $description, $context, $referenceType, $referenceId);
    }

    protected static function write(string $level, string $action, ?MerCustomer $customer, ?Request $request, ?string $description, array $context, ?string $referenceType, ?int $referenceId): void
    {
        try {
            MerCustomerActivityLog::query()->create([
                'customer_id' => $customer?->getKey(),
                'email' => $customer?->email ?? ($context['email'] ?? null),
                'action' => $action,
                'level' => $level,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'description' => $description,
                'context' => $context ?: null,
                'ip_address' => $request?->ip(),
                'user_agent' => $request?->userAgent(),
            ]);

            self::prune();
        } catch (Throwable $exception) {
            BaseHelper::logError($exception);
        }
    }

    protected static function prune(): void
    {
        $days = max(1, (int) setting('mer_customer_log_retention_days', 30));

        MerCustomerActivityLog::query()
            ->where('created_at', '<', Carbon::now()->subDays($days))
            ->delete();
    }
}
