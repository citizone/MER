<?php

namespace Botble\Mer\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SyncDataModulesCommand extends Command
{
    protected $signature = 'mer:sync-modules 
                            {target=all : Đích đến: tintuc, core, hoặc all}
                            {module=all : Phân hệ dữ liệu: categories, posts, tags, category-post, seo, users, hoặc all}
                            {--limit=0 : Giới hạn số lượng bản ghi (0 = toàn bộ)}
                            {--dry-run : Chạy thử nghiệm kiểm tra, không ghi vào database}';

    protected $description = 'Đồng bộ dữ liệu từng phần độc lập từ Backend (mer_cms_db) sang Tin Tức (varient) và Core CRM (perfex_crm)';

    public function handle(): int
    {
        $target = strtolower($this->argument('target'));
        $module = strtolower($this->argument('module'));
        $dryRun = $this->option('dry-run');
        $limit = (int) $this->option('limit');

        $this->info("================================================================================");
        $this->info("  HỆ THỐNG ĐỒNG BỘ DỮ LIỆU ĐA DỰ ÁN (MER CMS - DOCKER)");
        $this->info("  Đích đến : " . strtoupper($target));
        $this->info("  Phân hệ  : " . strtoupper($module));
        $this->info("  Dry-run  : " . ($dryRun ? 'BẬT (Chỉ kiểm tra)' : 'TẮT (Ghi dữ liệu thật)'));
        if ($limit > 0) {
            $this->info("  Giới hạn : {$limit} bản ghi");
        }
        $this->info("================================================================================");

        $this->setupConnections();

        $success = true;

        if (in_array($target, ['tintuc', 'all'], true)) {
            $this->info("\n--- BẮT ĐẦU ĐỒNG BỘ SANG TIN TỨC ANH MẬP (Database: varient) ---");
            $success = $this->handleTintucSync($module, $limit, $dryRun) && $success;
        }

        if ($target === 'core') {
            $this->info("\nℹ️  Phân hệ Core CRM (Perfex) đã được gỡ bỏ khỏi hệ thống MER.");
            return Command::SUCCESS;
        }

        $this->info("\n================================================================================");
        if ($success) {
            $this->info("✓ QUÁ TRÌNH ĐỒNG BỘ DỮ LIỆU HOÀN TẤT THÀNH CÔNG!");
        } else {
            $this->warn("⚠️  CÓ MỘT SỐ BẢN GHI KHÔNG THỂ ĐỒNG BỘ HOẶC XẢY RA LỖI. VUI LÒNG KIỂM TRA LOG.");
        }
        $this->info("================================================================================");

        return $success ? Command::SUCCESS : Command::FAILURE;
    }

    protected function setupConnections(): void
    {
        $mysqlConfig = config('database.connections.mysql');

        // Kết nối sang DB varient
        $varientConfig = $mysqlConfig;
        $varientConfig['database'] = 'varient';
        config(['database.connections.varient' => $varientConfig]);
    }

    protected function handleTintucSync(string $module, int $limit, bool $dryRun): bool
    {
        try {
            DB::connection('varient')->getPdo();
        } catch (\Throwable $e) {
            $this->error("Không thể kết nối đến cơ sở dữ liệu 'varient': " . $e->getMessage());
            return false;
        }

        $modules = $module === 'all'
            ? ['users', 'categories', 'tags', 'posts', 'category-post', 'seo']
            : [$module];

        $status = true;

        foreach ($modules as $mod) {
            $this->line("-> Đang xử lý module Tin tức: [{$mod}]...");
            try {
                switch ($mod) {
                    case 'categories':
                        $status = $this->syncTintucCategories($limit, $dryRun) && $status;
                        break;
                    case 'posts':
                        $status = $this->syncTintucPosts($limit, $dryRun) && $status;
                        break;
                    case 'tags':
                        $status = $this->syncTintucTags($limit, $dryRun) && $status;
                        break;
                    case 'category-post':
                    case 'posts_categories':
                        $status = $this->syncTintucCategoryPost($limit, $dryRun) && $status;
                        break;
                    case 'seo':
                    case 'meta':
                        $status = $this->syncTintucSeo($limit, $dryRun) && $status;
                        break;
                    case 'users':
                        $status = $this->syncTintucUsers($limit, $dryRun) && $status;
                        break;
                    default:
                        $this->warn("Module '{$mod}' không hỗ trợ cho mục tiêu Tin tức.");
                        break;
                }
            } catch (\Throwable $e) {
                $this->error("Lỗi khi đồng bộ module '{$mod}' sang Tin tức: " . $e->getMessage());
                $status = false;
            }
        }

        return $status;
    }

