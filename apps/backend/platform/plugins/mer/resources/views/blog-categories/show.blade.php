@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row">
        <div class="col-md-9">
            <x-core::card>
                <x-core::card.header>
                    <h4 class="card-title mb-0">View Blog Category #{{ $category->id }}</h4>
                </x-core::card.header>
                <x-core::card.body>
                    <ul class="nav nav-tabs mb-4" role="tablist">
                        <li class="nav-item" role="presentation">
                            <button class="nav-link active" data-bs-toggle="tab" data-bs-target="#view-category-overview" type="button" role="tab">
                                <i class="ti ti-layout-grid me-1"></i>Overview
                            </button>
                        </li>
                        <li class="nav-item" role="presentation">
                            <button class="nav-link" data-bs-toggle="tab" data-bs-target="#view-category-description" type="button" role="tab">
                                <i class="ti ti-file-description me-1"></i>Description
                            </button>
                        </li>
                    </ul>

                    <div class="tab-content">
                        <div class="tab-pane fade show active" id="view-category-overview" role="tabpanel">
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Name:</strong></div>
                                <div class="col-md-9">{{ $category->name }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Slug:</strong></div>
                                <div class="col-md-9">{{ $category->slug }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Created At:</strong></div>
                                <div class="col-md-9">{{ $category->created_at->format('Y-m-d H:i:s') }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Updated At:</strong></div>
                                <div class="col-md-9">{{ $category->updated_at?->format('Y-m-d H:i:s') ?: '-' }}</div>
                            </div>
                        </div>

                        <div class="tab-pane fade" id="view-category-description" role="tabpanel">
                            @if($category->description)
                                <div class="border rounded p-3 bg-light">
                                    {{ $category->description }}
                                </div>
                            @else
                                <div class="text-muted">No description.</div>
                            @endif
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
                        <strong>Status:</strong><br>
                        <x-core::badge :color="$category->status === 'published' ? 'success' : 'warning'">
                            {{ ucfirst($category->status) }}
                        </x-core::badge>
                    </div>
                    <div class="d-grid gap-2">
                        <x-core::button tag="a" href="{{ route('mer.blog-categories.edit', $category->id) }}" color="primary" icon="ti ti-edit">
                            Edit
                        </x-core::button>
                        <x-core::button tag="a" href="{{ route('mer.blog-categories.index') }}" color="secondary" icon="ti ti-arrow-left">
                            Back
                        </x-core::button>
                    </div>
                </x-core::card.body>
            </x-core::card>
        </div>
    </div>
@endsection
