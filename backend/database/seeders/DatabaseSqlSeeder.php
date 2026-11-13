<?php

namespace Database\Seeders;

use Botble\Base\Supports\BaseSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class DatabaseSqlSeeder extends BaseSeeder
{
    public function run(): void
    {
        $sqlPath = base_path('database.sql');
        if (!File::exists($sqlPath)) {
            $this->command->warn("File database.sql không tìm thấy tại: {$sqlPath}");
            return;
        }

        $this->command->info("Đang nạp toàn bộ cấu trúc & dữ liệu từ database.sql vào MySQL qua PHP PDO...");
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        $sql = File::get($sqlPath);
        DB::unprepared($sql);

        DB::statement('SET FOREIGN_KEY_CHECKS=1;');
        $this->command->info("✔ Đã nạp thành công 100% dữ liệu từ database.sql mà không cần dùng file MySQL bên ngoài!");
    }
}

