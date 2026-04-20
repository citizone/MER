<?php

namespace Botble\Mer\Http\Controllers\Api;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Http\Resources\BlogPostResource;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Blogs
     * 
     * APIs for managing blog posts
 */
class BlogController extends BaseController
{
    /**
     * List blog posts
     * 
     * @queryParam per_page integer Number of items per page. Example: 15
     * @queryParam category_id integer Filter by category ID. Example: 1
     */
    public function index(Request $request)
    {
        $posts = MerBlogPost::query()
            ->with(['category', 'tags'])
            ->where('status', 'published')
            ->when($request->category_id, fn($q) => $q->where('category_id', $request->category_id))
            ->latest()
            ->paginate($request->per_page ?? 15);

        return BlogPostResource::collection($posts);
    }

    /**
     * Get blog post details
     * 
     * @urlParam id integer required Blog post ID. Example: 1
     */
    public function show($id)
    {
        $post = MerBlogPost::with(['category', 'tags'])->findOrFail($id);
        
        return new BlogPostResource($post);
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
    public function store(Request $request)
    {
        $post = MerBlogPost::create($request->all());
        return new BlogPostResource($post);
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
    public function update(Request $request, $id)
    {
        $post = MerBlogPost::findOrFail($id);
        $post->update($request->all());
        return new BlogPostResource($post);
    }

    /**
     * Delete blog post
     * 
     * @authenticated
     * @urlParam id integer required Blog post ID. Example: 1
     */
    public function destroy($id)
    {
        MerBlogPost::destroy($id);
        return response()->json(['message' => 'Deleted successfully']);
    }
}
