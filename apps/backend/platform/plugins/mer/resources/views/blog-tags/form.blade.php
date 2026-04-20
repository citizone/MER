<x-core::form.text-input
    name="name"
    label="Name"
    :value="old('name', $tag->name)"
    placeholder="Tag name"
    required
    id="tag-name"
/>

<x-core::form.text-input
    name="slug"
    label="Slug"
    :value="old('slug', $tag->slug)"
    placeholder="tag-slug (optional)"
    helperText="If empty, slug will be generated from name."
    id="tag-slug"
/>

<x-core::form.select
    name="parent_id"
    label="Parent Tag"
    :value="old('parent_id', $tag->parent_id)"
    :options="$parentOptions"
/>

<x-core::form.textarea
    name="description"
    label="Description"
    rows="4"
    :value="old('description', $tag->description)"
/>

<script>
(function() {
    const nameInput = document.getElementById('tag-name');
    const slugInput = document.getElementById('tag-slug');
    let manualEdit = false;

    if (!nameInput || !slugInput) return;

    slugInput.addEventListener('input', () => {
        manualEdit = slugInput.value.trim() !== '';
    });

    nameInput.addEventListener('input', () => {
        if (!manualEdit) {
            slugInput.value = nameInput.value
                .toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .replace(/đ/g, 'd').replace(/Đ/g, 'd')
                .replace(/[^a-z0-9\s-]/g, '')
                .trim()
                .replace(/\s+/g, '-')
                .replace(/-+/g, '-');
        }
    });
})();
</script>
