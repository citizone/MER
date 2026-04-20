<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Events\SentContactEvent;
use Botble\Contact\Models\Contact;
use Botble\Contact\Services\ContactService;
use Botble\Mer\Services\FrontendPageSettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Arr;
use Illuminate\Database\Eloquent\Builder;
use Throwable;

class MerContactPageApiController extends BaseApiController
{
    protected ?array $cachedContactPagePayload = null;

    /**
     * Get contact page info
     *
     * Trả về dữ liệu trang liên hệ cho frontend-public.
     *
     * @group MER
     * @subgroup Contact Page
     * @operationId getContactPageInfo
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @response 200 {
     *   "success": true,
     *   "error": false,
     *   "message": "Lấy thông tin liên hệ thành công",
     *   "timestamp": "2026-03-24T10:02:00.000Z",
     *   "data": {
     *     "page": 1,
     *     "per_page": 1,
     *     "total": 1,
     *     "last_page": 1,
     *     "title": "Thông tin liên hệ",
     *     "introTitle": "Liên hệ để được tư vấn",
     *     "introContent": "Để lại thông tin để đội ngũ MER BIO hỗ trợ nhanh nhất.",
     *     "heroImage": "/images/contact/hero.png",
     *     "officeLabel": "Văn phòng chính",
     *     "address": "Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.",
     *     "email": "support@example.com",
     *     "phone": "0945673399",
     *     "businessHours": "08:00 - 17:30 từ Thứ 2 đến Thứ 7",
     *     "supportGroup": "company",
     *     "formTitle": "Gửi câu hỏi cho chúng tôi",
     *     "formDescription": "Form liên hệ nhận đầy đủ họ tên, email, điện thoại và nội dung.",
     *     "map": {
     *       "latitude": 21.0309218,
     *       "longitude": 105.8204873,
     *       "embedUrl": "https://www.google.com/maps?q=21.0309218,105.8204873&z=15&output=embed"
     *     },
     *     "meta": {
     *       "title": "Thông tin liên hệ",
     *       "description": "Trang contact gồm thông tin công ty, bản đồ, block hỗ trợ và nội dung form.",
     *       "keywords": []
     *     }
     *   }
     * }
     */
    public function index(): JsonResponse
    {
        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->buildData()),
            'Lấy thông tin liên hệ thành công'
        );
    }

    /**
     * Update contact page info
     *
     * Cập nhật dữ liệu trang liên hệ cho frontend-public.
     * Endpoint này nhận cả field rút gọn (`title`, `email`, `map.latitude`) và field legacy
     * (`mer_frontend_contact_page_title`, `mer_frontend_contact_page_email`, `mer_frontend_contact_page_map_latitude`...).
     *
     * @group MER
     * @subgroup Contact Page
     * @operationId updateContactPageInfo
     *
     * @header Accept string required Example: application/json
     * @header Content-Type string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @bodyParam title string optional Tiêu đề trang liên hệ. Example: Thông tin liên hệ
     * @bodyParam address string optional Địa chỉ hiển thị. Example: Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.
     * @bodyParam email string optional Email liên hệ. Example: support@example.com
     * @bodyParam phone string optional Số điện thoại liên hệ. Example: 0945673399
     * @bodyParam map object optional Dữ liệu bản đồ.
     * @bodyParam map.latitude number optional Vĩ độ. Example: 21.0309218
     * @bodyParam map.longitude number optional Kinh độ. Example: 105.8204873
     * @bodyParam map.embedUrl string optional URL embed map. Example: https://www.google.com/maps/embed?pb=...
     *
     * @response 200 {
     *   "success": true,
     *   "error": false,
     *   "message": "Cập nhật thông tin liên hệ thành công",
     *   "timestamp": "2026-03-24T10:05:00.000Z",
     *   "data": {
     *     "page": 1,
     *     "per_page": 1,
     *     "total": 1,
     *     "last_page": 1,
     *     "title": "Thông tin liên hệ",
     *     "address": "Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.",
     *     "email": "support@example.com",
     *     "phone": "0945673399",
     *     "map": {
     *       "latitude": 21.0309218,
     *       "longitude": 105.8204873,
     *       "embedUrl": "https://www.google.com/maps?q=21.0309218,105.8204873&z=15&output=embed"
     *     }
     *   }
     * }
     */
    public function update(Request $request): JsonResponse
    {
        $payload = $this->normalizeUpdatePayload($request->all());

        $validator = Validator::make($payload, [
            'title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'map' => ['sometimes', 'array'],
            'map.latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'map.longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'map.embedUrl' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        if ($validator->fails()) {
            return $this->legacyErrorResponse(
                'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
                400,
                $validator->errors()->toArray()
            );
        }

        $validated = $validator->validated();

        $settings = [];

        if (array_key_exists('title', $validated)) {
            $settings['mer_frontend_contact_page_title'] = $validated['title'];
            $settings['mer_frontend_home_contact_title'] = $validated['title'];
        }

        if (array_key_exists('address', $validated)) {
            $settings['mer_frontend_contact_page_address'] = $validated['address'];
            $settings['mer_frontend_home_contact_address'] = $validated['address'];
        }

        if (array_key_exists('email', $validated)) {
            $settings['mer_frontend_contact_page_email'] = $validated['email'];
            $settings['mer_frontend_home_contact_email'] = $validated['email'];
        }

        if (array_key_exists('phone', $validated)) {
            $settings['mer_frontend_contact_page_phone'] = $validated['phone'];
            $settings['mer_frontend_home_contact_phone'] = $validated['phone'];
        }

        $map = $validated['map'] ?? [];

        if (array_key_exists('latitude', $map)) {
            $settings['mer_frontend_contact_page_map_latitude'] = $map['latitude'];
            $settings['mer_frontend_home_contact_map_latitude'] = $map['latitude'];
        }

        if (array_key_exists('longitude', $map)) {
            $settings['mer_frontend_contact_page_map_longitude'] = $map['longitude'];
            $settings['mer_frontend_home_contact_map_longitude'] = $map['longitude'];
        }

        if (array_key_exists('embedUrl', $map)) {
            $settings['mer_frontend_contact_page_map_embed_url'] = $map['embedUrl'];
        }

        if ($settings) {
            $settings['mer_frontend_home_data_cache_version'] = now()->format('U.u');
            setting()->set($settings)->save();
            app(FrontendPageSettingService::class)->syncContactLegacySettings($settings);
        }

        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->buildData()),
            'Cập nhật thông tin liên hệ thành công'
        );
    }

    /**
     * Send contact form
     *
     * Nhận dữ liệu form liên hệ từ frontend contact page.
     * Endpoint này hỗ trợ trực tiếp định dạng `fullName`, `title` của frontend.
     *
     * @group MER
     * @subgroup Contact Page
     * @operationId sendContactFormFromContactPage
     *
     * @header Accept string required Example: application/json
     * @header Content-Type string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @bodyParam fullName string required Họ và tên. Example: Nguyen Van A
     * @bodyParam email string required Email liên hệ. Example: nguyenvana@gmail.com
     * @bodyParam phone string optional Số điện thoại, định dạng 0xxxxxxxxx hoặc +84xxxxxxxxx. Example: 0912345678
     * @bodyParam title string required Tiêu đề liên hệ. Example: Tu van san pham
     * @bodyParam content string required Nội dung liên hệ. Example: Toi can tu van them ve san pham.
     * @bodyParam agree_terms_and_policy boolean optional Đồng ý điều khoản/chính sách. Example: true
     *
     * @response 200 {
     *   "success": true,
     *   "error": false,
     *   "message": "Gửi liên hệ thành công",
     *   "timestamp": "2026-03-24T10:00:00.000Z",
     *   "data": {
     *     "page": 1,
     *     "per_page": 1,
     *     "total": 1,
     *     "last_page": 1,
     *     "id": "ct_123",
     *     "name": "Nguyen Van A",
     *     "email": "nguyenvana@gmail.com",
     *     "phone": "0912345678",
     *     "subject": "Tu van san pham",
     *     "content": "Toi can tu van them ve san pham.",
     *     "status": "NEW",
     *     "createdAt": "2026-03-17T10:00:00.000Z"
     *   }
     * }
     *
     * @response 400 {
     *   "success": false,
     *   "error": true,
     *   "statusCode": 400,
     *   "errorMessage": "Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.",
     *   "page": 1,
     *   "per_page": 20,
     *   "total": 0,
     *   "last_page": 1,
     *   "errors": {
     *     "fullName": ["Họ và tên phải có ít nhất 2 ký tự"],
     *     "email": ["Email không hợp lệ!"],
     *     "phone": ["Số điện thoại không hợp lệ"],
     *     "title": ["Vui lòng nhập tiêu đề!"]
     *   }
     * }
     */
    public function submit(Request $request): JsonResponse
    {
        $payload = [
            'fullName' => $request->input('fullName', $request->input('name')),
            'email' => $request->input('email'),
            'phone' => $request->input('phone'),
            'title' => $request->input('title', $request->input('subject')),
            'content' => $request->input('content'),
            'agree_terms_and_policy' => $request->input('agree_terms_and_policy'),
        ];

        $validator = Validator::make(
            $payload,
            [
                'fullName' => ['required', 'string', 'min:2', 'max:100'],
                'email' => ['required', 'email', 'max:255'],
                'phone' => ['nullable', 'regex:/^(0|\\+84)(\\d{9})$/'],
                'title' => ['required', 'string', 'max:255'],
                'content' => ['required', 'string', 'max:10000'],
                'agree_terms_and_policy' => ['nullable', 'boolean'],
            ],
            [
                'fullName.required' => 'Vui lòng nhập họ và tên!',
                'fullName.min' => 'Họ và tên phải có ít nhất 2 ký tự',
                'email.required' => 'Vui lòng nhập email!',
                'email.email' => 'Email không hợp lệ!',
                'phone.regex' => 'Số điện thoại không hợp lệ',
                'title.required' => 'Vui lòng nhập tiêu đề!',
            ]
        );

        if ($validator->fails()) {
            return $this->legacyErrorResponse(
                'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
                400,
                $validator->errors()->toArray()
            );
        }

        $validated = $validator->validated();

        if (! $this->isContactModuleAvailable()) {
            return $this->legacyErrorResponse('Module contact đang tạm dừng trên backend.', 503);
        }

        /** @var ContactService|null $contactService */
        $contactService = $this->resolveContactService();
        if (! $contactService) {
            return $this->legacyErrorResponse('Module contact đang tạm dừng trên backend.', 503);
        }

        if ($error = $contactService->validateBlacklistDomain((string) $validated['email'])) {
            return $this->legacyErrorResponse($error, 400, ['email' => [$error]]);
        }

        if ($error = $contactService->validateBlacklistKeywords((string) $validated['content'])) {
            return $this->legacyErrorResponse($error, 400, ['content' => [$error]]);
        }

        try {
            $contact = Contact::query()->create([
                'name' => $validated['fullName'],
                'email' => $validated['email'],
                'phone' => $validated['phone'] ?? null,
                'subject' => $validated['title'],
                'content' => $validated['content'],
                'status' => ContactStatusEnum::UNREAD,
            ]);
        } catch (Throwable) {
            return $this->legacyErrorResponse(
                'Không thể gửi liên hệ lúc này. Vui lòng thử lại sau.',
                500
            );
        }

        try {
            if (class_exists(SentContactEvent::class)) {
                event(new SentContactEvent($contact));
            }
        } catch (Throwable $exception) {
            report($exception);
        }

        return $this->legacySuccessResponse(
            $this->withSingletonPagination([
                'id' => 'ct_' . $contact->getKey(),
                'name' => (string) $contact->name,
                'email' => (string) $contact->email,
                'phone' => (string) ($contact->phone ?? ''),
                'subject' => (string) ($contact->subject ?? ''),
                'content' => (string) $contact->content,
                'status' => 'NEW',
                'createdAt' => $contact->created_at?->toIso8601String(),
            ]),
            'Gửi liên hệ thành công'
        );
    }

    /**
     * List contact submissions
     *
     * Đây là API trả về tất cả contact gửi về (dùng trong admin Mer).
     *
     * @group MER
     * @subgroup Contact Page
     * @operationId getContactSubmissions
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @queryParam page integer optional Trang hiện tại (bắt đầu từ 1). Example: 1
     * @queryParam per_page integer optional Số item mỗi trang (tối đa 50). Example: 10
     * @queryParam keyword string optional Tìm kiếm theo tên/email/điện thoại/tiêu đề/nội dung. Example: Nguyen
     * @queryParam status string optional Lọc theo trạng thái (`read` hoặc `unread`). Example: unread
     *
     * @response 200 {
     *   "success": true,
     *   "error": false,
     *   "message": "Danh sách liên hệ thành công",
     *   "timestamp": "2026-03-17T10:10:00.000Z",
     *   "data": {
     *     "items": [
     *       {
     *         "id": "ct_45",
     *         "name": "Nguyen Van B",
     *         "email": "nguyenvanb@gmail.com",
     *         "phone": "0912345678",
     *         "subject": "Phản hồi sản phẩm",
     *         "status": "unread",
     *         "createdAt": "2026-03-17T09:58:00.000Z"
     *       }
     *     ],
     *     "page": 1,
     *     "per_page": 10,
     *     "total": 1,
     *     "last_page": 1
     *   }
     * }
     */
    public function submissions(Request $request): JsonResponse
    {
        $queryParams = Validator::make($request->query(), [
            'page' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:50'],
            'keyword' => ['sometimes', 'nullable', 'string', 'max:255'],
            'status' => ['sometimes', 'nullable', 'in:read,unread'],
        ]);

        if ($queryParams->fails()) {
            return $this->legacyErrorResponse(
                'Tham số truy vấn không hợp lệ. Vui lòng kiểm tra lại.',
                400,
                $queryParams->errors()->toArray()
            );
        }

        $validatedQuery = $queryParams->validated();
        $perPage = max(1, min(50, (int) ($validatedQuery['per_page'] ?? 10)));
        $page = max(1, (int) ($validatedQuery['page'] ?? 1));

        if (! $this->isContactModuleAvailable()) {
            return $this->legacySuccessResponse([
                'items' => [],
                'page' => $page,
                'per_page' => $perPage,
                'total' => 0,
                'last_page' => 1,
            ], 'Danh sách liên hệ thành công');
        }

        $query = Contact::query();

        $keyword = trim((string) ($validatedQuery['keyword'] ?? ''));
        $status = trim((string) ($validatedQuery['status'] ?? ''));

        if ($keyword !== '') {
            $like = '%' . $keyword . '%';

            $query->where(function (Builder $builder) use ($like): void {
                $builder
                    ->where('name', 'LIKE', $like)
                    ->orWhere('email', 'LIKE', $like)
                    ->orWhere('phone', 'LIKE', $like)
                    ->orWhere('subject', 'LIKE', $like)
                    ->orWhere('content', 'LIKE', $like);
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        $paginator = $query->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage, ['*'], 'page', $page);

        return $this->legacySuccessResponse([
            'items' => $paginator->getCollection()
                ->map(fn ($contact): array => [
                    'id' => 'ct_' . $contact->getKey(),
                    'name' => (string) $contact->name,
                    'email' => (string) $contact->email,
                    'phone' => (string) ($contact->phone ?: ''),
                    'subject' => (string) ($contact->subject ?: ''),
                    'status' => (string) ($contact->status ?? ''),
                    'createdAt' => $contact->created_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ], 'Danh sách liên hệ thành công');
    }

    protected function isContactModuleAvailable(): bool
    {
        return class_exists(Contact::class)
            && class_exists(ContactStatusEnum::class)
            && Schema::hasTable('contacts');
    }

    protected function resolveContactService()
    {
        if (! class_exists(ContactService::class)) {
            return null;
        }

        try {
            $service = app(ContactService::class);

            return $service instanceof ContactService ? $service : null;
        } catch (Throwable) {
            return null;
        }
    }

    protected function buildData(): array
    {
        $title = $this->contactConfigString('page_title');

        if ($title === '') {
            $title = $this->settingString('mer_frontend_home_contact_title');
        }

        if ($title === '') {
            $title = $this->settingString('mer_frontend_contact_page_title');
        }

        if ($title === '') {
            $title = 'Thông tin liên hệ';
        }

        $address = $this->contactConfigString('address');

        if ($address === '') {
            $address = $this->settingString('mer_frontend_home_contact_address');
        }

        if ($address === '') {
            $address = $this->settingString('mer_frontend_contact_page_address');
        }

        if ($address === '') {
            $address = $this->themeOptionString('address');
        }

        if ($address === '') {
            $address = 'Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.';
        }

        $email = $this->contactConfigString('email');

        if ($email === '') {
            $email = $this->settingString('mer_frontend_home_contact_email');
        }

        if ($email === '') {
            $email = $this->settingString('mer_frontend_contact_page_email');
        }

        if ($email === '') {
            $email = $this->themeOptionString('email');
        }

        if ($email === '') {
            $email = $this->defaultContactEmail();
        }

        $phone = $this->contactConfigString('phone');

        if ($phone === '') {
            $phone = $this->settingString('mer_frontend_home_contact_phone');
        }

        if ($phone === '') {
            $phone = $this->settingString('mer_frontend_contact_page_phone');
        }

        if ($phone === '') {
            $phone = $this->themeOptionString('hotline');
        }

        if ($phone === '') {
            $phone = '0945673399';
        }

        $latitude = $this->contactConfigFloat('map_latitude', null);

        if ($latitude === null) {
            $latitude = $this->settingFloat('mer_frontend_home_contact_map_latitude', null);
        }

        if ($latitude === null) {
            $latitude = $this->settingFloat('mer_frontend_contact_page_map_latitude', null);
        }

        if ($latitude === null) {
            $latitude = 21.0309218;
        }

        $longitude = $this->contactConfigFloat('map_longitude', null);

        if ($longitude === null) {
            $longitude = $this->settingFloat('mer_frontend_home_contact_map_longitude', null);
        }

        if ($longitude === null) {
            $longitude = $this->settingFloat('mer_frontend_contact_page_map_longitude', null);
        }

        if ($longitude === null) {
            $longitude = 105.8204873;
        }

        $embedUrl = $this->contactConfigString('map_embed_url');

        if ($embedUrl === '') {
            $embedUrl = $this->settingString('mer_frontend_contact_page_map_embed_url');
        }

        if ($embedUrl === '') {
            $embedUrl = sprintf('https://www.google.com/maps?q=%s,%s&z=15&output=embed', $latitude, $longitude);
        }

        return [
            'title' => $title,
            'introTitle' => $this->contactConfigString('intro_title'),
            'introContent' => $this->contactConfigString('intro_content'),
            'heroImage' => $this->contactConfigString('hero_image'),
            'officeLabel' => $this->contactConfigString('office_label'),
            'address' => $address,
            'email' => $email,
            'phone' => $phone,
            'businessHours' => $this->contactConfigString('business_hours'),
            'supportGroup' => $this->contactConfigString('support_group'),
            'formTitle' => $this->contactConfigString('form_title'),
            'formDescription' => $this->contactConfigString('form_description'),
            'map' => [
                'latitude' => $latitude,
                'longitude' => $longitude,
                'embedUrl' => $embedUrl,
            ],
            'meta' => [
                'title' => $this->contactMetaString('title', $title),
                'description' => $this->contactMetaString('description'),
                'keywords' => $this->contactMetaArray('keywords'),
            ],
        ];
    }

    protected function settingString(string $key): string
    {
        $value = setting($key);

        return is_string($value) ? trim($value) : '';
    }

    protected function settingFloat(string $key, ?float $default = null): ?float
    {
        $value = setting($key);

        if ($value === null || $value === '') {
            return $default;
        }

        return (float) $value;
    }

    protected function themeOptionString(string $key): string
    {
        if (! function_exists('theme_option')) {
            return '';
        }

        $value = theme_option($key, '');

        return is_string($value) ? trim($value) : '';
    }

    protected function defaultContactEmail(): string
    {
        $email = trim((string) config('mail.from.address', ''));

        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : 'support@example.com';
    }

    protected function contactPagePayload(): array
    {
        if ($this->cachedContactPagePayload !== null) {
            return $this->cachedContactPagePayload;
        }

        try {
            return $this->cachedContactPagePayload = app(FrontendPageSettingService::class)->getPagePayload('contact', false);
        } catch (Throwable) {
            return $this->cachedContactPagePayload = [
                'config' => [],
                'meta' => [],
            ];
        }
    }

    protected function contactConfigString(string $key): string
    {
        $value = Arr::get($this->contactPagePayload(), 'config.' . $key);

        return is_string($value) ? trim($value) : '';
    }

    protected function contactConfigFloat(string $key, ?float $default = null): ?float
    {
        $value = Arr::get($this->contactPagePayload(), 'config.' . $key);

        if ($value === null || $value === '') {
            return $default;
        }

        return (float) $value;
    }

    protected function contactMetaString(string $key, string $default = ''): string
    {
        $value = Arr::get($this->contactPagePayload(), 'meta.' . $key);

        if (is_string($value) && trim($value) !== '') {
            return trim($value);
        }

        return $default;
    }

    protected function contactMetaArray(string $key): array
    {
        return collect(Arr::wrap(Arr::get($this->contactPagePayload(), 'meta.' . $key, [])))
            ->map(fn ($item): string => trim((string) $item))
            ->filter()
            ->values()
            ->all();
    }

    protected function withSingletonPagination(array $payload): array
    {
        return array_merge([
            'page' => 1,
            'per_page' => 1,
            'total' => 1,
            'last_page' => 1,
        ], $payload);
    }

    protected function normalizeUpdatePayload(array $payload): array
    {
        $legacyMap = [
            'mer_frontend_contact_page_title' => 'title',
            'mer_frontend_contact_page_address' => 'address',
            'mer_frontend_contact_page_email' => 'email',
            'mer_frontend_contact_page_phone' => 'phone',
        ];

        foreach ($legacyMap as $legacyKey => $normalizedKey) {
            if (array_key_exists($legacyKey, $payload) && ! array_key_exists($normalizedKey, $payload)) {
                $payload[$normalizedKey] = $payload[$legacyKey];
            }
        }

        $payload['map'] = is_array($payload['map'] ?? null) ? $payload['map'] : [];

        foreach ([
            'mer_frontend_contact_page_map_latitude' => 'latitude',
            'mer_frontend_contact_page_map_longitude' => 'longitude',
            'mer_frontend_contact_page_map_embed_url' => 'embedUrl',
        ] as $legacyKey => $mapKey) {
            if (array_key_exists($legacyKey, $payload) && ! array_key_exists($mapKey, $payload['map'])) {
                $payload['map'][$mapKey] = $payload[$legacyKey];
            }
        }

        return $payload;
    }

    protected function legacySuccessResponse(mixed $data, string $message, int $statusCode = 200): JsonResponse
    {
        $response = $this->apiSuccessResponse($data, $message, $statusCode);
        $payload = $response->getData(true);
        $payload['error'] = false;

        return response()->json($payload, $statusCode);
    }

    protected function legacyErrorResponse(string $message, int $statusCode = 400, mixed $errors = null): JsonResponse
    {
        return $this->apiErrorResponse(
            $message,
            $statusCode,
            $errors,
            [
                'error' => true,
                'statusCode' => $statusCode,
                'errorMessage' => $message,
            ]
        );
    }
}
