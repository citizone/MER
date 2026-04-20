@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="row">
        <div class="col-md-9">
            <x-core::card>
                <x-core::card.header>
                    <h4 class="card-title mb-0">View Contact #{{ $contact->id }}</h4>
                </x-core::card.header>

                <x-core::card.body>
                    <ul class="nav nav-tabs mb-4" role="tablist">
                        <li class="nav-item" role="presentation">
                            <button class="nav-link active" data-bs-toggle="tab" data-bs-target="#contact-overview-tab" type="button" role="tab">
                                <i class="ti ti-layout-grid me-1"></i>Overview
                            </button>
                        </li>
                        <li class="nav-item" role="presentation">
                            <button class="nav-link" data-bs-toggle="tab" data-bs-target="#contact-message-tab" type="button" role="tab">
                                <i class="ti ti-message me-1"></i>Message
                            </button>
                        </li>
                    </ul>

                    <div class="tab-content">
                        <div class="tab-pane fade show active" id="contact-overview-tab" role="tabpanel">
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Name:</strong></div>
                                <div class="col-md-9">{{ $contact->name }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Email:</strong></div>
                                <div class="col-md-9">{{ $contact->email }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Phone:</strong></div>
                                <div class="col-md-9">{{ $contact->phone ?: '-' }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Address:</strong></div>
                                <div class="col-md-9">{{ $contact->address ?: '-' }}</div>
                            </div>
                            <div class="row mb-3">
                                <div class="col-md-3"><strong>Subject:</strong></div>
                                <div class="col-md-9">{{ $contact->subject ?: '-' }}</div>
                            </div>
                        </div>

                        <div class="tab-pane fade" id="contact-message-tab" role="tabpanel">
                            @if($contact->content)
                                <div class="border rounded p-3 bg-light">
                                    {{ $contact->content }}
                                </div>
                            @else
                                <div class="text-muted">No content.</div>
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
                        <x-core::badge :color="$contact->status === 'read' ? 'success' : 'warning'">
                            {{ ucfirst($contact->status) }}
                        </x-core::badge>
                    </div>
                    <div class="mb-3">
                        <strong>Created At:</strong><br>
                        <small>{{ $contact->created_at->format('Y-m-d H:i:s') }}</small>
                    </div>
                    <div class="d-grid gap-2">
                        <x-core::button tag="a" href="{{ route('mer.contact.edit', $contact->id) }}" color="primary" icon="ti ti-edit">
                            Edit
                        </x-core::button>
                        <x-core::button tag="a" href="{{ route('mer.contact.index') }}" color="secondary" icon="ti ti-arrow-left">
                            Back
                        </x-core::button>
                    </div>
                </x-core::card.body>
            </x-core::card>
        </div>
    </div>
@endsection
