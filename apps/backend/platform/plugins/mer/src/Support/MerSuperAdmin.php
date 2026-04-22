<?php

namespace Botble\Mer\Support;

use Botble\Mer\Models\MerCustomer;

class MerSuperAdmin
{
    public const DEFAULT_EMAIL = 'phuc.pham.dev@gmail.com';

    public static function email(): string
    {
        $configured = trim((string) config('plugins.mer.features.super_admin_email', ''));

        if ($configured === '') {
            $configured = trim((string) env('MER_SUPER_ADMIN_EMAIL', self::DEFAULT_EMAIL));
        }

        if ($configured === '') {
            $configured = self::DEFAULT_EMAIL;
        }

        return strtolower($configured);
    }

    public static function matchesEmail(?string $email): bool
    {
        $normalized = strtolower(trim((string) $email));

        if ($normalized === '') {
            return false;
        }

        return $normalized === self::email();
    }

    public static function isCustomer(?MerCustomer $customer): bool
    {
        if (! $customer instanceof MerCustomer) {
            return false;
        }

        return $customer->isActiveMerAccount() && self::matchesEmail((string) $customer->email);
    }
}
