<?php

namespace Tests\Feature;

use Tests\TestCase;

class ApiHealthCheckTest extends TestCase
{
    /**
     * Test all API endpoints are accessible
     */
    public function test_api_endpoints_are_accessible(): void
    {
        // Test public endpoints
        $publicEndpoints = [
            ['method' => 'POST', 'uri' => '/api/v1/register'],
            ['method' => 'POST', 'uri' => '/api/v1/login'],
            ['method' => 'POST', 'uri' => '/api/v1/email/check'],
            ['method' => 'POST', 'uri' => '/api/v1/password/forgot'],
            ['method' => 'GET', 'uri' => '/api/v1/pages'],
        ];

        foreach ($publicEndpoints as $endpoint) {
            $response = $this->{strtolower($endpoint['method'])}($endpoint['uri']);
            
            // Chấp nhận cả 200, 422 (validation error), 401 (unauthorized)
            $this->assertContains(
                $response->status(),
                [200, 401, 422],
                "Endpoint {$endpoint['method']} {$endpoint['uri']} không phản hồi đúng"
            );
        }
    }

    /**
     * Test API documentation is accessible
     */
    public function test_api_documentation_is_accessible(): void
    {
        $response = $this->get('/docs');
        $response->assertStatus(200);
    }

    /**
     * Test OpenAPI spec is accessible
     */
    public function test_openapi_spec_is_accessible(): void
    {
        $response = $this->get('/docs/openapi.yaml');
        $response->assertStatus(200);
    }

    /**
     * Test Postman collection is accessible
     */
    public function test_postman_collection_is_accessible(): void
    {
        $response = $this->get('/docs/collection.json');
        $response->assertStatus(200);
    }
}
