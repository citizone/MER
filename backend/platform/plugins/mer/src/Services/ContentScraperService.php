<?php

namespace Botble\Mer\Services;

use Exception;
use Illuminate\Support\Facades\Log;
use Symfony\Component\DomCrawler\Crawler;

/**
 * ContentScraperService
 *
 * Thin orchestrator: delegates fetch/parse to HtmlFetcherService.
 * Handles article list scraping and full article scraping.
 */
class ContentScraperService
{
    public function __construct(
        protected HtmlFetcherService $fetcher
    ) {}

    /**
     * Get list of article URLs from a source listing page.
     */
    public function getArticleLinks(string $sourceUrl, ?string $selector = null): array
    {
        try {
            $crawler = $this->fetcher->crawl($sourceUrl);
            if (! $crawler) {
                Log::warning('[MER Scraper] crawl returned null for: ' . $sourceUrl);
                return [];
            }

            $links = [];
            $domainSelectors = $this->fetcher->getDomainSelectors($sourceUrl);

            $selectors = array_filter([
                $selector,
                $domainSelectors['list'] ?? null,
                'article a, .item-news a, .post-item a, .news-item a, h2 a, h3 a, h4 a',
            ]);

            $sourceHost = strtolower(parse_url($sourceUrl, PHP_URL_HOST) ?? '');

            foreach ($selectors as $sel) {
                try {
                    $crawler->filter($sel)->each(function (Crawler $node) use ($sourceUrl, $sourceHost, &$links): void {
                        $href = $node->attr('href');
                        if (! $href || str_starts_with($href, '#') || str_starts_with($href, 'javascript:')) return;

                        $href     = $this->fetcher->resolveUrl($href, $sourceUrl);
                        $linkHost = strtolower(parse_url($href, PHP_URL_HOST) ?? '');
                        $linkPath = parse_url($href, PHP_URL_PATH) ?? '';

                        // Only accept same-domain article links (path length > 8 chars)
                        if ($linkHost === $sourceHost && strlen($linkPath) > 8 && ! in_array(rtrim($linkPath, '/'), ['', '/', '/home'])) {
                            $links[] = $href;
                        }
                    });

                    if (! empty($links)) break;
                } catch (Exception) {
                    continue;
                }
            }

            return array_values(array_unique($links));
        } catch (Exception $e) {
            Log::warning('[MER Scraper] getArticleLinks failed: ' . $sourceUrl . ' → ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Scrape full article content from a single URL.
     */
    public function scrapeArticle(
        string $url,
        ?string $titleSelector = null,
        ?string $contentSelector = null,
        ?string $imageSelector = null,
        ?string $descriptionSelector = null
    ): ?array {
        try {
            $crawler = $this->fetcher->crawl($url);
            if (! $crawler) return null;

            $domain  = $this->fetcher->getDomainSelectors($url);

            // 1. Title
            $title = $this->fetcher->extractTextFallback($crawler, array_filter([
                $titleSelector,
                $domain['title'] ?? null,
                'h1, .entry-title, .post-title, .article-title, .detail-title',
            ]));

            if (! $title) {
                $title = $this->fetcher->extractMeta($crawler, 'og:title')
                    ?: $this->fetcher->extractMeta($crawler, 'twitter:title')
                    ?: $this->fetcher->extractText($crawler, 'title');
            }

            if (! $title) return null;

            // Clean trailing site name suffix (e.g. " - VnExpress", " | GenK")
            $title = (string) preg_replace('/\s*[-|–]\s*(VnExpress|GenK|Dân Trí|Tuổi Trẻ|Thanh Niên).*$/iu', '', $title);
            $title = trim($title);

            // 2. Description
            $description = $this->fetcher->extractTextFallback($crawler, array_filter([
                $descriptionSelector,
                $domain['desc'] ?? null,
                '.description, .sapo, .lead, p.summary, .article-sapo',
            ]));

            if (! $description) {
                $description = $this->fetcher->extractMeta($crawler, 'og:description')
                    ?: $this->fetcher->extractMeta($crawler, 'description');
            }

            // 3. Content
            $content = '';
            foreach (array_filter([$contentSelector, $domain['content'] ?? null, '.detail-content, .article-content, .entry-content, .post-content, article']) as $sel) {
                $content = $this->fetcher->extractContent($crawler, $sel);
                if (strlen($content) > 100) break;
            }

            if (empty($content) && ! empty($description)) {
                $content = '<p>' . htmlspecialchars($description) . '</p>';
            }

            // 4. Images
            $images  = $this->fetcher->extractImages($crawler, $imageSelector, $url);
            $ogImage = $this->fetcher->extractMeta($crawler, 'og:image');
            if ($ogImage) array_unshift($images, $ogImage);
            $images = array_values(array_unique(array_filter($images)));

            return [
                'title'       => $title,
                'description' => $description,
                'content'     => $content,
                'images'      => array_slice($images, 0, 10),
                'source_url'  => $url,
            ];
        } catch (Exception $e) {
            Log::warning('[MER Scraper] scrapeArticle failed: ' . $url . ' → ' . $e->getMessage());
            return null;
        }
    }
}
