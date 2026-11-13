<?php

namespace Botble\Mer\Traits;

use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Services\BackgroundProcessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * LaunchesBackgroundProcess (backward-compatible shim)
 *
 * Delegates all work to BackgroundProcessService.
 * Controllers/Commands using this trait continue to work unchanged.
 * New code should inject BackgroundProcessService directly.
 */
trait LaunchesBackgroundProcess
{
    protected function executeArtisanCommand(
        Request $request,
        BaseHttpResponse $response,
        string $commandName,
        array $params = [],
        string $logFileName = 'mer_process.log',
        ?string $successMessage = null
    ): BaseHttpResponse|JsonResponse {
        return app(BackgroundProcessService::class)->execute(
            $request, $response, $commandName, $params, $logFileName, $successMessage
        );
    }

    protected function launchBackgroundCommand(string $commandArgs, string $logFileName = 'mer_process.log'): bool
    {
        return app(BackgroundProcessService::class)->launch($commandArgs, $logFileName);
    }

    protected function isLogCompleted(string $content): bool
    {
        return app(BackgroundProcessService::class)->isCompleted($content);
    }

    protected function resolvePhpCliBinary(): string
    {
        return app(BackgroundProcessService::class)->resolvePhpBinary();
    }

    protected function canCall(string $func): bool
    {
        return app(BackgroundProcessService::class)->canCall($func);
    }

    protected function isFunctionDisabled(string $func): bool
    {
        return app(BackgroundProcessService::class)->isFunctionDisabled($func);
    }
}
