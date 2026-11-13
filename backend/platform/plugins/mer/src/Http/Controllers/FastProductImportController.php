<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Ecommerce\Models\Product;
use Botble\Mer\Services\FastProductParserService;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FastProductImportController extends BaseController
{
    public function index(): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.fast_import_title'));

        return view('plugins/mer::fast-import.index');
    }

    /**
     * AJAX Phân tích xem trước dữ liệu bóc tách từ text thô
     */
    public function preview(Request $request, FastProductParserService $parser): JsonResponse
    {
        $rawText = (string) $request->input('raw_text', '');
        if (empty(trim($rawText))) {
            return response()->json([
                'error'   => true,
                'message' => trans('plugins/mer::mer.input_raw_text_required'),
            ], 422);
        }

        try {
            $parsed = $parser->parse($rawText);

            return response()->json([
                'error'  => false,
                'data'   => $parsed,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error'   => true,
                'message' => trans('plugins/mer::mer.parse_error', ['msg' => $e->getMessage()]),
            ], 500);
        }
    }

    /**
     * Thực thi bóc tách, tải ảnh lên Media và lưu/cập nhật sản phẩm
     */
    public function process(
        Request $request,
        BaseHttpResponse $response,
        FastProductParserService $parser
    ): BaseHttpResponse|JsonResponse {
        @set_time_limit(0);
        @ini_set('memory_limit', '-1');

        $rawText = (string) $request->input('raw_text', '');
        if (empty(trim($rawText))) {
            return $response
                ->setError()
                ->setMessage(trans('plugins/mer::mer.input_raw_text_required'));
        }

        // Kiểm tra target product (ID hoặc URL trang chỉnh sửa sản phẩm)
        $targetInput = trim((string) $request->input('target_product', ''));
        $targetProductId = null;

        if (!empty($targetInput)) {
            if (is_numeric($targetInput)) {
                $targetProductId = (int) $targetInput;
            } elseif (preg_match('/products\/edit\/(\d+)/i', $targetInput, $m)) {
                $targetProductId = (int) $m[1];
            } elseif (preg_match('/(\d+)$/', $targetInput, $m)) {
                $targetProductId = (int) $m[1];
            }

            if ($targetProductId && !Product::query()->where('id', $targetProductId)->exists()) {
                return $response
                    ->setError()
                    ->setMessage(trans('plugins/mer::mer.product_not_found', ['id' => $targetProductId]));
            }
        }

        // Lấy danh sách file ảnh tải lên
        $uploadedFiles = [];
        if ($request->hasFile('images')) {
            $files = $request->file('images');
            if (is_array($files)) {
                $uploadedFiles = $files;
            } elseif ($files) {
                $uploadedFiles = [$files];
            }
        }

        try {
            // 1. Phân tích nội dung thô
            $parsed = $parser->parse($rawText);

            // 2. Lưu vào CSDL & Media
            $result = $parser->saveProduct($parsed, $uploadedFiles, $targetProductId);

            $actionText = $result['is_new']
                ? trans('plugins/mer::mer.product_created_success')
                : trans('plugins/mer::mer.product_updated_success', ['id' => $result['product_id']]);

            return $response
                ->setData($result)
                ->setMessage(trans('plugins/mer::mer.product_imported_action_success', ['action' => $actionText]));
        } catch (\Throwable $e) {
            return $response
                ->setError()
                ->setMessage(trans('plugins/mer::mer.product_import_error', ['msg' => $e->getMessage()]));
        }
    }
}
