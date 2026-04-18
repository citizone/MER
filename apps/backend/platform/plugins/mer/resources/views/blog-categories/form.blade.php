<x-core::form.text-input
    name="name"
    label="Name"
    :value="old('name', $category->name)"
    placeholder="Category name"
    required
/>

<x-core::form.text-input
    name="slug"
    label="Slug"
    :value="old('slug', $category->slug)"
    placeholder="category-slug (optional)"
    helperText="If empty, slug will be generated from name."
/>

<x-core::form.select
    name="parent_id"
    label="Parent Category"
    :value="old('parent_id', $category->parent_id)"
    :options="$parentOptions"
/>

<x-core::form.textarea
    name="description"
    label="Description"
    rows="4"
    :value="old('description', $category->description)"
/>
