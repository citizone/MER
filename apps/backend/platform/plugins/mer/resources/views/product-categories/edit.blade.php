@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @php
        $galleryImages = old('images', is_array($product->images ?? null) ? $product->images : []);
        if (! is_array($galleryImages)) {
            $galleryImages = [];
        }
    @endphp

    <x-core::form :url="route('mer.products.update', $product->id)" method="put" enctype="multipart/form-data">
        <div class="row">
            <div class="col-md-9">
                <x-core::card>
                    <x-core::card.header>
                        <h4 class="card-title mb-0">Edit Product: {{ $product->name }}</h4>
                    </x-core::card.header>

                    <x-core::card.body>
                        <ul class="nav nav-tabs mb-4" role="tablist">
                            <li class="nav-item" role="presentation">
                                <button class="nav-link active" data-bs-toggle="tab" data-bs-target="#product-general-tab" type="button" role="tab">
                                    <i class="ti ti-layout-grid me-1"></i>General
                                </button>
                            </li>
                            <li class="nav-item" role="presentation">
                                <button class="nav-link" data-bs-toggle="tab" data-bs-target="#product-pricing-tab" type="button" role="tab">
                                    <i class="ti ti-currency-dollar me-1"></i>Pricing & Stock
                                </button>
                            </li>
                            <li class="nav-item" role="presentation">
                                <button class="nav-link" data-bs-toggle="tab" data-bs-target="#product-content-tab" type="button" role="tab">
                                    <i class="ti ti-file-description me-1"></i>Content
                                </button>
                            </li>
                            <li class="nav-item" role="presentation">
                                <button class="nav-link" data-bs-toggle="tab" data-bs-target="#product-media-tab" type="button" role="tab">
                                    <i class="ti ti-photo me-1"></i>Media
                                </button>
                            </li>
                        </ul>

                        <div class="tab-content">
                            <div class="tab-pane fade show active" id="product-general-tab" role="tabpanel">
                                <div class="mb-3">
                                    <x-core::form.label for="name" label="Name" required />
                                    <x-core::form.text-input name="name" id="product-name" :value="old('name', $product->name)" required />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="slug" label="Slug" />
                                    <x-core::form.text-input name="slug" id="product-slug" :value="old('slug', $product->slug)" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="sku" label="SKU" />
                                    <x-core::form.text-input name="sku" id="product-sku" :value="old('sku', $product->sku)" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="category_id" label="Product Category" />
                                    <x-core::form.select name="category_id" :options="$categoryOptions" :value="old('category_id', $product->category_id)" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="order" label="Order" />
                                    <x-core::form.text-input type="number" name="order" :value="old('order', $product->order)" min="0" />
                                </div>
                            </div>

                            <div class="tab-pane fade" id="product-pricing-tab" role="tabpanel">
                                <div class="row g-3">
                                    <div class="col-md-4">
                                        <x-core::form.label for="price" label="Price" required />
                                        <x-core::form.text-input type="number" name="price" :value="old('price', $product->price)" min="0" step="0.01" required />
                                    </div>
                                    <div class="col-md-4">
                                        <x-core::form.label for="sale_price" label="Sale Price" />
                                        <x-core::form.text-input type="number" name="sale_price" :value="old('sale_price', $product->sale_price)" min="0" step="0.01" />
                                    </div>
                                    <div class="col-md-4">
                                        <x-core::form.label for="quantity" label="Quantity" />
                                        <x-core::form.text-input type="number" name="quantity" :value="old('quantity', $product->quantity)" min="0" step="1" />
                                    </div>
                                </div>
                            </div>

                            <div class="tab-pane fade" id="product-content-tab" role="tabpanel">
                                <div class="mb-3">
                                    <x-core::form.label for="description" label="Description" />
                                    <x-core::form.textarea name="description" rows="4" :value="old('description', $product->description)" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="content" label="Content" />
                                    <x-core::form.textarea name="content" rows="8" :value="old('content', $product->content)" />
                                </div>
                            </div>

                            <div class="tab-pane fade" id="product-media-tab" role="tabpanel">
                                <div class="d-flex flex-wrap gap-2 mb-3">
                                    <x-core::button tag="a" href="{{ route('mer.media.index') }}" color="secondary" icon="ti ti-photo">
                                        Open MER Media Library
                                    </x-core::button>
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="main_image_file" label="Main Image Upload" />
                                    <input type="hidden" name="image" value="{{ old('image', $product->image) }}">
                                    <input class="form-control" id="main_image_file" name="image_file" type="file" accept="image/*">
                                    <div class="form-text">Upload ảnh mới nếu muốn thay ảnh chính hiện tại.</div>
                                </div>

                                @if(filled(old('image', $product->image)))
                                    <div class="mb-3">
                                        <div class="small text-muted mb-1">Current Main Image</div>
                                        <img
                                            src="{{ \Botble\Mer\Support\MerProductImageHelper::toPublicUrl(old('image', $product->image)) }}"
                                            alt="Current main image"
                                            style="max-width: 220px; border-radius: 10px; border: 1px solid #e5e7eb;"
                                        >
                                        <div class="mt-1"><code>{{ old('image', $product->image) }}</code></div>
                                    </div>
                                @endif

                                <div class="mb-3">
                                    <x-core::form.label for="gallery_files" label="Gallery Upload (Multiple)" />
                                    <input class="form-control" id="gallery_files" name="gallery_files[]" type="file" accept="image/*" multiple>
                                    <div class="form-text">Upload thêm ảnh mới vào gallery sản phẩm.</div>
                                </div>

                                <div class="mb-2 fw-semibold">Current Gallery Images</div>
                                <input type="hidden" name="images[]" value="">
                                <div id="product-edit-gallery-paths">
                                    @foreach($galleryImages as $imagePath)
                                        @if(filled($imagePath))
                                            <div class="border rounded p-2 mb-2" data-role="gallery-item">
                                                <div class="d-flex flex-wrap align-items-center gap-2">
                                                    <img
                                                        src="{{ \Botble\Mer\Support\MerProductImageHelper::toPublicUrl($imagePath) }}"
                                                        alt="Gallery image"
                                                        style="width: 72px; height: 72px; object-fit: cover; border-radius: 8px; border: 1px solid #e5e7eb;"
                                                    >
                                                    <input class="form-control flex-grow-1" name="images[]" value="{{ $imagePath }}">
                                                    <button class="btn btn-outline-danger" type="button" data-role="remove-gallery-path">Remove</button>
                                                </div>
                                            </div>
                                        @endif
                                    @endforeach
                                </div>
                                <button class="btn btn-outline-secondary btn-sm" type="button" id="add-product-edit-gallery-path">
                                    Add gallery path
                                </button>
                            </div>
                        </div>
                    </x-core::card.body>
                </x-core::card>
            </div>

            <div class="col-md-3">
                <x-core::card>
                    <x-core::card.header>
                        <h4 class="card-title mb-0">Status & Actions</h4>
                    </x-core::card.header>

                    <x-core::card.body>
                        <div class="mb-3">
                            <x-core::form.label for="status" label="Status" required />
                            <x-core::form.select name="status" required>
                                <option value="published" {{ old('status', $product->status) == 'published' ? 'selected' : '' }}>Published</option>
                                <option value="draft" {{ old('status', $product->status) == 'draft' ? 'selected' : '' }}>Draft</option>
                                <option value="pending" {{ old('status', $product->status) == 'pending' ? 'selected' : '' }}>Pending</option>
                            </x-core::form.select>
                        </div>

                        <div class="mb-3">
                            <x-core::form.on-off name="is_featured" :checked="old('is_featured', $product->is_featured)" label="Featured" />
                        </div>

                        <div class="d-grid gap-2">
                            <x-core::button type="submit" name="submit" value="save" color="primary" icon="ti ti-device-floppy">
                                Update
                            </x-core::button>
                            <x-core::button type="submit" name="submit" value="save_exit" color="success" icon="ti ti-check">
                                Save & Exit
                            </x-core::button>
                            <x-core::button tag="a" href="{{ route('mer.products.index') }}" color="secondary">
                                Cancel
                            </x-core::button>
                        </div>
                    </x-core::card.body>
                </x-core::card>

                <x-core::card class="mt-3">
                    <x-core::card.body>
                        <div class="mb-2">
                            <strong>Created:</strong><br>
                            <small>{{ $product->created_at?->format('Y-m-d H:i:s') }}</small>
                        </div>
                        @if($product->updated_at)
                            <div>
                                <strong>Updated:</strong><br>
                                <small>{{ $product->updated_at?->format('Y-m-d H:i:s') }}</small>
                            </div>
                        @endif
                        @if($product->last_price_update_at)
                            <div class="mt-2">
                                <strong>Last Price Update:</strong><br>
                                <small>{{ $product->last_price_update_at?->format('Y-m-d H:i:s') }}</small>
                            </div>
                        @endif
                    </x-core::card.body>
                </x-core::card>
            </div>
        </div>
    </x-core::form>

    <script>
    (function() {
        const nameInput = document.getElementById('product-name');
        const slugInput = document.getElementById('product-slug');
        const addGalleryPathBtn = document.getElementById('add-product-edit-gallery-path');
        const galleryPathContainer = document.getElementById('product-edit-gallery-paths');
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

        if (addGalleryPathBtn && galleryPathContainer) {
            addGalleryPathBtn.addEventListener('click', () => {
                const wrapper = document.createElement('div');
                wrapper.className = 'border rounded p-2 mb-2';
                wrapper.setAttribute('data-role', 'gallery-item');
                wrapper.innerHTML =
                    '<div class="d-flex flex-wrap align-items-center gap-2">' +
                    '<input class="form-control flex-grow-1" name="images[]" placeholder="images/mer-products/example.jpg">' +
                    '<button class="btn btn-outline-danger" type="button" data-role="remove-gallery-path">Remove</button>' +
                    '</div>';
                galleryPathContainer.appendChild(wrapper);
            });

            galleryPathContainer.addEventListener('click', (event) => {
                const trigger = event.target.closest('[data-role="remove-gallery-path"]');
                if (!trigger) {
                    return;
                }

                const row = trigger.closest('[data-role="gallery-item"]');
                if (row) {
                    row.remove();
                }
            });
        }
    })();
    </script>
@endsection
