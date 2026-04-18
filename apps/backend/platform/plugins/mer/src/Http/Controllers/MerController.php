<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Models\Contact;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentTransaction;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Services\Frontend\BlogsDataService;
use Botble\Mer\Services\FrontendPageSettingService;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Throwable;

class MerController extends BaseController
{
    public function index(): View
    {
        $this->pageTitle('MER Admin Overview');

        // Dashboard data is loaded client-side via /api/v1/mer/admin/dashboard.
        return view('plugins/mer::dashboard');
    }

    public function home(): View
    {
        $this->pageTitle('MER: Home API Settings');

        return view('plugins/mer::home', [
            'homeConfig' => app(FrontendPageSettingService::class)->getPageConfig('home'),
        ]);
    }

    public function customerSettings(): View
    {
        $this->pageTitle('MER: Customer Settings');

        return view('plugins/mer::customers.settings', [
            'profileApiContract' => $this->buildCustomerProfileApiContract(),
        ]);
    }

    public function blogs(): View
    {
        $this->pageTitle('MER: Blogs API Settings');

        // Blogs settings page is rendered by Vue and fetches API data directly.
        return view('plugins/mer::blogs');
    }

    public function contact(Request $request): View
    {
        $this->pageTitle('MER: Contact Submissions');

        if (! $this->hasContactPlugin()) {
            $contacts = new LengthAwarePaginator(
                [],
                0,
                20,
                max(1, (int) $request->input('page', 1)),
                [
                    'path' => $request->url(),
                    'query' => $request->query(),
                ]
            );

            return view('plugins/mer::contact', [
                'contacts' => $contacts,
                'keyword' => '',
                'status' => '',
                'statusOptions' => [],
            ]);
        }

        $keyword = trim((string) $request->input('keyword', ''));
        $status = trim((string) $request->input('status', ''));
        $statusOptions = ContactStatusEnum::labels();
        $selectedStatus = array_key_exists($status, $statusOptions) ? $status : '';

        $contacts = Contact::query()
            ->select([
                'id',
                'name',
                'email',
                'phone',
                'subject',
                'content',
                'status',
                'created_at',
            ])
            ->when($keyword !== '', function (Builder $query) use ($keyword): void {
                $query->where(function (Builder $subQuery) use ($keyword): void {
                    $likeKeyword = '%' . $keyword . '%';

                    $subQuery
                        ->where('name', 'LIKE', $likeKeyword)
                        ->orWhere('email', 'LIKE', $likeKeyword)
                        ->orWhere('phone', 'LIKE', $likeKeyword)
                        ->orWhere('subject', 'LIKE', $likeKeyword)
                        ->orWhere('content', 'LIKE', $likeKeyword);
                });
            })
            ->when($selectedStatus !== '', function (Builder $query) use ($selectedStatus): void {
                $query->where('status', $selectedStatus);
            })
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString();

        return view('plugins/mer::contact', [
            'contacts' => $contacts,
            'keyword' => $keyword,
            'status' => $selectedStatus,
            'statusOptions' => $statusOptions,
        ]);
    }

    protected function hasContactPlugin(): bool
    {
        return class_exists(Contact::class) && class_exists(ContactStatusEnum::class);
    }

    public function contactSettings(): View
    {
        $this->pageTitle('MER: Contact Page Settings');

        return view('plugins/mer::contact-settings');
    }

