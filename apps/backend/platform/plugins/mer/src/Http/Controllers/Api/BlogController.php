<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Http\Resources\BlogPostResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Blogs
     * 
     * APIs for managing blog posts
 */
class BlogController extends BaseApiController
{
    /**
     * List blog posts
     * 
     * @queryParam per_page integer Number of items per page. Example: 15
     * @queryParam category_id integer Filter by category ID. Example: 1
     */
    public function index(Request $request): JsonResponse
    {
        $posts = MerBlogPost::query()
            ->with(['category', 'tags'])
            ->where('status', 'published')
            ->when($request->category_id, fn($q) => $q->where('category_id', $request->category_id))
            ->latest()
            ->paginate($request->per_page ?? 15);

        return $this->apiPaginatedResponse(
            $posts,
            BlogPostResource::collection($posts->getCollection())->resolve($request),
            'Blog posts retrieved successfully'
        );
    }

    /**
     * Get blog post details
     * 
     * @urlParam id integer required Blog post ID. Example: 1
     */
    public function show($id): JsonResponse
    {
        $post = MerBlogPost::with(['category', 'tags'])->find($id);

        if (! $post) {
            return $this->apiNotFoundResponse('Blog post not found');
        }

        return $this->apiSuccessResponse(
            (new BlogPostResource($post))->resolve(request()),
            'Blog post retrieved successfully'
        );
    }

    /**
     * Create blog post
     * 
     * @authenticated
     * @bodyParam title string required Post title. Example: How to use API
     * @bodyParam content string required Post content. Example: This is the content...
     * @bodyParam excerpt string Post excerpt. Example: Short description
     * @bodyParam category_id integer Category ID. Example: 1
     * @bodyParam status string Post status. Example: published
     */
    public function store(Request $request): JsonResponse
    {
        $post = MerBlogPost::create($request->all());

        return $this->apiSuccessResponse(
            (new BlogPostResource($post))->resolve($request),
            'Blog post created successfully',
            201
        );
    }

    /**
     * Update blog post
     * 
     * @authenticated
     * @urlParam id integer required Blog post ID. Example: 1
     * @bodyParam title string Post title. Example: How to use API
     * @bodyParam content string Post content. Example: This is the content...
     * @bodyParam status string Post status. Example: published
     */
    public function update(Request $request, $id): JsonResponse
    {
        $post = MerBlogPost::find($id);

        if (! $post) {
            return $this->apiNotFoundResponse('Blog post not found');
        }

        $post->update($request->all());

        return $this->apiSuccessResponse(
            (new BlogPostResource($post->fresh()))->resolve($request),
            'Blog post updated successfully'
        );
    }

    /**
     * Delete blog post
     * 
     * @authenticated
     * @urlParam id integer required Blog post ID. Example: 1
     */
    public function destroy($id): JsonResponse
    {
        $post = MerBlogPost::find($id);

        if (! $post) {
            return $this->apiNotFoundResponse('Blog post not found');
        }

        $post->delete();

        return $this->apiSuccessResponse(null, 'Blog post deleted successfully');
    }
}
