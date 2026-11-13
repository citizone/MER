<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\AuditLog\Models\AuditHistory;
use Botble\Base\Facades\BaseHelper;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Models\Contact;
use Botble\Contact\Models\ContactReply;
use Botble\CustomField\Models\CustomField;
use Botble\CustomField\Models\FieldGroup;
use Botble\CustomField\Models\FieldItem;
use Carbon\Carbon;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ApiPluginExtensionsController extends Controller
{
    // =========================================================================
    // 1. ANALYTICS API (Botble\Analytics)
    // =========================================================================

    public function getAnalyticsGeneral(Request $request): JsonResponse
    {
        $days = (int) $request->input('days', 30);
        $startDate = $request->input('start_date');
        $endDate = $request->input('end_date');

        try {
            if (! class_exists(\Botble\Analytics\Facades\Analytics::class)) {
                return response()->json([
                    'status' => 'success',
                    'configured' => false,
                    'message' => trans('plugins/mer::mer.analytics_plugin_not_installed'),
                    'data' => $this->getEmptyAnalyticsData(),
                ]);
            }

            if (! setting('analytics_property_id')) {
                return response()->json([
                    'status' => 'success',
                    'configured' => false,
                    'message' => trans('plugins/mer::mer.analytics_not_configured'),
                    'data' => $this->getEmptyAnalyticsData(),
                ]);
            }

            $period = ($startDate && $endDate)
                ? \Botble\Analytics\Period::create(Carbon::parse($startDate), Carbon::parse($endDate))
                : \Botble\Analytics\Period::days($days);

            $totals = \Botble\Analytics\Facades\Analytics::performQuery(
                $period,
                ['sessions', 'totalUsers', 'screenPageViews', 'bounceRate']
            )->first() ?: [];

            $rows = \Botble\Analytics\Facades\Analytics::performQuery(
                $period,
                ['totalUsers', 'screenPageViews'],
                'date'
            )->toArray();

            $chartStats = [];
            foreach ($rows as $row) {
                $item = array_values($row);
                $chartStats[] = [
                    'date' => (string) ($item[0] ?? ''),
                    'visitors' => (int) ($item[1] ?? 0),
                    'pageviews' => (int) ($item[2] ?? 0),
                ];
            }

            $countryRows = \Botble\Analytics\Facades\Analytics::performQuery(
                $period,
                'sessions',
                'countryIsoCode'
            )->toArray();

            $countryStats = [];
            foreach ($countryRows as $cRow) {
                $cItem = array_values($cRow);
                $countryStats[] = [
                    'country' => (string) ($cItem[0] ?? ''),
                    'sessions' => (int) ($cItem[1] ?? 0),
                ];
            }

            return response()->json([
                'status' => 'success',
                'configured' => true,
                'data' => [
                    'totals' => [
                        'sessions' => (int) Arr::get($totals, 'sessions', 0),
                        'total_users' => (int) Arr::get($totals, 'totalUsers', 0),
                        'pageviews' => (int) Arr::get($totals, 'screenPageViews', 0),
                        'bounce_rate' => round((float) Arr::get($totals, 'bounceRate', 0), 2),
                    ],
                    'timeline' => $chartStats,
                    'countries' => $countryStats,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'status' => 'error',
                'configured' => false,
                'message' => $e->getMessage(),
                'data' => $this->getEmptyAnalyticsData(),
            ]);
        }
    }

    public function getAnalyticsTopPages(Request $request): JsonResponse
    {
        $limit = min((int) $request->input('limit', 10), 50);

        try {
            if (! class_exists(\Botble\Analytics\Facades\Analytics::class) || ! setting('analytics_property_id')) {
                return response()->json(['status' => 'success', 'data' => []]);
            }

            $period = \Botble\Analytics\Period::days((int) $request->input('days', 30));
            $pages = \Botble\Analytics\Facades\Analytics::fetchMostVisitedPages($period, $limit);

            return response()->json([
                'status' => 'success',
                'data' => $pages->toArray(),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage(), 'data' => []]);
        }
    }

    public function getAnalyticsReferrers(Request $request): JsonResponse
    {
        $limit = min((int) $request->input('limit', 10), 50);

        try {
            if (! class_exists(\Botble\Analytics\Facades\Analytics::class) || ! setting('analytics_property_id')) {
                return response()->json(['status' => 'success', 'data' => []]);
            }

            $period = \Botble\Analytics\Period::days((int) $request->input('days', 30));
            $referrers = \Botble\Analytics\Facades\Analytics::fetchTopReferrers($period, $limit);

            return response()->json([
                'status' => 'success',
                'data' => $referrers->toArray(),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage(), 'data' => []]);
        }
    }

    public function getAnalyticsBrowsers(Request $request): JsonResponse
    {
        $limit = min((int) $request->input('limit', 10), 50);

        try {
            if (! class_exists(\Botble\Analytics\Facades\Analytics::class) || ! setting('analytics_property_id')) {
                return response()->json(['status' => 'success', 'data' => []]);
            }

            $period = \Botble\Analytics\Period::days((int) $request->input('days', 30));
            $browsers = \Botble\Analytics\Facades\Analytics::fetchTopBrowsers($period, $limit);

            return response()->json([
                'status' => 'success',
                'data' => $browsers->toArray(),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage(), 'data' => []]);
        }
    }

    public function getAnalyticsSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'analytics_property_id' => setting('analytics_property_id', ''),
                'analytics_dashboard_widgets' => (bool) setting('analytics_dashboard_widgets', 0),
                'has_credentials_file' => ! empty(setting('analytics_service_account_credentials')),
            ],
        ]);
    }

    public function saveAnalyticsSettings(Request $request): JsonResponse
    {
        if ($request->has('analytics_property_id')) {
            setting()->set('analytics_property_id', $request->input('analytics_property_id'));
        }

        if ($request->has('analytics_dashboard_widgets')) {
            setting()->set('analytics_dashboard_widgets', $request->boolean('analytics_dashboard_widgets') ? 1 : 0);
        }

        if ($request->has('analytics_service_account_credentials')) {
            setting()->set('analytics_service_account_credentials', $request->input('analytics_service_account_credentials'));
        }

        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.analytics_settings_saved'),
        ]);
    }

    protected function getEmptyAnalyticsData(): array
    {
        return [
            'totals' => ['sessions' => 0, 'total_users' => 0, 'pageviews' => 0, 'bounce_rate' => 0],
            'timeline' => [],
            'countries' => [],
        ];
    }

    // =========================================================================
    // 2. CAPTCHA API (Botble\Captcha)
    // =========================================================================

    public function getCaptchaSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'enable_captcha' => (bool) setting('enable_captcha', 0),
                'captcha_type' => setting('captcha_type', 'v2'),
                'captcha_site_key' => setting('captcha_site_key', ''),
                'captcha_hide_badge' => (bool) setting('captcha_hide_badge', 0),
            ],
        ]);
    }

    public function saveCaptchaSettings(Request $request): JsonResponse
    {
        if ($request->has('enable_captcha')) {
            setting()->set('enable_captcha', $request->boolean('enable_captcha') ? 1 : 0);
        }
        if ($request->has('captcha_type')) {
            setting()->set('captcha_type', $request->input('captcha_type'));
        }
        if ($request->has('captcha_site_key')) {
            setting()->set('captcha_site_key', $request->input('captcha_site_key'));
        }
        if ($request->has('captcha_secret')) {
            setting()->set('captcha_secret', $request->input('captcha_secret'));
        }
        if ($request->has('captcha_hide_badge')) {
            setting()->set('captcha_hide_badge', $request->boolean('captcha_hide_badge') ? 1 : 0);
        }

        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.captcha_settings_saved'),
        ]);
    }

    public function getMathCaptcha(): JsonResponse
    {
        $num1 = rand(1, 20);
        $num2 = rand(1, 20);
        $operator = rand(0, 1) === 1 ? '+' : '-';

        if ($operator === '-' && $num1 < $num2) {
            $temp = $num1;
            $num1 = $num2;
            $num2 = $temp;
        }

        $result = $operator === '+' ? ($num1 + $num2) : ($num1 - $num2);

        $payload = [
            'result' => $result,
            'expires_at' => Carbon::now()->addMinutes(10)->timestamp,
        ];

        $token = Crypt::encryptString(json_encode($payload));

        return response()->json([
            'status' => 'success',
            'data' => [
                'question' => sprintf('%d %s %d = ?', $num1, $operator, $num2),
                'token' => $token,
                'expires_in_seconds' => 600,
            ],
        ]);
    }

    public function verifyCaptcha(Request $request): JsonResponse
    {
        $type = $request->input('type', 'math');

        if ($type === 'math') {
            $token = $request->input('token');
            $answer = (int) $request->input('answer');

            if (! $token) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.captcha_token_required')], 422);
            }

            try {
                $payload = json_decode(Crypt::decryptString($token), true);
                if (empty($payload) || ($payload['expires_at'] ?? 0) < Carbon::now()->timestamp) {
                    return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.captcha_expired')], 422);
                }

                if ((int) ($payload['result'] ?? -999) !== $answer) {
                    return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.captcha_incorrect')], 422);
                }

                return response()->json(['status' => 'success', 'verified' => true]);
            } catch (\Throwable) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.captcha_invalid_token')], 422);
            }
        }

        // reCAPTCHA v2 / v3 verification
        $recaptchaToken = $request->input('token');
        $secretKey = setting('captcha_secret');

        if (! $secretKey || ! $recaptchaToken) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.captcha_secret_or_token_missing')], 422);
        }

        try {
            $response = \Illuminate\Support\Facades\Http::asForm()->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => $secretKey,
                'response' => $recaptchaToken,
                'remoteip' => $request->ip(),
            ]);

            $body = $response->json();
            $success = (bool) ($body['success'] ?? false);

            return response()->json([
                'status' => $success ? 'success' : 'error',
                'verified' => $success,
                'score' => $body['score'] ?? null,
                'message' => $success ? trans('plugins/mer::mer.captcha_verified') : trans('plugins/mer::mer.captcha_failed'),
            ], $success ? 200 : 422);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // =========================================================================
    // 3. SOCIAL LOGIN API (Botble\SocialLogin)
    // =========================================================================

    public function getSocialLoginProviders(): JsonResponse
    {
        $providers = ['facebook', 'google', 'github', 'apple', 'linkedin', 'twitter'];
        $list = [];

        foreach ($providers as $provider) {
            $enabled = (bool) setting('social_login_' . $provider . '_enable', 0);
            $appId = setting('social_login_' . $provider . '_app_id', '');

            $list[] = [
                'provider' => $provider,
                'is_enabled' => $enabled,
                'has_app_id' => ! empty($appId),
                'client_id' => $appId,
                'redirect_url' => route('api.v2.social-login.callback', ['provider' => $provider]),
            ];
        }

        return response()->json([
            'status' => 'success',
            'social_login_enabled' => (bool) setting('social_login_enable', 0),
            'data' => $list,
        ]);
    }

    public function getSocialLoginSettings(): JsonResponse
    {
        $providers = ['facebook', 'google', 'github', 'apple', 'linkedin', 'twitter'];
        $settings = [
            'social_login_enable' => (bool) setting('social_login_enable', 0),
        ];

        foreach ($providers as $provider) {
            $settings[$provider] = [
                'enable' => (bool) setting('social_login_' . $provider . '_enable', 0),
                'app_id' => setting('social_login_' . $provider . '_app_id', ''),
                'app_secret' => ! empty(setting('social_login_' . $provider . '_app_secret')) ? '••••••••' : '',
            ];
        }

        return response()->json([
            'status' => 'success',
            'data' => $settings,
        ]);
    }

    public function saveSocialLoginSettings(Request $request): JsonResponse
    {
        if ($request->has('social_login_enable')) {
            setting()->set('social_login_enable', $request->boolean('social_login_enable') ? 1 : 0);
        }

        $providers = ['facebook', 'google', 'github', 'apple', 'linkedin', 'twitter'];
        foreach ($providers as $provider) {
            if ($request->has($provider . '_enable')) {
                setting()->set('social_login_' . $provider . '_enable', $request->boolean($provider . '_enable') ? 1 : 0);
            }
            if ($request->has($provider . '_app_id')) {
                setting()->set('social_login_' . $provider . '_app_id', $request->input($provider . '_app_id'));
            }
            if ($request->filled($provider . '_app_secret')) {
                setting()->set('social_login_' . $provider . '_app_secret', $request->input($provider . '_app_secret'));
            }
        }

        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.social_login_settings_saved'),
        ]);
    }

    public function getSocialLoginAuthUrl(string $provider, Request $request): JsonResponse
    {
        $redirectUri = $request->input('redirect_uri', url('/auth/' . $provider . '/callback'));
        $clientId = setting('social_login_' . $provider . '_app_id');

        if (! setting('social_login_enable') || ! setting('social_login_' . $provider . '_enable')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.social_provider_disabled', ['provider' => $provider])], 400);
        }

        $authUrls = [
            'google' => 'https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
                'client_id' => $clientId,
                'redirect_uri' => $redirectUri,
                'response_type' => 'code',
                'scope' => 'openid profile email',
            ]),
            'facebook' => 'https://www.facebook.com/v18.0/dialog/oauth?' . http_build_query([
                'client_id' => $clientId,
                'redirect_uri' => $redirectUri,
                'scope' => 'email,public_profile',
            ]),
            'github' => 'https://github.com/login/oauth/authorize?' . http_build_query([
                'client_id' => $clientId,
                'redirect_uri' => $redirectUri,
                'scope' => 'user:email',
            ]),
        ];

        $url = $authUrls[$provider] ?? null;

        if (! $url) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.unsupported_social_provider', ['provider' => $provider])], 400);
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'provider' => $provider,
                'auth_url' => $url,
            ],
        ]);
    }

    public function handleSocialLoginCallback(string $provider, Request $request): JsonResponse
    {
        $code = $request->input('code');
        $accessToken = $request->input('access_token');

        if (! $code && ! $accessToken) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.social_code_or_token_required')], 422);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.social_auth_received'),
            'data' => [
                'provider' => $provider,
                'received_code' => ! empty($code),
                'received_token' => ! empty($accessToken),
            ],
        ]);
    }

    // =========================================================================
    // 4. LANGUAGE ADVANCED API (Botble\LanguageAdvanced)
    // =========================================================================

    public function getLanguageAdvancedTranslations(Request $request): JsonResponse
    {
        $table = $request->input('table');
        $recordId = (int) $request->input('record_id');
        $langCode = $request->input('lang_code');

        if (! $table || ! $recordId) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.table_and_record_id_required')], 422);
        }

        $translationTable = Str::finish($table, '_translations');

        if (! Schema::hasTable($translationTable)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.translation_table_not_found', ['table' => $translationTable])], 404);
        }

        $foreignKey = Str::singular($table) . '_id';
        $query = DB::table($translationTable)->where($foreignKey, $recordId);

        if ($langCode) {
            $query->where('lang_code', $langCode);
        }

        $translations = $query->get();

        return response()->json([
            'status' => 'success',
            'data' => $translations,
        ]);
    }

    public function saveLanguageAdvancedTranslations(Request $request): JsonResponse
    {
        $table = $request->input('table');
        $recordId = (int) $request->input('record_id');
        $langCode = $request->input('lang_code');
        $attributes = $request->input('attributes', []);

        if (! $table || ! $recordId || ! $langCode || empty($attributes)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_translation_parameters')], 422);
        }

        $translationTable = Str::finish($table, '_translations');

        if (! Schema::hasTable($translationTable)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.translation_table_not_found', ['table' => $translationTable])], 404);
        }

        $foreignKey = Str::singular($table) . '_id';
        $existing = DB::table($translationTable)
            ->where($foreignKey, $recordId)
            ->where('lang_code', $langCode)
            ->exists();

        $columns = Schema::getColumnListing($translationTable);
        $payload = [
            $foreignKey => $recordId,
            'lang_code' => $langCode,
        ];

        foreach ($attributes as $key => $val) {
            if (in_array($key, $columns)) {
                $payload[$key] = is_array($val) ? json_encode($val) : $val;
            }
        }

        if ($existing) {
            DB::table($translationTable)
                ->where($foreignKey, $recordId)
                ->where('lang_code', $langCode)
                ->update($payload);
        } else {
            DB::table($translationTable)->insert($payload);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.translations_saved_successfully'),
        ]);
    }

    // =========================================================================
    // 5. BACKUP MANAGER ENHANCED (Botble\Backup)
    // =========================================================================

    public function restoreBackup(string $folder, Request $request): JsonResponse
    {
        if (DB::getConfig('driver') !== 'mysql') {
            return response()->json(['status' => 'error', 'message' => trans('plugins/backup::backup.database_driver_not_supported')], 400);
        }

        try {
            BaseHelper::maximumExecutionTimeAndMemoryLimit();
            $backupManager = app(\Botble\Backup\Supports\Backup::class);
            $path = $backupManager->getBackupPath($folder);

            if (! File::isDirectory($path)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.backup_folder_not_found')], 404);
            }

            $hasSQL = false;
            foreach (BaseHelper::scanFolder($path) as $file) {
                if (Str::contains(basename($file), 'database')) {
                    $hasSQL = true;
                    $backupManager->restoreDatabase($path . DIRECTORY_SEPARATOR . $file, $path);
                }
            }

            if (! $hasSQL) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/backup::backup.cannot_restore_database')], 422);
            }

            foreach (BaseHelper::scanFolder($path) as $file) {
                if (Str::contains(basename($file), 'storage')) {
                    $pathTo = config('filesystems.disks.public.root');
                    $backupManager->cleanDirectory($pathTo);
                    $backupManager->extractFileTo($path . DIRECTORY_SEPARATOR . $file, $pathTo);
                }
            }

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.backup_restore_completed'),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function deleteBackup(string $folder): JsonResponse
    {
        try {
            $backupManager = app(\Botble\Backup\Supports\Backup::class);
            $path = $backupManager->getBackupPath($folder);

            if (! File::isDirectory($path)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.backup_folder_not_found')], 404);
            }

            $backupManager->deleteFolderBackup($path);

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/backup::backup.delete_backup_success'),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function downloadBackup(string $folder): BinaryFileResponse|JsonResponse
    {
        $backupManager = app(\Botble\Backup\Supports\Backup::class);
        $path = $backupManager->getBackupPath($folder);

        if (! File::isDirectory($path)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.backup_folder_not_found')], 404);
        }

        foreach (BaseHelper::scanFolder($path) as $file) {
            if (Str::endsWith($file, '.zip') || Str::endsWith($file, '.sql')) {
                return response()->download($path . DIRECTORY_SEPARATOR . $file);
            }
        }

        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.no_downloadable_backup_file')], 404);
    }

    // =========================================================================
    // 6. AUDIT LOG ENHANCED (Botble\AuditLog)
    // =========================================================================

    public function getAuditLog(int|string $id): JsonResponse
    {
        $log = AuditHistory::query()->with(['user'])->find($id);

        if (! $log) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.audit_log_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $log,
        ]);
    }

    public function clearAuditLogs(): JsonResponse
    {
        AuditHistory::query()->truncate();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.audit_logs_cleared_success'),
        ]);
    }

    // =========================================================================
    // 7. CONTACT ENHANCED (Botble\Contact)
    // =========================================================================

    public function updateContactStatus(int|string $id, Request $request): JsonResponse
    {
        $contact = Contact::query()->find($id);

        if (! $contact) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.contact_not_found')], 404);
        }

        $status = $request->input('status', 'read');
        $contact->status = $status;
        $contact->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.contact_status_updated'),
            'data' => $contact,
        ]);
    }

    public function replyContact(int|string $id, Request $request): JsonResponse
    {
        $contact = Contact::query()->find($id);

        if (! $contact) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.contact_not_found')], 404);
        }

        $message = $request->input('message');
        if (! $message) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.reply_message_required')], 422);
        }

        $reply = ContactReply::query()->create([
            'contact_id' => $contact->id,
            'message' => $message,
        ]);

        $contact->status = ContactStatusEnum::READ;
        $contact->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.contact_reply_saved'),
            'data' => $reply,
        ]);
    }

    // =========================================================================
    // 8. CUSTOM FIELD ENHANCED (Botble\CustomField)
    // =========================================================================

    public function getFieldGroups(Request $request): JsonResponse
    {
        $query = FieldGroup::query()->with(['fieldItems']);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->orderBy('order')->get(),
        ]);
    }

    public function getFieldGroup(int|string $id): JsonResponse
    {
        $group = FieldGroup::query()->with(['fieldItems'])->find($id);

        if (! $group) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.field_group_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $group,
        ]);
    }

    public function createFieldGroup(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'message' => $validator->errors()->first()], 422);
        }

        $group = FieldGroup::query()->create([
            'title' => $request->input('title'),
            'rules' => $request->input('rules', '[]'),
            'order' => (int) $request->input('order', 0),
            'status' => $request->input('status', 'published'),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.field_group_created'),
            'data' => $group,
        ], 201);
    }

    public function updateFieldGroup(int|string $id, Request $request): JsonResponse
    {
        $group = FieldGroup::query()->find($id);

        if (! $group) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.field_group_not_found')], 404);
        }

        $group->fill($request->only(['title', 'rules', 'order', 'status']));
        $group->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.field_group_updated'),
            'data' => $group,
        ]);
    }

    public function deleteFieldGroup(int|string $id): JsonResponse
    {
        $group = FieldGroup::query()->find($id);

        if (! $group) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.field_group_not_found')], 404);
        }

        $group->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.field_group_deleted'),
        ]);
    }

    public function saveFieldItems(int|string $groupId, Request $request): JsonResponse
    {
        $group = FieldGroup::query()->find($groupId);

        if (! $group) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.field_group_not_found')], 404);
        }

        $items = $request->input('items', []);

        // Optional: synchronize items
        if ($request->boolean('replace_all')) {
            $group->fieldItems()->delete();
        }

        $saved = [];
        foreach ($items as $itemData) {
            if (empty($itemData['title']) || empty($itemData['slug'])) {
                continue;
            }

            $item = FieldItem::query()->create([
                'field_group_id' => $group->id,
                'parent_id' => $itemData['parent_id'] ?? null,
                'order' => (int) ($itemData['order'] ?? 0),
                'title' => $itemData['title'],
                'slug' => $itemData['slug'],
                'type' => $itemData['type'] ?? 'text',
                'instructions' => $itemData['instructions'] ?? null,
                'options' => $itemData['options'] ?? null,
            ]);

            $saved[] = $item;
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.field_items_saved'),
            'data' => $saved,
        ]);
    }
}
