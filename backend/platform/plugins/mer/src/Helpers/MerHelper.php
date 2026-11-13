<?php

namespace Botble\Mer\Helpers;

class MerHelper
{
    /**
     * Format giá tiền an toàn trên toàn hệ sinh thái MER
     */
    public static function formatPrice(mixed $amount, string $currency = 'đ'): string
    {
        if (function_exists('format_price')) {
            try {
                return (string) format_price($amount);
            } catch (\Throwable) {
                // Fallback nếu có lỗi từ hàm core
            }
        }

        $num = is_numeric($amount) ? (float) $amount : 0;
        return number_format($num, 0, ',', '.') . ' ' . $currency;
    }

    /**
     * Che bớt API key để hiển thị an toàn trên UI
     */
    public static function maskApiKey(?string $key, int $prefixLen = 8, int $suffixLen = 4): string
    {
        if (! $key) {
            return '';
        }

        $length = strlen($key);
        if ($length <= ($prefixLen + $suffixLen)) {
            return $key;
        }

        return substr($key, 0, $prefixLen) . str_repeat('•', 8) . substr($key, -$suffixLen);
    }

    /**
     * Chuyển đổi dung lượng bytes sang chuỗi dễ đọc (KB, MB, GB)
     */
    public static function formatBytes(int|float $bytes, int $precision = 2): string
    {
        if ($bytes <= 0) {
            return '0 B';
        }

        $units = ['B', 'KB', 'MB', 'GB', 'TB'];
        $power = floor(log($bytes, 1024));
        $power = min($power, count($units) - 1);

        return round($bytes / (1024 ** $power), $precision) . ' ' . $units[$power];
    }

    /**
     * Trả về HTML badge cho HTTP Method
     */
    public static function methodBadgeHtml(string $method): string
    {
        $method = strtoupper($method);
        $badgeClass = match ($method) {
            'GET' => 'bg-blue text-blue-fg',
            'POST' => 'bg-green text-green-fg',
            'PUT' => 'bg-warning text-warning-fg',
            'DELETE' => 'bg-red text-red-fg',
            'PATCH' => 'bg-purple text-purple-fg',
            default => 'bg-secondary text-secondary-fg',
        };

        return '<span class="badge ' . $badgeClass . ' fw-bold">' . e($method) . '</span>';
    }

    /**
     * Trả về HTML badge cho trạng thái chung (active, success, warning, danger)
     */
    public static function statusBadgeHtml(string|bool|int $status, ?string $label = null): string
    {
        if (is_bool($status) || is_numeric($status)) {
            $isActive = (bool) $status;
            $class = $isActive ? 'bg-success text-success-fg' : 'bg-secondary text-secondary-fg';
            $text = $label ?: ($isActive ? trans('plugins/mer::mer.active') : trans('plugins/mer::mer.inactive'));
            return '<span class="badge ' . $class . '">' . e($text) . '</span>';
        }

        $statusStr = strtolower(trim((string) $status));
        $class = match ($statusStr) {
            'active', 'success', 'completed', 'running' => 'bg-success text-success-fg',
            'pending', 'warning', 'processing' => 'bg-warning text-warning-fg',
            'inactive', 'draft', 'stopped' => 'bg-secondary text-secondary-fg',
            'failed', 'error', 'rejected', 'deleted' => 'bg-danger text-danger-fg',
            default => 'bg-info text-info-fg',
        };

        $text = $label ?: ucfirst($statusStr);
        return '<span class="badge ' . $class . '">' . e($text) . '</span>';
    }
}
