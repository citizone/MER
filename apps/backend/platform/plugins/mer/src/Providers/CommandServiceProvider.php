<?php

namespace Botble\Mer\Providers;

use Botble\Mer\Commands\CleanOldLogsCommand;
use Botble\Mer\Commands\MerApiCheckCommand;
use Botble\Mer\Commands\MerApiAuditCommand;
use Illuminate\Support\ServiceProvider;

class CommandServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        if ($this->app->runningInConsole()) {
            $this->commands([
                CleanOldLogsCommand::class,
                MerApiAuditCommand::class,
                MerApiCheckCommand::class,
            ]);
        }
    }
}
