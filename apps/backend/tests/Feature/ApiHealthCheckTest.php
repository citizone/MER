<?php

namespace Tests\Feature;

use Tests\Support\ApiRouteInspector;
use Tests\TestCase;

class ApiHealthCheckTest extends TestCase
{
    use ApiRouteInspector;

    /**
     * Test all API endpoints return handled responses (không lỗi 5xx).
     */
    public function test_all_api_routes_are_handled_without_server_errors(): void
    {
        $routes = $this->apiRequestTargets();

        $this->assertNotEmpty($routes, 'Không tìm thấy API routes để kiểm tra.');

        foreach ($routes as $endpoint) {
            $response = $this->json($endpoint['method'], $endpoint['uri']);

            $this->assertNotSame(
                500,
                $response->status(),
                "Endpoint {$endpoint['method']} {$endpoint['uri']} trả về lỗi server ({$response->status()})"
            );
        }
    }

    /**
     * Test API documentation is accessible
     */
    public function test_api_documentation_is_accessible(): void
    {
        $response = $this->get('/docs');
        $this->assertContains($response->getStatusCode(), [200, 302]);
    }

    /**
     * Test OpenAPI spec is accessible
     */
    public function test_openapi_spec_is_accessible(): void
    {
        $response = $this->get('/docs.openapi');
        $this->assertContains($response->getStatusCode(), [200, 302]);
    }

    /**
     * Test Postman collection is accessible
     */
    public function test_postman_collection_is_accessible(): void
    {
        $response = $this->get('/docs.postman');
        $this->assertContains($response->getStatusCode(), [200, 302]);
    }
}
