<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Blog\Models\Post;
use Botble\Ecommerce\Models\Product;
use Botble\Mer\Services\MerSeoService;
use Botble\Mer\Services\SitemapDocument;
use Illuminate\Support\Facades\Schema;

class MerSitemapController extends Controller
{
    private const PAGE_SIZE = 1000;

    public function index(string $site)
    {
        $base = $this->baseUrl($site);
        $urls = [['loc' => "$base/sitemaps/$site/static/1.xml"]];
        foreach (['products', 'posts'] as $resource) {
            if ($resource === 'posts' && $site !== 'anhmap') {
                continue;
            }
            $query = $this->query($resource);
            $pages = $query ? (int) ceil($query->count() / self::PAGE_SIZE) : 0;
            for ($page = 1; $page <= $pages; $page++) {
                $urls[] = ['loc' => "$base/sitemaps/$site/$resource/$page.xml"];
            }
        }

        return response(SitemapDocument::render($urls, true), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    public function page(string $site, string $resource, int $page)
    {
        abort_if($page < 1, 404);
        $base = $this->baseUrl($site);
        if ($resource === 'static') {
            abort_unless($page === 1, 404);
            $paths = $site === 'mer'
                ? ['/', '/products', '/brands', '/collections', '/flash-sales', '/stores', '/faqs']
                : ['/', '/shop', '/pages/blog', '/pages/about-us', '/pages/contact-us'];
            $urls = array_map(fn ($path) => ['loc' => $base . $path], $paths);
        } else {
            abort_if($resource === 'posts' && $site !== 'anhmap', 404);
            $query = $this->query($resource);
            abort_unless($query, 404);
            $items = $query->with('slugable')->orderBy('id')->forPage($page, self::PAGE_SIZE)->get();
            abort_if($items->isEmpty(), 404);
            // One meta query per page instead of one per URL (1000 queries/page before).
            $noindexed = $this->noindexedIds($items->model()->getMorphClass(), $items->pluck('id')->all());
            $urls = [];
            foreach ($items as $item) {
                if (in_array($item->getKey(), $noindexed, true)) {
                    continue;
                }
                $slug = MerSeoService::resolveSlug($item);
                if ($slug === '') {
                    continue;
                }
                $prefix = $resource === 'posts' ? '/pages/single/' : ($site === 'mer' ? '/products/' : '/product/default/');
                $urls[] = ['loc' => $base . $prefix . rawurlencode($slug), 'lastmod' => $item->updated_at?->toAtomString()];
            }
        }

        return response(SitemapDocument::render($urls), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    /**
     * Đọc meta SEO của cả trang trong 1 query và trả về danh sách ID bị noindex.
     *
     * @return array<int, int|string>
     */
    private function noindexedIds(string $referenceType, array $ids): array
    {
        if ($ids === [] || ! class_exists(\Botble\Base\Models\MetaBox::class)) {
            return [];
        }

        $rows = \Botble\Base\Models\MetaBox::query()
            ->where('meta_key', 'seo_meta')
            ->where('reference_type', $referenceType)
            ->whereIn('reference_id', $ids)
            ->get(['reference_id', 'meta_value']);

        $noindexed = [];
        foreach ($rows as $row) {
            $value = $row->meta_value;
            $meta = is_array($value) ? ($value[0] ?? $value) : [];
            if (is_string($meta)) {
                $meta = json_decode($meta, true) ?: [];
            }
            if (is_array($meta) && ($meta['index'] ?? 'index') === 'noindex') {
                $noindexed[] = $row->reference_id;
            }
        }

        return $noindexed;
    }

    private function baseUrl(string $site): string
    {
        abort_unless(in_array($site, ['mer', 'anhmap'], true), 404);

        return rtrim(config('plugins.mer.general.' . ($site === 'mer' ? 'storefront_url' : 'anhmap_url')), '/');
    }

    private function query(string $resource)
    {
        $class = match ($resource) {
            'products' => Product::class,
            'posts' => Post::class,
            default => null,
        };
        if (! $class || ! class_exists($class)) {
            return null;
        }
        $model = new $class();
        if (! Schema::hasTable($model->getTable())) {
            return null;
        }
        $query = $class::query()->where('status', 'published');
        if ($resource === 'products') {
            $query->where('is_variation', 0);
        }

        return $query;
    }
}
