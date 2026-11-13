<?php

namespace Botble\Mer\Services;

use Botble\Base\Http\Responses\BaseHttpResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;

/**
 * Injectable service for launching Artisan commands as background processes.
 * Replaces the LaunchesBackgroundProcess trait - usable from Services, Commands, Controllers.
 *
 * Priority: exec → shell_exec → proc_open → Artisan::call (sync fallback)
 */
class BackgroundProcessService
{
    /**
     * Execute an Artisan command: background-first, sync fallback.
     */
    public function execute(
        Request $request,
        BaseHttpResponse $response,
        string $commandName,
        array $params = [],
        string $logFileName = 'mer_process.log',
        ?string $successMessage = null
    ): BaseHttpResponse|JsonResponse {
        $cmdString = $this->buildCommandString($commandName, $params);
        $startedBg = $this->launch($cmdString, $logFileName);

        if ($startedBg) {
            $msg = $successMessage ?? __('cron_log_starting');

            return $this->jsonOrResponse($request, $response, $msg, background: true);
        }

        // Sync fallback
        try {
            @ini_set('max_execution_time', '0');
            @set_time_limit(0);
            ignore_user_abort(true);

            Artisan::call($commandName, $params);
            $output = trim(Artisan::output());

            $msg = $successMessage ?? __('cron_log_starting');
            if ($output) {
                $msg .= ' (' . Str::limit($output, 100) . ')';
            }

            return $this->jsonOrResponse($request, $response, $msg, background: false);
        } catch (\Throwable $e) {
            if ($request->ajax() || $request->expectsJson()) {
                return response()->json(['error' => true, 'message' => $e->getMessage()], 500);
            }

            return $response->setError()->setMessage($e->getMessage());
        }
    }

