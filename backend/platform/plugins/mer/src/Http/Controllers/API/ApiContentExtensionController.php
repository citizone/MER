<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Block\Models\Block;
use Botble\Gallery\Models\Gallery;
use Botble\Media\Facades\RvMedia;
use Botble\Media\Models\MediaFile;
use Botble\Payment\Models\Payment;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Botble\Testimonial\Models\Testimonial;
use FriendsOfBotble\Comment\Models\Comment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ApiContentExtensionController extends Controller
{
    // ── 1. Payments Transactions API ──
    public function getPayments(Request $request): JsonResponse
    {
        $query = Payment::query()->with(['customer:id,name,email,phone']);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($channel = $request->input('payment_channel')) {
            $query->where('payment_channel', $channel);
        }

        if ($orderId = $request->input('order_id')) {
            $query->where('order_id', $orderId);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $payments = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $payments->items(),
            'pagination' => [
                'total' => $payments->total(),
                'per_page' => $payments->perPage(),
                'current_page' => $payments->currentPage(),
                'last_page' => $payments->lastPage(),
            ],
        ]);
    }

    public function getPayment(int|string $id): JsonResponse
    {
        $payment = Payment::query()->with(['customer:id,name,email,phone', 'order'])->find($id);
        if (! $payment) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.payment_transaction_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $payment,
        ]);
    }

    public function updatePaymentStatus(int|string $id, Request $request): JsonResponse
    {
        $payment = Payment::query()->find($id);
        if (! $payment) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.payment_transaction_not_found')], 404);
        }

        $status = $request->input('status');
        if (! in_array($status, ['pending', 'completed', 'refunded', 'failed', 'fraud'])) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_payment_status')], 422);
        }

        $payment->status = $status;
        $payment->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_payment_status_success'),
            'data' => $payment,
        ]);
    }

    // ── 2. Galleries Management API ──
    public function getGalleries(Request $request): JsonResponse
    {
        $query = Gallery::query();

        if ($search = $request->input('search')) {
            $query->where('name', 'LIKE', "%{$search}%");
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $galleries = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $galleries->items(),
            'pagination' => [
                'total' => $galleries->total(),
                'per_page' => $galleries->perPage(),
                'current_page' => $galleries->currentPage(),
                'last_page' => $galleries->lastPage(),
            ],
        ]);
    }

    public function getGallery(int|string $id): JsonResponse
    {
        $gallery = Gallery::query()->find($id);
        if (! $gallery) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.image_collection_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $gallery,
        ]);
    }

    public function createGallery(Request $request): JsonResponse
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255'],
        ]);

        $gallery = Gallery::query()->create([
            'name' => $request->input('name'),
            'description' => $request->input('description'),
            'image' => $request->input('image'),
            'is_featured' => $request->boolean('is_featured', false),
            'order' => (int) $request->input('order', 0),
            'status' => $request->input('status', 'published'),
        ]);

        if (class_exists(SlugHelper::class)) {
            Slug::query()->create([
                'key' => Str::slug($gallery->name) . '-' . time(),
                'reference_type' => Gallery::class,
                'reference_id' => $gallery->id,
                'prefix' => SlugHelper::getPrefix(Gallery::class),
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_image_collection_success'),
            'data' => $gallery,
        ], 201);
    }

    public function updateGallery(int|string $id, Request $request): JsonResponse
    {
        $gallery = Gallery::query()->find($id);
        if (! $gallery) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.image_collection_not_found')], 404);
        }

        $fillable = ['name', 'description', 'image', 'is_featured', 'order', 'status'];
        foreach ($fillable as $f) {
            if ($request->has($f)) {
                $gallery->{$f} = $request->input($f);
            }
        }
        $gallery->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_image_collection_success'),
            'data' => $gallery,
        ]);
    }

    public function deleteGallery(int|string $id): JsonResponse
    {
        $gallery = Gallery::query()->find($id);
        if (! $gallery) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.image_collection_not_found')], 404);
        }

        $gallery->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_image_collection_success'),
        ]);
    }

    // ── 3. Testimonials Management API ──
    public function getTestimonials(Request $request): JsonResponse
    {
        $query = Testimonial::query();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('company', 'LIKE', "%{$search}%")
                    ->orWhere('content', 'LIKE', "%{$search}%");
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $items = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $items->items(),
            'pagination' => [
                'total' => $items->total(),
                'per_page' => $items->perPage(),
                'current_page' => $items->currentPage(),
                'last_page' => $items->lastPage(),
            ],
        ]);
    }

    public function getTestimonial(int|string $id): JsonResponse
    {
        $testimonial = Testimonial::query()->find($id);
        if (! $testimonial) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.testimonial_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $testimonial,
        ]);
    }

    public function createTestimonial(Request $request): JsonResponse
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'content' => ['required', 'string'],
        ]);

        $testimonial = Testimonial::query()->create([
            'name' => $request->input('name'),
            'company' => $request->input('company'),
            'content' => $request->input('content'),
            'image' => $request->input('image'),
            'status' => $request->input('status', 'published'),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_testimonial_success'),
            'data' => $testimonial,
        ], 201);
    }

    public function updateTestimonial(int|string $id, Request $request): JsonResponse
    {
        $testimonial = Testimonial::query()->find($id);
        if (! $testimonial) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.testimonial_not_found')], 404);
        }

        $fillable = ['name', 'company', 'content', 'image', 'status'];
        foreach ($fillable as $f) {
            if ($request->has($f)) {
                $testimonial->{$f} = $request->input($f);
            }
        }
        $testimonial->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_testimonial_success'),
            'data' => $testimonial,
        ]);
    }

    public function deleteTestimonial(int|string $id): JsonResponse
    {
        $testimonial = Testimonial::query()->find($id);
        if (! $testimonial) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.testimonial_not_found')], 404);
        }

        $testimonial->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_testimonial_success'),
        ]);
    }

    // ── 4. Static Blocks Management API ──
    public function getBlocks(Request $request): JsonResponse
    {
        $query = Block::query();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('alias', 'LIKE', "%{$search}%");
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $blocks = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $blocks->items(),
            'pagination' => [
                'total' => $blocks->total(),
                'per_page' => $blocks->perPage(),
                'current_page' => $blocks->currentPage(),
                'last_page' => $blocks->lastPage(),
            ],
        ]);
    }

    public function getBlock(int|string $id): JsonResponse
    {
        $block = is_numeric($id)
            ? Block::query()->find($id)
            : Block::query()->where('alias', $id)->first();

        if (! $block) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.simple_block_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $block,
        ]);
    }

    public function createBlock(Request $request): JsonResponse
    {
        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'alias' => ['required', 'string', 'max:255', 'unique:blocks,alias'],
            'content' => ['required', 'string'],
        ]);

        $block = Block::query()->create([
            'name' => $request->input('name'),
            'alias' => Str::slug($request->input('alias')),
            'description' => $request->input('description'),
            'content' => $request->input('content'),
            'status' => $request->input('status', 'published'),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_simple_block_success'),
            'data' => $block,
        ], 201);
    }

    public function updateBlock(int|string $id, Request $request): JsonResponse
    {
        $block = Block::query()->find($id);
        if (! $block) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.simple_block_not_found')], 404);
        }

        $fillable = ['name', 'alias', 'description', 'content', 'status'];
        foreach ($fillable as $f) {
            if ($request->has($f)) {
                $block->{$f} = $request->input($f);
            }
        }
        $block->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_simple_block_success'),
            'data' => $block,
        ]);
    }

    public function deleteBlock(int|string $id): JsonResponse
    {
        $block = Block::query()->find($id);
        if (! $block) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.simple_block_not_found')], 404);
        }

        $block->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_simple_block_success'),
        ]);
    }

    // ── 5. Comments Management API (fob-comment) ──
    public function getComments(Request $request): JsonResponse
    {
        if (! class_exists(Comment::class) || ! Schema::hasTable('fob_comments')) {
            return response()->json(['status' => 'success', 'data' => [], 'message' => trans('plugins/mer::mer.plugin_fob_comment_not_activated')]);
        }

        $query = Comment::query();
        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $comments = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $comments->items(),
            'pagination' => [
                'total' => $comments->total(),
                'per_page' => $comments->perPage(),
                'current_page' => $comments->currentPage(),
                'last_page' => $comments->lastPage(),
            ],
        ]);
    }

    public function moderateComment(int|string $id, Request $request): JsonResponse
    {
        if (! class_exists(Comment::class) || ! Schema::hasTable('fob_comments')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_fob_comment_not_activated')], 404);
        }

        $comment = Comment::query()->find($id);
        if (! $comment) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.comment_not_found')], 404);
        }

        $status = $request->input('status');
        if (! in_array($status, ['approved', 'pending', 'spam', 'trash'])) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_moderation_status')], 422);
        }

        $comment->status = $status;
        $comment->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.moderate_comment_success'),
            'data' => $comment,
        ]);
    }

    public function deleteComment(int|string $id): JsonResponse
    {
        if (! class_exists(Comment::class) || ! Schema::hasTable('fob_comments')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_fob_comment_not_activated')], 404);
        }

        $comment = Comment::query()->find($id);
        if (! $comment) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.comment_not_found')], 404);
        }

        $comment->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_comment_success'),
        ]);
    }

    // ── 6. Media Library & File Upload API (VueJS + TS Direct Integration) ──
    public function getMediaFiles(Request $request): JsonResponse
    {
        $query = MediaFile::query();

        if ($search = $request->input('search')) {
            $query->where('name', 'LIKE', "%{$search}%");
        }

        if ($mime = $request->input('mime_type')) {
            $query->where('mime_type', 'LIKE', "{$mime}%");
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $files = $query->orderByDesc('id')->paginate($perPage);

        $items = array_map(function ($item) {
            return [
                'id' => $item['id'],
                'name' => $item['name'],
                'url' => class_exists(RvMedia::class) ? RvMedia::url($item['url']) : url('storage/' . $item['url']),
                'size' => $item['size'],
                'mime_type' => $item['mime_type'],
                'created_at' => $item['created_at'],
            ];
        }, $files->items());

        return response()->json([
            'status' => 'success',
            'data' => $items,
            'pagination' => [
                'total' => $files->total(),
                'per_page' => $files->perPage(),
                'current_page' => $files->currentPage(),
                'last_page' => $files->lastPage(),
            ],
        ]);
    }

    public function uploadMedia(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:20480'], // Tối đa 20MB
            'folder' => ['nullable', 'string'],
        ]);

        $file = $request->file('file');
        $folder = trim($request->input('folder', 'uploads'), '/');

        if (class_exists(RvMedia::class)) {
            $result = RvMedia::handleUpload($file, 0, $folder);
            if ($result['error'] === false) {
                return response()->json([
                    'status' => 'success',
                    'message' => trans('plugins/mer::mer.upload_file_success'),
                    'data' => [
                        'id' => $result['data']->id ?? null,
                        'name' => $result['data']->name ?? $file->getClientOriginalName(),
                        'url' => RvMedia::url($result['data']->url ?? ''),
                        'relative_url' => $result['data']->url ?? '',
                        'size' => $result['data']->size ?? $file->getSize(),
                        'mime_type' => $result['data']->mime_type ?? $file->getMimeType(),
                    ],
                ], 201);
            }
        }

        // Fallback lưu file chuẩn qua Storage Laravel nếu RvMedia không xử lý được
        $path = $file->store($folder, 'public');
        $publicUrl = url('storage/' . $path);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.upload_file_success'),
            'data' => [
                'name' => $file->getClientOriginalName(),
                'url' => $publicUrl,
                'relative_url' => $path,
                'size' => $file->getSize(),
                'mime_type' => $file->getMimeType(),
            ],
        ], 201);
    }

    // ── 7. Languages & Localization API ──
    public function getLanguages(): JsonResponse
    {
        $languages = [];
        if (class_exists(\Botble\Language\Models\Language::class) && Schema::hasTable('languages')) {
            $languages = \Botble\Language\Models\Language::query()->get();
        }

        return response()->json([
            'status' => 'success',
            'data' => $languages,
            'current_locale' => app()->getLocale(),
        ]);
    }

    // ── 8. Custom Fields API ──
    public function getCustomFields(Request $request): JsonResponse
    {
        if (! class_exists(\Botble\CustomField\Models\FieldGroup::class) || ! Schema::hasTable('field_groups')) {
            return response()->json(['status' => 'success', 'data' => [], 'message' => trans('plugins/mer::mer.plugin_custom_fields_not_activated')]);
        }

        $query = \Botble\CustomField\Models\FieldGroup::query()->with('customFields');
        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $groups = $query->orderBy('order')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $groups->items(),
            'pagination' => [
                'total' => $groups->total(),
                'per_page' => $groups->perPage(),
                'current_page' => $groups->currentPage(),
                'last_page' => $groups->lastPage(),
            ],
        ]);
    }

    public function getCustomField(int|string $id): JsonResponse
    {
        if (! class_exists(\Botble\CustomField\Models\FieldGroup::class) || ! Schema::hasTable('field_groups')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_custom_fields_not_activated')], 404);
        }

        $group = \Botble\CustomField\Models\FieldGroup::query()->with('customFields')->find($id);
        if (! $group) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.custom_field_group_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $group,
        ]);
    }

    // ── 9. Request Error Logs API ──
    public function getRequestLogs(Request $request): JsonResponse
    {
        if (! class_exists(\Botble\RequestLog\Models\RequestLog::class) || ! Schema::hasTable('request_logs')) {
            return response()->json(['status' => 'success', 'data' => [], 'message' => trans('plugins/mer::mer.plugin_request_log_not_activated')]);
        }

        $query = \Botble\RequestLog\Models\RequestLog::query();
        if ($statusCode = $request->input('status_code')) {
            $query->where('status_code', $statusCode);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $logs = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $logs->items(),
            'pagination' => [
                'total' => $logs->total(),
                'per_page' => $logs->perPage(),
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
            ],
        ]);
    }

    public function clearRequestLogs(): JsonResponse
    {
        if (class_exists(\Botble\RequestLog\Models\RequestLog::class) && Schema::hasTable('request_logs')) {
            \Botble\RequestLog\Models\RequestLog::query()->truncate();
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_request_logs_success'),
        ]);
    }

    // ── 10. Location (Địa giới hành chính) API ──
    public function getCountries(Request $request): JsonResponse
    {
        if (class_exists(\Botble\Location\Models\Country::class) && Schema::hasTable('countries')) {
            $query = \Botble\Location\Models\Country::query();
            if ($search = $request->input('search')) {
                $query->where('name', 'LIKE', "%{$search}%");
            }
            if ($status = $request->input('status')) {
                $query->where('status', $status);
            }
            $countries = $query->orderBy('order')->orderBy('name')->get();
            return response()->json(['status' => 'success', 'data' => $countries]);
        }
        return response()->json(['status' => 'success', 'data' => []]);
    }

    public function getStates(Request $request): JsonResponse
    {
        if (class_exists(\Botble\Location\Models\State::class) && Schema::hasTable('states')) {
            $query = \Botble\Location\Models\State::query();
            if ($countryId = $request->input('country_id')) {
                $query->where('country_id', $countryId);
            }
            if ($search = $request->input('search')) {
                $query->where('name', 'LIKE', "%{$search}%");
            }
            if ($status = $request->input('status')) {
                $query->where('status', $status);
            }
            $perPage = min((int) $request->input('per_page', 100), 500);
            $states = $query->orderBy('order')->orderBy('name')->paginate($perPage);
            return response()->json([
                'status' => 'success',
                'data' => $states->items(),
                'pagination' => [
                    'total' => $states->total(),
                    'per_page' => $states->perPage(),
                    'current_page' => $states->currentPage(),
                    'last_page' => $states->lastPage(),
                ],
            ]);
        }
        return response()->json(['status' => 'success', 'data' => []]);
    }

    public function getState(int|string $id): JsonResponse
    {
        if (class_exists(\Botble\Location\Models\State::class) && Schema::hasTable('states')) {
            $state = \Botble\Location\Models\State::query()->with(['country', 'cities'])->find($id);
            if (! $state) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.state_not_found')], 404);
            }
            return response()->json(['status' => 'success', 'data' => $state]);
        }
        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_location_not_ready')], 404);
    }

    public function getCities(Request $request): JsonResponse
    {
        if (class_exists(\Botble\Location\Models\City::class) && Schema::hasTable('cities')) {
            $query = \Botble\Location\Models\City::query();
            if ($stateId = $request->input('state_id')) {
                $query->where('state_id', $stateId);
            }
            if ($countryId = $request->input('country_id')) {
                $query->where('country_id', $countryId);
            }
            if ($search = $request->input('search')) {
                $query->where('name', 'LIKE', "%{$search}%");
            }
            if ($status = $request->input('status')) {
                $query->where('status', $status);
            }
            $perPage = min((int) $request->input('per_page', 100), 500);
            $cities = $query->orderBy('order')->orderBy('name')->paginate($perPage);
            return response()->json([
                'status' => 'success',
                'data' => $cities->items(),
                'pagination' => [
                    'total' => $cities->total(),
                    'per_page' => $cities->perPage(),
                    'current_page' => $cities->currentPage(),
                    'last_page' => $cities->lastPage(),
                ],
            ]);
        }
        return response()->json(['status' => 'success', 'data' => []]);
    }

    public function getCity(int|string $id): JsonResponse
    {
        if (class_exists(\Botble\Location\Models\City::class) && Schema::hasTable('cities')) {
            $city = \Botble\Location\Models\City::query()->with(['state', 'country'])->find($id);
            if (! $city) {
                return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.city_not_found')], 404);
            }
            return response()->json(['status' => 'success', 'data' => $city]);
        }
        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_location_not_ready')], 404);
    }

    public function getLocationTree(Request $request): JsonResponse
    {
        if (! class_exists(\Botble\Location\Models\Country::class) || ! Schema::hasTable('countries')) {
            return response()->json(['status' => 'success', 'data' => []]);
        }

        $countryId = $request->input('country_id');
        $query = \Botble\Location\Models\Country::query();
        if ($countryId) {
            $query->where('id', $countryId);
        }

        $tree = $query->with(['states' => function ($sq) {
            $sq->orderBy('name')->with(['cities' => function ($cq) {
                $cq->orderBy('name');
            }]);
        }])->get();

        return response()->json(['status' => 'success', 'data' => $tree]);
    }

    // ── 11. Customer Public Forms Interaction API (Contact, Newsletter, Comments) ──
    public function submitContact(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'name' => 'required|string|max:120',
            'email' => 'required|string|email|max:120',
            'content' => 'required|string',
            'phone' => 'nullable|string|max:30',
            'subject' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.invalid_data'),
                'errors' => $validator->errors(),
            ], 422);
        }

        if (class_exists(\Botble\Contact\Models\Contact::class) && Schema::hasTable('contacts')) {
            $contact = new \Botble\Contact\Models\Contact();
            $contact->name = $request->input('name');
            $contact->email = $request->input('email');
            $contact->phone = $request->input('phone');
            $contact->subject = $request->input('subject', trans('plugins/mer::mer.contact_default_subject'));
            $contact->content = $request->input('content');
            $contact->address = $request->input('address');
            $contact->status = 'unread';
            $contact->save();

            if (class_exists(\Botble\Contact\Events\SentContactEvent::class)) {
                try {
                    event(new \Botble\Contact\Events\SentContactEvent($contact));
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::warning('[MER API] SentContactEvent dispatch error: ' . $e->getMessage());
                }
            }

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.contact_sent_success'),
                'data' => $contact,
            ], 201);
        }

        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_contact_not_ready')], 500);
    }

    public function subscribeNewsletter(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'email' => 'required|string|email|max:120',
            'name' => 'nullable|string|max:120',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.invalid_email'),
                'errors' => $validator->errors(),
            ], 422);
        }

        if (class_exists(\Botble\Newsletter\Models\Newsletter::class) && Schema::hasTable('newsletters')) {
            $email = strtolower(trim($request->input('email')));
            $newsletter = \Botble\Newsletter\Models\Newsletter::query()->firstOrNew(['email' => $email]);
            $newsletter->name = $request->input('name', $newsletter->name ?: trans('plugins/mer::mer.default_customer_name'));
            $newsletter->status = 'subscribed';
            $newsletter->save();

            if (class_exists(\Botble\Newsletter\Events\SubscribeNewsletterEvent::class)) {
                try {
                    event(new \Botble\Newsletter\Events\SubscribeNewsletterEvent($newsletter));
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::warning('[MER API] SubscribeNewsletterEvent dispatch error: ' . $e->getMessage());
                }
            }

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.newsletter_subscribed_success'),
                'data' => $newsletter,
            ], 201);
        }

        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_newsletter_not_ready')], 500);
    }

    public function submitComment(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'content' => 'required|string',
            'reference_id' => 'required|integer',
            'reference_type' => 'nullable|string',
            'name' => 'nullable|string|max:120',
            'email' => 'nullable|string|email|max:120',
            'reply_to' => 'nullable|integer',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.invalid_comment_data'),
                'errors' => $validator->errors(),
            ], 422);
        }

        if (class_exists(\FriendsOfBotble\Comment\Models\Comment::class) && Schema::hasTable('fob_comments')) {
            $comment = new \FriendsOfBotble\Comment\Models\Comment();
            $comment->content = $request->input('content');
            $comment->reference_id = $request->input('reference_id');
            $comment->reference_type = $request->input('reference_type', \Botble\Blog\Models\Post::class);
            $comment->name = $request->input('name', trans('plugins/mer::mer.default_customer_name'));
            $comment->email = $request->input('email', '');
            $comment->reply_to = $request->input('reply_to');
            $comment->ip_address = $request->ip();
            $comment->user_agent = $request->userAgent();
            $comment->status = 'pending';
            $comment->save();

            return response()->json([
                'status' => 'success',
                'message' => trans('plugins/mer::mer.comment_submitted_pending'),
                'data' => $comment,
            ], 201);
        }

        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_comment_not_ready')], 500);
    }

    // ── 12. FAQ CRUD Management API ──
    public function getFaqs(Request $request): JsonResponse
    {
        if (! class_exists(\Botble\Faq\Models\Faq::class) || ! Schema::hasTable('faqs')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_faq_not_activated')], 404);
        }

        $query = \Botble\Faq\Models\Faq::query()->with(['category']);
        if ($categoryId = $request->input('category_id')) {
            $query->where('category_id', $categoryId);
        }
        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $faqs = $query->orderBy('category_id')->get();
        return response()->json(['status' => 'success', 'total' => $faqs->count(), 'data' => $faqs]);
    }

    public function getFaq(int|string $id): JsonResponse
    {
        if (! class_exists(\Botble\Faq\Models\Faq::class) || ! Schema::hasTable('faqs')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_faq_not_activated')], 404);
        }

        $faq = \Botble\Faq\Models\Faq::query()->with(['category'])->find($id);
        if (! $faq) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.faq_not_found')], 404);
        }

        return response()->json(['status' => 'success', 'data' => $faq]);
    }

    public function createFaq(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'question' => 'required|string|max:400',
            'answer' => 'required|string',
            'category_id' => 'nullable|integer',
            'status' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_data'), 'errors' => $validator->errors()], 422);
        }

        if (class_exists(\Botble\Faq\Models\Faq::class) && Schema::hasTable('faqs')) {
            $faq = new \Botble\Faq\Models\Faq();
            $faq->question = $request->input('question');
            $faq->answer = $request->input('answer');
            $faq->category_id = $request->input('category_id');
            $faq->status = $request->input('status', 'published');
            $faq->save();

            return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.faq_created_success'), 'data' => $faq], 201);
        }
        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_faq_not_ready')], 500);
    }

    public function updateFaq(int|string $id, Request $request): JsonResponse
    {
        if (! class_exists(\Botble\Faq\Models\Faq::class) || ! Schema::hasTable('faqs')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_faq_not_ready')], 500);
        }
        $faq = \Botble\Faq\Models\Faq::query()->find($id);
        if (! $faq) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.faq_not_found')], 404);
        }
        if ($request->has('question')) $faq->question = $request->input('question');
        if ($request->has('answer')) $faq->answer = $request->input('answer');
        if ($request->has('category_id')) $faq->category_id = $request->input('category_id');
        if ($request->has('status')) $faq->status = $request->input('status');
        $faq->save();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.faq_updated_success'), 'data' => $faq]);
    }

    public function deleteFaq(int|string $id): JsonResponse
    {
        if (! class_exists(\Botble\Faq\Models\Faq::class) || ! Schema::hasTable('faqs')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_faq_not_ready')], 500);
        }
        $faq = \Botble\Faq\Models\Faq::query()->find($id);
        if (! $faq) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.faq_not_found')], 404);
        }
        $faq->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.faq_deleted_success')]);
    }

    public function getFaqCategories(): JsonResponse
    {
        if (class_exists(\Botble\Faq\Models\FaqCategory::class) && Schema::hasTable('faq_categories')) {
            $categories = \Botble\Faq\Models\FaqCategory::query()->where('status', 'published')->orderBy('order')->get();
            return response()->json(['status' => 'success', 'data' => $categories]);
        }
        return response()->json(['status' => 'success', 'data' => []]);
    }

    // ── 13. Slider & Slider Items CRUD Management API ──
    public function getSliders(): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSlider::class) || ! Schema::hasTable('simple_sliders')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_slider_not_activated')], 404);
        }

        $sliders = \Botble\SimpleSlider\Models\SimpleSlider::query()->with(['sliderItems'])->get();
        return response()->json(['status' => 'success', 'data' => $sliders]);
    }

    public function getSlider(int|string $id): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSlider::class) || ! Schema::hasTable('simple_sliders')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_slider_not_activated')], 404);
        }

        $slider = \Botble\SimpleSlider\Models\SimpleSlider::query()
            ->where('id', $id)
            ->orWhere('key', $id)
            ->with(['sliderItems'])
            ->first();

        if (! $slider) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $slider]);
    }

    public function createSlider(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'name' => 'required|string|max:120',
            'key' => 'required|string|max:120',
            'description' => 'nullable|string',
            'status' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_data'), 'errors' => $validator->errors()], 422);
        }

        if (class_exists(\Botble\SimpleSlider\Models\SimpleSlider::class) && Schema::hasTable('simple_sliders')) {
            $slider = new \Botble\SimpleSlider\Models\SimpleSlider();
            $slider->name = $request->input('name');
            $slider->key = Str::slug($request->input('key'));
            $slider->description = $request->input('description');
            $slider->status = $request->input('status', 'published');
            $slider->save();

            return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.slider_created_success'), 'data' => $slider], 201);
        }
        return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_slider_not_ready')], 500);
    }

    public function updateSlider(int|string $id, Request $request): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSlider::class) || ! Schema::hasTable('simple_sliders')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_slider_not_ready')], 500);
        }
        $slider = \Botble\SimpleSlider\Models\SimpleSlider::query()->find($id);
        if (! $slider) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_not_found', ['id' => $id])], 404);
        }
        if ($request->has('name')) $slider->name = $request->input('name');
        if ($request->has('key')) $slider->key = Str::slug($request->input('key'));
        if ($request->has('description')) $slider->description = $request->input('description');
        if ($request->has('status')) $slider->status = $request->input('status');
        $slider->save();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.slider_updated_success'), 'data' => $slider]);
    }

    public function deleteSlider(int|string $id): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSlider::class) || ! Schema::hasTable('simple_sliders')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_slider_not_ready')], 500);
        }
        $slider = \Botble\SimpleSlider\Models\SimpleSlider::query()->find($id);
        if (! $slider) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_not_found', ['id' => $id])], 404);
        }
        $slider->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.slider_deleted_success')]);
    }

    public function createSliderItem(int|string $id, Request $request): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSliderItem::class) || ! Schema::hasTable('simple_slider_items')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_module_not_ready')], 500);
        }

        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'title' => 'nullable|string|max:255',
            'image' => 'required|string',
            'link' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'order' => 'nullable|integer',
            'status' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_data'), 'errors' => $validator->errors()], 422);
        }

        $item = new \Botble\SimpleSlider\Models\SimpleSliderItem();
        $item->simple_slider_id = (int) $id;
        $item->title = $request->input('title', '');
        $item->image = $request->input('image');
        $item->link = $request->input('link', '');
        $item->description = $request->input('description', '');
        $item->order = (int) $request->input('order', 0);
        $item->status = $request->input('status', 'published');
        $item->save();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.slider_item_added_success'), 'data' => $item], 201);
    }

    public function updateSliderItem(int|string $itemId, Request $request): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSliderItem::class) || ! Schema::hasTable('simple_slider_items')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_slider_not_ready')], 500);
        }

        $item = \Botble\SimpleSlider\Models\SimpleSliderItem::query()->find($itemId);
        if (! $item) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_item_not_found')], 404);
        }

        if ($request->has('title')) $item->title = $request->input('title');
        if ($request->has('image')) $item->image = $request->input('image');
        if ($request->has('link')) $item->link = $request->input('link');
        if ($request->has('description')) $item->description = $request->input('description');
        if ($request->has('order')) $item->order = (int) $request->input('order');
        if ($request->has('status')) $item->status = $request->input('status');
        $item->save();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.slider_item_updated_success'), 'data' => $item]);
    }

    public function deleteSliderItem(int|string $itemId): JsonResponse
    {
        if (! class_exists(\Botble\SimpleSlider\Models\SimpleSliderItem::class) || ! Schema::hasTable('simple_slider_items')) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.module_slider_not_ready')], 500);
        }

        $item = \Botble\SimpleSlider\Models\SimpleSliderItem::query()->find($itemId);
        if (! $item) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_item_not_found')], 404);
        }
        $item->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.slider_item_deleted_success')]);
    }

    // ── 14. Translations Dictionary API ──
    private function dictionary(Request $request): \Botble\Mer\Services\TranslationDictionary
    {
        $scope = $request->validate(['scope' => 'sometimes|in:site,mer,frontend'])['scope'] ?? 'mer';
        $directory = match ($scope) {
            'mer' => __DIR__ . '/../../../../resources/lang',
            'frontend' => storage_path('app/mer/translations/frontend'),
            default => lang_path(),
        };

        return new \Botble\Mer\Services\TranslationDictionary($directory, 'vi', $scope === 'frontend' ? base_path('../mer/locales') : null);
    }

    public function getLocales(Request $request): JsonResponse
    {
        return response()->json(['status' => 'success', 'data' => $this->dictionary($request)->locales()]);
    }

    public function getTranslations(string $locale, Request $request): JsonResponse
    {
        try {
            $translations = $this->dictionary($request)->read($locale);
        } catch (\InvalidArgumentException $exception) {
            return response()->json(['status' => 'error', 'message' => $exception->getMessage()], 422);
        }

        return response()->json([
            'status' => 'success',
            'locale' => $locale,
            'count' => count($translations),
            'data' => $translations,
        ]);
    }

    public function updateTranslations(string $locale, Request $request): JsonResponse
    {
        $request->validate(['translations' => 'required|array|min:1']);
        try {
            $merged = $this->dictionary($request)->update($locale, $request->input('translations'));
        } catch (\InvalidArgumentException $exception) {
            return response()->json(['status' => 'error', 'message' => $exception->getMessage()], 422);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.dictionary_updated_success', ['locale' => $locale]),
            'count' => count($merged),
        ]);
    }

    // ── 15. Payment Gateways & Webhooks API ──
    public function getPaymentGateways(): JsonResponse
    {
        $gateways = [
            'cod' => [
                'name' => 'Thanh toán khi nhận hàng (COD)',
                'enabled' => (bool) get_payment_setting('status', 'cod', 1),
                'description' => get_payment_setting('description', 'cod', 'Khách hàng thanh toán tiền mặt khi nhận hàng'),
            ],
            'bank_transfer' => [
                'name' => 'Chuyển khoản Ngân hàng (VietQR)',
                'enabled' => (bool) get_payment_setting('status', 'bank_transfer', 1),
                'description' => get_payment_setting('description', 'bank_transfer', 'Chuyển khoản qua số tài khoản hoặc quét mã QR'),
            ],
            'paypal' => [
                'name' => 'Cổng thanh toán quốc tế PayPal',
                'enabled' => (bool) get_payment_setting('status', 'paypal', 0),
                'mode' => get_payment_setting('mode', 'paypal', 'sandbox'),
                'client_id' => get_payment_setting('client_id', 'paypal') ? 'configured' : null,
                'webhook_url' => url('api/v2/payments/webhooks/paypal'),
            ],
            'stripe' => [
                'name' => 'Cổng thanh toán thẻ Stripe (Visa / Mastercard)',
                'enabled' => (bool) get_payment_setting('status', 'stripe', 0),
                'payment_type' => get_payment_setting('payment_type', 'stripe', 'stripe_api_charge'),
                'client_id' => get_payment_setting('client_id', 'stripe') ? 'configured' : null,
                'webhook_url' => url('api/v2/payments/webhooks/stripe'),
            ],
        ];

        return response()->json(['status' => 'success', 'data' => $gateways]);
    }

    public function savePaypalSettings(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'client_id' => 'required|string',
            'client_secret' => 'required|string',
            'mode' => 'nullable|string|in:sandbox,live',
            'status' => 'nullable|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_data'), 'errors' => $validator->errors()], 422);
        }

        setting()->set([
            'payment_paypal_client_id' => $request->input('client_id'),
            'payment_paypal_client_secret' => $request->input('client_secret'),
            'payment_paypal_mode' => $request->input('mode', 'sandbox'),
            'payment_paypal_status' => (int) $request->input('status', 1),
        ])->save();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.paypal_configured_success')]);
    }

    public function saveStripeSettings(Request $request): JsonResponse
    {
        $validator = \Illuminate\Support\Facades\Validator::make($request->all(), [
            'client_id' => 'required|string',
            'secret' => 'required|string',
            'payment_type' => 'nullable|string|in:stripe_api_charge,stripe_checkout',
            'status' => 'nullable|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_data'), 'errors' => $validator->errors()], 422);
        }

        setting()->set([
            'payment_stripe_client_id' => $request->input('client_id'),
            'payment_stripe_secret' => $request->input('secret'),
            'payment_stripe_payment_type' => $request->input('payment_type', 'stripe_api_charge'),
            'payment_stripe_status' => (int) $request->input('status', 1),
        ])->save();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.stripe_configured_success')]);
    }

    public function paypalWebhook(Request $request): JsonResponse
    {
        \Illuminate\Support\Facades\Log::info('[PayPal Webhook]', $request->all());
        $eventType = $request->input('event_type');
        $resource = $request->input('resource', []);

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.webhook_received'), 'event' => $eventType]);
    }

    public function stripeWebhook(Request $request): JsonResponse
    {
        \Illuminate\Support\Facades\Log::info('[Stripe Webhook]', $request->all());
        $eventType = $request->input('type');
        $data = $request->input('data.object', []);

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.webhook_received'), 'event' => $eventType]);
    }

    // ── 9. Pages & Content API ──
    public function getPages(Request $request): JsonResponse
    {
        if (! class_exists(\Botble\Page\Models\Page::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.pages_package_not_activated')], 404);
        }

        $query = \Botble\Page\Models\Page::query();

        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $pages = $query->orderByDesc('id')->paginate($perPage);

        $pages->getCollection()->transform(function ($page) {
            $page->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($page);
            $page->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($page);
            return $page;
        });

        return response()->json([
            'status' => 'success',
            'data' => $pages->items(),
            'pagination' => [
                'total' => $pages->total(),
                'per_page' => $pages->perPage(),
                'current_page' => $pages->currentPage(),
                'last_page' => $pages->lastPage(),
            ],
        ]);
    }

    public function getPage(string|int $idOrSlug): JsonResponse
    {
        if (! class_exists(\Botble\Page\Models\Page::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.pages_package_not_activated')], 404);
        }

        $page = null;
        if (is_numeric($idOrSlug)) {
            $page = \Botble\Page\Models\Page::find((int) $idOrSlug);
        }

        if (! $page && class_exists(\Botble\Slug\Models\Slug::class)) {
            $slugItem = \Botble\Slug\Models\Slug::query()
                ->where('key', $idOrSlug)
                ->where('reference_type', \Botble\Page\Models\Page::class)
                ->first();
            if ($slugItem) {
                $page = \Botble\Page\Models\Page::find($slugItem->reference_id);
            }
        }

        if (! $page) {
            $page = \Botble\Page\Models\Page::where('name', $idOrSlug)->first();
        }

        if (! $page) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.page_not_found')], 404);
        }

        $page->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($page);
        $page->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($page);

        return response()->json([
            'status' => 'success',
            'data' => $page,
        ]);
    }

    // ── 10. Menus API ──
    public function getMenus(): JsonResponse
    {
        if (! class_exists(\Botble\Menu\Models\Menu::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.menu_package_not_activated')], 404);
        }

        $menus = \Botble\Menu\Models\Menu::query()->with(['menuNodes' => function ($q) {
            $q->orderBy('order');
        }])->get();

        return response()->json([
            'status' => 'success',
            'data' => $menus,
        ]);
    }

    public function getMenu(string $slug): JsonResponse
    {
        if (! class_exists(\Botble\Menu\Models\Menu::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.menu_package_not_activated')], 404);
        }

        $menu = \Botble\Menu\Models\Menu::query()
            ->where('slug', $slug)
            ->orWhere('name', $slug)
            ->with(['menuNodes' => function ($q) {
                $q->orderBy('order');
            }])
            ->first();

        if (! $menu) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.menu_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $menu,
        ]);
    }
}

