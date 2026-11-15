<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\PluginManagement\Services\PluginService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Throwable;

class PluginManagerController extends BaseController
{
    /**
     * Phân loại & đánh giá chi tiết 36 plugin trong hệ sinh thái MER
     */
    protected static array $pluginMetadata = [
        'mer' => [
            'group' => 'core',
            'group_name' => 'Cốt lõi & Nền tảng (Core)',
            'importance' => 'critical',
            'importance_label' => 'Bắt buộc (Core Orchestrator)',
            'badge' => 'bg-danger text-white',
            'locked' => true,
            'description_vi' => 'Trung tâm điều phối toàn bộ hệ sinh thái MER CMS, API RESTful v2, Đa kho, Quản lý.',
        ],
        'language' => [
            'group' => 'core',
            'group_name' => 'Cốt lõi & Nền tảng (Core)',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Đa ngôn ngữ)',
            'badge' => 'bg-blue text-white',
            'locked' => false,
            'description_vi' => 'Hệ thống hỗ trợ đa ngôn ngữ và chuyển đổi ngôn ngữ website.',
        ],
        'language-advanced' => [
            'group' => 'core',
            'group_name' => 'Cốt lõi & Nền tảng (Core)',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Bản địa hóa)',
            'badge' => 'bg-blue text-white',
            'locked' => false,
            'description_vi' => 'Dịch từng bản ghi (sản phẩm, bài viết, trang) đa ngôn ngữ theo cột.',
        ],
        'custom-field' => [
            'group' => 'core',
            'group_name' => 'Cốt lõi & Nền tảng (Core)',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Trường tùy biến)',
            'badge' => 'bg-blue text-white',
            'locked' => false,
            'description_vi' => 'Gắn các trường dữ liệu tùy biến vào danh mục, trang, bài viết.',
        ],
        'audit-log' => [
            'group' => 'core',
            'group_name' => 'Cốt lõi & Nền tảng (Core)',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Bảo mật & Log)',
            'badge' => 'bg-blue text-white',
            'locked' => false,
            'description_vi' => 'Nhật ký theo dõi hành vi quản trị viên và thay đổi hệ thống.',
        ],
        'backup' => [
            'group' => 'core',
            'group_name' => 'Cốt lõi & Nền tảng (Core)',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Sao lưu)',
            'badge' => 'bg-blue text-white',
            'locked' => false,
            'description_vi' => 'Sao lưu và phục hồi cơ sở dữ liệu cùng tập tin media an toàn.',
        ],
        // Group Ecommerce
        'ecommerce' => [
            'group' => 'ecommerce',
            'group_name' => 'Thương mại điện tử & Vận hành',
            'importance' => 'critical',
            'importance_label' => 'Rất quan trọng (Bán hàng)',
            'badge' => 'bg-danger text-white',
            'locked' => false,
            'description_vi' => 'Lõi thương mại điện tử, sản phẩm, giỏ hàng, đặt hàng, quản lý đơn hàng.',
        ],
        'payment' => [
            'group' => 'ecommerce',
            'group_name' => 'Thương mại điện tử & Vận hành',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Thanh toán nền tảng)',
            'badge' => 'bg-indigo text-white',
            'locked' => false,
            'description_vi' => 'Hạ tầng xử lý thanh toán cơ bản (COD, Chuyển khoản ngân hàng).',
        ],
        'location' => [
            'group' => 'ecommerce',
            'group_name' => 'Thương mại điện tử & Vận hành',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Địa chỉ & Ship)',
            'badge' => 'bg-indigo text-white',
            'locked' => false,
            'description_vi' => 'Cơ sở dữ liệu Quốc gia, Tỉnh/Thành phố, Quận/Huyện phục vụ giao hàng.',
        ],
        'shippo' => [
            'group' => 'ecommerce',
            'group_name' => 'Thương mại điện tử & Vận hành',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Vận chuyển quốc tế)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Tích hợp tính phí và tạo vận đơn đa hãng vận chuyển qua Shippo API.',
        ],
        'marketplace' => [
            'group' => 'ecommerce',
            'group_name' => 'Thương mại điện tử & Vận hành',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Sàn nhiều người bán)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Mô hình sàn thương mại điện tử đa người bán (Vendor). Bật nếu kinh doanh sàn.',
        ],
        // Group Payment Gateways
        'paypal' => [
            'group' => 'payment',
            'group_name' => 'Cổng thanh toán quốc tế & Nội địa',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (PayPal)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Thanh toán trực tuyến quốc tế qua cổng PayPal.',
        ],
        'stripe' => [
            'group' => 'payment',
            'group_name' => 'Cổng thanh toán quốc tế & Nội địa',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Thẻ Visa/Master)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Cổng thanh toán thẻ tín dụng quốc tế Stripe an toàn cao.',
        ],
        'mollie' => [
            'group' => 'payment',
            'group_name' => 'Cổng thanh toán quốc tế & Nội địa',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Châu Âu)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Cổng thanh toán Mollie chuyên biệt cho thị trường Châu Âu.',
        ],
        'paystack' => [
            'group' => 'payment',
            'group_name' => 'Cổng thanh toán quốc tế & Nội địa',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Châu Phi)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Cổng thanh toán Paystack phục vụ khu vực Nigeria/Châu Phi.',
        ],
        'razorpay' => [
            'group' => 'payment',
            'group_name' => 'Cổng thanh toán quốc tế & Nội địa',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Ấn Độ)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Cổng thanh toán Razorpay cho thị trường Ấn Độ.',
        ],
        'sslcommerz' => [
            'group' => 'payment',
            'group_name' => 'Cổng thanh toán quốc tế & Nội địa',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Bangladesh)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Cổng thanh toán SSLCommerz cho thị trường Bangladesh.',
        ],
        // Group Content & Marketing
        'blog' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Tin tức & SEO)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Quản lý bài viết, danh mục tin tức, tags chuẩn SEO hỗ trợ tăng trưởng traffic.',
        ],
        'contact' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Liên hệ khách hàng)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Biểu mẫu liên hệ khách hàng và quản lý hòm thư gửi đến.',
        ],
        'newsletter' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Thu thập Email)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Thu thập danh sách đăng ký nhận bản tin khuyến mãi từ người dùng.',
        ],
        'simple-slider' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Banner Slider)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Quản lý banner slide hình ảnh trang chủ và các trang sự kiện.',
        ],
        'block' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Khối giao diện tĩnh)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Tạo khối HTML/nội dung tĩnh tái sử dụng trong các trang.',
        ],
        'faq' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Hỏi đáp)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Hệ thống câu hỏi thường gặp giúp giải đáp thắc mắc khách mua hàng.',
        ],
        'testimonial' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Đánh giá khách hàng)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Trình bày cảm nhận, feedback và đánh giá tích cực của khách hàng.',
        ],
        'gallery' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Thư viện ảnh)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Tạo bộ sưu tập hình ảnh sự kiện, showroom hoặc dự án.',
        ],
        'fob-comment' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Bình luận)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Bình luận thảo luận nhiều cấp dưới bài viết blog và trang.',
        ],
        'announcement' => [
            'group' => 'content',
            'group_name' => 'Nội dung & Tương tác Marketing',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Thanh thông báo)',
            'badge' => 'bg-teal text-white',
            'locked' => false,
            'description_vi' => 'Thanh thông báo nổi bật đầu trang cho các chương trình flash sale, ưu đãi.',
        ],
        // Group Technical & Add-ons
        'analytics' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Google Analytics)',
            'badge' => 'bg-purple text-white',
            'locked' => false,
            'description_vi' => 'Theo dõi lưu lượng truy cập và chỉ số hành vi khách hàng với Google Analytics.',
        ],
        'captcha' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Chống bot spam)',
            'badge' => 'bg-purple text-white',
            'locked' => false,
            'description_vi' => 'Tích hợp Google reCAPTCHA / Cloudflare Turnstile bảo vệ form.',
        ],
        'social-login' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Đăng nhập MXH)',
            'badge' => 'bg-purple text-white',
            'locked' => false,
            'description_vi' => 'Đăng nhập nhanh 1 chạm bằng tài khoản Google, Facebook, Apple.',
        ],
        'cookie-consent' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'necessary',
            'importance_label' => 'Cần thiết (Chấp thuận Cookie)',
            'badge' => 'bg-purple text-white',
            'locked' => false,
            'description_vi' => 'Hiển thị banner đồng ý lưu trữ cookie bảo mật và tuân thủ pháp lý.',
        ],
        'ai-writer' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Soạn thảo AI)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Trợ lý AI tự động tạo bài viết, mô tả sản phẩm và nội dung marketing.',
        ],
        'translation' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'optional',
            'importance_label' => 'Tùy chọn (Giao diện dịch UI)',
            'badge' => 'bg-warning text-dark',
            'locked' => false,
            'description_vi' => 'Bảng điều khiển trực quan để chỉnh sửa các bản dịch chuỗi từ khóa.',
        ],
        'career' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Tuyển dụng)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Đăng tin tuyển dụng nhân sự (Tắt nếu không có nhu cầu tuyển dụng).',
        ],
        'request-log' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Log lỗi 404/500)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Ghi lại mọi truy vấn 404, có thể tắt trong môi trường sản xuất để tiết kiệm DB.',
        ],
        'rss-feed' => [
            'group' => 'technical',
            'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
            'importance' => 'unnecessary',
            'importance_label' => 'Không cần thiết (Nguồn cấp RSS)',
            'badge' => 'bg-secondary text-white',
            'locked' => false,
            'description_vi' => 'Tạo feed RSS cho bài viết blog (Tắt nếu không dùng ứng dụng đọc tin).',
        ],
    ];

    public static function getPluginList(): array
    {
        $service = app(PluginService::class);
        $pluginDirs = array_values(array_diff(scandir(plugin_path()), ['.', '..']));
        $activePlugins = get_active_plugins();

        $list = [];
        foreach ($pluginDirs as $dir) {
            if (! is_dir(plugin_path($dir))) {
                continue;
            }

            $info = $service->getPluginInfo($dir) ?: [];
            $meta = self::$pluginMetadata[$dir] ?? [
                'group' => 'technical',
                'group_name' => 'Công cụ Kỹ thuật & Bổ trợ',
                'importance' => 'optional',
                'importance_label' => 'Tùy chọn',
                'badge' => 'bg-secondary text-white',
                'locked' => false,
                'description_vi' => $info['description'] ?? '',
            ];

            $list[] = [
                'key' => $dir,
                'name' => $info['name'] ?? $dir,
                'version' => $info['version'] ?? '1.0.0',
                'author' => $info['author'] ?? 'Botble',
                'description' => $meta['description_vi'] ?? ($info['description'] ?? ''),
                'description_original' => $info['description'] ?? '',
                'active' => in_array($dir, $activePlugins, true),
                'group' => $meta['group'],
                'group_name' => $meta['group_name'],
                'importance' => $meta['importance'],
                'importance_label' => $meta['importance_label'],
                'badge' => $meta['badge'],
                'locked' => (bool) ($meta['locked'] ?? false),
                'is_mer_master' => $dir === 'mer',
            ];
        }

        return $list;
    }

    public function data(Request $request): JsonResponse
    {
        $plugins = self::getPluginList();

        $groups = [
            'core' => [
                'key' => 'core',
                'name' => 'Cốt lõi & Nền tảng (Core & Foundation)',
                'badge' => 'Cực kỳ quan trọng',
                'badge_class' => 'bg-danger text-white',
                'description' => 'Các plugin cơ bản cấu thành hệ thống. MER là lõi điều phối cao nhất không thể tắt.',
            ],
            'ecommerce' => [
                'key' => 'ecommerce',
                'name' => 'Thương mại điện tử & Vận hành (E-Commerce)',
                'badge' => 'Quan trọng bán hàng',
                'badge_class' => 'bg-indigo text-white',
                'description' => 'Xử lý sản phẩm, đơn hàng, giỏ hàng, kho và phương thức vận chuyển.',
            ],
            'payment' => [
                'key' => 'payment',
                'name' => 'Cổng thanh toán (Payment Gateways)',
                'badge' => 'Tùy chọn theo khu vực',
                'badge_class' => 'bg-warning text-dark',
                'description' => 'Các cổng thanh toán trực tuyến. Nên tắt các cổng không hoạt động tại thị trường của bạn.',
            ],
            'content' => [
                'key' => 'content',
                'name' => 'Nội dung & Tương tác Marketing (Content & Marketing)',
                'badge' => 'Cần thiết cho SEO',
                'badge_class' => 'bg-teal text-white',
                'description' => 'Blog, Banner, Form liên hệ, FAQ, Đánh giá, Thông báo giúp tăng trải nghiệm khách hàng.',
            ],
            'technical' => [
                'key' => 'technical',
                'name' => 'Công cụ Kỹ thuật & Bổ trợ (Technical & Add-ons)',
                'badge' => 'Tiện ích mở rộng',
                'badge_class' => 'bg-purple text-white',
                'description' => 'Analytics, Captcha, Social Login, AI Writer và các công cụ hỗ trợ vận hành.',
            ],
        ];

        $stats = [
            'total' => count($plugins),
            'active' => count(array_filter($plugins, fn ($p) => $p['active'])),
            'inactive' => count(array_filter($plugins, fn ($p) => ! $p['active'])),
            'critical' => count(array_filter($plugins, fn ($p) => $p['importance'] === 'critical')),
            'necessary' => count(array_filter($plugins, fn ($p) => $p['importance'] === 'necessary')),
            'optional' => count(array_filter($plugins, fn ($p) => $p['importance'] === 'optional')),
            'unnecessary' => count(array_filter($plugins, fn ($p) => $p['importance'] === 'unnecessary')),
        ];

        return response()->json([
            'error' => false,
            'plugins' => $plugins,
            'groups' => array_values($groups),
            'stats' => $stats,
        ]);
    }

    public function toggle(Request $request): JsonResponse
    {
        $plugin = (string) $request->input('plugin');
        if (empty($plugin)) {
            return response()->json(['error' => true, 'message' => 'Tên plugin không hợp lệ.'], 400);
        }

        if ($plugin === 'mer') {
            return response()->json([
                'error' => true,
                'message' => 'Plugin MER là trung tâm điều phối mặc định của toàn hệ sinh thái, bắt buộc phải luôn hoạt động!',
            ], 403);
        }

        try {
            $service = app(PluginService::class);
            $activePlugins = get_active_plugins();
            $isActive = in_array($plugin, $activePlugins, true);

            if ($isActive) {
                $result = $service->deactivate($plugin);
                $action = 'Tắt';
            } else {
                $result = $service->activate($plugin);
                $action = 'Bật';
            }

            if (! empty($result['error'])) {
                return response()->json([
                    'error' => true,
                    'message' => $result['message'] ?? "Không thể {$action} plugin {$plugin}.",
                ], 400);
            }

            Artisan::call('cache:clear');

            $nowActive = in_array($plugin, get_active_plugins(), true);

            return response()->json([
                'error' => false,
                'message' => "Đã {$action} plugin [{$plugin}] thành công!",
                'plugin' => $plugin,
                'active' => $nowActive,
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => 'Lỗi xử lý plugin: ' . $e->getMessage(),
            ], 500);
        }
    }
}