    protected function syncTintucCategories(int $limit, bool $dryRun): bool
    {
        $query = DB::table('categories')
            ->leftJoin('slugs', function ($join) {
                $join->on('slugs.reference_id', '=', 'categories.id')
                    ->where('slugs.reference_type', '=', 'Botble\\Blog\\Models\\Category');
            })
            ->select('categories.*', 'slugs.key as slug');

        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " danh mục từ Backend.");

        $count = 0;
        foreach ($items as $item) {
            $slug = $item->slug ?: Str::slug($item->name);
            $data = [
                'id' => $item->id,
                'lang_id' => 1,
                'name' => $item->name,
                'name_slug' => $slug,
                'parent_id' => $item->parent_id ?: 0,
                'description' => Str::limit(strip_tags((string) $item->description), 500),
                'keywords' => $item->name,
                'color' => '#206bc4',
                'block_type' => 'block-1',
                'category_order' => (int) ($item->order ?? 0),
                'show_at_homepage' => 1,
                'show_on_menu' => 1,
            ];

            if ($dryRun) {
                $this->line("   [Dry-run] Category ID {$item->id}: {$item->name} ({$slug})");
                $count++;
                continue;
            }

            DB::connection('varient')->table('categories')->updateOrInsert(
                ['id' => $item->id],
                $data
            );
            $count++;
        }

