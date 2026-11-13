<?php

namespace Botble\Mer\Services;

class SitemapDocument
{
    public static function render(array $urls, bool $index = false): string
    {
        $root = $index ? 'sitemapindex' : 'urlset';
        $tag = $index ? 'sitemap' : 'url';
        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
        $xml .= '<' . $root . ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        foreach ($urls as $url) {
            $xml .= '<' . $tag . '><loc>' . htmlspecialchars($url['loc'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</loc>';
            if (! empty($url['lastmod'])) {
                $xml .= '<lastmod>' . htmlspecialchars($url['lastmod'], ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</lastmod>';
            }
            $xml .= '</' . $tag . '>';
        }

        return $xml . '</' . $root . '>';
    }
}
