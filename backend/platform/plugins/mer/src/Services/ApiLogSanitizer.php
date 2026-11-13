<?php

namespace Botble\Mer\Services;

class ApiLogSanitizer
{
    public static function redact(array $data): array
    {
        foreach ($data as $key => $value) {
            if (preg_match('/password|passwd|authorization|cookie|token|secret|api[-_]?key|credentials/i', (string) $key)) {
                $data[$key] = '[REDACTED]';
            } elseif (is_array($value)) {
                $data[$key] = self::redact($value);
            } elseif (is_object($value)) {
                $data[$key] = '[OBJECT OMITTED]';
            }
        }

        return $data;
    }

    public static function body(string|false $body, int $limit): string
    {
        $json = json_decode($body ?: '', true);
        if (! is_array($json)) {
            return '[NON-JSON BODY OMITTED]';
        }
        $encoded = json_encode(self::redact($json), JSON_INVALID_UTF8_SUBSTITUTE);

        return strlen($encoded) > $limit ? substr($encoded, 0, $limit) . '... [TRUNCATED]' : $encoded;
    }
}
