<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Services/SitemapDocument.php';

use Botble\Mer\Services\SitemapDocument;
use PHPUnit\Framework\TestCase;

class SitemapDocumentTest extends TestCase
{
    public function test_xml_encodes_urls_and_dates_without_injection(): void
    {
        $url = 'https://mercms.shop/products/test?a=1&b=2';
        $xml = simplexml_load_string(SitemapDocument::render([['loc' => $url, 'lastmod' => '2026-10-19T00:00:00Z']]));
        self::assertNotFalse($xml);
        self::assertSame('urlset', $xml->getName());
        self::assertSame($url, (string) $xml->url->loc);
        self::assertSame('2026-10-19T00:00:00Z', (string) $xml->url->lastmod);
    }

    public function test_index_and_empty_sitemaps_are_valid_xml(): void
    {
        $xml = simplexml_load_string(SitemapDocument::render([['loc' => 'https://mercms.shop/sitemaps/mer/products/1.xml']], true));
        self::assertSame('sitemapindex', $xml->getName());
        self::assertCount(1, $xml->sitemap);
        self::assertSame('urlset', simplexml_load_string(SitemapDocument::render([]))->getName());
    }
}