    public function updateHome(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $payload = $this->normalizeHomePayload($request->all());

        $validated = validator($payload, [
            'mer_company_name' => ['nullable', 'string', 'max:255'],
            'mer_default_status' => ['required', 'in:published,draft,pending'],
            'mer_notes' => ['nullable', 'string', 'max:2000'],
            'mer_frontend_home_data_cache_ttl' => ['nullable', 'integer', 'min:30', 'max:86400'],

            'mer_frontend_home_hero_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_hero_subtitle' => ['nullable', 'string', 'max:500'],
            'mer_frontend_home_hero_description' => ['nullable', 'string', 'max:2000'],
            'mer_frontend_home_hero_background_image' => ['nullable', 'string', 'max:500'],
            'mer_frontend_home_hero_button_label' => ['nullable', 'string', 'max:100'],
            'mer_frontend_home_hero_button_url' => ['nullable', 'string', 'max:500'],

            'mer_frontend_home_featured_product_section_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_featured_product_ids' => ['nullable', 'array'],
            'mer_frontend_home_featured_product_ids.*' => ['integer', 'exists:mer_products,id'],
            'mer_frontend_home_featured_product_count' => ['nullable', 'integer', 'min:1', 'max:24'],
            'mer_frontend_home_featured_product_category_id' => ['nullable', 'integer', 'exists:mer_product_categories,id'],
            'mer_frontend_home_featured_product_position' => ['nullable', 'in:hero,top,middle,sidebar,bottom,footer'],

            'mer_frontend_home_featured_post_section_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_featured_post_ids' => ['nullable', 'array'],
            'mer_frontend_home_featured_post_ids.*' => ['integer', 'exists:mer_blog_posts,id'],
            'mer_frontend_home_featured_post_count' => ['nullable', 'integer', 'min:1', 'max:24'],
            'mer_frontend_home_featured_post_group' => ['nullable', 'in:all,event,health,product,checkout'],
            'mer_frontend_home_featured_post_position' => ['nullable', 'in:hero,top,middle,sidebar,bottom,footer'],

            'mer_frontend_home_experts_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_experts_subtitle' => ['nullable', 'string', 'max:500'],
            'mer_frontend_home_experts_description' => ['nullable', 'string', 'max:2000'],

            'mer_frontend_home_more_expert_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_more_expert_description' => ['nullable', 'string', 'max:2000'],

            'mer_frontend_home_contact_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_contact_email' => ['nullable', 'email', 'max:255'],
            'mer_frontend_home_contact_phone' => ['nullable', 'string', 'max:50'],
            'mer_frontend_home_contact_address' => ['nullable', 'string', 'max:1000'],
            'mer_frontend_home_contact_map_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'mer_frontend_home_contact_map_longitude' => ['nullable', 'numeric', 'between:-180,180'],

            'mer_frontend_home_forest_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_forest_description' => ['nullable', 'string', 'max:2000'],
            'mer_frontend_home_forest_button_label' => ['nullable', 'string', 'max:100'],
            'mer_frontend_home_forest_button_url' => ['nullable', 'string', 'max:500'],

            'mer_frontend_home_footer_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_home_footer_address' => ['nullable', 'string', 'max:1000'],
            'mer_frontend_home_footer_phone' => ['nullable', 'string', 'max:50'],
            'mer_frontend_home_footer_email' => ['nullable', 'email', 'max:255'],
            'mer_frontend_home_footer_tax_code' => ['nullable', 'string', 'max:100'],
            'mer_frontend_home_footer_business_hours' => ['nullable', 'string', 'max:500'],
            'mer_frontend_home_footer_place_register' => ['nullable', 'string', 'max:1000'],
        ])->validate();

        $settingsPayload = $validated;
        unset(
            $settingsPayload['mer_frontend_home_featured_product_ids'],
            $settingsPayload['mer_frontend_home_featured_post_ids']
        );

        setting()
            ->set(array_merge($settingsPayload, [
                'mer_frontend_home_data_cache_version' => now()->format('U.u'),
            ]))
            ->save();

        app(FrontendPageSettingService::class)->syncHomeLegacySettings($validated);

        return $response
            ->setPreviousUrl(route('mer.home'))
            ->setMessage('MER home settings updated successfully. Home data API cache has been refreshed.');
    }

