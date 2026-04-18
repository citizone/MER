<?php

namespace Tests\Feature;

use Tests\TestCase;

class ApiDocumentationTest extends TestCase
{
    /**
     * Test API documentation is accessible
     */
    public function test_api_documentation_is_accessible(): void
    {
        $response = $this->get('/docs');

        // Chấp nhận cả 200 và 302 (redirect)
        $this->assertContains(
            $response->status(),
            [200, 302],
            "API documentation không accessible"
        );
    }

    /**
     * Test OpenAPI spec route is accessible.
     */
    public function test_openapi_spec_is_accessible(): void
    {
        $response = $this->get('/docs.openapi');
        $status = method_exists($response, 'status') ? $response->status() : $response->getStatusCode();

        $this->assertContains(
            $status,
            [200, 302],
            'OpenAPI spec không accessible'
        );
    }

    /**
     * Test Postman collection route is accessible.
     */
    public function test_postman_collection_is_accessible(): void
    {
        $response = $this->get('/docs.postman');
        $status = method_exists($response, 'status') ? $response->status() : $response->getStatusCode();

        $this->assertContains(
            $status,
            [200, 302],
            'Postman collection không accessible'
        );
    }

    /**
     * Test docs UI still loads.
     */
    public function test_api_documentation_ui_is_accessible(): void
    {
        $response = $this->get('/docs');

        $this->assertContains(
            $response->status(),
            [200, 302],
            'API documentation UI không accessible'
        );
    }
}
