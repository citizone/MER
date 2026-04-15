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
     * Test OpenAPI spec file exists
     */
    public function test_openapi_spec_file_exists(): void
    {
        $this->assertFileExists(
            public_path('docs/openapi.yaml'),
            'OpenAPI spec file không tồn tại'
        );
    }

    /**
     * Test Postman collection file exists
     */
    public function test_postman_collection_file_exists(): void
    {
        $this->assertFileExists(
            public_path('docs/collection.json'),
            'Postman collection file không tồn tại'
        );
    }

    /**
     * Test API documentation HTML file exists
     */
    public function test_api_documentation_html_exists(): void
    {
        $this->assertFileExists(
            public_path('docs/index.html'),
            'API documentation HTML file không tồn tại'
        );
    }
}