    /**
     * Launch command as a detached background process. Returns true if spawned.
     */
    public function launch(string $commandArgs, string $logFileName = 'mer_process.log'): bool
    {
        ignore_user_abort(true);

        $logFile = storage_path('logs/' . $logFileName);
        @file_put_contents(
            $logFile,
            '[' . date('Y-m-d H:i:s') . "] Start: php artisan {$commandArgs}\n",
            FILE_APPEND
        );

        $php     = $this->resolvePhpBinary();
        $artisan = base_path('artisan');
        $cwd     = base_path();
        $parts   = preg_split('/\s+/', trim($commandArgs), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $escaped = implode(' ', array_map('escapeshellarg', array_merge([$php, $artisan], $parts)));
        $log     = escapeshellarg($logFile);

        if (PHP_OS_FAMILY === 'Windows') {
            $cmd = 'start /B "" ' . $escaped . ' >> ' . $log . ' 2>&1';
            if ($this->canCall('popen')) {
                $h = @popen($cmd, 'r');
                if (is_resource($h)) { pclose($h); return true; }
            }
            if ($this->canCall('exec')) {
                @exec($cmd);
                return true;
            }
            return false;
        }

        $cmd = 'cd ' . escapeshellarg($cwd) . ' && (nohup ' . $escaped . ' >> ' . $log . ' 2>&1 < /dev/null & echo $!)';

        if ($this->canCall('exec')) {
            $out = []; $rc = 1;
            @exec($cmd, $out, $rc);
            $pid = (int) collect($out)->first(fn($l) => is_numeric(trim($l)), 0);
            if ($pid > 0 || $rc === 0) {
                @file_put_contents($logFile, '[' . date('Y-m-d H:i:s') . "] PID: {$pid}\n", FILE_APPEND);
                return true;
            }
        }

        if ($this->canCall('shell_exec')) {
            $raw = trim((string) @shell_exec($cmd));
            if ($raw !== '') {
                @file_put_contents($logFile, '[' . date('Y-m-d H:i:s') . "] PID: {$raw}\n", FILE_APPEND);
                return true;
            }
        }

        if ($this->canCall('proc_open')) {
            $spec = [0 => ['file', '/dev/null', 'r'], 1 => ['file', $logFile, 'a'], 2 => ['file', $logFile, 'a']];
            $proc = @proc_open(array_merge([$php, $artisan], $parts), $spec, $pipes, $cwd, null, ['bypass_shell' => true]);
            if (is_resource($proc)) {
                foreach ($pipes as $p) { if (is_resource($p)) @fclose($p); }
                return true;
            }
        }

        return false;
    }

    /**
     * Check if a log file indicates the process has completed.
     */
    public function isCompleted(string $content): bool
    {
        foreach (['COMPLETED', 'DONE', 'Command completed', 'HOÀN THÀNH', 'HOÀN TẤT', '🎉', '✅', 'FATAL ERROR', 'CRITICAL'] as $marker) {
            if (str_contains($content, $marker)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Read a log file and return status info.
     *
     * @return array{content: string, is_running: bool}
     */
    public function readLog(string $logFileName): array
    {
        $logFile = storage_path('logs/' . $logFileName);

        if (! file_exists($logFile)) {
            return ['content' => __('cron_log_preparing'), 'is_running' => true];
        }

        $content = (string) @file_get_contents($logFile);

        return [
            'content'    => $content ?: __('cron_log_starting'),
            'is_running' => ! $this->isCompleted($content),
        ];
    }

    /**
     * Build CLI argument string from command name + params array.
     */
    public function buildCommandString(string $commandName, array $params): string
    {
        $str = $commandName;
        foreach ($params as $k => $v) {
            if (is_bool($v)) {
                if ($v) $str .= ' ' . $k;
            } elseif (! is_null($v)) {
                $str .= ' ' . $k . '=' . escapeshellarg((string) $v);
            }
        }

        return $str;
    }

    /**
     * Resolve the correct PHP CLI binary on this server.
     */
    public function resolvePhpBinary(): string
    {
        $candidates = [];

        if (PHP_BINARY) {
            $candidates[] = PHP_BINARY;
            $candidates[] = preg_replace('/php-fpm[\d\.]*/i', 'php', PHP_BINARY);
            $candidates[] = dirname(PHP_BINARY) . DIRECTORY_SEPARATOR . 'php';
        }
        if (PHP_BINDIR) {
            $candidates[] = rtrim(PHP_BINDIR, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'php';
        }

        $candidates = array_merge($candidates, [
            '/www/server/php/83/bin/php',
            '/www/server/php/82/bin/php',
            '/www/server/php/81/bin/php',
            '/usr/bin/php8.3',
            '/usr/bin/php8.2',
            '/usr/bin/php8.1',
            '/usr/local/bin/php',
            '/usr/bin/php',
            '/opt/cpanel/ea-php83/root/usr/bin/php',
            '/opt/cpanel/ea-php82/root/usr/bin/php',
            'php',
        ]);

        foreach ($candidates as $bin) {
            if (! $bin) continue;
            $lower = strtolower($bin);
            if (str_contains($lower, 'fpm') || str_contains($lower, 'cgi')) continue;
            if ($bin === 'php' || (@is_file($bin) && @is_executable($bin))) return $bin;
        }

        return 'php';
    }

    public function canCall(string $func): bool
    {
        return function_exists($func) && ! $this->isFunctionDisabled($func);
    }

    public function isFunctionDisabled(string $func): bool
    {
        $disabled = explode(',', (string) ini_get('disable_functions'));

        return in_array($func, array_map('trim', $disabled), true);
    }

    // ─── Private helpers ─────────────────────────────────────────────────────

    private function jsonOrResponse(
        Request $request,
        BaseHttpResponse $response,
        string $msg,
        bool $background
    ): BaseHttpResponse|JsonResponse {
        if ($request->ajax() || $request->expectsJson()) {
            return response()->json(['error' => false, 'message' => $msg, 'background' => $background]);
        }

        return $response->setMessage($msg);
    }
}
