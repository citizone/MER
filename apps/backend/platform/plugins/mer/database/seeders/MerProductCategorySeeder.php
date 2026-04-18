<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerProductCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class MerProductCategorySeeder extends Seeder
{
    public function run(): void
    {
        MerProductCategory::query()->withTrashed()->get()->each(function (MerProductCategory $category): void {
            $category->forceDelete();
        });

        $categories = [
            [
                'name' => 'Nền tảng doanh nghiệp số',
                'slug' => 'digital-enterprise-platform',
                'description' => 'Nhóm giải pháp cốt lõi kết nối dữ liệu toàn doanh nghiệp.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 1,
            ],
            [
                'name' => 'ERP Core',
                'slug' => 'erp-core',
                'description' => 'Master data, phân quyền, quy trình và dashboard hợp nhất.',
                'parent_slug' => 'digital-enterprise-platform',
                'is_featured' => true,
                'status' => 'published',
                'order' => 2,
            ],
            [
                'name' => 'Tích hợp API & Event Bus',
                'slug' => 'api-event-bus',
                'description' => 'Đồng bộ dữ liệu realtime giữa bán hàng, kho, kế toán và HR.',
                'parent_slug' => 'digital-enterprise-platform',
                'is_featured' => true,
                'status' => 'published',
                'order' => 3,
            ],
            [
                'name' => 'Bảo mật và audit',
                'slug' => 'security-audit',
                'description' => 'Giám sát truy cập, nhật ký thao tác và chuẩn tuân thủ nội bộ.',
                'parent_slug' => 'digital-enterprise-platform',
                'is_featured' => true,
                'status' => 'published',
                'order' => 4,
            ],
            [
                'name' => 'Thương mại điện tử',
                'slug' => 'ecommerce-suite',
                'description' => 'Quản trị catalog, giỏ hàng, checkout và đơn hàng đa kênh.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 5,
            ],
            [
                'name' => 'Quản lý catalog & giá',
                'slug' => 'catalog-pricing',
                'description' => 'Bảng giá nhiều kênh, bundle, combo, flash sale.',
                'parent_slug' => 'ecommerce-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 6,
            ],
            [
                'name' => 'Quản lý đơn hàng',
                'slug' => 'order-fulfillment',
                'description' => 'Theo dõi trạng thái đơn từ tạo đơn đến giao hàng và hoàn tất.',
                'parent_slug' => 'ecommerce-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 6,
            ],
            [
                'name' => 'Khuyến mãi & loyalty',
                'slug' => 'promotion-loyalty',
                'description' => 'Coupon, voucher, tích điểm và phân hạng khách hàng.',
                'parent_slug' => 'ecommerce-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 7,
            ],
            [
                'name' => 'Quản lý kho & chuỗi cung ứng',
                'slug' => 'warehouse-supply-chain',
                'description' => 'Inbound/outbound, tồn kho, định mức, cảnh báo thiếu hàng.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 8,
            ],
            [
                'name' => 'WMS đa kho',
                'slug' => 'wms-multi-warehouse',
                'description' => 'Quản lý nhiều kho, zone/bin, quét mã vạch và kiểm kê luân phiên.',
                'parent_slug' => 'warehouse-supply-chain',
                'is_featured' => true,
                'status' => 'published',
                'order' => 9,
            ],
            [
                'name' => 'Mua hàng & nhà cung cấp',
                'slug' => 'procurement-vendor',
                'description' => 'Đề nghị mua, PO, lead-time và đánh giá nhà cung cấp.',
                'parent_slug' => 'warehouse-supply-chain',
                'is_featured' => true,
                'status' => 'published',
                'order' => 10,
            ],
            [
                'name' => 'Vận chuyển & giao nhận',
                'slug' => 'shipping-logistics',
                'description' => 'Điều phối vận chuyển, tracking tuyến và SLA giao nhận.',
                'parent_slug' => 'warehouse-supply-chain',
                'is_featured' => true,
                'status' => 'published',
                'order' => 11,
            ],
            [
                'name' => 'Kế toán - Tài chính',
                'slug' => 'finance-accounting-suite',
                'description' => 'Sổ cái, công nợ, ngân sách và báo cáo quản trị tài chính.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 12,
            ],
            [
                'name' => 'Kế toán tổng hợp',
                'slug' => 'general-ledger',
                'description' => 'Hạch toán, khóa sổ, định khoản tự động và đối chiếu số liệu.',
                'parent_slug' => 'finance-accounting-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 13,
            ],
            [
                'name' => 'Công nợ & thu hồi',
                'slug' => 'ar-ap-management',
                'description' => 'Theo dõi khoản phải thu/phải trả, lịch thanh toán và cảnh báo nợ xấu.',
                'parent_slug' => 'finance-accounting-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 14,
            ],
            [
                'name' => 'Dòng tiền & ngân sách',
                'slug' => 'cashflow-budget',
                'description' => 'Kế hoạch dòng tiền theo tuần/tháng và kiểm soát ngân sách phòng ban.',
                'parent_slug' => 'finance-accounting-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 14,
            ],
            [
                'name' => 'Nhân sự - Hành chính',
                'slug' => 'hr-admin-suite',
                'description' => 'Tuyển dụng, chấm công, tính lương, đánh giá và đào tạo.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 15,
            ],
            [
                'name' => 'Tuyển dụng & onboarding',
                'slug' => 'recruitment-onboarding',
                'description' => 'Pipeline tuyển dụng, offer, hồ sơ nhân sự và onboarding checklist.',
                'parent_slug' => 'hr-admin-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 16,
            ],
            [
                'name' => 'Chấm công - tính lương',
                'slug' => 'attendance-payroll',
                'description' => 'Ca kíp, công làm thêm, bảng lương và phê duyệt lương theo cấp.',
                'parent_slug' => 'hr-admin-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 17,
            ],
            [
                'name' => 'Đánh giá hiệu suất',
                'slug' => 'performance-management',
                'description' => 'Thiết lập KPI/OKR, đánh giá 1:1 và lộ trình phát triển năng lực.',
                'parent_slug' => 'hr-admin-suite',
                'is_featured' => true,
                'status' => 'published',
                'order' => 18,
            ],
            [
                'name' => 'Cổng tin tức doanh nghiệp',
                'slug' => 'enterprise-newsroom',
                'description' => 'Quản trị bài viết, duyệt nội dung, SEO và phân phối tin nội bộ/đối ngoại.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 19,
            ],
            [
                'name' => 'BI & dữ liệu quản trị',
                'slug' => 'bi-management-analytics',
                'description' => 'Kho dữ liệu, dashboard điều hành và cảnh báo KPI thời gian thực.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 20,
            ],
            [
                'name' => 'Tự động hóa quy trình',
                'slug' => 'workflow-automation',
                'description' => 'Thiết kế quy trình phê duyệt và trigger tự động đa phòng ban.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 21,
            ],
            [
                'name' => 'Dịch vụ triển khai & tư vấn',
                'slug' => 'consulting-implementation',
                'description' => 'Gói tư vấn triển khai, đào tạo nội bộ và hỗ trợ vận hành sau go-live.',
                'parent_slug' => null,
                'is_featured' => true,
                'status' => 'published',
                'order' => 22,
            ],
        ];

        $created = [];

        foreach ($categories as $item) {
            $slug = Str::slug((string) $item['slug']);
            $created[$slug] = MerProductCategory::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $item['name'],
                    'description' => $item['description'],
                    'is_featured' => (bool) $item['is_featured'],
                    'status' => $item['status'],
                    'order' => (int) $item['order'],
                    'parent_id' => null,
                ]
            );
        }

        foreach ($categories as $item) {
            $slug = Str::slug((string) $item['slug']);
            $parentSlug = $item['parent_slug'] ? Str::slug((string) $item['parent_slug']) : null;

            if (! $parentSlug) {
                continue;
            }

            $category = $created[$slug] ?? MerProductCategory::query()->where('slug', $slug)->first();
            $parent = $created[$parentSlug] ?? MerProductCategory::query()->where('slug', $parentSlug)->first();

            if (! $category || ! $parent) {
                continue;
            }

            if ((int) $category->parent_id !== (int) $parent->id) {
                $category->parent_id = (int) $parent->id;
                $category->save();
            }
        }

        $this->command?->info('Seeded Mer product categories: ' . count($categories) . ' items.');
    }
}
