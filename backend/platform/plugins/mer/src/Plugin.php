<?php

namespace Botble\Mer;

use Botble\PluginManagement\Abstracts\PluginOperationAbstract;
use Illuminate\Support\Facades\Schema;

class Plugin extends PluginOperationAbstract
{
    public static function remove(): void
    {
        Schema::dropIfExists('mer_api_logs');
        Schema::dropIfExists('mer_api_keys');
    }
}