    public function updateBlogs(
        Request $request,
        BaseHttpResponse $response,
        BlogsDataService $blogsDataService
    ): BaseHttpResponse {
        $validated = $request->validate([
            'event_category_slug' => ['nullable', 'string', 'max:120'],
            'health_category_slug' => ['nullable', 'string', 'max:120'],
            'default_per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
            'max_per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'recent_per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'default_author' => ['nullable', 'string', 'max:255'],
            'cache_ttl' => ['nullable', 'integer', 'min:30', 'max:86400'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $blogsDataService->updateSettings($validated);

        return $response
            ->setPreviousUrl(route('mer.blogs'))
            ->setMessage('MER blogs settings updated successfully.');
    }

    public function updateCustomerSettings(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'mer_customer_default_status' => ['required', 'in:activated,pending,locked'],
            'mer_customer_log_retention_days' => ['required', 'integer', 'min:1', 'max:365'],
            'mer_customer_token_expiry_hours' => ['required', 'integer', 'min:1', 'max:720'],
            'mer_customer_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        setting()->set($validated)->save();

        return $response
            ->setPreviousUrl(route('mer.customer-settings'))
            ->setMessage('MER customer settings updated successfully.');
    }

    public function updateContact(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'mer_frontend_contact_page_title' => ['nullable', 'string', 'max:255'],
            'mer_frontend_contact_page_address' => ['nullable', 'string', 'max:1000'],
            'mer_frontend_contact_page_email' => ['nullable', 'email', 'max:255'],
            'mer_frontend_contact_page_phone' => ['nullable', 'string', 'max:50'],
            'mer_frontend_contact_page_map_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'mer_frontend_contact_page_map_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'mer_frontend_contact_page_map_embed_url' => ['nullable', 'string', 'max:2000'],
        ]);

        $sync = [];

        if (array_key_exists('mer_frontend_contact_page_title', $validated)) {
            $sync['mer_frontend_home_contact_title'] = $validated['mer_frontend_contact_page_title'];
        }

        if (array_key_exists('mer_frontend_contact_page_address', $validated)) {
            $sync['mer_frontend_home_contact_address'] = $validated['mer_frontend_contact_page_address'];
        }

        if (array_key_exists('mer_frontend_contact_page_email', $validated)) {
            $sync['mer_frontend_home_contact_email'] = $validated['mer_frontend_contact_page_email'];
        }

        if (array_key_exists('mer_frontend_contact_page_phone', $validated)) {
            $sync['mer_frontend_home_contact_phone'] = $validated['mer_frontend_contact_page_phone'];
        }

        if (array_key_exists('mer_frontend_contact_page_map_latitude', $validated)) {
            $sync['mer_frontend_home_contact_map_latitude'] = $validated['mer_frontend_contact_page_map_latitude'];
        }

        if (array_key_exists('mer_frontend_contact_page_map_longitude', $validated)) {
            $sync['mer_frontend_home_contact_map_longitude'] = $validated['mer_frontend_contact_page_map_longitude'];
        }

        setting()
            ->set(array_merge($validated, $sync, [
                'mer_frontend_home_data_cache_version' => now()->format('U.u'),
            ]))
            ->save();

        app(FrontendPageSettingService::class)->syncContactLegacySettings($validated);

        return $response
            ->setPreviousUrl(route('mer.contact.settings'))
            ->setMessage('MER contact settings updated successfully.');
    }

    protected function buildBlogsApiContract(): array
    {
        return [
            'page' => 'frontend-public/blogs',
            'generatedAt' => now('Asia/Ho_Chi_Minh')->startOfDay()->format('Y-m-d\T00:00:00+07:00'),
            'singleApiDesign' => [
                'name' => 'Blogs API (single source)',
                'method' => 'GET',
                'endpoint' => '/api/v1/mer/blogs',
                'description' => 'Mot API dung chung cho Events va Health, phan biet bang query category.',
            ],
            'queryParams' => [
                'category' => 'event | health (required)',
                'page' => 'number (optional)',
                'per_page' => 'number (optional)',
                'q' => 'string (optional)',
                'featured' => 'boolean (optional)',
                'id' => 'string (optional, lay chi tiet 1 bai viet)',
                'slug' => 'string (optional, lay chi tiet 1 bai viet)',
                'related_to' => 'string (optional, lay bai viet lien quan theo id)',
                'recent' => 'boolean (optional, lay bai viet gan day)',
            ],
            'usageExamples' => [
                [
                    'useCase' => 'Danh sach Events',
                    'request' => '/api/v1/mer/blogs?category=event&page=1&per_page=9',
                ],
                [
                    'useCase' => 'Danh sach Health',
                    'request' => '/api/v1/mer/blogs?category=health&page=1&per_page=9',
                ],
                [
                    'useCase' => 'Chi tiet bai viet Event',
                    'request' => '/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc',
                ],
                [
                    'useCase' => 'Chi tiet bai viet Health',
                    'request' => '/api/v1/mer/blogs?category=health&id=blog_301',
                ],
                [
                    'useCase' => 'Bai viet gan day theo category',
                    'request' => '/api/v1/mer/blogs?category=health&recent=true&per_page=5',
                ],
                [
                    'useCase' => 'Bai viet lien quan',
                    'request' => '/api/v1/mer/blogs?category=event&related_to=blog_201&per_page=9',
                ],
            ],
            'responseExample' => [
                'success' => true,
                'message' => 'Lấy dữ liệu blog thành công',
                'timestamp' => '2026-03-17T11:30:00.000Z',
                'data' => [
                    'items' => [
                        [
                            'id' => 'blog_201',
                            'slug' => 'hoi-thao-thao-duoc',
                            'title' => 'Hội thảo thảo dược',
                            'excerpt' => 'Nội dung tóm tắt...',
                            'content' => '<p>Noi dung bai viet...</p>',
                            'thumbnail' => 'https://cdn.example.com/blogs/event-1.jpg',
                            'category' => 'event',
                            'author' => 'MER Team',
                            'featured' => true,
                            'publishedAt' => '2026-03-15T03:00:00.000Z',
                        ],
                    ],
                    'page' => 1,
                'per_page' => 9,
                'total' => 20,
                'last_page' => 3,
            ],
        ],
            'notes' => [
                'Frontend routes: /events va /health deu goi cung endpoint /blogs.',
                'Khac nhau duy nhat la category=event hoac category=health.',
                'Neu can san pham lien quan bai viet, su dung API rieng trong namespace /api/v1/mer.',
            ],
        ];
    }

    protected function buildCustomerProfileApiContract(): array
    {
        return [
            'page' => 'frontend-public/profile-settings',
            'generatedAt' => now('Asia/Ho_Chi_Minh')->format('Y-m-d\TH:i:sP'),
            'requiredApis' => [
                [
                    'name' => 'Get User Profile',
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/customer/profile',
                ],
                [
                    'name' => 'Update User Profile',
                    'method' => 'PUT',
                    'endpoint' => '/api/v1/mer/customer/profile',
                ],
                [
                    'name' => 'Customer Login',
                    'method' => 'POST',
                    'endpoint' => '/api/v1/mer/customer/login',
                ],
                [
                    'name' => 'Customer Register',
                    'method' => 'POST',
                    'endpoint' => '/api/v1/mer/customer/register',
                ],
            ],
            'notes' => [
                'MER customer duoc tach rieng khoi cac bang khach hang khac trong he thong.',
                'joinedAt tra ve tu created_at de frontend khong gap Invalid Date.',
                'Profile API su dung Bearer token MER (mer_access_tokens), doc lap voi auth he thong khac.',
            ],
        ];
    }

    protected function normalizeHomePayload(array $payload): array
    {
        foreach ([
            'mer_frontend_home_data_cache_ttl',
            'mer_frontend_home_featured_product_count',
            'mer_frontend_home_featured_product_category_id',
            'mer_frontend_home_featured_post_count',
            'mer_frontend_home_contact_map_latitude',
            'mer_frontend_home_contact_map_longitude',
        ] as $key) {
            if (array_key_exists($key, $payload) && $payload[$key] === '') {
                $payload[$key] = null;
            }
        }

        foreach ([
            'mer_frontend_home_featured_product_ids',
            'mer_frontend_home_featured_post_ids',
        ] as $key) {
            if (array_key_exists($key, $payload)) {
                $payload[$key] = $this->normalizeIdList($payload[$key]);
            }
        }

        return $payload;
    }

    protected function normalizeIdList(mixed $value): array
    {
        if ($value === null || $value === '') {
            return [];
        }

        if (is_string($value)) {
            $value = explode(',', $value);
        }

        return collect(is_array($value) ? $value : [$value])
            ->flatten()
            ->map(fn ($item): int => (int) trim((string) $item))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }
}
