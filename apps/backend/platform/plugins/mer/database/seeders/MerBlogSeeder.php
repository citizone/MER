<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Mer\Models\MerBlogCategory;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerBlogTag;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class MerBlogSeeder extends Seeder
{
    public function run(): void
    {
        MerBlogPost::query()->each(function (MerBlogPost $post): void {
            $post->categories()->detach();
            $post->tags()->detach();
        });

        MerBlogPost::query()->delete();
        MerBlogTag::query()->delete();
        MerBlogCategory::query()->delete();

        $now = now();

        $categories = $this->seedCategories($now);
        $tags = $this->seedTags($now);
        $this->seedPosts($categories, $tags, $now);

        $this->command?->info('Seeded MER blogs: enterprise-rich posts, categories, and tags.');
    }

    protected function seedCategories(Carbon $now): array
    {
        $definitions = [
            ['name' => 'Events', 'slug' => 'event', 'description' => 'Tin sự kiện doanh nghiệp, sản phẩm và vận hành.'],
            ['name' => 'Health', 'slug' => 'health', 'description' => 'Sức khỏe nhân sự, an toàn vận hành và phúc lợi doanh nghiệp.'],
            ['name' => 'Enterprise News', 'slug' => 'enterprise-news', 'description' => 'Tin chuyển đổi số và quản trị doanh nghiệp.', 'parent' => 'event'],
            ['name' => 'Ecommerce Growth', 'slug' => 'ecommerce-growth', 'description' => 'Tin tức bán hàng online và vận hành kênh số.', 'parent' => 'event'],
            ['name' => 'Warehouse Ops', 'slug' => 'warehouse-ops', 'description' => 'Nghiệp vụ kho, chuỗi cung ứng và kiểm soát tồn.', 'parent' => 'event'],
            ['name' => 'Finance & Accounting', 'slug' => 'finance-accounting', 'description' => 'Kế toán tài chính, dòng tiền và báo cáo quản trị.', 'parent' => 'event'],
            ['name' => 'HR & People', 'slug' => 'hr-people', 'description' => 'Nhân sự, tuyển dụng và năng lực đội ngũ.', 'parent' => 'event'],
            ['name' => 'Workforce Wellness', 'slug' => 'workforce-wellness', 'description' => 'Wellness cho đội ngũ và môi trường làm việc bền vững.', 'parent' => 'health'],
            ['name' => 'Operational Safety', 'slug' => 'operational-safety', 'description' => 'An toàn lao động trong kho, giao nhận, sản xuất.', 'parent' => 'health'],
            ['name' => 'Mental Health', 'slug' => 'mental-health', 'description' => 'Sức khỏe tinh thần cho quản lý và nhân viên.', 'parent' => 'health'],
        ];

        $created = [];

        foreach ($definitions as $index => $item) {
            $category = MerBlogCategory::query()->create([
                'name' => $item['name'],
                'slug' => $item['slug'],
                'description' => $item['description'],
                'parent_id' => null,
                'status' => BaseStatusEnum::PUBLISHED,
                'created_at' => $now->copy()->subMinutes(40 - $index),
                'updated_at' => $now->copy()->subMinutes(40 - $index),
            ]);

            $created[$item['slug']] = $category;
        }

        foreach ($definitions as $item) {
            $parentSlug = $item['parent'] ?? null;

            if (! $parentSlug || ! isset($created[$item['slug']], $created[$parentSlug])) {
                continue;
            }

            $category = $created[$item['slug']];
            $category->parent_id = (int) $created[$parentSlug]->getKey();
            $category->save();
        }

        return $created;
    }

    protected function seedTags(Carbon $now): array
    {
        $definitions = [
            ['name' => 'ERP', 'slug' => 'erp'],
            ['name' => 'Omnichannel', 'slug' => 'omnichannel'],
            ['name' => 'Warehouse', 'slug' => 'warehouse'],
            ['name' => 'Inventory', 'slug' => 'inventory'],
            ['name' => 'Accounting', 'slug' => 'accounting'],
            ['name' => 'HR', 'slug' => 'hr'],
            ['name' => 'Payroll', 'slug' => 'payroll'],
            ['name' => 'Ecommerce', 'slug' => 'ecommerce'],
            ['name' => 'B2B', 'slug' => 'b2b'],
            ['name' => 'B2C', 'slug' => 'b2c'],
            ['name' => 'Security', 'slug' => 'security'],
            ['name' => 'Compliance', 'slug' => 'compliance'],
            ['name' => 'Operations', 'slug' => 'operations'],
            ['name' => 'Wellness', 'slug' => 'wellness'],
            ['name' => 'Mental Health', 'slug' => 'mental-health'],
            ['name' => 'Leadership', 'slug' => 'leadership'],
            ['name' => 'Automation', 'slug' => 'automation'],
            ['name' => 'Data Analytics', 'slug' => 'data-analytics'],
        ];

        $tags = [];

        foreach ($definitions as $index => $item) {
            $tags[$item['slug']] = MerBlogTag::query()->create([
                'name' => $item['name'],
                'slug' => $item['slug'],
                'description' => 'Chủ đề: ' . $item['name'],
                'parent_id' => null,
                'status' => BaseStatusEnum::PUBLISHED,
                'created_at' => $now->copy()->subMinutes(20 - min($index, 19)),
                'updated_at' => $now->copy()->subMinutes(20 - min($index, 19)),
            ]);
        }

        return $tags;
    }

    protected function seedPosts(array $categories, array $tags, Carbon $now): void
    {
        $definitions = [
            [
                'group' => 'event',
                'title' => 'Doanh nghiệp bán lẻ triển khai mô hình omni-channel trong 45 ngày',
                'category_slugs' => ['enterprise-news', 'ecommerce-growth'],
                'tag_slugs' => ['omnichannel', 'ecommerce', 'operations'],
                'featured' => true,
            ],
            [
                'group' => 'event',
                'title' => 'MER mở rộng module kho: kiểm kê theo zone và cảnh báo tồn âm',
                'category_slugs' => ['warehouse-ops'],
                'tag_slugs' => ['warehouse', 'inventory', 'automation'],
                'featured' => true,
            ],
            [
                'group' => 'event',
                'title' => 'Bộ đôi kế toán công nợ và dòng tiền theo tuần đã lên production',
                'category_slugs' => ['finance-accounting'],
                'tag_slugs' => ['accounting', 'data-analytics', 'compliance'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Hệ thống nhân sự số hóa onboarding giúp giảm 38% thời gian triển khai',
                'category_slugs' => ['hr-people'],
                'tag_slugs' => ['hr', 'leadership', 'operations'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Case study: đồng bộ ERP và ecommerce cho chuỗi 120 cửa hàng',
                'category_slugs' => ['enterprise-news', 'ecommerce-growth'],
                'tag_slugs' => ['erp', 'ecommerce', 'b2c'],
                'featured' => true,
            ],
            [
                'group' => 'event',
                'title' => 'Tối ưu pick-pack-ship: tỷ lệ giao đúng hẹn tăng từ 92% lên 98.4%',
                'category_slugs' => ['warehouse-ops'],
                'tag_slugs' => ['warehouse', 'operations', 'automation'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Ra mắt dashboard KPI vận hành cho CEO và trưởng bộ phận',
                'category_slugs' => ['enterprise-news'],
                'tag_slugs' => ['data-analytics', 'leadership', 'operations'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Mô hình B2B portal mới giúp đơn hàng đại lý tăng 2.1 lần',
                'category_slugs' => ['ecommerce-growth'],
                'tag_slugs' => ['b2b', 'ecommerce', 'erp'],
                'featured' => true,
            ],
            [
                'group' => 'event',
                'title' => 'Chuẩn hóa quy trình xuất nhập tồn cho doanh nghiệp đa kho',
                'category_slugs' => ['warehouse-ops'],
                'tag_slugs' => ['inventory', 'warehouse', 'compliance'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Báo cáo tài chính quản trị theo branch cập nhật realtime mỗi 15 phút',
                'category_slugs' => ['finance-accounting'],
                'tag_slugs' => ['accounting', 'data-analytics', 'erp'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Tuyển dụng và đánh giá năng lực nội bộ được tích hợp trong một flow',
                'category_slugs' => ['hr-people'],
                'tag_slugs' => ['hr', 'payroll', 'leadership'],
                'featured' => false,
            ],
            [
                'group' => 'event',
                'title' => 'Lộ trình bảo mật dữ liệu khách hàng cho hệ sinh thái thương mại điện tử',
                'category_slugs' => ['enterprise-news', 'ecommerce-growth'],
                'tag_slugs' => ['security', 'compliance', 'ecommerce'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Chương trình wellness cho nhân viên kho: giảm 27% tỉ lệ nghỉ ốm',
                'category_slugs' => ['workforce-wellness', 'operational-safety'],
                'tag_slugs' => ['wellness', 'warehouse', 'operations'],
                'featured' => true,
            ],
            [
                'group' => 'health',
                'title' => 'Checklist an toàn vận hành cho ca đêm trong kho logistics',
                'category_slugs' => ['operational-safety'],
                'tag_slugs' => ['operations', 'warehouse', 'compliance'],
                'featured' => true,
            ],
            [
                'group' => 'health',
                'title' => 'Giảm burnout cho đội sales online trong mùa campaign cao điểm',
                'category_slugs' => ['mental-health', 'workforce-wellness'],
                'tag_slugs' => ['mental-health', 'ecommerce', 'leadership'],
                'featured' => true,
            ],
            [
                'group' => 'health',
                'title' => 'Thực hành ergonomics cho nhân viên đóng gói và giao nhận',
                'category_slugs' => ['operational-safety'],
                'tag_slugs' => ['wellness', 'operations', 'warehouse'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Kết hợp dữ liệu HR và năng suất để phát hiện sớm dấu hiệu quá tải',
                'category_slugs' => ['mental-health'],
                'tag_slugs' => ['hr', 'mental-health', 'data-analytics'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Lịch làm việc linh hoạt cho bộ phận kế toán trong kỳ quyết toán',
                'category_slugs' => ['workforce-wellness'],
                'tag_slugs' => ['accounting', 'wellness', 'leadership'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Khung chăm sóc sức khỏe tinh thần cho quản lý cấp trung',
                'category_slugs' => ['mental-health'],
                'tag_slugs' => ['mental-health', 'leadership', 'hr'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'An toàn dữ liệu và sức khỏe số: làm việc từ xa không căng thẳng',
                'category_slugs' => ['workforce-wellness'],
                'tag_slugs' => ['security', 'wellness', 'operations'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Phòng ngừa tai nạn lao động khi tăng tốc xử lý đơn hàng',
                'category_slugs' => ['operational-safety'],
                'tag_slugs' => ['operations', 'compliance', 'ecommerce'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Chính sách phúc lợi mới cho doanh nghiệp đa chi nhánh',
                'category_slugs' => ['workforce-wellness', 'mental-health'],
                'tag_slugs' => ['hr', 'payroll', 'wellness'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Đào tạo quản lý cảm xúc cho đội chăm sóc khách hàng',
                'category_slugs' => ['mental-health'],
                'tag_slugs' => ['mental-health', 'b2c', 'leadership'],
                'featured' => false,
            ],
            [
                'group' => 'health',
                'title' => 'Mô hình ca làm an toàn cho doanh nghiệp tăng trưởng nhanh',
                'category_slugs' => ['operational-safety', 'workforce-wellness'],
                'tag_slugs' => ['operations', 'wellness', 'hr'],
                'featured' => false,
            ],
        ];

        $eventThemes = [
            'Tăng trưởng doanh thu đa kênh',
            'Tối ưu luồng đơn hàng',
            'Giảm chi phí vận hành kho',
            'Nâng cấp hệ thống kế toán quản trị',
            'Nâng cao hiệu suất đội ngũ bán hàng',
            'Chuẩn hóa dữ liệu khách hàng',
            'Tự động hóa quy trình phê duyệt',
            'Mở rộng kênh B2B',
            'Nâng chất lượng báo cáo điều hành',
        ];
        $healthThemes = [
            'Giảm áp lực vận hành mùa cao điểm',
            'Nâng chuẩn an toàn giao nhận',
            'Cân bằng sức khỏe tinh thần nhân sự',
            'Xây dựng văn hóa wellness bền vững',
            'Phòng ngừa rủi ro chấn thương nghề nghiệp',
            'Tăng gắn kết đội ngũ đa chi nhánh',
            'Nâng chất lượng môi trường làm việc',
            'Cải thiện hiệu suất làm việc ca kíp',
            'Tăng khả năng phục hồi sau chiến dịch lớn',
        ];

        for ($i = 0; $i < 18; $i++) {
            $isHealth = $i % 2 === 1;
            $group = $isHealth ? 'health' : 'event';
            $theme = $isHealth
                ? $healthThemes[$i % count($healthThemes)]
                : $eventThemes[$i % count($eventThemes)];
            $quarter = ($i % 4) + 1;
            $year = 2024 + (int) floor($i / 6);

            $definitions[] = [
                'group' => $group,
                'title' => sprintf('%s - Playbook Q%d/%d cho đội ngũ MER', $theme, $quarter, $year),
                'category_slugs' => $isHealth
                    ? ['workforce-wellness', 'mental-health']
                    : ['enterprise-news', 'ecommerce-growth'],
                'tag_slugs' => $isHealth
                    ? ['wellness', 'mental-health', 'leadership']
                    : ['operations', 'data-analytics', 'automation'],
                'featured' => $i % 5 === 0,
            ];
        }

        $publicId = [
            'event' => 201,
            'health' => 301,
        ];

        foreach ($definitions as $index => $item) {
            $group = $item['group'] === 'health' ? 'health' : 'event';
            $slug = Str::slug($item['title']);
            $publishedAt = $now->copy()->subDays($index + 1)->setTime(9 + ($index % 8), 15, 0);
            $thumbnailSeed = ($group === 'event' ? 'event' : 'health') . '-' . ($index + 1);

            $post = MerBlogPost::query()->create([
                'public_id' => $publicId[$group]++,
                'title' => $item['title'],
                'slug' => $this->makeUniquePostSlug($slug),
                'excerpt' => $this->buildExcerpt($item['title'], $group),
                'content' => $this->buildContent($item['title'], $group),
                'thumbnail' => sprintf('https://picsum.photos/seed/mer-%s/1280/720', $thumbnailSeed),
                'author_name' => $group === 'event' ? 'MER Product & Business Team' : 'MER People & Operations Team',
                'is_featured' => (bool) ($item['featured'] ?? false),
                'status' => BaseStatusEnum::PUBLISHED,
                'published_at' => $publishedAt,
                'views' => 850 + ($index * 79),
                'created_at' => $publishedAt,
                'updated_at' => $publishedAt,
            ]);

            $categoryIds = collect([
                $group,
                ...($item['category_slugs'] ?? []),
            ])
                ->map(fn (string $slug) => $categories[$slug] ?? null)
                ->filter()
                ->map(fn (MerBlogCategory $category) => (int) $category->getKey())
                ->unique()
                ->values()
                ->all();

            $tagIds = collect($item['tag_slugs'] ?? [])
                ->map(fn (string $slug) => $tags[$slug] ?? null)
                ->filter()
                ->map(fn (MerBlogTag $tag) => (int) $tag->getKey())
                ->unique()
                ->values()
                ->all();

            $post->categories()->sync($categoryIds);
            $post->tags()->sync($tagIds);
        }
    }

    protected function buildExcerpt(string $title, string $group): string
    {
        $prefix = $group === 'health'
            ? 'Góc sức khỏe doanh nghiệp'
            : 'Bản tin chuyển đổi số doanh nghiệp';

        return Str::limit($prefix . ': ' . $title . '. Bài viết tập trung vào vận hành thực tế, dữ liệu và khả năng áp dụng nhanh.', 240);
    }

    protected function buildContent(string $title, string $group): string
    {
        $focus = $group === 'health'
            ? 'nhân sự, an toàn vận hành và sức khỏe tinh thần'
            : 'thương mại điện tử, kho vận, kế toán và quản trị doanh nghiệp';

        return sprintf(
            '<h2>%s</h2><p>MER tổng hợp case thực tế từ khách hàng doanh nghiệp, tập trung vào %s.</p><p>Chúng tôi phân tích mục tiêu, quy trình triển khai, chỉ số trước/sau và các điểm cần lưu ý khi nhân rộng trong hệ sinh thái nhiều phòng ban.</p><p>Phần kết bài cung cấp checklist hành động theo từng vai trò: vận hành, tài chính, nhân sự, bán hàng và công nghệ.</p>',
            e($title),
            e($focus)
        );
    }

    protected function makeUniquePostSlug(string $baseSlug): string
    {
        $normalized = trim($baseSlug) !== '' ? $baseSlug : 'post';
        $candidate = $normalized;
        $index = 1;

        while (MerBlogPost::query()->where('slug', $candidate)->exists()) {
            $index++;
            $candidate = $normalized . '-' . $index;
        }

        return $candidate;
    }
}
