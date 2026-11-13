<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Mer\Services\SearchConsoleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchConsoleController extends Controller
{
    public function __construct(protected SearchConsoleService $searchConsole)
    {
    }

    public function status(): JsonResponse
    {
        return response()->json([
            'error' => false,
            'data' => $this->searchConsole->status(),
        ]);
    }

    public function submit(Request $request): JsonResponse
    {
        $results = $this->searchConsole->submitSitemaps();
        $failed = array_filter($results, static fn (array $result): bool => ! $result['ok']);

        return response()->json([
            'error' => $failed !== [],
            'message' => $failed === []
                ? trans('plugins/mer::mer.search_console_submitted')
                : trans('plugins/mer::mer.search_console_submit_failed'),
            'data' => $results,
        ], $failed === [] ? 200 : 502);
    }
}