        $this->info("   ✓ Đã đồng bộ {$count} danh mục sang Tin tức.");
        return true;
    }

    protected function syncTintucTags(int $limit, bool $dryRun): bool
    {
        if (!Schema::hasTable('tags')) {
            $this->warn("   Bảng 'tags' không tồn tại trên backend. Bỏ qua.");
            return true;
        }

        $query = DB::table('tags')
            ->leftJoin('slugs', function ($join) {
                $join->on('slugs.reference_id', '=', 'tags.id')
                    ->where('slugs.reference_type', '=', 'Botble\\Blog\\Models\\Tag');
            })
            ->select('tags.*', 'slugs.key as slug');

        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " tags từ Backend.");

        $count = 0;
        foreach ($items as $item) {
            $slug = $item->slug ?: Str::slug($item->name);
            $data = [
                'id' => $item->id,
                'tag' => $item->name,
                'tag_slug' => $slug,
                'created_at' => $item->created_at ?? now(),
            ];

            if ($dryRun) {
                $this->line("   [Dry-run] Tag ID {$item->id}: {$item->name}");
                $count++;
                continue;
            }

            DB::connection('varient')->table('tags')->updateOrInsert(
                ['id' => $item->id],
                $data
            );
            $count++;
        }

        // Đồng bộ bảng liên kết post_tags nếu có
        if (Schema::hasTable('post_tags') && !$dryRun) {
            $postTags = DB::table('post_tags')->get();
            foreach ($postTags as $pt) {
                DB::connection('varient')->table('post_tags')->updateOrInsert(
                    ['post_id' => $pt->post_id, 'tag_id' => $pt->tag_id],
                    ['post_id' => $pt->post_id, 'tag_id' => $pt->tag_id]
                );
            }
            $this->info("   ✓ Đã cập nhật " . count($postTags) . " liên kết post_tags.");
        }

        $this->info("   ✓ Đã đồng bộ {$count} tags sang Tin tức.");
        return true;
    }

    protected function syncTintucPosts(int $limit, bool $dryRun): bool
    {
        $query = DB::table('posts')
            ->leftJoin('slugs', function ($join) {
                $join->on('slugs.reference_id', '=', 'posts.id')
                    ->where('slugs.reference_type', '=', 'Botble\\Blog\\Models\\Post');
            })
            ->select('posts.*', 'slugs.key as slug')
            ->orderBy('posts.id', 'asc');

        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " bài viết từ Backend.");

        $count = 0;
        foreach ($items as $item) {
            $slug = $item->slug ?: Str::slug($item->name);

            // Tìm danh mục chính của bài viết
            $catId = 1;
            if (Schema::hasTable('post_categories')) {
                $cat = DB::table('post_categories')->where('post_id', $item->id)->first();
                if ($cat && !empty($cat->category_id)) {
                    $catId = $cat->category_id;
                }
            }

            $image = $item->image ?: '';

            $data = [
                'id' => $item->id,
                'lang_id' => 1,
                'title' => $item->name,
                'title_slug' => $slug,
                'title_hash' => md5($item->name),
                'keywords' => Str::limit($item->name, 450),
                'summary' => Str::limit(strip_tags((string) ($item->description ?? '')), 950),
                'content' => (string) ($item->content ?? ''),
                'category_id' => $catId,
                'image_big' => $image,
                'image_default' => $image,
                'image_slider' => $image,
                'image_mid' => $image,
                'image_small' => $image,
                'image_mime' => 'jpg',
                'image_storage' => 'local',
                'optional_url' => '',
                'pageviews' => (int) ($item->views ?? 0),
                'need_auth' => 0,
                'is_slider' => 0,
                'is_picked' => 0,
                'is_featured' => (int) ($item->is_featured ?? 0),
                'is_recommended' => 1,
                'is_breaking' => 1,
                'visibility' => 1,
                'show_right_column' => 1,
                'post_type' => 'post',
                'video_path' => '',
                'image_url' => '',
                'video_url' => '',
                'video_embed_code' => '',
                'user_id' => 1,
                'status' => $item->status === 'published' ? 1 : 0,
                'feed_id' => null,
                'post_url' => '',
                'show_post_url' => 1,
                'created_at' => $item->created_at ?? now(),
            ];

            if ($dryRun) {
                $this->line("   [Dry-run] Post ID {$item->id}: {$item->name}");
                $count++;
                continue;
            }

            DB::connection('varient')->table('posts')->updateOrInsert(
                ['id' => $item->id],
                $data
            );
            $count++;
        }

        $this->info("   ✓ Đã đồng bộ {$count} bài viết sang Tin tức.");
        return true;
    }

    protected function syncTintucCategoryPost(int $limit, bool $dryRun): bool
    {
        if (!Schema::hasTable('post_categories')) {
            $this->warn("   Bảng 'post_categories' không tồn tại trên backend. Bỏ qua.");
            return true;
        }

        $query = DB::table('post_categories')->orderBy('post_id', 'asc');
        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " liên kết Category - Post.");

        $count = 0;
        foreach ($items as $item) {
            if ($dryRun) {
                $count++;
                continue;
            }

            DB::connection('varient')->table('posts')
                ->where('id', $item->post_id)
                ->update(['category_id' => $item->category_id]);
            $count++;
        }

        $this->info("   ✓ Đã cập nhật danh mục cho {$count} bài viết trên Tin tức.");
        return true;
    }

    protected function syncTintucSeo(int $limit, bool $dryRun): bool
    {
        if (!Schema::hasTable('meta_boxes')) {
            $this->warn("   Bảng 'meta_boxes' không tồn tại trên backend. Bỏ qua.");
            return true;
        }

        $query = DB::table('meta_boxes')
            ->where('meta_key', 'seo_meta')
            ->whereIn('reference_type', [
                'Botble\\Blog\\Models\\Post',
                'Botble\\Blog\\Models\\Category',
            ]);

        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " bản ghi SEO Metadata.");

        $count = 0;
        foreach ($items as $item) {
            $metaValue = @json_decode($item->meta_value, true);
            if (!is_array($metaValue)) {
                continue;
            }

            $seoTitle = $metaValue['seo_title'] ?? null;
            $seoDesc = $metaValue['seo_description'] ?? null;

            if ($dryRun) {
                $count++;
                continue;
            }

            if ($item->reference_type === 'Botble\\Blog\\Models\\Post') {
                $update = [];
                if ($seoDesc) {
                    $update['summary'] = Str::limit(strip_tags((string) $seoDesc), 950);
                }
                if ($seoTitle) {
                    $update['keywords'] = Str::limit(strip_tags((string) $seoTitle), 450);
                }
                if (!empty($update)) {
                    DB::connection('varient')->table('posts')->where('id', $item->reference_id)->update($update);
                }
            } elseif ($item->reference_type === 'Botble\\Blog\\Models\\Category') {
                $update = [];
                if ($seoDesc) {
                    $update['description'] = Str::limit(strip_tags((string) $seoDesc), 500);
                }
                if ($seoTitle) {
                    $update['keywords'] = Str::limit(strip_tags((string) $seoTitle), 500);
                }
                if (!empty($update)) {
                    DB::connection('varient')->table('categories')->where('id', $item->reference_id)->update($update);
                }
            }
            $count++;
        }

        $this->info("   ✓ Đã cập nhật SEO Metadata cho {$count} thực thể trên Tin tức.");
        return true;
    }

    protected function syncTintucUsers(int $limit, bool $dryRun): bool
    {
        $query = DB::table('users');
        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " người dùng / tác giả từ Backend.");

        $count = 0;
        foreach ($items as $item) {
            $username = $item->username ?? explode('@', $item->email)[0];
            $data = [
                'id' => $item->id,
                'username' => $username,
                'slug' => Str::slug($username),
                'email' => $item->email,
                'password' => $item->password,
                'role_id' => 1, // Admin
                'user_type' => 'admin',
                'status' => 1,
                'created_at' => $item->created_at ?? now(),
            ];

            if ($dryRun) {
                $this->line("   [Dry-run] User ID {$item->id}: {$item->email}");
                $count++;
                continue;
            }

            DB::connection('varient')->table('users')->updateOrInsert(
                ['id' => $item->id],
                $data
            );
            $count++;
        }

        $this->info("   ✓ Đã đồng bộ {$count} người dùng sang Tin tức.");
        return true;
    }

    protected function handleCoreSync(string $module, int $limit, bool $dryRun): bool
    {
        $this->info("ℹ️ Phân hệ Core CRM (Perfex) đã được gỡ bỏ khỏi hệ thống MER.");
        return true;
    }


    protected function syncCoreCategories(int $limit, bool $dryRun): bool
    {
        if (!Schema::connection('perfex_crm')->hasTable('tblknowledgebase_groups')) {
            $this->warn("   Bảng 'tblknowledgebase_groups' không tồn tại trên Core CRM.");
            return true;
        }

        $query = DB::table('categories')
            ->leftJoin('slugs', function ($join) {
                $join->on('slugs.reference_id', '=', 'categories.id')
                    ->where('slugs.reference_type', '=', 'Botble\\Blog\\Models\\Category');
            })
            ->select('categories.*', 'slugs.key as slug');

        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " danh mục để chuyển thành Knowledge Base Groups.");

        $count = 0;
        foreach ($items as $item) {
            $slug = $item->slug ?: Str::slug($item->name);
            $data = [
                'groupid' => $item->id,
                'name' => $item->name,
                'group_slug' => $slug,
                'description' => Str::limit(strip_tags((string) $item->description), 500),
                'active' => 1,
                'color' => '#206bc4',
                'group_order' => (int) ($item->order ?? 0),
            ];

            if ($dryRun) {
                $count++;
                continue;
            }

            DB::connection('perfex_crm')->table('tblknowledgebase_groups')->updateOrInsert(
                ['groupid' => $item->id],
                $data
            );
            $count++;
        }

        $this->info("   ✓ Đã đồng bộ {$count} danh mục sang Core CRM.");
        return true;
    }

    protected function syncCorePosts(int $limit, bool $dryRun): bool
    {
        if (!Schema::connection('perfex_crm')->hasTable('tblknowledgebase')) {
            $this->warn("   Bảng 'tblknowledgebase' không tồn tại trên Core CRM.");
            return true;
        }

        $query = DB::table('posts')
            ->leftJoin('slugs', function ($join) {
                $join->on('slugs.reference_id', '=', 'posts.id')
                    ->where('slugs.reference_type', '=', 'Botble\\Blog\\Models\\Post');
            })
            ->select('posts.*', 'slugs.key as slug')
            ->orderBy('posts.id', 'asc');

        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " bài viết để chuyển thành Knowledge Base Articles.");

        $count = 0;
        foreach ($items as $item) {
            $slug = $item->slug ?: Str::slug($item->name);

            $groupId = 1;
            if (Schema::hasTable('post_categories')) {
                $cat = DB::table('post_categories')->where('post_id', $item->id)->first();
                if ($cat && !empty($cat->category_id)) {
                    $groupId = $cat->category_id;
                }
            }

            $data = [
                'articleid' => $item->id,
                'articlegroup' => $groupId,
                'subject' => $item->name,
                'description' => (string) ($item->content ?: $item->description ?: ''),
                'slug' => $slug,
                'active' => $item->status === 'published' ? 1 : 0,
                'datecreated' => $item->created_at ?? now(),
            ];

            if ($dryRun) {
                $count++;
                continue;
            }

            DB::connection('perfex_crm')->table('tblknowledgebase')->updateOrInsert(
                ['articleid' => $item->id],
                $data
            );
            $count++;
        }

        $this->info("   ✓ Đã đồng bộ {$count} bài viết sang Core CRM.");
        return true;
    }

    protected function syncCoreUsers(int $limit, bool $dryRun): bool
    {
        if (!Schema::connection('perfex_crm')->hasTable('tblstaff')) {
            $this->warn("   Bảng 'tblstaff' không tồn tại trên Core CRM.");
            return true;
        }

        $query = DB::table('users');
        if ($limit > 0) {
            $query->limit($limit);
        }

        $items = $query->get();
        $this->info("   Tìm thấy " . count($items) . " nhân sự từ Backend.");

        $count = 0;
        foreach ($items as $item) {
            $firstName = $item->first_name ?? explode(' ', $item->name ?? '')[0] ?? 'Admin';
            $lastName = $item->last_name ?? 'Staff';

            $data = [
                'staffid' => $item->id,
                'email' => $item->email,
                'firstname' => $firstName,
                'lastname' => $lastName,
                'phonenumber' => $item->phone ?? '',
                'password' => $item->password,
                'datecreated' => $item->created_at ?? now(),
                'active' => 1,
            ];

            if ($dryRun) {
                $count++;
                continue;
            }

            DB::connection('perfex_crm')->table('tblstaff')->updateOrInsert(
                ['staffid' => $item->id],
                $data
            );
            $count++;
        }

        $this->info("   ✓ Đã đồng bộ {$count} nhân sự sang Core CRM.");
        return true;
    }
}
