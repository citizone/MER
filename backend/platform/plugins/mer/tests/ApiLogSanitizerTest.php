<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Services/ApiLogSanitizer.php';

use Botble\Mer\Services\ApiLogSanitizer;
use PHPUnit\Framework\TestCase;

class ApiLogSanitizerTest extends TestCase
{
    public function test_nested_tokens_passwords_and_headers_are_redacted(): void
    {
        $input = ['password' => 'secret', 'data' => ['token' => 'bearer', 'name' => 'MER'], 'Authorization' => ['Bearer token'], 'api_key' => 'key'];
        $output = ApiLogSanitizer::redact($input);
        self::assertSame('[REDACTED]', $output['password']);
        self::assertSame('[REDACTED]', $output['Authorization']);
        self::assertSame('[REDACTED]', $output['api_key']);
        self::assertSame('[REDACTED]', $output['data']['token']);
        self::assertSame('MER', $output['data']['name']);
    }

    public function test_raw_body_is_omitted_and_json_is_sanitized_before_truncation(): void
    {
        self::assertSame('[NON-JSON BODY OMITTED]', ApiLogSanitizer::body('password=secret', 100));
        self::assertStringNotContainsString('secret-value', ApiLogSanitizer::body('{"access_token":"secret-value"}', 20));
        self::assertSame('[NON-JSON BODY OMITTED]', ApiLogSanitizer::body(false, 100));
    }
}
