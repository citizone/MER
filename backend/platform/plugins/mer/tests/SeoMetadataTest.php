<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Services/MerSeoService.php';

use Botble\Base\Supports\MetaBox;
use Botble\Mer\Services\MerSeoService;
use Illuminate\Container\Container;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Facade;
use Mockery;
use PHPUnit\Framework\TestCase;

class SeoMetadataTest extends TestCase
{
    public function test_partial_update_preserves_canonical_robots_and_existing_fields(): void
    {
        $app = new Container();
        Container::setInstance($app);
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication($app);
        try {
            $model = new class extends Model {};
            $existing = ['seo_title' => 'Existing title', 'index' => 'noindex', 'canonical_url' => 'https://mercms.shop/products/original'];
            $store = Mockery::mock(MetaBox::class);
            $store->shouldReceive('getMetaData')->once()->with($model, 'seo_meta', true)->andReturn($existing);
            $store->shouldReceive('saveMetaBoxData')->once()->with($model, 'seo_meta', $existing + ['seo_keywords' => 'product, MER']);
            $app->instance(MetaBox::class, $store);
            MerSeoService::saveSeoMetadata($model, ['seo_keywords' => 'product, MER']);
            self::assertSame('', MerSeoService::optimizeTitle('', null));
        } finally {
            Mockery::close();
            Facade::clearResolvedInstances();
            Facade::setFacadeApplication(null);
            Container::setInstance(null);
        }
    }
}
