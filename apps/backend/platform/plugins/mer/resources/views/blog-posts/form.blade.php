@php
    $selectedCategoryIds = collect(old('category_ids', $selectedCategoryIds ?? []))->map(fn ($id) => (int) $id)->all();
    $selectedTagIds = collect(old('tag_ids', $selectedTagIds ?? []))->map(fn ($id) => (int) $id)->all();

    $statusValue = old('status', $post->status ? (string) $post->status : 'published');

    $publishedValue = old(
        'published_at',
        $post->published_at ? $post->published_at->format('Y-m-d\TH:i') : ''
    );
@endphp

<div class="row g-3">
    <div class="col-lg-8">
        <x-core::form.text-input
            name="title"
            label="Title"
            :value="old('title', $post->title)"
            placeholder="Blog title"
            required
        />

        <x-core::form.text-input
            name="slug"
            label="Slug"
            :value="old('slug', $post->slug)"
            placeholder="auto-from-title-if-empty"
            helperText="Nếu để trống sẽ tự sinh từ title."
        />

        <x-core::form.textarea
            name="excerpt"
            label="Excerpt"
            rows="4"
            :value="old('excerpt', $post->excerpt)"
        />

        <x-core::form.textarea
            name="content"
            label="Content (HTML)"
            rows="16"
            style="min-height: 360px;"
            :value="old('content', $post->content)"
        />
    </div>

    <div class="col-lg-4">
        <x-core::form.select
            name="category_alias"
            label="Frontend Category Alias"
            :value="old('category_alias', $selectedCategoryAlias ?? 'event')"
            :options="[
                'event' => 'event',
                'health' => 'health',
            ]"
        />

        <x-core::form.text-input
            name="author_name"
            label="Author"
            :value="old('author_name', $post->author_name)"
            placeholder="MER Team"
        />

        <x-core::form.select
            name="status"
            label="Status"
            :value="$statusValue"
            :options="[
                'published' => 'Published',
                'draft' => 'Draft',
                'pending' => 'Pending',
            ]"
        />

        <x-core::form.text-input
            name="thumbnail"
            label="Thumbnail URL / Path"
            :value="old('thumbnail', $post->thumbnail)"
            placeholder="https://cdn.example.com/blogs/event-1.jpg"
        />

        <x-core::form.text-input
            name="published_at"
            type="datetime-local"
            label="Published At"
            :value="$publishedValue"
        />

        <div class="mb-3">
            <input type="hidden" name="featured" value="0">
            <label class="form-check">
                <input type="checkbox" class="form-check-input" name="featured" value="1" @checked((bool) old('featured', $post->is_featured))>
                <span class="form-check-label">Featured Post</span>
            </label>
        </div>

        <label class="form-label" for="category_ids">Categories (linked)</label>
        <select
            id="category_ids"
            name="category_ids[]"
            class="form-select mb-1"
            multiple
            size="8"
        >
            @foreach ($categories as $category)
                <option value="{{ $category->id }}" @selected(in_array((int) $category->id, $selectedCategoryIds, true))>
                    {{ $category->name }} ({{ $category->slug }})
                </option>
            @endforeach
        </select>
        <small class="text-muted d-block mb-3">Giữ Ctrl/Cmd để chọn nhiều category.</small>

        <label class="form-label" for="tag_ids">Tags (linked)</label>
        <select
            id="tag_ids"
            name="tag_ids[]"
            class="form-select mb-1"
            multiple
            size="8"
        >
            @foreach ($tags as $tag)
                <option value="{{ $tag->id }}" @selected(in_array((int) $tag->id, $selectedTagIds, true))>
                    {{ $tag->name }} ({{ $tag->slug }})
                </option>
            @endforeach
        </select>
        <small class="text-muted d-block mb-3">Giữ Ctrl/Cmd để chọn nhiều tag.</small>

        <x-core::form.textarea
            name="new_tags"
            label="Add New Tags (comma or newline separated)"
            rows="3"
            :value="old('new_tags', $newTags ?? '')"
            placeholder="thao-duoc, hoi-thao, suc-khoe"
        />
    </div>
</div>
