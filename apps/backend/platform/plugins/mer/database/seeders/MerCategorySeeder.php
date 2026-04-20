<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class MerCategorySeeder extends Seeder
{
    public function run(): void
    {
        MerCategory::query()->delete();

        $categories = [
            ['name' => 'Tin tức doanh nghiệp', 'content' => 'Điều phối chuyên mục tin tức đa phòng ban: kinh doanh, tài chính, vận hành, nhân sự.', 'note' => 'Dùng cho website tin tức nội bộ/doanh nghiệp', 'status' => 'active', 'order' => 1],
            ['name' => 'Thương mại điện tử', 'content' => 'Danh mục nội dung và vận hành cho B2C/B2B, đơn hàng, khuyến mãi, chuyển đổi.', 'note' => 'Liên kết module ecommerce + marketing', 'status' => 'active', 'order' => 2],
            ['name' => 'Quản lý kho', 'content' => 'Quy trình nhập xuất tồn, kiểm kê định kỳ, cảnh báo tồn âm và xoay vòng tồn kho.', 'note' => 'Áp dụng cho nhiều kho/chi nhánh', 'status' => 'active', 'order' => 3],
            ['name' => 'Kế toán - Tài chính', 'content' => 'Theo dõi công nợ, dòng tiền, báo cáo quản trị, sổ cái và kỳ khóa sổ.', 'note' => 'Chuẩn cho doanh nghiệp vừa và lớn', 'status' => 'active', 'order' => 4],
            ['name' => 'Quản trị nhân sự', 'content' => 'Tuyển dụng, onboarding, chấm công, lương thưởng và đánh giá năng lực.', 'note' => 'Tập trung trải nghiệm nhân sự end-to-end', 'status' => 'active', 'order' => 5],
            ['name' => 'CRM khách hàng', 'content' => 'Phân khúc khách hàng, lịch sử tương tác, pipeline chăm sóc và CSKH đa kênh.', 'note' => 'Tích hợp bán hàng và support', 'status' => 'active', 'order' => 6],
            ['name' => 'Vận hành đa chi nhánh', 'content' => 'Chuẩn hóa SOP và KPI cho hệ thống nhiều cửa hàng/chi nhánh.', 'note' => 'Ưu tiên dashboard điều hành realtime', 'status' => 'active', 'order' => 7],
            ['name' => 'Mua hàng - Nhà cung cấp', 'content' => 'Quản lý đề nghị mua, PO, lịch giao hàng, đánh giá NCC.', 'note' => 'Kết nối kho + kế toán', 'status' => 'active', 'order' => 8],
            ['name' => 'Báo cáo BI', 'content' => 'Báo cáo phân tích theo vai trò CEO/CFO/COO/HRM theo thời gian thực.', 'note' => 'Tập trung KPI có thể hành động ngay', 'status' => 'active', 'order' => 9],
            ['name' => 'Bảo mật và phân quyền', 'content' => 'Quy tắc phân quyền chi tiết theo module, vai trò và tuyến phê duyệt.', 'note' => 'Phù hợp doanh nghiệp có yêu cầu kiểm soát cao', 'status' => 'active', 'order' => 10],
            ['name' => 'Tự động hóa quy trình', 'content' => 'Workflow phê duyệt, tự động nhắc việc và đồng bộ dữ liệu liên phòng ban.', 'note' => 'Giảm thao tác thủ công lặp lại', 'status' => 'active', 'order' => 11],
            ['name' => 'Đào tạo và tri thức nội bộ', 'content' => 'Kho học liệu, lộ trình học theo vị trí, đo lường năng lực định kỳ.', 'note' => 'Hỗ trợ phát triển đội ngũ dài hạn', 'status' => 'active', 'order' => 12],
        ];

        foreach ($categories as $item) {
            $slug = Str::slug($item['name']);

            MerCategory::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $item['name'],
                    'slug' => $slug,
                    'content' => $item['content'],
                    'note' => $item['note'],
                    'status' => $item['status'],
                    'order' => $item['order'],
                ]
            );
        }

        $this->command?->info('Seeded Mer categories: ' . count($categories) . ' items.');
    }
}
