<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerProductCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class MerProductSeeder extends Seeder
{
    public function run(): void
    {
        if (! MerProductCategory::query()->exists()) {
            $this->call(MerProductCategorySeeder::class);
        }

        MerProduct::query()->withTrashed()->get()->each(function (MerProduct $product): void {
            $product->forceDelete();
        });

        $categoryMap = MerProductCategory::query()->pluck('id', 'slug')->all();

        $products = [
            [
                'name' => 'MER ERP Core Enterprise',
                'category_slug' => 'erp-core',
                'sku' => 'MER-ERP-CORE-001',
                'price' => 120000000,
                'sale_price' => 99000000,
                'quantity' => 60,
                'is_featured' => true,
                'description' => 'Nền tảng ERP tích hợp bán hàng, kho, kế toán, nhân sự cho doanh nghiệp đa chi nhánh.',
                'content' => 'Bao gồm module master data, phân quyền chi tiết, quy trình phê duyệt và dashboard điều hành realtime.',
            ],
            [
                'name' => 'MER API Connect Pro',
                'category_slug' => 'api-event-bus',
                'sku' => 'MER-API-PR-002',
                'price' => 42000000,
                'sale_price' => 39000000,
                'quantity' => 100,
                'is_featured' => true,
                'description' => 'Bộ tích hợp API/event giúp đồng bộ dữ liệu realtime giữa CRM, ecommerce và hệ thống vận hành.',
                'content' => 'Hỗ trợ webhook, queue và mapping dữ liệu chuẩn để giảm lỗi đồng bộ liên phòng ban.',
            ],
            [
                'name' => 'MER Security Audit Suite',
                'category_slug' => 'security-audit',
                'sku' => 'MER-SEC-AUD-003',
                'price' => 36000000,
                'sale_price' => null,
                'quantity' => 75,
                'is_featured' => true,
                'description' => 'Giải pháp theo dõi audit log, phân quyền truy cập và cảnh báo bất thường theo vai trò.',
                'content' => 'Cung cấp nhật ký hành động đầy đủ cho kiểm toán nội bộ và truy vết sự cố.',
            ],
            [
                'name' => 'MER Catalog 360',
                'category_slug' => 'catalog-pricing',
                'sku' => 'MER-CAT-360-004',
                'price' => 28000000,
                'sale_price' => 24000000,
                'quantity' => 120,
                'is_featured' => true,
                'description' => 'Quản lý catalog, bảng giá đa kênh, combo và khuyến mãi linh hoạt.',
                'content' => 'Áp dụng cho doanh nghiệp bán lẻ cần đồng bộ giá trên web, app, cửa hàng và đại lý.',
            ],
            [
                'name' => 'MER Omnichannel Checkout',
                'category_slug' => 'order-fulfillment',
                'sku' => 'MER-ORDER-CHK-005',
                'price' => 32000000,
                'sale_price' => 29500000,
                'quantity' => 110,
                'is_featured' => true,
                'description' => 'Bộ xử lý đơn hàng đa kênh từ giỏ hàng đến giao nhận hoàn tất.',
                'content' => 'Hỗ trợ đối soát thanh toán, cập nhật trạng thái đơn và theo dõi SLA giao hàng.',
            ],
            [
                'name' => 'MER Loyalty Engine',
                'category_slug' => 'promotion-loyalty',
                'sku' => 'MER-LOYALTY-006',
                'price' => 22000000,
                'sale_price' => 19900000,
                'quantity' => 95,
                'is_featured' => false,
                'description' => 'Engine quản lý coupon, voucher, điểm thưởng và phân hạng khách hàng.',
                'content' => 'Dễ thiết lập rule theo phân khúc và hiệu suất chiến dịch marketing.',
            ],
            [
                'name' => 'MER WMS Multi Warehouse',
                'category_slug' => 'wms-multi-warehouse',
                'sku' => 'MER-WMS-MW-007',
                'price' => 54000000,
                'sale_price' => 50000000,
                'quantity' => 80,
                'is_featured' => true,
                'description' => 'Hệ thống WMS quản lý nhiều kho/zone/bin với nghiệp vụ barcode và kiểm kê luân phiên.',
                'content' => 'Tích hợp nhập xuất tồn realtime, cảnh báo tồn âm và tính vòng quay tồn kho.',
            ],
            [
                'name' => 'MER Vendor Portal',
                'category_slug' => 'procurement-vendor',
                'sku' => 'MER-VENDOR-008',
                'price' => 26500000,
                'sale_price' => 23900000,
                'quantity' => 90,
                'is_featured' => false,
                'description' => 'Cổng quản lý nhà cung cấp, theo dõi PO, lead-time giao hàng và chất lượng NCC.',
                'content' => 'Hỗ trợ quy trình duyệt mua hàng nhiều cấp và chấm điểm nhà cung cấp theo kỳ.',
            ],
            [
                'name' => 'MER Logistics Orchestrator',
                'category_slug' => 'shipping-logistics',
                'sku' => 'MER-LOGI-009',
                'price' => 31000000,
                'sale_price' => null,
                'quantity' => 88,
                'is_featured' => false,
                'description' => 'Điều phối giao nhận, tối ưu tuyến, theo dõi ETA và đối soát vận chuyển.',
                'content' => 'Giảm chi phí last-mile và tăng tỷ lệ giao đúng hẹn cho đơn thương mại điện tử.',
            ],
            [
                'name' => 'MER General Ledger Cloud',
                'category_slug' => 'general-ledger',
                'sku' => 'MER-GL-010',
                'price' => 40000000,
                'sale_price' => 36500000,
                'quantity' => 70,
                'is_featured' => true,
                'description' => 'Giải pháp sổ cái tổng hợp, định khoản tự động và khóa sổ theo kỳ.',
                'content' => 'Tối ưu quy trình kế toán tổng hợp cho doanh nghiệp đa pháp nhân.',
            ],
            [
                'name' => 'MER AR/AP Control',
                'category_slug' => 'ar-ap-management',
                'sku' => 'MER-ARAP-011',
                'price' => 35000000,
                'sale_price' => 32000000,
                'quantity' => 85,
                'is_featured' => true,
                'description' => 'Theo dõi công nợ phải thu/phải trả, lịch thanh toán và rủi ro nợ xấu.',
                'content' => 'Tự động cảnh báo khoản đến hạn, hỗ trợ bộ phận kế toán và kinh doanh phối hợp.',
            ],
            [
                'name' => 'MER Cashflow Planner',
                'category_slug' => 'cashflow-budget',
                'sku' => 'MER-CASH-012',
                'price' => 29000000,
                'sale_price' => 26000000,
                'quantity' => 92,
                'is_featured' => false,
                'description' => 'Lập kế hoạch dòng tiền và ngân sách phòng ban theo tuần/tháng/quý.',
                'content' => 'Giúp CFO giám sát dòng tiền và quyết định phân bổ ngân sách kịp thời.',
            ],
            [
                'name' => 'MER Talent Acquisition',
                'category_slug' => 'recruitment-onboarding',
                'sku' => 'MER-TALENT-013',
                'price' => 24000000,
                'sale_price' => 21500000,
                'quantity' => 115,
                'is_featured' => true,
                'description' => 'Nền tảng tuyển dụng và onboarding với workflow phê duyệt offer.',
                'content' => 'Kết nối JD, pipeline phỏng vấn, hồ sơ ứng viên và checklist hội nhập nhân sự.',
            ],
            [
                'name' => 'MER Attendance Payroll',
                'category_slug' => 'attendance-payroll',
                'sku' => 'MER-PAYROLL-014',
                'price' => 27000000,
                'sale_price' => 24900000,
                'quantity' => 108,
                'is_featured' => true,
                'description' => 'Chấm công ca kíp, tính lương, phụ cấp và phê duyệt bảng lương nhiều cấp.',
                'content' => 'Phù hợp doanh nghiệp có mô hình vận hành kho, cửa hàng và văn phòng song song.',
            ],
            [
                'name' => 'MER Performance Hub',
                'category_slug' => 'performance-management',
                'sku' => 'MER-PERF-015',
                'price' => 23000000,
                'sale_price' => null,
                'quantity' => 103,
                'is_featured' => false,
                'description' => 'Quản trị KPI/OKR, đánh giá định kỳ và kế hoạch phát triển năng lực.',
                'content' => 'Gắn kết mục tiêu phòng ban với năng suất cá nhân theo chu kỳ linh hoạt.',
            ],
            [
                'name' => 'MER Newsroom CMS',
                'category_slug' => 'enterprise-newsroom',
                'sku' => 'MER-CMS-016',
                'price' => 18000000,
                'sale_price' => 15900000,
                'quantity' => 130,
                'is_featured' => true,
                'description' => 'CMS cho website tin tức doanh nghiệp với workflow biên tập và duyệt bài.',
                'content' => 'Hỗ trợ SEO, lịch xuất bản và phân quyền editor/reviewer/publisher.',
            ],
            [
                'name' => 'MER BI Cockpit',
                'category_slug' => 'bi-management-analytics',
                'sku' => 'MER-BI-017',
                'price' => 46000000,
                'sale_price' => 42900000,
                'quantity' => 72,
                'is_featured' => true,
                'description' => 'Dashboard điều hành cho CEO/CFO/COO với dữ liệu realtime đa nguồn.',
                'content' => 'Cung cấp cảnh báo KPI, drill-down dữ liệu và biểu đồ tùy chỉnh theo vai trò.',
            ],
            [
                'name' => 'MER Workflow Studio',
                'category_slug' => 'workflow-automation',
                'sku' => 'MER-WF-018',
                'price' => 34000000,
                'sale_price' => 31500000,
                'quantity' => 89,
                'is_featured' => true,
                'description' => 'Thiết kế workflow tự động cho phê duyệt mua hàng, đơn hàng, thanh toán, nhân sự.',
                'content' => 'Giảm tác vụ thủ công và chuẩn hóa quy trình liên phòng ban.',
            ],
            [
                'name' => 'MER Go-live Consulting Pack',
                'category_slug' => 'consulting-implementation',
                'sku' => 'MER-CONSULT-019',
                'price' => 65000000,
                'sale_price' => null,
                'quantity' => 55,
                'is_featured' => false,
                'description' => 'Gói tư vấn triển khai hệ thống cho doanh nghiệp có nhiều phòng ban và chi nhánh.',
                'content' => 'Bao gồm khảo sát nghiệp vụ, đào tạo key-user và kế hoạch go-live theo giai đoạn.',
            ],
            [
                'name' => 'MER B2B Dealer Portal',
                'category_slug' => 'ecommerce-suite',
                'sku' => 'MER-B2B-020',
                'price' => 37000000,
                'sale_price' => 34500000,
                'quantity' => 86,
                'is_featured' => false,
                'description' => 'Cổng đặt hàng đại lý B2B với chính sách giá và hạn mức công nợ theo cấp.',
                'content' => 'Đồng bộ đơn hàng B2B với kho và kế toán để rút ngắn chu trình xử lý đơn.',
            ],
            [
                'name' => 'MER D2C Storefront Kit',
                'category_slug' => 'ecommerce-suite',
                'sku' => 'MER-D2C-021',
                'price' => 26000000,
                'sale_price' => 23500000,
                'quantity' => 118,
                'is_featured' => false,
                'description' => 'Bộ storefront D2C tối ưu chuyển đổi cho website bán lẻ hiện đại.',
                'content' => 'Tích hợp thanh toán, khuyến mãi, theo dõi hành vi và chiến dịch remarketing.',
            ],
            [
                'name' => 'MER Demand Forecast AI',
                'category_slug' => 'bi-management-analytics',
                'sku' => 'MER-AI-022',
                'price' => 43000000,
                'sale_price' => 39800000,
                'quantity' => 66,
                'is_featured' => true,
                'description' => 'Dự báo nhu cầu theo mùa vụ giúp tối ưu tồn kho và kế hoạch mua hàng.',
                'content' => 'Học từ lịch sử bán hàng, chiến dịch và biến động thị trường theo ngành.',
            ],
            [
                'name' => 'MER Vendor Scorecard',
                'category_slug' => 'procurement-vendor',
                'sku' => 'MER-SCORE-023',
                'price' => 19500000,
                'sale_price' => 17900000,
                'quantity' => 104,
                'is_featured' => false,
                'description' => 'Đánh giá nhà cung cấp theo SLA giao hàng, chất lượng và chi phí thực tế.',
                'content' => 'Giúp phòng mua hàng ra quyết định chọn NCC bằng dữ liệu thay vì cảm tính.',
            ],
            [
                'name' => 'MER Compliance Tracker',
                'category_slug' => 'security-audit',
                'sku' => 'MER-COMP-024',
                'price' => 21500000,
                'sale_price' => null,
                'quantity' => 91,
                'is_featured' => false,
                'description' => 'Theo dõi tuân thủ nội bộ, lịch kiểm tra và bằng chứng audit cho doanh nghiệp.',
                'content' => 'Tập trung quản trị rủi ro vận hành và nâng cao khả năng sẵn sàng kiểm toán.',
            ],
        ];

        foreach ($products as $index => $item) {
            $categoryId = $categoryMap[$item['category_slug']] ?? null;

            $slug = Str::slug($item['name']);
            $image = sprintf('https://picsum.photos/seed/mer-product-%02d/960/640', $index + 1);

            MerProduct::query()->create([
                'name' => $item['name'],
                'slug' => $this->uniqueSlug($slug),
                'description' => $item['description'],
                'content' => $item['content'],
                'sku' => $item['sku'],
                'price' => (float) $item['price'],
                'sale_price' => $item['sale_price'] !== null ? (float) $item['sale_price'] : null,
                'quantity' => (int) $item['quantity'],
                'status' => BaseStatusEnum::PUBLISHED,
                'is_featured' => (bool) $item['is_featured'],
                'category_id' => $categoryId,
                'image' => $image,
                'images' => [
                    $image,
                    sprintf('https://picsum.photos/seed/mer-product-alt-%02d/960/640', $index + 1),
                ],
                'order' => $index + 1,
                'last_price_update_at' => now()->subDays(($index % 15) + 1),
            ]);
        }

        $this->command?->info('Seeded MER products: ' . count($products) . ' enterprise-ready items.');
    }

    protected function uniqueSlug(string $slug): string
    {
        $base = trim($slug) !== '' ? $slug : 'product';
        $candidate = $base;
        $index = 1;

        while (MerProduct::query()->where('slug', $candidate)->exists()) {
            $index++;
            $candidate = $base . '-' . $index;
        }

        return $candidate;
    }
}
