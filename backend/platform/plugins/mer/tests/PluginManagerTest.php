<?php

namespace Botble\Mer\Tests;

use Botble\Mer\Http\Controllers\PluginManagerController;
use Illuminate\Http\Request;
use Tests\TestCase;

class PluginManagerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        spl_autoload_register(static function (string $class): void {
            $prefix = 'Botble\\Mer\\';
            if (str_starts_with($class, $prefix)) {
                $file = __DIR__ . '/../src/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
                if (is_file($file)) require_once $file;
            }
        });
    }

    public function testGetPluginListContainsAllPlugins(): void
    {
        $plugins = PluginManagerController::getPluginList();

        $this->assertIsArray($plugins);
        $this->assertNotEmpty($plugins);

        // Check MER plugin exists and is master locked
        $merPlugin = collect($plugins)->firstWhere('key', 'mer');
        $this->assertNotNull($merPlugin);
        $this->assertTrue($merPlugin['locked']);
        $this->assertTrue($merPlugin['is_mer_master']);
        $this->assertSame('critical', $merPlugin['importance']);
    }

    public function testMerPluginCannotBeToggled(): void
    {
        $controller = new PluginManagerController();
        $request = Request::create('/admin/mer/plugins/toggle', 'POST', [
            'plugin' => 'mer',
        ]);

        $response = $controller->toggle($request);

        $this->assertSame(403, $response->getStatusCode());
        $data = json_decode($response->getContent(), true);
        $this->assertTrue($data['error']);
        $this->assertStringContainsString('Plugin MER là trung tâm điều phối', $data['message']);
    }

    public function testDataEndpointReturnsValidStructure(): void
    {
        $controller = new PluginManagerController();
        $request = Request::create('/admin/mer/plugins/data', 'GET');

        $response = $controller->data($request);

        $this->assertSame(200, $response->getStatusCode());
        $data = json_decode($response->getContent(), true);

        $this->assertFalse($data['error']);
        $this->assertArrayHasKey('plugins', $data);
        $this->assertArrayHasKey('groups', $data);
        $this->assertArrayHasKey('stats', $data);
        $this->assertCount(5, $data['groups']);
        $this->assertGreaterThanOrEqual(30, $data['stats']['total']);
    }
}
