<?php

namespace Botble\Mer\Tests;

use Illuminate\Config\Repository;
use Illuminate\Container\Container;
use Illuminate\Events\Dispatcher;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\Facade;
use PHPUnit\Framework\TestCase;

class ApiRouteContractTest extends TestCase
{
    private Router $router;
    private \Closure $autoload;

    protected function setUp(): void
    {
        $this->autoload = static function (string $class): void {
            $prefix = 'Botble\\Mer\\';
            if (str_starts_with($class, $prefix)) {
                $file = __DIR__ . '/../src/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
                if (is_file($file)) require_once $file;
            }
        };
        spl_autoload_register($this->autoload);
        $app = new Container();
        Container::setInstance($app);
        $app->instance('config', new Repository());
        $this->router = new Router(new Dispatcher($app), $app);
        $app->instance('router', $this->router);
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication($app);
        require __DIR__ . '/../routes/api.php';
    }

    protected function tearDown(): void
    {
        spl_autoload_unregister($this->autoload);
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication(null);
        Container::setInstance(null);
    }

    public function test_static_plugin_routes_are_not_shadowed_by_generic_ids(): void
    {
        $route = $this->router->getRoutes()->match(Request::create('https://api.mercms.shop/api/v2/custom-fields/groups'));
        self::assertStringEndsWith('@getFieldGroups', $route->getActionName());
        $route = $this->router->getRoutes()->match(Request::create('https://api.mercms.shop/api/v2/custom-fields/groups/12'));
        self::assertStringEndsWith('@getFieldGroup', $route->getActionName());
    }

    public function test_all_controller_routes_point_to_existing_public_methods(): void
    {
        $checked = [];
        foreach ($this->router->getRoutes() as $route) {
            $action = $route->getActionName();
            if (! str_contains($action, '@')) {
                continue;
            }
            [$class, $method] = explode('@', $action);
            if (isset($checked[$action])) {
                continue;
            }
            $reflection = new \ReflectionMethod($class, $method);
            self::assertTrue($reflection->isPublic(), $action);
            $checked[$action] = true;
        }
        self::assertGreaterThan(300, count($checked));
    }

    public function test_sitemap_domains_and_page_numbers_are_constrained(): void
    {
        $route = $this->router->getRoutes()->match(Request::create('https://api.mercms.shop/api/v2/seo/sitemaps/mer/products/1.xml'));
        self::assertStringEndsWith('@page', $route->getActionName());
        $this->expectException(\Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException::class);
        $this->router->getRoutes()->match(Request::create('https://api.mercms.shop/api/v2/seo/sitemaps/unknown/products/0.xml'));
    }

    public function test_registered_api_actions_are_reachable_without_route_shadowing(): void
    {
        foreach ($this->router->getRoutes() as $route) {
            $action = $route->getActionName();
            if (! str_contains($action, '@')) continue;
            $uri = preg_replace_callback('/\{([^}]+)\}/', static fn ($match) => match ($match[1]) {
                'site' => 'mer', 'resource' => 'products', 'page', 'id', 'itemId' => '1',
                'provider', 'gateway' => 'google', 'locale' => 'vi',
                default => 'sample',
            }, $route->uri());
            $host = $route->getDomain() ?: 'mercms.shop';
            foreach (array_diff($route->methods(), ['HEAD', 'OPTIONS']) as $method) {
                $matched = $this->router->getRoutes()->match(Request::create("https://$host/$uri", $method));
                self::assertSame($action, $matched->getActionName(), "$method $uri");
            }
        }
    }
}
