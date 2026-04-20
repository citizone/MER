<?php

namespace Botble\Mer\Commands;

use Botble\Mer\Models\MerCustomerActivityLog;
use Illuminate\Console\Command;

class CleanOldLogsCommand extends Command
{
    protected $signature = 'mer:clean-logs {--days=90 : Number of days to keep logs}';

    protected $description = 'Clean old customer activity logs';

    public function handle(): int
    {
        $days = (int) $this->option('days');

        $this->info("Cleaning logs older than {$days} days...");

        $deleted = MerCustomerActivityLog::cleanOldLogs($days);

        $this->info("Deleted {$deleted} old log entries.");

        return self::SUCCESS;
    }
}
