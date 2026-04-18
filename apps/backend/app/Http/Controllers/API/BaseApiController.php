<?php

namespace App\Http\Controllers\API;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Routing\Controller;
use Illuminate\Support\Collection;
use Traversable;

class BaseApiController extends Controller
{
    protected function apiSuccessResponse($data = null, string $message = 'Success', int $statusCode = Response::HTTP_OK): JsonResponse
    {
        $pagination = $this->buildPaginationMeta($data);

        $response = [
            'success' => true,
            'message' => $message,
            'timestamp' => now()->toIso8601String(),
            'page' => $pagination['page'],
            'per_page' => $pagination['per_page'],
            'total' => $pagination['total'],
            'last_page' => $pagination['last_page'],
        ];

        if ($data !== null) {
            $response['data'] = $data;
        }

        return response()->json($response, $statusCode);
    }

    protected function apiErrorResponse(
        string $message = 'Error',
        int $statusCode = Response::HTTP_BAD_REQUEST,
        $errors = null,
        array $extra = []
    ): JsonResponse {
        $pagination = $this->buildPaginationMeta();

        $response = array_merge([
            'success' => false,
            'message' => $message,
            'timestamp' => now()->toIso8601String(),
            'page' => $pagination['page'],
            'per_page' => $pagination['per_page'],
            'total' => $pagination['total'],
            'last_page' => $pagination['last_page'],
        ], $extra);

        if ($errors !== null) {
            $response['errors'] = $errors;
        }

        return response()->json($response, $statusCode);
    }

    protected function apiValidationErrorResponse($errors, string $message = 'Validation failed'): JsonResponse
    {
        return $this->apiErrorResponse($message, Response::HTTP_UNPROCESSABLE_ENTITY, $errors);
    }

    protected function apiNotFoundResponse(string $message = 'Resource not found'): JsonResponse
    {
        return $this->apiErrorResponse($message, Response::HTTP_NOT_FOUND);
    }

    protected function apiPaginatedResponse(
        LengthAwarePaginator $paginator,
        iterable $items,
        string $message = 'Success',
        array $extraData = [],
        int $statusCode = Response::HTTP_OK
    ): JsonResponse {
        return $this->apiSuccessResponse(array_merge([
            'items' => $this->iterableToArray($items),
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ], $extraData), $message, $statusCode);
    }

    protected function resolvePerPage(Request $request, int $default = 10, int $max = 100, string $key = 'per_page'): int
    {
        $raw = $request->input($key, $request->input('perPage', $default));

        if (is_string($raw) && strtolower(trim($raw)) === 'all') {
            return max($max, 5000);
        }

        $perPage = (int) $raw;

        if ($perPage <= 0) {
            $perPage = $default;
        }

        return min(max($perPage, 1), $max);
    }

    protected function iterableToArray(iterable $items): array
    {
        if ($items instanceof Collection) {
            return $items->values()->all();
        }

        if ($items instanceof Traversable) {
            return array_values(iterator_to_array($items, false));
        }

        return array_values(is_array($items) ? $items : [$items]);
    }

    /**
     * Success response format
     */
    protected function successResponse($data = null, string $message = 'Success', int $statusCode = Response::HTTP_OK): JsonResponse
    {
        $pagination = $this->buildPaginationMeta($data);

        $response = [
            'success' => true,
            'message' => $message,
            'page' => $pagination['page'],
            'per_page' => $pagination['per_page'],
            'total' => $pagination['total'],
            'last_page' => $pagination['last_page'],
        ];

        if ($data !== null) {
            $response['data'] = $data;
        }

        return response()->json($response, $statusCode);
    }

    /**
     * Error response format
     */
    protected function errorResponse(string $message = 'Error', int $statusCode = Response::HTTP_BAD_REQUEST, $errors = null): JsonResponse
    {
        $pagination = $this->buildPaginationMeta();

        $response = [
            'success' => false,
            'message' => $message,
            'page' => $pagination['page'],
            'per_page' => $pagination['per_page'],
            'total' => $pagination['total'],
            'last_page' => $pagination['last_page'],
        ];

        if ($errors !== null) {
            $response['errors'] = $errors;
        }

        return response()->json($response, $statusCode);
    }

    /**
     * Validation error response
     */
    protected function validationErrorResponse($errors, string $message = 'Validation failed'): JsonResponse
    {
        return $this->errorResponse($message, Response::HTTP_UNPROCESSABLE_ENTITY, $errors);
    }

    /**
     * Not found response
     */
    protected function notFoundResponse(string $message = 'Resource not found'): JsonResponse
    {
        return $this->errorResponse($message, Response::HTTP_NOT_FOUND);
    }

    /**
     * Unauthorized response
     */
    protected function unauthorizedResponse(string $message = 'Unauthorized'): JsonResponse
    {
        return $this->errorResponse($message, Response::HTTP_UNAUTHORIZED);
    }

    /**
     * Forbidden response
     */
    protected function forbiddenResponse(string $message = 'Forbidden'): JsonResponse
    {
        return $this->errorResponse($message, Response::HTTP_FORBIDDEN);
    }

    /**
     * Created response
     */
    protected function createdResponse($data = null, string $message = 'Resource created successfully'): JsonResponse
    {
        return $this->successResponse($data, $message, Response::HTTP_CREATED);
    }

    /**
     * No content response
     */
    protected function noContentResponse(): JsonResponse
    {
        return response()->json(null, Response::HTTP_NO_CONTENT);
    }

    /**
     * Paginated response format
     */
    protected function paginatedResponse($paginatedData, string $message = 'Success'): JsonResponse
    {
        $response = [
            'success' => true,
            'message' => $message,
            'data' => $paginatedData->items(),
            'meta' => [
                'pagination' => [
                    'current_page' => $paginatedData->currentPage(),
                    'per_page' => $paginatedData->perPage(),
                    'total' => $paginatedData->total(),
                    'last_page' => $paginatedData->lastPage(),
                    'from' => $paginatedData->firstItem(),
                    'to' => $paginatedData->lastItem(),
                ]
            ]
        ];

        return response()->json($response);
    }

    protected function buildPaginationMeta($data = null): array
    {
        $request = request();

        $page = max(1, (int) $request->input('page', 1));
        $perPage = max(1, (int) $request->input('per_page', $request->input('perPage', 20)));
        $total = 0;
        $lastPage = 1;

        if (is_array($data)) {
            $page = (int) ($data['page'] ?? $page);
            $perPage = max(1, (int) ($data['per_page'] ?? $perPage));

            if (array_key_exists('total', $data)) {
                $total = max(0, (int) $data['total']);
            } elseif (array_is_list($data)) {
                $total = count($data);
            } elseif ($data !== []) {
                $total = 1;
            }

            if (array_key_exists('last_page', $data)) {
                $lastPage = max(1, (int) $data['last_page']);
            } else {
                $lastPage = max(1, (int) ceil($total / $perPage));
            }

            return [
                'page' => max(1, $page),
                'per_page' => $perPage,
                'total' => $total,
                'last_page' => $lastPage,
            ];
        }

        if ($data instanceof Collection) {
            $total = $data->count();
        } elseif ($data !== null) {
            $total = 1;
        }

        $lastPage = max(1, (int) ceil(max($total, 1) / $perPage));

        return [
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'last_page' => $lastPage,
        ];
    }
}
