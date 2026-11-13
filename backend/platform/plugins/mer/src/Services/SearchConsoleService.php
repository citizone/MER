<?php

namespace Botble\Mer\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Google Search Console integration.
 *
 * Submits the storefront sitemaps through the Search Console API
 * (PUT /webmasters/v3/sites/{site}/sitemaps/{feedpath}) using a service account.
 * Google removed the old sitemap ping endpoint in 2023, so the API is the only
 * supported way to push sitemaps automatically.
 *
 * Credentials (service account JSON) are read from the `mer_search_console_credentials`
 * setting (absolute path) and the domains from `mer_search_console_sites`
 * (comma separated). Both are optional: without them the API reports "not configured"
 * instead of throwing.
 */
class SearchConsoleService
{
    private const SCOPE = 'https://www.googleapis.com/auth/webmasters';
    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';
    private const API_BASE = 'https://www.googleapis.com/webmasters/v3/sites';

    public function sites(): array
    {
        $configured = trim((string) setting('mer_search_console_sites', ''));
        $sites = $configured !== ''
            ? preg_split('/[\s,;]+/', $configured, -1, PREG_SPLIT_NO_EMPTY)
            : array_filter([
                (string) config('plugins.mer.general.storefront_url'),
                (string) config('plugins.mer.general.anhmap_url'),
            ]);

        return array_values(array_unique(array_map(
            static fn (string $site): string => rtrim(trim($site), '/'),
            array_filter((array) $sites)
        )));
    }

    public function credentialsPath(): ?string
    {
        $path = trim((string) setting('mer_search_console_credentials', ''));

        if ($path === '') {
            $path = storage_path('app/mer/search-console.json');
        }

        return is_file($path) ? $path : null;
    }

    public function verificationMeta(): string
    {
        $code = trim((string) setting('mer_google_site_verification', ''));

        return $code === '' ? '' : '<meta name="google-site-verification" content="' . e($code) . '">';
    }

    public function status(): array
    {
        return [
            'configured' => $this->credentialsPath() !== null,
            'sites' => array_map(fn (string $site): array => [
                'site' => $site,
                'sitemap' => $this->sitemapUrl($site),
                'verification_meta' => $this->verificationMeta(),
            ], $this->sites()),
            'last_submission' => json_decode((string) setting('mer_search_console_last_submission', '[]'), true) ?: [],
        ];
    }

    /**
     * @return array<int, array{site: string, sitemap: string, ok: bool, status: int, message: string}>
     */
    public function submitSitemaps(): array
    {
        $path = $this->credentialsPath();
        if ($path === null) {
            return [[
                'site' => '',
                'sitemap' => '',
                'ok' => false,
                'status' => 0,
                'message' => trans('plugins/mer::mer.search_console_not_configured'),
            ]];
        }

        $token = $this->accessToken($path);
        if ($token === null) {
            $this->storeResult([['site' => '', 'sitemap' => '', 'ok' => false, 'status' => 0, 'message' => 'OAuth token failed']]);

            return [[
                'site' => '',
                'sitemap' => '',
                'ok' => false,
                'status' => 0,
                'message' => trans('plugins/mer::mer.search_console_auth_failed'),
            ]];
        }

        $results = [];
        foreach ($this->sites() as $site) {
            $sitemap = $this->sitemapUrl($site);
            $results[] = $this->submit($token, $this->property($site), $sitemap);
        }

        $this->storeResult($results);

        return $results;
    }

    private function submit(string $token, string $property, string $sitemap): array
    {
        $url = self::API_BASE . '/' . rawurlencode($property) . '/sitemaps/' . rawurlencode($sitemap);

        try {
            $response = Http::withToken($token)->timeout(20)->put($url);
            $ok = $response->successful();
            $message = $ok
                ? trans('plugins/mer::mer.search_console_submitted')
                : trim($response->json('error.message') ?? ('HTTP ' . $response->status()));
        } catch (\Throwable $exception) {
            $ok = false;
            $message = $exception->getMessage();
            Log::warning('[MER Search Console] ' . $message);
        }

        return [
            'site' => $property,
            'sitemap' => $sitemap,
            'ok' => $ok,
            'status' => $ok ? 200 : 0,
            'message' => $message,
        ];
    }

    private function sitemapUrl(string $site): string
    {
        return $site . '/sitemap.xml';
    }

    /** Search Console accepts either a URL-prefix property or `sc-domain:`. */
    private function property(string $site): string
    {
        if (str_starts_with($site, 'sc-domain:')) {
            return $site;
        }

        return rtrim($site, '/') . '/';
    }

    private function accessToken(string $credentialsPath): ?string
    {
        $cacheKey = 'mer:search-console-token:' . hash('sha256', $credentialsPath . '|' . (string) filemtime($credentialsPath));

        return Cache::remember($cacheKey, now()->addMinutes(50), function () use ($credentialsPath): ?string {
            $credentials = json_decode((string) file_get_contents($credentialsPath), true);
            if (! is_array($credentials) || empty($credentials['client_email']) || empty($credentials['private_key'])) {
                return null;
            }

            // Prefer google/auth when it is installed, fall back to a self-contained JWT.
            if (class_exists(\Google\Auth\Credentials\ServiceAccountCredentials::class)) {
                try {
                    $auth = new \Google\Auth\Credentials\ServiceAccountCredentials(self::SCOPE, $credentialsPath);
                    $token = $auth->fetchAuthToken();

                    return $token['access_token'] ?? null;
                } catch (\Throwable) {
                    // fall through to manual signing
                }
            }

            return $this->manualToken($credentials);
        });
    }

    private function manualToken(array $credentials): ?string
    {
        $now = time();
        $header = $this->base64Url((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = $this->base64Url((string) json_encode([
            'iss' => $credentials['client_email'],
            'scope' => self::SCOPE,
            'aud' => self::TOKEN_URL,
            'iat' => $now,
            'exp' => $now + 3600,
        ]));

        $signature = '';
        if (! openssl_sign($header . '.' . $claims, $signature, $credentials['private_key'], OPENSSL_ALGO_SHA256)) {
            return null;
        }

        $response = Http::asForm()->timeout(20)->post(self::TOKEN_URL, [
            'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion' => $header . '.' . $claims . '.' . $this->base64Url($signature),
        ]);

        return $response->successful() ? ($response->json('access_token') ?: null) : null;
    }

    private function base64Url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private function storeResult(array $results): void
    {
        try {
            setting()->set([
                'mer_search_console_last_submission' => json_encode([
                    'at' => now()->toIso8601String(),
                    'results' => $results,
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ])->save();
        } catch (\Throwable $exception) {
            Log::warning('[MER Search Console] Cannot persist result: ' . $exception->getMessage());
        }
    }
}
