@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <x-core::form :url="route('mer.contact.update', $contact->id)" method="post">
        <div class="row">
            <div class="col-md-9">
                <x-core::card>
                    <x-core::card.header>
                        <h4 class="card-title mb-0">Edit Contact #{{ $contact->id }}</h4>
                    </x-core::card.header>

                    <x-core::card.body>
                        <ul class="nav nav-tabs mb-4" role="tablist">
                            <li class="nav-item" role="presentation">
                                <button class="nav-link active" data-bs-toggle="tab" data-bs-target="#contact-basic-tab" type="button" role="tab">
                                    <i class="ti ti-user-circle me-1"></i>Basic information
                                </button>
                            </li>
                            <li class="nav-item" role="presentation">
                                <button class="nav-link" data-bs-toggle="tab" data-bs-target="#contact-message-tab" type="button" role="tab">
                                    <i class="ti ti-message me-1"></i>Message
                                </button>
                            </li>
                        </ul>

                        <div class="tab-content">
                            <div class="tab-pane fade show active" id="contact-basic-tab" role="tabpanel">
                                <div class="row">
                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label for="name" class="form-label">Name <span class="text-danger">*</span></label>
                                            <input type="text" class="form-control" id="name" name="name" value="{{ old('name', $contact->name ?? '') }}" required>
                                            @error('name')
                                                <div class="text-danger mt-1">{{ $message }}</div>
                                            @enderror
                                        </div>
                                    </div>

                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label for="email" class="form-label">Email <span class="text-danger">*</span></label>
                                            <input type="email" class="form-control" id="email" name="email" value="{{ old('email', $contact->email ?? '') }}" required>
                                            @error('email')
                                                <div class="text-danger mt-1">{{ $message }}</div>
                                            @enderror
                                        </div>
                                    </div>

                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label for="phone" class="form-label">Phone</label>
                                            <input type="text" class="form-control" id="phone" name="phone" value="{{ old('phone', $contact->phone ?? '') }}">
                                            @error('phone')
                                                <div class="text-danger mt-1">{{ $message }}</div>
                                            @enderror
                                        </div>
                                    </div>

                                    <div class="col-md-6">
                                        <div class="mb-3">
                                            <label for="address" class="form-label">Address</label>
                                            <input type="text" class="form-control" id="address" name="address" value="{{ old('address', $contact->address ?? '') }}">
                                            @error('address')
                                                <div class="text-danger mt-1">{{ $message }}</div>
                                            @enderror
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div class="tab-pane fade" id="contact-message-tab" role="tabpanel">
                                <div class="mb-3">
                                    <label for="subject" class="form-label">Subject</label>
                                    <input type="text" class="form-control" id="subject" name="subject" value="{{ old('subject', $contact->subject ?? '') }}">
                                    @error('subject')
                                        <div class="text-danger mt-1">{{ $message }}</div>
                                    @enderror
                                </div>

                                <div class="mb-3">
                                    <label for="content" class="form-label">Content</label>
                                    <textarea class="form-control" id="content" name="content" rows="8">{{ old('content', $contact->content ?? '') }}</textarea>
                                    @error('content')
                                        <div class="text-danger mt-1">{{ $message }}</div>
                                    @enderror
                                </div>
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
                            <x-core::form.label for="status" label="Status" />
                            <x-core::form.select name="status" id="status">
                                @foreach(\Botble\Contact\Enums\ContactStatusEnum::labels() as $value => $label)
                                    <option value="{{ $value }}" {{ old('status', $contact->status) == $value ? 'selected' : '' }}>
                                        {{ $label }}
                                    </option>
                                @endforeach
                            </x-core::form.select>
                        </div>

                        <div class="d-grid gap-2">
                            <x-core::button type="submit" name="submit" value="save" color="primary" icon="ti ti-device-floppy">
                                Save
                            </x-core::button>
                            <x-core::button type="submit" name="submit" value="save_exit" color="success" icon="ti ti-check">
                                Save & Exit
                            </x-core::button>
                        </div>
                    </x-core::card.body>
                </x-core::card>

                <x-core::card class="mt-3">
                    <x-core::card.body>
                        <div class="mb-2">
                            <strong>Created:</strong><br>
                            <small>{{ $contact->created_at->format('Y-m-d H:i:s') }}</small>
                        </div>
                        @if($contact->updated_at)
                        <div>
                            <strong>Updated:</strong><br>
                            <small>{{ $contact->updated_at->format('Y-m-d H:i:s') }}</small>
                        </div>
                        @endif
                    </x-core::card.body>
                </x-core::card>
            </div>
        </div>
    </x-core::form>
@endsection
