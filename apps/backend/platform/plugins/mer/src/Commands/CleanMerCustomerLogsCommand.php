<?php

namespace Botble\Mer\Commands;

use Botble\Mer\Models\MerCustomerActivityLog;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Symfony\Component\Console\Attribute\AsCommand;

#[AsCommand('cms:mer:customer-logs:clean', 'Clean old MER customer activity logs')]
class CleanMerCustomerLogsCommand extends Command
{
    public function handle(): int
    {
        $days = (int) setting('mer_customer_log_retention_days', 30);

        MerCustomerActivityLog::query()
            ->where('created_at', '<', Carbon::now()->subDays($days))
            ->delete();

        $this->components->info('MER customer logs cleaned successfully.');

        return self::SUCCESS;
    }
}
