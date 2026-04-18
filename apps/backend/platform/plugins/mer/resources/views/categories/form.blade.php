<x-core::form.text-input
    name="name"
    label="Name"
    :value="old('name', $category->name ?? '')"
    placeholder="Category name"
    required
    id="category-name"
/>

<div class="mb-3">
    <x-core::form.label for="category-slug" label="Slug" />
    <div class="input-group">
        <input
            type="text"
            name="slug"
            id="category-slug"
            class="form-control"
            value="{{ old('slug', $category->slug ?? '') }}"
            placeholder="auto-generated from name"
        >
        <button type="button" class="btn btn-outline-secondary" id="btn-reset-slug">
            <i class="ti ti-refresh"></i> Auto
        </button>
    </div>
    <small class="text-muted">Để trống hoặc nhấn Auto để tự tạo từ tên.</small>
</div>

<x-core::form.textarea
    name="content"
    label="Content"
    rows="4"
    :value="old('content', $category->content ?? '')"
    placeholder="Category description..."
/>

<x-core::form.textarea
    name="note"
    label="Note"
    rows="2"
    :value="old('note', $category->note ?? '')"
    placeholder="Internal note..."
/>

@push('footer')
<script>
(function () {
    function toSlug(str) {
        return str.toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd').replace(/Đ/g, 'd')
            .replace(/[^a-z0-9\s-]/g, '')
            .trim().replace(/\s+/g, '-').replace(/-+/g, '-');
    }

    const nameEl = document.getElementById('category-name');
    const slugEl = document.getElementById('category-slug');
    const btnAuto = document.getElementById('btn-reset-slug');

    nameEl.addEventListener('input', function () {
        slugEl.value = toSlug(this.value);
    });

    btnAuto.addEventListener('click', function () {
        slugEl.value = toSlug(nameEl.value);
    });
})();
</script>
@endpush
