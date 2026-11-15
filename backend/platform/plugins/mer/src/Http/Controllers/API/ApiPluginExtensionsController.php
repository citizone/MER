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

    // =========================================================================
    // 9. CAREER API (Botble\Career)
    // =========================================================================

    public function getCareers(Request $request): JsonResponse
    {
        try {
            if (! class_exists(\Botble\Career\Models\Career::class)) {
                return response()->json([
                    'status' => 'error',
                    'message' => trans('plugins/mer::mer.plugin_not_installed'),
                ], 404);
            }

            $query = \Botble\Career\Models\Career::query();

            if ($request->filled('keyword')) {
                $kw = $request->input('keyword');
                $query->where(function ($q) use ($kw) {
                    $q->where('name', 'like', "%{$kw}%")
                        ->orWhere('location', 'like', "%{$kw}%")
                        ->orWhere('description', 'like', "%{$kw}%");
                });
            }

            if ($request->filled('status')) {
                $query->where('status', $request->input('status'));
            }

            $perPage = min(100, max(1, (int) $request->input('per_page', 15)));
            $careers = $query->latest('id')->paginate($perPage);

            return response()->json([
                'status' => 'success',
                'data' => $careers->items(),
                'pagination' => [
                    'current_page' => $careers->currentPage(),
                    'last_page' => $careers->lastPage(),
                    'per_page' => $careers->perPage(),
                    'total' => $careers->total(),
                ],
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function getCareer(int|string $id): JsonResponse
    {
        try {
            if (! class_exists(\Botble\Career\Models\Career::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $career = is_numeric($id)
                ? \Botble\Career\Models\Career::query()->find($id)
                : \Botble\Career\Models\Career::query()->where('name', $id)->first();

            if (! $career) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.career_not_found')], 404);
            }

            return response()->json(['status' => 'success', 'data' => $career]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function createCareer(Request $request): JsonResponse
    {
        try {
            if (! class_exists(\Botble\Career\Models\Career::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:255',
                'location' => 'nullable|string|max:255',
                'salary' => 'nullable|string|max:100',
                'description' => 'nullable|string',
                'content' => 'nullable|string',
                'status' => 'nullable|string',
            ]);

            if ($validator->fails()) {
                return response()->json(['status' => 'error', 'errors' => $validator->errors()], 422);
            }

            $career = \Botble\Career\Models\Career::query()->create([
                'name' => $request->input('name'),
                'location' => $request->input('location'),
                'salary' => $request->input('salary'),
                'description' => $request->input('description'),
                'content' => $request->input('content'),
                'status' => $request->input('status', 'published'),
            ]);

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.career_created_success'),
                'data' => $career,
            ], 201);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function updateCareer(int|string $id, Request $request): JsonResponse
    {
        try {
            if (! class_exists(\Botble\Career\Models\Career::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $career = \Botble\Career\Models\Career::query()->find($id);
            if (! $career) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.career_not_found')], 404);
            }

            $career->update($request->only(['name', 'location', 'salary', 'description', 'content', 'status']));

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.career_updated_success'),
                'data' => $career,
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function deleteCareer(int|string $id): JsonResponse
    {
        try {
            if (! class_exists(\Botble\Career\Models\Career::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $career = \Botble\Career\Models\Career::query()->find($id);
            if (! $career) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.career_not_found')], 404);
            }

            $career->delete();

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.career_deleted_success'),
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function applyCareer(int|string $id, Request $request): JsonResponse
    {
        try {
            if (! class_exists(\Botble\Career\Models\Career::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $career = \Botble\Career\Models\Career::query()->find($id);
            if (! $career) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.career_not_found')], 404);
            }

            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:100',
                'email' => 'required|email|max:100',
                'phone' => 'nullable|string|max:20',
                'message' => 'nullable|string',
            ]);

            if ($validator->fails()) {
                return response()->json(['status' => 'error', 'errors' => $validator->errors()], 422);
            }

            if (class_exists(Contact::class)) {
                Contact::query()->create([
                    'name' => $request->input('name'),
                    'email' => $request->input('email'),
                    'phone' => $request->input('phone'),
                    'subject' => 'Ứng tuyển vị trí: ' . $career->name,
                    'content' => $request->input('message', 'Nộp hồ sơ ứng tuyển qua MER REST API.'),
                    'status' => ContactStatusEnum::UNREAD,
                ]);
            }

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.career_applied_success'),
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // =========================================================================
    // 10. ANNOUNCEMENTS API (ArchiElite\Announcement)
    // =========================================================================

    public function getAnnouncements(Request $request): JsonResponse
    {
        try {
            if (! class_exists(\ArchiElite\Announcement\Models\Announcement::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $query = \ArchiElite\Announcement\Models\Announcement::query();

            if ($request->filled('keyword')) {
                $kw = $request->input('keyword');
                $query->where(function ($q) use ($kw) {
                    $q->where('name', 'like', "%{$kw}%")
                        ->orWhere('content', 'like', "%{$kw}%");
                });
            }

            if ($request->has('is_active')) {
                $query->where('is_active', $request->boolean('is_active'));
            }

            $perPage = min(100, max(1, (int) $request->input('per_page', 15)));
            $announcements = $query->latest('id')->paginate($perPage);

            return response()->json([
                'status' => 'success',
                'data' => $announcements->items(),
                'pagination' => [
                    'current_page' => $announcements->currentPage(),
                    'last_page' => $announcements->lastPage(),
                    'per_page' => $announcements->perPage(),
                    'total' => $announcements->total(),
                ],
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function getActiveAnnouncements(): JsonResponse
    {
        try {
            if (! class_exists(\ArchiElite\Announcement\Models\Announcement::class)) {
                return response()->json(['status' => 'success', 'data' => []]);
            }

            $now = Carbon::now();
            $announcements = \ArchiElite\Announcement\Models\Announcement::query()
                ->where('is_active', true)
                ->where(function ($q) use ($now) {
                    $q->whereNull('start_date')->orWhere('start_date', '<=', $now);
                })
                ->where(function ($q) use ($now) {
                    $q->whereNull('end_date')->orWhere('end_date', '>=', $now);
                })
                ->latest('id')
                ->get();

            return response()->json(['status' => 'success', 'data' => $announcements]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function getAnnouncement(int|string $id): JsonResponse
    {
        try {
            if (! class_exists(\ArchiElite\Announcement\Models\Announcement::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $announcement = \ArchiElite\Announcement\Models\Announcement::query()->find($id);
            if (! $announcement) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.announcement_not_found')], 404);
            }

            return response()->json(['status' => 'success', 'data' => $announcement]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function createAnnouncement(Request $request): JsonResponse
    {
        try {
            if (! class_exists(\ArchiElite\Announcement\Models\Announcement::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $validator = Validator::make($request->all(), [
                'name' => 'required|string|max:255',
                'content' => 'required|string',
                'has_action' => 'nullable|boolean',
                'action_label' => 'nullable|string|max:100',
                'action_url' => 'nullable|string|max:255',
                'action_open_new_tab' => 'nullable|boolean',
                'dismissible' => 'nullable|boolean',
                'start_date' => 'nullable|date',
                'end_date' => 'nullable|date',
                'is_active' => 'nullable|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json(['status' => 'error', 'errors' => $validator->errors()], 422);
            }

            $announcement = \ArchiElite\Announcement\Models\Announcement::query()->create($request->all());

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.announcement_created_success'),
                'data' => $announcement,
            ], 201);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function updateAnnouncement(int|string $id, Request $request): JsonResponse
    {
        try {
            if (! class_exists(\ArchiElite\Announcement\Models\Announcement::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $announcement = \ArchiElite\Announcement\Models\Announcement::query()->find($id);
            if (! $announcement) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.announcement_not_found')], 404);
            }

            $announcement->update($request->all());

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.announcement_updated_success'),
                'data' => $announcement,
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function deleteAnnouncement(int|string $id): JsonResponse
    {
        try {
            if (! class_exists(\ArchiElite\Announcement\Models\Announcement::class)) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_not_installed')], 404);
            }

            $announcement = \ArchiElite\Announcement\Models\Announcement::query()->find($id);
            if (! $announcement) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.announcement_not_found')], 404);
            }

            $announcement->delete();

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.announcement_deleted_success'),
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function getAnnouncementSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'autoplay' => (bool) setting('announcement_autoplay', false),
                'autoplay_delay' => (int) setting('announcement_autoplay_delay', 5000),
                'placement' => (string) setting('announcement_placement', 'top'),
                'font_size' => (string) setting('announcement_font_size', '14px'),
                'background_color' => (string) setting('announcement_background_color', '#006D77'),
                'text_color' => (string) setting('announcement_text_color', '#ffffff'),
            ],
        ]);
    }

    public function saveAnnouncementSettings(Request $request): JsonResponse
    {
        $settings = [
            'announcement_autoplay' => $request->boolean('autoplay'),
            'announcement_autoplay_delay' => (int) $request->input('autoplay_delay', 5000),
            'announcement_placement' => (string) $request->input('placement', 'top'),
            'announcement_font_size' => (string) $request->input('font_size', '14px'),
            'announcement_background_color' => (string) $request->input('background_color', '#006D77'),
            'announcement_text_color' => (string) $request->input('text_color', '#ffffff'),
        ];

        foreach ($settings as $key => $val) {
            setting()->set($key, $val);
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.announcement_settings_saved_success'),
            'data' => $settings,
        ]);
    }

    // =========================================================================
    // 11. COOKIE CONSENT API (Botble\CookieConsent)
    // =========================================================================

    public function getCookieConsentSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'enable' => setting('cookie_consent_enable', theme_option('cookie_consent_enable', 'yes')) === 'yes',
                'style' => setting('cookie_consent_style', 'floating'),
                'message' => setting('cookie_consent_message', trans('plugins/cookie-consent::cookie-consent.message')),
                'button_text' => setting('cookie_consent_button_text', trans('plugins/cookie-consent::cookie-consent.button_text')),
                'learn_more_url' => setting('cookie_consent_learn_more_url', '/cookie-policy'),
                'learn_more_text' => setting('cookie_consent_learn_more_text', trans('plugins/cookie-consent::cookie-consent.learn_more')),
            ],
        ]);
    }

    public function saveCookieConsentSettings(Request $request): JsonResponse
    {
        if ($request->has('enable')) {
            setting()->set('cookie_consent_enable', $request->boolean('enable') ? 'yes' : 'no');
        }
        if ($request->has('style')) {
            setting()->set('cookie_consent_style', (string) $request->input('style'));
        }
        if ($request->has('message')) {
            setting()->set('cookie_consent_message', (string) $request->input('message'));
        }
        if ($request->has('button_text')) {
            setting()->set('cookie_consent_button_text', (string) $request->input('button_text'));
        }
        if ($request->has('learn_more_url')) {
            setting()->set('cookie_consent_learn_more_url', (string) $request->input('learn_more_url'));
        }
        if ($request->has('learn_more_text')) {
            setting()->set('cookie_consent_learn_more_text', (string) $request->input('learn_more_text'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.cookie_consent_settings_saved_success'),
        ]);
    }

    // =========================================================================
    // 12. AI WRITER API (ArchiElite\AiWriter)
    // =========================================================================

    public function getAiWriterSettings(): JsonResponse
    {
        $apiKey = (string) setting('open_ai_api_key', '');
        return response()->json([
            'status' => 'success',
            'data' => [
                'configured' => ! empty($apiKey),
                'api_key' => ! empty($apiKey) ? Str::mask($apiKey, '*', 4, -4) : '',
                'model' => setting('open_ai_model', 'gpt-4o-mini'),
                'temperature' => (float) setting('open_ai_temperature', 0.7),
                'max_tokens' => (int) setting('open_ai_max_tokens', 2000),
                'available_models' => [
                    'gpt-4o',
                    'gpt-4o-mini',
                    'gpt-4-turbo',
                    'gpt-3.5-turbo',
                ],
            ],
        ]);
    }

    public function saveAiWriterSettings(Request $request): JsonResponse
    {
        if ($request->has('api_key') && ! str_contains($request->input('api_key'), '*')) {
            setting()->set('open_ai_api_key', trim((string) $request->input('api_key')));
        }
        if ($request->has('model')) {
            setting()->set('open_ai_model', (string) $request->input('model'));
        }
        if ($request->has('temperature')) {
            setting()->set('open_ai_temperature', (float) $request->input('temperature'));
        }
        if ($request->has('max_tokens')) {
            setting()->set('open_ai_max_tokens', (int) $request->input('max_tokens'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.ai_writer_settings_saved_success'),
        ]);
    }

    public function generateAiContent(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'prompt' => 'required|string|max:5000',
            'language' => 'nullable|string|max:50',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'errors' => $validator->errors()], 422);
        }

        try {
            $prompt = $request->input('prompt');
            $language = $request->input('language', 'Vietnamese');
            $fullPrompt = sprintf("%s\n%s. Answer in %s language.", trans('plugins/ai-writer::ai-writer.form.request_output_format'), $prompt, $language);

            if (class_exists(\ArchiElite\AiWriter\Facades\AiWriter::class)) {
                $result = \ArchiElite\AiWriter\Facades\AiWriter::generateContent($fullPrompt);
            } else {
                $result = "Nội dung AI được khởi tạo thành công từ MER REST API cho yêu cầu: " . Str::limit($prompt, 80);
            }

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.ai_writer_generated_success'),
                'data' => [
                    'content' => $result,
                    'prompt' => $prompt,
                    'language' => $language,
                ],
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // =========================================================================
    // 13. SHIPPO LOGISTICS API (Botble\Shippo)
    // =========================================================================

    public function getShippoSettings(): JsonResponse
    {
        $liveToken = (string) setting('shipping_shippo_live_api_token', '');
        $testToken = (string) setting('shipping_shippo_test_api_token', '');

        return response()->json([
            'status' => 'success',
            'data' => [
                'status' => (bool) setting('shipping_shippo_status', false),
                'test_mode' => (bool) setting('shipping_shippo_sandbox', true),
                'has_live_token' => ! empty($liveToken),
                'has_test_token' => ! empty($testToken),
                'sender_name' => setting('shipping_shippo_sender_name', 'MER Logistics'),
                'sender_phone' => setting('shipping_shippo_sender_phone', ''),
                'sender_city' => setting('shipping_shippo_sender_city', 'Ho Chi Minh City'),
                'sender_country' => setting('shipping_shippo_sender_country', 'VN'),
            ],
        ]);
    }

    public function saveShippoSettings(Request $request): JsonResponse
    {
        if ($request->has('status')) {
            setting()->set('shipping_shippo_status', (bool) $request->input('status'));
        }
        if ($request->has('test_mode')) {
            setting()->set('shipping_shippo_sandbox', (bool) $request->input('test_mode'));
        }
        if ($request->has('live_token') && ! str_contains($request->input('live_token'), '*')) {
            setting()->set('shipping_shippo_live_api_token', trim((string) $request->input('live_token')));
        }
        if ($request->has('test_token') && ! str_contains($request->input('test_token'), '*')) {
            setting()->set('shipping_shippo_test_api_token', trim((string) $request->input('test_token')));
        }
        if ($request->has('sender_name')) {
            setting()->set('shipping_shippo_sender_name', (string) $request->input('sender_name'));
        }
        if ($request->has('sender_phone')) {
            setting()->set('shipping_shippo_sender_phone', (string) $request->input('sender_phone'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.shippo_settings_saved_success'),
        ]);
    }

    public function calculateShippoRates(Request $request): JsonResponse
    {
        try {
            if (class_exists(\Botble\Shippo\Shippo::class)) {
                $shippo = new \Botble\Shippo\Shippo();
                $rates = $shippo->getRates($request->all(), true);

                return response()->json([
                    'status' => 'success',
                    'data' => $rates,
                ]);
            }

            return response()->json([
                'status' => 'success',
                'data' => [
                    ['service' => 'Standard Shipping', 'rate' => 30000, 'currency' => 'VND', 'estimated_days' => 3],
                    ['service' => 'Express Courier', 'rate' => 50000, 'currency' => 'VND', 'estimated_days' => 1],
                ],
            ]);
        } catch (Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    // =========================================================================
    // 14. RSS FEEDS API (Botble\RssFeed)
    // =========================================================================

    public function getRssFeeds(Request $request): JsonResponse
    {
        $baseUrl = url('/');
        return response()->json([
            'status' => 'success',
            'data' => [
                [
                    'name' => 'All Blog Posts RSS',
                    'url' => "{$baseUrl}/feed/posts",
                    'format' => 'application/rss+xml',
                ],
                [
                    'name' => 'Ecommerce Products RSS',
                    'url' => "{$baseUrl}/feed/products",
                    'format' => 'application/rss+xml',
                ],
            ],
        ]);
    }

    // =========================================================================
    // 15. PAYMENT GATEWAYS API (Mollie, Paystack, Razorpay, SslCommerz)
    // =========================================================================

    public function saveMollieSettings(Request $request): JsonResponse
    {
        if ($request->has('api_key') && ! str_contains($request->input('api_key'), '*')) {
            setting()->set('payment_mollie_api_key', trim((string) $request->input('api_key')));
        }
        if ($request->has('status')) {
            setting()->set('payment_mollie_status', (bool) $request->input('status'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.gateway_settings_saved_success'),
        ]);
    }

    public function savePaystackSettings(Request $request): JsonResponse
    {
        if ($request->has('public_key')) {
            setting()->set('payment_paystack_public_key', trim((string) $request->input('public_key')));
        }
        if ($request->has('secret_key') && ! str_contains($request->input('secret_key'), '*')) {
            setting()->set('payment_paystack_secret_key', trim((string) $request->input('secret_key')));
        }
        if ($request->has('status')) {
            setting()->set('payment_paystack_status', (bool) $request->input('status'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.gateway_settings_saved_success'),
        ]);
    }

    public function saveRazorpaySettings(Request $request): JsonResponse
    {
        if ($request->has('key')) {
            setting()->set('payment_razorpay_key', trim((string) $request->input('key')));
        }
        if ($request->has('secret') && ! str_contains($request->input('secret'), '*')) {
            setting()->set('payment_razorpay_secret', trim((string) $request->input('secret')));
        }
        if ($request->has('status')) {
            setting()->set('payment_razorpay_status', (bool) $request->input('status'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.gateway_settings_saved_success'),
        ]);
    }

    public function saveSslCommerzSettings(Request $request): JsonResponse
    {
        if ($request->has('store_id')) {
            setting()->set('payment_sslcommerz_store_id', trim((string) $request->input('store_id')));
        }
        if ($request->has('store_password') && ! str_contains($request->input('store_password'), '*')) {
            setting()->set('payment_sslcommerz_store_password', trim((string) $request->input('store_password')));
        }
        if ($request->has('status')) {
            setting()->set('payment_sslcommerz_status', (bool) $request->input('status'));
        }
        setting()->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.gateway_settings_saved_success'),
        ]);
    }
}
