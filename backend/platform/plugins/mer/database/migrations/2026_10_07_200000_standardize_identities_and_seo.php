<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class () extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Chuẩn hóa UUID cho ec_products
        if (Schema::hasTable('ec_products')) {
            if (! Schema::hasColumn('ec_products', 'uuid')) {
                Schema::table('ec_products', function (Blueprint $table) {
                    $table->string('uuid', 36)->nullable()->unique()->after('id');
                });
            }

            // Backfill UUID cho các sản phẩm hiện có
            DB::table('ec_products')
                ->whereNull('uuid')
                ->orWhere('uuid', '')
                ->chunkById(200, function ($products) {
                    foreach ($products as $prod) {
                        DB::table('ec_products')
                            ->where('id', $prod->id)
                            ->update(['uuid' => (string) Str::uuid()]);
                    }
                });
        }

        // 2. Chuẩn hóa UUID cho posts (bài viết blog / tin tức)
        if (Schema::hasTable('posts')) {
            if (! Schema::hasColumn('posts', 'uuid')) {
                Schema::table('posts', function (Blueprint $table) {
                    $table->string('uuid', 36)->nullable()->unique()->after('id');
                });
            }

            // Backfill UUID cho các bài viết hiện có
            DB::table('posts')
                ->whereNull('uuid')
                ->orWhere('uuid', '')
                ->chunkById(200, function ($posts) {
                    foreach ($posts as $post) {
                        DB::table('posts')
                            ->where('id', $post->id)
                            ->update(['uuid' => (string) Str::uuid()]);
                    }
                });
        }

        // 3. Chuẩn hóa UUID cho ec_orders (chống lộ số lượng đơn hàng)
        if (Schema::hasTable('ec_orders')) {
            if (! Schema::hasColumn('ec_orders', 'uuid')) {
                Schema::table('ec_orders', function (Blueprint $table) {
                    $table->string('uuid', 36)->nullable()->unique()->after('id');
                });
            }

            // Backfill UUID cho các đơn hàng hiện có
            DB::table('ec_orders')
                ->whereNull('uuid')
                ->orWhere('uuid', '')
                ->chunkById(200, function ($orders) {
                    foreach ($orders as $order) {
                        DB::table('ec_orders')
                            ->where('id', $order->id)
                            ->update(['uuid' => (string) Str::uuid()]);
                    }
                });
        }

        // 4. Chuẩn hóa slugs cho ec_products và posts
        if (Schema::hasTable('slugs')) {
            if (Schema::hasTable('ec_products')) {
                DB::table('ec_products')->chunkById(200, function ($products) {
                    foreach ($products as $p) {
                        $exists = DB::table('slugs')
                            ->where('reference_type', 'Botble\\Ecommerce\\Models\\Product')
                            ->where('reference_id', $p->id)
                            ->exists();

                        if (! $exists) {
                            $baseSlug = ! empty($p->slug) ? $p->slug : Str::slug($p->name);
                            if (empty($baseSlug)) {
                                $baseSlug = 'product-' . $p->id;
                            }
                            $key = $baseSlug;
                            $count = 1;
                            while (DB::table('slugs')->where('key', $key)->exists()) {
                                $key = $baseSlug . '-' . ($count++);
                            }

                            DB::table('slugs')->insert([
                                'key' => $key,
                                'reference_type' => 'Botble\\Ecommerce\\Models\\Product',
                                'reference_id' => $p->id,
                                'prefix' => 'products',
                                'created_at' => now(),
                                'updated_at' => now(),
                            ]);
                        }
                    }
                });
            }

            if (Schema::hasTable('posts')) {
                DB::table('posts')->chunkById(200, function ($posts) {
                    foreach ($posts as $p) {
                        $exists = DB::table('slugs')
                            ->where('reference_type', 'Botble\\Blog\\Models\\Post')
                            ->where('reference_id', $p->id)
                            ->exists();

                        if (! $exists) {
                            $baseSlug = Str::slug($p->name);
                            if (empty($baseSlug)) {
                                $baseSlug = 'post-' . $p->id;
                            }
                            $key = $baseSlug;
                            $count = 1;
                            while (DB::table('slugs')->where('key', $key)->exists()) {
                                $key = $baseSlug . '-' . ($count++);
                            }

                            DB::table('slugs')->insert([
                                'key' => $key,
                                'reference_type' => 'Botble\\Blog\\Models\\Post',
                                'reference_id' => $p->id,
                                'prefix' => 'posts',
                                'created_at' => now(),
                                'updated_at' => now(),
                            ]);
                        }
                    }
                });
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('ec_products') && Schema::hasColumn('ec_products', 'uuid')) {
            Schema::table('ec_products', function (Blueprint $table) {
                $table->dropColumn('uuid');
            });
        }

        if (Schema::hasTable('posts') && Schema::hasColumn('posts', 'uuid')) {
            Schema::table('posts', function (Blueprint $table) {
                $table->dropColumn('uuid');
            });
        }

        if (Schema::hasTable('ec_orders') && Schema::hasColumn('ec_orders', 'uuid')) {
            Schema::table('ec_orders', function (Blueprint $table) {
                $table->dropColumn('uuid');
            });
        }
    }
};
