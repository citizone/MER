<?php

namespace Botble\Mer\Services;

use Exception;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Symfony\Component\DomCrawler\Crawler;

/**
 * HtmlFetcherService
 *
 * Reusable HTTP fetch + DOM parse utilities extracted from ContentScraperService.
 * Usable by any scraper, importer, or command that needs to fetch and parse HTML.
 */
class HtmlFetcherService
{
    protected array $defaultHeaders = [
        'User-Agent'      => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept'          => 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language' => 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
        'Connection'      => 'keep-alive',
    ];

    // ─── Fetch ───────────────────────────────────────────────────────────────

    /**
     * Fetch raw HTML from a URL, auto-decoding gzip if needed.
     */
    public function fetchHtml(string $url, int $timeout = 15): ?string
    {
        try {
            $response = Http::withHeaders($this->defaultHeaders)
                ->withoutVerifying()
                ->timeout($timeout)
                ->get($url);

            if (! $response->successful()) return null;

            $body = $response->body();

            // Auto-decompress raw gzip response
            if (str_starts_with($body, "\x1f\x8b")) {
                $decompressed = @gzdecode($body);
                if ($decompressed) $body = $decompressed;
            }

            return $body;
        } catch (Exception $e) {
            Log::warning('[MER HtmlFetcher] HTTP error: ' . $url . ' → ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Fetch HTML and return a Symfony Crawler instance.
     */
    public function crawl(string $url, int $timeout = 15): ?Crawler
    {
        $html = $this->fetchHtml($url, $timeout);
        if (! $html) return null;

        return new Crawler($html, $url);
    }

    // ─── Text extraction ─────────────────────────────────────────────────────

    /**
     * Extract text content from the first matching CSS selector.
     */
    public function extractText(Crawler $crawler, ?string $selector): ?string
    {
        if (! $selector) return null;

        try {
            $node = $crawler->filter($selector);
            return $node->count() ? trim($node->first()->text()) : null;
        } catch (Exception) {
            return null;
        }
    }

    /**
     * Extract content from multiple selectors, returning the first non-empty result.
     */
    public function extractTextFallback(Crawler $crawler, array $selectors): ?string
    {
        foreach ($selectors as $sel) {
            $text = $this->extractText($crawler, $sel);
            if ($text) return $text;
        }

        return null;
    }

    /**
     * Extract <meta> tag content by property or name.
     */
    public function extractMeta(Crawler $crawler, string $property): ?string
    {
        try {
            $node = $crawler->filter('meta[property="' . $property . '"], meta[name="' . $property . '"]');
            return $node->count() ? $node->first()->attr('content') : null;
        } catch (Exception) {
            return null;
        }
    }

    /**
     * Extract inner HTML of a container element, cleaning scripts/styles/ads.
     */
    public function extractContent(Crawler $crawler, ?string $selector): string
    {
        if (! $selector) return '';

        try {
            $node = $crawler->filter($selector);
            if ($node->count() === 0) return '';

            $content = $node->first()->html();

            // Remove noise
            $content = preg_replace('/<script\b[^>]*>.*?<\/script>/is', '', $content);
            $content = preg_replace('/<style\b[^>]*>.*?<\/style>/is', '', $content);
            $content = preg_replace('/<iframe\b[^>]*>.*?<\/iframe>/is', '', $content);
            $content = preg_replace('/<!--.*?-->/s', '', $content);
            $content = preg_replace('/<div[^>]*class="[^"]*(?:ads|banner|social|share|related|comment|sidebar|author-info)[^"]*"[^>]*>.*?<\/div>/is', '', $content);

            // Normalize lazy-load images
            $content = preg_replace_callback('/<img\b([^>]*?)>/is', function ($m) {
                $attrs   = $m[1];
                $realSrc = null;
                if (preg_match('/(?:data-original|data-src|data-lazy-src)=["\']([^"\']+)["\']/i', $attrs, $matches)) {
                    $realSrc = $matches[1];
                }
                if ($realSrc && ! str_starts_with($realSrc, 'data:')) {
                    $attrs = preg_replace('/\bsrc=["\'][^"\']*["\']/i', '', $attrs);
                    return '<img src="' . htmlspecialchars($realSrc) . '" ' . trim($attrs) . '>';
                }
                return $m[0];
            }, $content);

            return trim($content);
        } catch (Exception) {
            return '';
        }
    }

    /**
     * Extract all image URLs from an element, filtering out tiny icons.
     */
    public function extractImages(Crawler $crawler, ?string $selector, string $baseUrl): array
    {
        $parsed     = parse_url($baseUrl);
        $baseOrigin = ($parsed['scheme'] ?? 'https') . '://' . ($parsed['host'] ?? '');
        $selector   = $selector ?: 'article img, .fck_detail img, .knc-content img, .detail-content img, img';
        $images     = [];

        try {
            $crawler->filter($selector)->each(function (Crawler $node) use ($baseOrigin, &$images): void {
                $src = $node->attr('data-original')
                    ?: $node->attr('data-src')
                    ?: $node->attr('data-lazy-src')
                    ?: $node->attr('src')
                    ?: '';

                if (! $src || str_starts_with($src, 'data:')) return;
                if (! str_starts_with($src, 'http')) $src = $baseOrigin . '/' . ltrim($src, '/');

                $w = (int) $node->attr('width');
                $h = (int) $node->attr('height');
                if (($w > 0 && $w < 80) || ($h > 0 && $h < 80)) return;

                $images[] = $src;
            });
        } catch (Exception) {}

        return array_values(array_unique(array_filter($images)));
    }

    // ─── URL helpers ─────────────────────────────────────────────────────────

    /**
     * Resolve a potentially relative URL against a base URL.
     */
    public function resolveUrl(string $href, string $baseUrl): string
    {
        if (str_starts_with($href, 'http')) return $href;

        $parsed = parse_url($baseUrl);
        $base   = ($parsed['scheme'] ?? 'https') . '://' . ($parsed['host'] ?? '');

        return $base . '/' . ltrim($href, '/');
    }

    /**
     * Extract the domain-specific CSS selectors for common Vietnamese news sites.
     */
    public function getDomainSelectors(string $url): array
    {
        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');

        if (str_contains($host, 'vnexpress.net')) {
            return [
                'list'    => 'h2.title-news a, h3.title-news a, article.item-news a',
                'title'   => 'h1.title-detail, h1',
                'desc'    => 'p.description',
                'content' => 'article.fck_detail, .fck_detail',
                'image'   => null,
            ];
        }

        if (str_contains($host, 'genk.vn')) {
            return [
                'list'    => 'h4.knswli-title a, .knswli-title a, .knw-name a',
                'title'   => 'h1.kbwc-title, h1',
                'desc'    => 'h2.knc-sapo',
                'content' => '.knc-content, .detail-content',
                'image'   => null,
            ];
        }

        if (str_contains($host, 'dantri.com.vn')) {
            return [
                'list'    => 'article h3 a, h3.article-title a',
                'title'   => 'h1.title-page, h1',
                'desc'    => null,
                'content' => '.singular-content, .article-content',
                'image'   => null,
            ];
        }

        if (str_contains($host, 'tuoitre.vn')) {
            return [
                'list'    => 'h3.box-title-text a, .name-news a, h2.title-news a',
                'title'   => 'h1',
                'desc'    => null,
                'content' => '.detail-content, .article-content',
                'image'   => null,
            ];
        }

        if (str_contains($host, 'thanhnien.vn')) {
            return [
                'list'    => 'h3 a, .story__heading a',
                'title'   => 'h1',
                'desc'    => null,
                'content' => '.detail-content, article',
                'image'   => null,
            ];
        }

        // Generic fallback
        return [
            'list'    => 'article a, .item-news a, .post-item a, h2 a, h3 a, h4 a',
            'title'   => 'h1, .entry-title, .post-title, .article-title',
            'desc'    => '.description, .sapo, .lead, p.summary',
            'content' => '.detail-content, .article-content, .entry-content, .post-content, article',
            'image'   => null,
        ];
    }
}
