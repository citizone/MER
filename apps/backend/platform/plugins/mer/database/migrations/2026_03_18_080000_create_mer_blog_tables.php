<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration {
    public function up(): void
    {
        Schema::create('mer_blog_categories', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 255);
            $table->string('slug', 255)->unique();
            $table->text('description')->nullable();
            $table->foreignId('parent_id')->nullable()->constrained('mer_blog_categories')->nullOnDelete();
            $table->string('status', 60)->default('published');
            $table->timestamps();
        });

        Schema::create('mer_blog_tags', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 255);
            $table->string('slug', 255)->unique();
            $table->text('description')->nullable();
            $table->foreignId('parent_id')->nullable()->constrained('mer_blog_tags')->nullOnDelete();
            $table->string('status', 60)->default('published');
            $table->timestamps();
        });

        Schema::create('mer_blog_posts', function (Blueprint $table): void {
            $table->id();
            $table->unsignedInteger('public_id')->unique();
            $table->string('title', 255);
            $table->string('slug', 255)->unique();
            $table->text('excerpt')->nullable();
            $table->longText('content')->nullable();
            $table->string('thumbnail', 500)->nullable();
            $table->string('author_name', 255)->nullable();
            $table->boolean('is_featured')->default(false);
            $table->string('status', 60)->default('published');
            $table->timestamp('published_at')->nullable();
            $table->unsignedBigInteger('views')->default(0);
            $table->timestamps();
        });

        Schema::create('mer_blog_post_category', function (Blueprint $table): void {
            $table->foreignId('post_id')->constrained('mer_blog_posts')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('mer_blog_categories')->cascadeOnDelete();
            $table->primary(['post_id', 'category_id']);
        });

        Schema::create('mer_blog_post_tag', function (Blueprint $table): void {
            $table->foreignId('post_id')->constrained('mer_blog_posts')->cascadeOnDelete();
            $table->foreignId('tag_id')->constrained('mer_blog_tags')->cascadeOnDelete();
            $table->primary(['post_id', 'tag_id']);
        });

        $this->seedInitialData();
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_blog_post_tag');
        Schema::dropIfExists('mer_blog_post_category');
        Schema::dropIfExists('mer_blog_posts');
        Schema::dropIfExists('mer_blog_tags');
        Schema::dropIfExists('mer_blog_categories');
    }

    private function seedInitialData(): void
    {
        $now = now();

        $eventCategoryId = DB::table('mer_blog_categories')->insertGetId([
            'name' => 'Events',
            'slug' => 'event',
            'description' => 'Danh mục sự kiện Mer',
            'parent_id' => null,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $healthCategoryId = DB::table('mer_blog_categories')->insertGetId([
            'name' => 'Health',
            'slug' => 'health',
            'description' => 'Danh mục sức khỏe Mer',
            'parent_id' => null,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $eventChildCategoryId = DB::table('mer_blog_categories')->insertGetId([
            'name' => 'Event Highlights',
            'slug' => 'event-highlights',
            'description' => 'Sự kiện nổi bật',
            'parent_id' => $eventCategoryId,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $healthChildCategoryId = DB::table('mer_blog_categories')->insertGetId([
            'name' => 'Health Tips',
            'slug' => 'health-tips',
            'description' => 'Mẹo sức khỏe',
            'parent_id' => $healthCategoryId,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $merTagId = DB::table('mer_blog_tags')->insertGetId([
            'name' => 'Mer',
            'slug' => 'mer',
            'description' => 'Thương hiệu Mer',
            'parent_id' => null,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $herbalTagId = DB::table('mer_blog_tags')->insertGetId([
            'name' => 'Thảo dược',
            'slug' => 'thao-duoc',
            'description' => 'Nội dung về thảo dược',
            'parent_id' => $merTagId,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $wellnessTagId = DB::table('mer_blog_tags')->insertGetId([
            'name' => 'Chăm sóc sức khỏe',
            'slug' => 'cham-soc-suc-khoe',
            'description' => 'Nội dung chăm sóc sức khỏe',
            'parent_id' => $merTagId,
            'status' => 'published',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $eventPosts = [
            [
                'public_id' => 201,
                'slug' => 'hoi-thao-thao-duoc',
                'title' => 'Hội thảo thảo dược',
                'excerpt' => 'Nội dung tóm tắt...',
                'content' => '<p>Noi dung bai viet...</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-1.jpg',
                'featured' => true,
                'published_at' => '2026-03-15 03:00:00',
            ],
            [
                'public_id' => 202,
                'slug' => 'chuong-trinh-giao-luu-chuyen-gia-y-hoc',
                'title' => 'Chương trình giao lưu chuyên gia y học',
                'excerpt' => 'Mer kết nối chuyên gia chia sẻ kiến thức thực tiễn.',
                'content' => '<p>Chuỗi nội dung giao lưu chuyên gia và cộng đồng.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-2.jpg',
                'featured' => false,
                'published_at' => '2026-03-14 03:00:00',
            ],
            [
                'public_id' => 203,
                'slug' => 'ngay-hoi-thu-thach-song-khoe',
                'title' => 'Ngày hội thử thách sống khỏe',
                'excerpt' => 'Hoạt động trải nghiệm sản phẩm và tư vấn sức khỏe.',
                'content' => '<p>Nội dung sự kiện trải nghiệm sản phẩm Mer.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-3.jpg',
                'featured' => false,
                'published_at' => '2026-03-13 03:00:00',
            ],
            [
                'public_id' => 204,
                'slug' => 'toa-dam-dinh-duong-thuc-vat',
                'title' => 'Tọa đàm dinh dưỡng thực vật',
                'excerpt' => 'Thảo luận về chế độ ăn khoa học cho gia đình Việt.',
                'content' => '<p>Nội dung tọa đàm dinh dưỡng thực vật.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-4.jpg',
                'featured' => false,
                'published_at' => '2026-03-12 03:00:00',
            ],
            [
                'public_id' => 205,
                'slug' => 'workshop-thuc-hanh-suc-khoe-duong-ruot',
                'title' => 'Workshop thực hành sức khỏe đường ruột',
                'excerpt' => 'Hướng dẫn thực hành chăm sóc hệ tiêu hóa tự nhiên.',
                'content' => '<p>Workshop thực hành chuyên sâu về đường ruột.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-5.jpg',
                'featured' => false,
                'published_at' => '2026-03-11 03:00:00',
            ],
            [
                'public_id' => 206,
                'slug' => 'mer-roadshow-ket-noi-cong-dong',
                'title' => 'Mer Roadshow kết nối cộng đồng',
                'excerpt' => 'Lan tỏa lối sống khỏe chủ động qua chuỗi roadshow.',
                'content' => '<p>Roadshow kết nối người dùng và chuyên gia.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-6.jpg',
                'featured' => false,
                'published_at' => '2026-03-10 03:00:00',
            ],
            [
                'public_id' => 207,
                'slug' => 'dao-tao-noi-bo-ve-san-pham-moi',
                'title' => 'Đào tạo nội bộ về sản phẩm mới',
                'excerpt' => 'Cập nhật kiến thức sản phẩm và quy trình tư vấn.',
                'content' => '<p>Đào tạo đội ngũ tư vấn với bộ sản phẩm mới.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-7.jpg',
                'featured' => false,
                'published_at' => '2026-03-09 03:00:00',
            ],
            [
                'public_id' => 208,
                'slug' => 'chuong-trinh-trien-lam-thao-duoc-ban-dia',
                'title' => 'Triển lãm thảo dược bản địa',
                'excerpt' => 'Giới thiệu nguồn nguyên liệu và quy trình kiểm soát.',
                'content' => '<p>Triển lãm nguyên liệu thảo dược và quy chuẩn.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-8.jpg',
                'featured' => false,
                'published_at' => '2026-03-08 03:00:00',
            ],
            [
                'public_id' => 209,
                'slug' => 'dem-hoi-tu-van-suc-khoe-gia-dinh',
                'title' => 'Đêm hội tư vấn sức khỏe gia đình',
                'excerpt' => 'Chương trình tư vấn 1-1 cùng chuyên gia.',
                'content' => '<p>Đêm hội tư vấn và hỏi đáp sức khỏe gia đình.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-9.jpg',
                'featured' => false,
                'published_at' => '2026-03-07 03:00:00',
            ],
            [
                'public_id' => 210,
                'slug' => 'tong-ket-hoat-dong-cong-dong-quy-1',
                'title' => 'Tổng kết hoạt động cộng đồng quý 1',
                'excerpt' => 'Nhìn lại các hoạt động nổi bật của Mer trong quý 1.',
                'content' => '<p>Báo cáo tổng hợp hoạt động cộng đồng Mer.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/event-10.jpg',
                'featured' => false,
                'published_at' => '2026-03-06 03:00:00',
            ],
        ];

        $healthPosts = [
            [
                'public_id' => 301,
                'slug' => '5-thoi-quen-giup-co-the-khoe-manh-moi-ngay',
                'title' => '5 thói quen giúp cơ thể khỏe mạnh mỗi ngày',
                'excerpt' => 'Nội dung tóm tắt...',
                'content' => '<p>Noi dung bai viet...</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-1.jpg',
                'featured' => true,
                'published_at' => '2026-03-15 03:00:00',
            ],
            [
                'public_id' => 302,
                'slug' => 'thuc-don-can-bang-cho-nguoi-ban-ron',
                'title' => 'Thực đơn cân bằng cho người bận rộn',
                'excerpt' => 'Gợi ý khẩu phần đủ chất, dễ chuẩn bị.',
                'content' => '<p>Gợi ý thực đơn cân bằng theo tuần.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-2.jpg',
                'featured' => false,
                'published_at' => '2026-03-14 03:00:00',
            ],
            [
                'public_id' => 303,
                'slug' => 'cach-giu-giac-ngu-sau-tu-nhien',
                'title' => 'Cách giữ giấc ngủ sâu tự nhiên',
                'excerpt' => 'Những nguyên tắc nền tảng cải thiện chất lượng giấc ngủ.',
                'content' => '<p>Hướng dẫn ngủ sâu và ổn định nhịp sinh học.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-3.jpg',
                'featured' => false,
                'published_at' => '2026-03-13 03:00:00',
            ],
            [
                'public_id' => 304,
                'slug' => 'thoi-quen-van-dong-15-phut-moi-ngay',
                'title' => 'Thói quen vận động 15 phút mỗi ngày',
                'excerpt' => 'Bài tập ngắn giúp cải thiện trao đổi chất.',
                'content' => '<p>Lịch vận động ngắn gọn cho dân văn phòng.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-4.jpg',
                'featured' => false,
                'published_at' => '2026-03-12 03:00:00',
            ],
            [
                'public_id' => 305,
                'slug' => 'giai-phap-giam-cang-thang-hieu-qua',
                'title' => 'Giải pháp giảm căng thẳng hiệu quả',
                'excerpt' => 'Kỹ thuật thở và quản trị năng lượng tinh thần.',
                'content' => '<p>Giải pháp giảm căng thẳng theo lối sống khoa học.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-5.jpg',
                'featured' => false,
                'published_at' => '2026-03-11 03:00:00',
            ],
            [
                'public_id' => 306,
                'slug' => 'bo-sung-duong-chat-tu-thao-duoc',
                'title' => 'Bổ sung dưỡng chất từ thảo dược',
                'excerpt' => 'Nhóm dưỡng chất quan trọng và cách phối hợp an toàn.',
                'content' => '<p>Nội dung chi tiết về dưỡng chất từ thảo dược.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-6.jpg',
                'featured' => false,
                'published_at' => '2026-03-10 03:00:00',
            ],
            [
                'public_id' => 307,
                'slug' => 'huong-dan-uong-nuoc-dung-cach',
                'title' => 'Hướng dẫn uống nước đúng cách',
                'excerpt' => 'Phân bổ lượng nước hợp lý theo thời gian trong ngày.',
                'content' => '<p>Nguyên tắc uống nước khoa học cho từng đối tượng.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-7.jpg',
                'featured' => false,
                'published_at' => '2026-03-09 03:00:00',
            ],
            [
                'public_id' => 308,
                'slug' => 'bao-ve-he-mien-dich-theo-mua',
                'title' => 'Bảo vệ hệ miễn dịch theo mùa',
                'excerpt' => 'Các bước chủ động tăng cường sức đề kháng.',
                'content' => '<p>Giải pháp chăm sóc miễn dịch theo mùa.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-8.jpg',
                'featured' => false,
                'published_at' => '2026-03-08 03:00:00',
            ],
            [
                'public_id' => 309,
                'slug' => 'goi-y-che-do-sinh-hoat-lanh-manh',
                'title' => 'Gợi ý chế độ sinh hoạt lành mạnh',
                'excerpt' => 'Lịch sinh hoạt cân bằng giữa làm việc và phục hồi.',
                'content' => '<p>Thực hành lối sống lành mạnh mỗi ngày.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-9.jpg',
                'featured' => false,
                'published_at' => '2026-03-07 03:00:00',
            ],
            [
                'public_id' => 310,
                'slug' => 'tong-hop-cau-hoi-suc-khoe-thuong-gap',
                'title' => 'Tổng hợp câu hỏi sức khỏe thường gặp',
                'excerpt' => 'Giải đáp ngắn gọn từ đội ngũ chuyên môn Mer.',
                'content' => '<p>Tổng hợp câu hỏi và giải đáp sức khỏe cơ bản.</p>',
                'thumbnail' => 'https://cdn.example.com/blogs/health-10.jpg',
                'featured' => false,
                'published_at' => '2026-03-06 03:00:00',
            ],
        ];

        foreach ($eventPosts as $post) {
            $postId = DB::table('mer_blog_posts')->insertGetId([
                'public_id' => $post['public_id'],
                'title' => $post['title'],
                'slug' => $post['slug'],
                'excerpt' => $post['excerpt'],
                'content' => $post['content'],
                'thumbnail' => $post['thumbnail'],
                'author_name' => 'Mer Team',
                'is_featured' => $post['featured'],
                'status' => 'published',
                'published_at' => $post['published_at'],
                'views' => random_int(120, 990),
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('mer_blog_post_category')->insert([
                ['post_id' => $postId, 'category_id' => $eventCategoryId],
                ['post_id' => $postId, 'category_id' => $eventChildCategoryId],
            ]);

            DB::table('mer_blog_post_tag')->insert([
                ['post_id' => $postId, 'tag_id' => $merTagId],
                ['post_id' => $postId, 'tag_id' => $herbalTagId],
            ]);
        }

        foreach ($healthPosts as $post) {
            $postId = DB::table('mer_blog_posts')->insertGetId([
                'public_id' => $post['public_id'],
                'title' => $post['title'],
                'slug' => $post['slug'],
                'excerpt' => $post['excerpt'],
                'content' => $post['content'],
                'thumbnail' => $post['thumbnail'],
                'author_name' => 'Mer Team',
                'is_featured' => $post['featured'],
                'status' => 'published',
                'published_at' => $post['published_at'],
                'views' => random_int(120, 990),
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('mer_blog_post_category')->insert([
                ['post_id' => $postId, 'category_id' => $healthCategoryId],
                ['post_id' => $postId, 'category_id' => $healthChildCategoryId],
            ]);

            DB::table('mer_blog_post_tag')->insert([
                ['post_id' => $postId, 'tag_id' => $merTagId],
                ['post_id' => $postId, 'tag_id' => $wellnessTagId],
            ]);
        }
    }
};
