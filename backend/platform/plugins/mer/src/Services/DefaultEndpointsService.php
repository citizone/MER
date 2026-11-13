<?php

namespace Botble\Mer\Services;

class DefaultEndpointsService
{
    /**
     * Lấy danh sách toàn bộ Endpoints mặc định từ file resources/data/default_endpoints.json
     */
    public static function getAll(): array
    {
        return MerDataService::getDefaultEndpoints();
    }
}
