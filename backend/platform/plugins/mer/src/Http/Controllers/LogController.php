<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Models\MerApiLog;
use Botble\Mer\Tables\MerApiLogTable;
use Illuminate\Http\JsonResponse;
use Illuminate\View\View;

class LogController extends BaseController
{
    public function index(MerApiLogTable $table): JsonResponse|View
    {
        $this->pageTitle(trans('plugins/mer::mer.logs_title'));

        return $table->render('plugins/mer::logs');
    }

    public function destroy(int|string $id, BaseHttpResponse $response): BaseHttpResponse
    {
        $log = MerApiLog::query()->findOrFail($id);
        $log->delete();

        return $response
            ->setMessage(trans('plugins/mer::mer.log_deleted_success'));
    }

    public function clear(BaseHttpResponse $response): BaseHttpResponse
    {
        MerApiLog::query()->truncate();

        return $response
            ->setMessage(trans('plugins/mer::mer.all_logs_cleared_success'));
    }
}
