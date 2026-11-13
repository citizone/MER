<?php

namespace Botble\Mer\Console\Commands;

use Botble\Mer\Services\AffiliateCommissionService;
use Illuminate\Console\Command;

class SettleAffiliateCommissionsCommand extends Command
{
    protected $signature = 'mer:settle-affiliate {--days=14 : Number of holding days} {--tenant=1 : Tenant ID}';

    protected $description = 'Quyết toán hoa hồng Affiliate từ pending sang available sau thời gian giữ chỗ';

    public function handle(AffiliateCommissionService $service): int
    {
        $days = (int) $this->option('days');
        $tenantId = (int) $this->option('tenant');

        $this->info("Bắt đầu quyết toán hoa hồng giữ chỗ quá {$days} ngày (Tenant #{$tenantId})...");

        $count = $service->settleHoldingCommissions($days, $tenantId);

        $this->info("Hoàn tất! Đã quyết toán thành công {$count} bản ghi hoa hồng.");

        return self::SUCCESS;
    }
}
