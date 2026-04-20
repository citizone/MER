<?php

namespace Botble\Mer\Commands;

use Botble\Mer\Support\ApiAudit\MerApiAuditService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class MerApiAuditCommand extends Command
{
    protected $signature = 'mer:api:audit
        {--base-url= : Base URL to call, defaults to APP_URL}
        {--api-key= : API key for X-API-KEY header}
        {--output=storage/app/mer-api-audit/latest.json : JSON report output path}';

    protected $description = 'Audit frontend-facing MER APIs and write a JSON report';

    public function handle(MerApiAuditService $auditService): int
    {
        $baseUrl = rtrim((string) ($this->option('base-url') ?: config('app.url')), '/');
        $apiKeyOption = trim((string) $this->option('api-key'));
        $apiKey = $apiKeyOption !== ''
            ? $apiKeyOption
            : trim((string) setting('mer_public_api_key', ''));
        $output = (string) $this->option('output');
        $outputPath = str_starts_with($output, '/')
            ? $output
            : base_path($output);

        $report = $auditService->run($baseUrl, $apiKey);

        File::ensureDirectoryExists(dirname($outputPath));
        File::put($outputPath, json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        $summary = $report['summary'];

        $this->info(sprintf(
            'Audit completed. total=%d passed=%d failed=%d skipped=%d',
            $summary['total'],
            $summary['passed'],
            $summary['failed'],
            $summary['skipped']
        ));
        $this->line('Report: ' . $outputPath);

        return $summary['failed'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}
