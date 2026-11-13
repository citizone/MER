<?php

namespace Botble\Mer\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class BackupDatabaseCommand extends Command
{
    protected $signature = 'mer:backup-db 
                            {target=all : Mục tiêu sao lưu: backend, tintuc, core, hoặc all}
                            {--keep-days=7 : Số ngày lưu trữ các file backup trước khi xóa}';

    protected $description = 'Sao lưu toàn bộ cơ sở dữ liệu cho từng dịch vụ (backend: mer_cms_db, tintuc: varient, core: perfex_crm) ra từng file MySQL riêng biệt';

    public function handle(): int
    {
        $target = strtolower($this->argument('target'));
        $keepDays = (int) $this->option('keep-days');

        $this->info("================================================================================");
        $this->info("  HỆ THỐNG SAO LƯU DATABASE TỰ ĐỘNG DOCKER COMPOSE - MER CMS");
        $this->info("  Thời gian thực hiện: " . now()->format('Y-m-d H:i:s'));
        $this->info("  Mục tiêu sao lưu   : " . strtoupper($target));
        $this->info("================================================================================");

        $backupDir = base_path('database/backups');
        if (!File::isDirectory($backupDir)) {
            File::makeDirectory($backupDir, 0755, true, true);
        }

        $host = env('DB_HOST', 'mysql');
        $port = env('DB_PORT', '3306');
        $user = env('DB_USERNAME', 'mer_user');
        $pass = env('DB_PASSWORD', 'mer_pass_mysql_2026!');

        $targets = [
            'backend' => [
                'name' => 'Backend & E-commerce (mer_cms_db)',
                'database' => env('DB_DATABASE', 'mer_cms_db'),
            ],
            'tintuc' => [
                'name' => 'Tin Tức Anh Mập (varient)',
                'database' => 'varient',
            ],
        ];

        $selected = [];
        if ($target === 'all') {
            $selected = $targets;
        } elseif (isset($targets[$target])) {
            $selected[$target] = $targets[$target];
        } elseif ($target === 'tintuc_anhmap' || $target === 'anhmap') {
            $selected['tintuc'] = $targets['tintuc'];
        } else {
            $this->error("Mục tiêu không hợp lệ: {$target}. Chọn: backend, tintuc, hoặc all.");
            return Command::FAILURE;
        }

        $timestamp = now()->format('Ymd_His');
        $allSuccess = true;

        foreach ($selected as $key => $info) {
            $dbName = $info['database'];
            $label = $info['name'];
            $fileName = "{$dbName}_{$timestamp}.sql";
            $filePath = $backupDir . DIRECTORY_SEPARATOR . $fileName;

            $this->line("\n-> Đang sao lưu [{$label}] ...");

            // Thử lệnh mysqldump
            $cmd = sprintf(
                'mysqldump -h %s -P %s -u %s -p%s --single-transaction --quick --skip-lock-tables %s > %s 2>&1',
                escapeshellarg($host),
                escapeshellarg($port),
                escapeshellarg($user),
                escapeshellarg($pass),
                escapeshellarg($dbName),
                escapeshellarg($filePath)
            );

            $output = [];
            $exitCode = 0;
            exec($cmd, $output, $exitCode);

            if ($exitCode === 0 && File::exists($filePath) && File::size($filePath) > 0) {
                $size = round(File::size($filePath) / 1024 / 1024, 2);
                $this->info("   ✓ Sao lưu thành công: {$fileName} ({$size} MB)");
            } else {
                $err = implode("\n", $output);
                // Fallback: nếu mysqldump không có sẵn trong môi trường cục bộ, dùng kết nối PDO để dump các bảng cơ bản
                $this->warn("   ⚠️  mysqldump trả về mã {$exitCode}: {$err}");
                $this->line("   -> Đang chuyển sang chế độ kết nối nội bộ để xuất schema & data...");

                $fallbackSuccess = $this->fallbackExport($host, $port, $user, $pass, $dbName, $filePath);
                if ($fallbackSuccess) {
                    $size = round(File::size($filePath) / 1024 / 1024, 2);
                    $this->info("   ✓ Xuất dữ liệu qua PDO thành công: {$fileName} ({$size} MB)");
                } else {
                    $this->error("   ❌ Không thể sao lưu database [{$dbName}].");
                    $allSuccess = false;
                }
            }
        }

        // Tự động dọn dẹp các bản backup cũ hơn $keepDays
        if ($keepDays > 0) {
            $this->cleanOldBackups($backupDir, $keepDays);
        }

        $this->info("\n================================================================================");
        if ($allSuccess) {
            $this->info("✓ TOÀN BỘ CÔNG VIỆC SAO LƯU ĐÃ HOÀN TẤT THÀNH CÔNG!");
            $this->info("  Thư mục lưu trữ: " . $backupDir);
        } else {
            $this->warn("⚠️  CÓ MỘT SỐ DATABASE KHÔNG THỂ SAO LƯU ĐẦY ĐỦ.");
        }
        $this->info("================================================================================");

        return $allSuccess ? Command::SUCCESS : Command::FAILURE;
    }

    protected function fallbackExport(string $host, string $port, string $user, string $pass, string $database, string $filePath): bool
    {
        try {
            $pdo = new \PDO("mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4", $user, $pass, [
                \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            ]);

            $handle = fopen($filePath, 'w');
            if (!$handle) {
                return false;
            }

            fwrite($handle, "-- MER CMS DATABASE BACKUP (FALLBACK PDO DUMP)\n");
            fwrite($handle, "-- Database: `{$database}`\n");
            fwrite($handle, "-- Generated: " . now()->format('Y-m-d H:i:s') . "\n");
            fwrite($handle, "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\n\n");

            $tables = $pdo->query("SHOW TABLES")->fetchAll(\PDO::FETCH_COLUMN);

            foreach ($tables as $table) {
                // Lấy CREATE TABLE
                $createStmt = $pdo->query("SHOW CREATE TABLE `{$table}`")->fetch(\PDO::FETCH_ASSOC);
                $createSql = $createStmt['Create Table'] ?? '';
                fwrite($handle, "DROP TABLE IF EXISTS `{$table}`;\n");
                fwrite($handle, $createSql . ";\n\n");

                // Lấy Dữ liệu
                $rows = $pdo->query("SELECT * FROM `{$table}`");
                while ($row = $rows->fetch(\PDO::FETCH_ASSOC)) {
                    $cols = array_keys($row);
                    $values = array_map(function ($val) use ($pdo) {
                        return $val === null ? 'NULL' : $pdo->quote($val);
                    }, array_values($row));

                    $colList = implode('`, `', $cols);
                    $valList = implode(', ', $values);
                    fwrite($handle, "INSERT INTO `{$table}` (`{$colList}`) VALUES ({$valList});\n");
                }
                fwrite($handle, "\n");
            }

            fwrite($handle, "SET FOREIGN_KEY_CHECKS = 1;\n");
            fclose($handle);

            return true;
        } catch (\Throwable $e) {
            $this->error("   Lỗi kết nối PDO: " . $e->getMessage());
            return false;
        }
    }

    protected function cleanOldBackups(string $backupDir, int $keepDays): void
    {
        $files = File::files($backupDir);
        $threshold = now()->subDays($keepDays)->timestamp;
        $deleted = 0;

        foreach ($files as $file) {
            if ($file->getExtension() === 'sql' && $file->getMTime() < $threshold) {
                File::delete($file->getPathname());
                $deleted++;
            }
        }

        if ($deleted > 0) {
            $this->line("   🧹 Đã dọn dẹp {$deleted} file sao lưu cũ hơn {$keepDays} ngày.");
        }
    }
}
