@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    @php
        $galleryImages = old('images', []);
        if (! is_array($galleryImages)) {
            $galleryImages = [];
        }
        $defaultStatus = old('status', setting('mer_product_category_default_status', 'published'));
    @endphp

    <x-core::form :url="route('mer.products.store')" method="post" enctype="multipart/form-data">
        <div class="row">
            <div class="col-md-9">
                <x-core::card>
                    <x-core::card.header>
                        <h4 class="card-title mb-0">Create Product</h4>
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
                                    <x-core::form.text-input name="name" id="product-name" :value="old('name')" required />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="slug" label="Slug" />
                                    <x-core::form.text-input name="slug" id="product-slug" :value="old('slug')" placeholder="Auto-generated from name" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="sku" label="SKU" />
                                    <x-core::form.text-input name="sku" id="product-sku" :value="old('sku')" placeholder="Optional unique product code" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="category_id" label="Product Category" />
                                    <x-core::form.select name="category_id" :options="$categoryOptions" :value="old('category_id')" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="order" label="Order" />
                                    <x-core::form.text-input type="number" name="order" :value="old('order', 0)" min="0" />
                                </div>
                            </div>

                            <div class="tab-pane fade" id="product-pricing-tab" role="tabpanel">
                                <div class="row g-3">
                                    <div class="col-md-4">
                                        <x-core::form.label for="price" label="Price" required />
                                        <x-core::form.text-input type="number" name="price" :value="old('price', 0)" min="0" step="0.01" required />
                                    </div>
                                    <div class="col-md-4">
                                        <x-core::form.label for="sale_price" label="Sale Price" />
                                        <x-core::form.text-input type="number" name="sale_price" :value="old('sale_price')" min="0" step="0.01" />
                                    </div>
                                    <div class="col-md-4">
                                        <x-core::form.label for="quantity" label="Quantity" />
                                        <x-core::form.text-input type="number" name="quantity" :value="old('quantity', 0)" min="0" step="1" />
                                    </div>
                                </div>
                            </div>

                            <div class="tab-pane fade" id="product-content-tab" role="tabpanel">
                                <div class="mb-3">
                                    <x-core::form.label for="description" label="Description" />
                                    <x-core::form.textarea name="description" rows="4" :value="old('description')" />
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="content" label="Content" />
                                    <x-core::form.textarea name="content" rows="8" :value="old('content')" />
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
                                    <input class="form-control" id="main_image_file" name="image_file" type="file" accept="image/*">
                                    <div class="form-text">Upload image chính cho sản phẩm (JPG/PNG/WEBP/GIF, max 10MB).</div>
                                </div>

                                <div class="mb-3">
                                    <x-core::form.label for="gallery_files" label="Gallery Upload (Multiple)" />
                                    <input class="form-control" id="gallery_files" name="gallery_files[]" type="file" accept="image/*" multiple>
                                    <div class="form-text">Bạn có thể chọn nhiều ảnh cùng lúc để tạo gallery.</div>
                                </div>

                                <div class="mb-2 fw-semibold">Gallery Paths (Optional)</div>
                                <div id="product-create-gallery-paths">
                                    @foreach($galleryImages as $imagePath)
                                        @if(filled($imagePath))
                                            <div class="input-group mb-2">
                                                <input class="form-control" name="images[]" value="{{ $imagePath }}">
                                                <button class="btn btn-outline-danger" type="button" data-role="remove-gallery-path">Remove</button>
                                            </div>
                                        @endif
                                    @endforeach
                                </div>
                                <button class="btn btn-outline-secondary btn-sm" type="button" id="add-product-create-gallery-path">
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
                                <option value="published" {{ $defaultStatus == 'published' ? 'selected' : '' }}>Published</option>
                                <option value="draft" {{ $defaultStatus == 'draft' ? 'selected' : '' }}>Draft</option>
                                <option value="pending" {{ $defaultStatus == 'pending' ? 'selected' : '' }}>Pending</option>
                            </x-core::form.select>
                        </div>

                        <div class="mb-3">
                            <x-core::form.on-off name="is_featured" :checked="old('is_featured', false)" label="Featured" />
                        </div>

                        <div class="d-grid gap-2">
                            <x-core::button type="submit" name="submit" value="save" color="primary" icon="ti ti-device-floppy">
                                Save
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
            </div>
        </div>
    </x-core::form>

    <script>
    (function() {
        const nameInput = document.getElementById('product-name');
        const slugInput = document.getElementById('product-slug');
        const addGalleryPathBtn = document.getElementById('add-product-create-gallery-path');
        const galleryPathContainer = document.getElementById('product-create-gallery-paths');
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
                wrapper.className = 'input-group mb-2';
                wrapper.innerHTML = '<input class="form-control" name="images[]" placeholder="images/mer-products/example.jpg">' +
                    '<button class="btn btn-outline-danger" type="button" data-role="remove-gallery-path">Remove</button>';
                galleryPathContainer.appendChild(wrapper);
            });

            galleryPathContainer.addEventListener('click', (event) => {
                const trigger = event.target.closest('[data-role="remove-gallery-path"]');
                if (!trigger) {
                    return;
                }

                const row = trigger.closest('.input-group');
                if (row) {
                    row.remove();
                }
            });
        }
    })();
    </script>
@endsection
