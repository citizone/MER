@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('content')
    <div class="max-width-1200">
        <div class="mb-3">
            <x-core::button tag="a" :href="route('mer-order-list.index')" icon="ti ti-arrow-left">
                Quay lại
            </x-core::button>
        </div>

        <x-core::card>
            <x-core::card.header>
                <x-core::card.title>
                    Cập nhật đơn hàng - {{ $order->order_code }}
                </x-core::card.title>
            </x-core::card.header>
            <x-core::card.body>
                <x-core::form :url="route('mer-order-list.update', $order->id)" method="PUT">
                    <div class="row">
                        <div class="col-md-6">
                            <x-core::card class="mb-3">
                                <x-core::card.header>
                                    <x-core::card.title>Thông tin khách hàng</x-core::card.title>
                                </x-core::card.header>
                                <x-core::card.body>
                                    <div class="mb-3">
                                        <x-core::form.label for="customer_id">Chọn khách hàng</x-core::form.label>
                                        <select name="customer_id" id="customer_id" class="form-select" required>
                                            <option value="">-- Chọn khách hàng --</option>
                                            @foreach($customers as $customer)
                                                <option value="{{ $customer->id }}" 
                                                    data-name="{{ trim($customer->first_name . ' ' . $customer->last_name) }}"
                                                    data-phone="{{ $customer->phone_number }}"
                                                    data-email="{{ $customer->email }}"
                                                    data-address="{{ $customer->address }}"
                                                    @selected($order->customer_id == $customer->id)>
                                                    {{ trim($customer->first_name . ' ' . $customer->last_name) }} - {{ $customer->phone_number }} - {{ $customer->email }}
                                                </option>
                                            @endforeach
                                        </select>
                                        <small class="text-muted">Gõ để tìm kiếm khách hàng theo tên, SĐT hoặc email</small>
                                    </div>
                                    
                                    <div class="mb-3">
                                        <x-core::form.label for="customer_name">Tên khách hàng</x-core::form.label>
                                        <x-core::form.text-input name="customer_name" id="customer_name" :value="$order->customer_name" required />
                                    </div>
                                    <div class="mb-3">
                                        <x-core::form.label for="customer_phone">Số điện thoại</x-core::form.label>
                                        <x-core::form.text-input name="customer_phone" id="customer_phone" :value="$order->customer_phone" required />
                                    </div>
                                    <div class="mb-3">
                                        <x-core::form.label for="customer_email">Email</x-core::form.label>
                                        <x-core::form.text-input name="customer_email" id="customer_email" :value="$order->customer_email" type="email" />
                                    </div>
                                    <div class="mb-3">
                                        <x-core::form.label for="shipping_address">Địa chỉ giao hàng</x-core::form.label>
                                        <x-core::form.textarea name="shipping_address" id="shipping_address" rows="3" required>{{ $order->shipping_address }}</x-core::form.textarea>
                                    </div>
                                </x-core::card.body>
                            </x-core::card>

                            <x-core::card>
                                <x-core::card.header>
                                    <x-core::card.title>Sản phẩm</x-core::card.title>
                                </x-core::card.header>
                                <x-core::card.body>
                                    <div id="order-items">
                                        @foreach($order->items as $index => $item)
                                        <div class="order-item mb-3 p-3 border rounded" data-index="{{ $index }}">
                                            <div class="row">
                                                <div class="col-md-5">
                                                    <x-core::form.label>Sản phẩm</x-core::form.label>
                                                    <select name="items[{{ $index }}][product_id]" class="form-select product-select" required>
                                                        <option value="">Chọn sản phẩm</option>
                                                        @foreach($products as $product)
                                                            <option value="{{ $product->id }}" 
                                                                data-name="{{ $product->name }}" 
                                                                data-price="{{ $product->price }}"
                                                                @selected($item->product_id == $product->id)>
                                                                {{ $product->name }} - {{ number_format($product->price) }}đ
                                                            </option>
                                                        @endforeach
                                                    </select>
                                                    <input type="hidden" name="items[{{ $index }}][id]" value="{{ $item->id }}">
                                                    <input type="hidden" name="items[{{ $index }}][product_name]" value="{{ $item->product_name }}" class="product-name">
                                                </div>
                                                <div class="col-md-2">
                                                    <x-core::form.label>Số lượng</x-core::form.label>
                                                    <x-core::form.text-input name="items[{{ $index }}][qty]" :value="$item->qty" type="number" min="1" required class="item-qty" />
                                                </div>
                                                <div class="col-md-3">
                                                    <x-core::form.label>Đơn giá</x-core::form.label>
                                                    <x-core::form.text-input name="items[{{ $index }}][price]" :value="$item->price" type="number" min="0" required class="item-price" />
                                                </div>
                                                <div class="col-md-2">
                                                    <x-core::form.label>&nbsp;</x-core::form.label>
                                                    <button type="button" class="btn btn-danger btn-sm w-100 remove-item">
                                                        <i class="ti ti-trash"></i> Xóa
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        @endforeach
                                    </div>
                                    
                                    <button type="button" class="btn btn-success btn-sm" id="add-item">
                                        <i class="ti ti-plus"></i> Thêm sản phẩm
                                    </button>
                                    
                                    <div class="mt-3 pt-3 border-top">
                                        <div class="row">
                                            <div class="col-md-6 offset-md-6">
                                                <div class="mb-2">
                                                    <x-core::form.label for="shipping_fee">Phí ship</x-core::form.label>
                                                    <x-core::form.text-input name="shipping_fee" id="shipping_fee" :value="$order->shipping_fee" type="number" />
                                                </div>
                                                <div class="mb-2">
                                                    <x-core::form.label for="discount">Giảm giá</x-core::form.label>
                                                    <x-core::form.text-input name="discount" id="discount" :value="$order->discount" type="number" min="0" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </x-core::card.body>
                            </x-core::card>
                        </div>

                        <div class="col-md-6">
                            <x-core::card>
                                <x-core::card.header>
                                    <x-core::card.title>Cập nhật trạng thái</x-core::card.title>
                                </x-core::card.header>
                                <x-core::card.body>
                                    <div class="mb-3">
                                        <x-core::form.label for="status">Trạng thái đơn hàng</x-core::form.label>
                                        <x-core::form.select name="status" id="status" required>
                                            <option value="pending" @selected($order->status === 'pending')>Chờ xác nhận</option>
                                            <option value="confirmed" @selected($order->status === 'confirmed')>Đã xác nhận</option>
                                            <option value="processing" @selected($order->status === 'processing')>Đang xử lý</option>
                                            <option value="shipping" @selected($order->status === 'shipping')>Đang giao hàng</option>
                                            <option value="completed" @selected($order->status === 'completed')>Hoàn thành</option>
                                            <option value="canceled" @selected($order->status === 'canceled')>Đã hủy</option>
                                        </x-core::form.select>
                                    </div>

                                    <div class="mb-3">
                                        <x-core::form.label for="payment_status">Trạng thái thanh toán</x-core::form.label>
                                        <x-core::form.select name="payment_status" id="payment_status" required>
                                            <option value="unpaid" @selected($order->payment_status === 'unpaid')>Chưa thanh toán</option>
                                            <option value="paid" @selected($order->payment_status === 'paid')>Đã thanh toán</option>
                                            <option value="refunded" @selected($order->payment_status === 'refunded')>Đã hoàn tiền</option>
                                        </x-core::form.select>
                                    </div>

                                    <div class="mb-3">
                                        <x-core::form.label for="note">Ghi chú</x-core::form.label>
                                        <x-core::form.textarea name="note" id="note" rows="4">{{ $order->note }}</x-core::form.textarea>
                                    </div>

                                    <div class="mb-3">
                                        <strong>Ngày tạo:</strong> {{ $order->created_at->format('d/m/Y H:i') }}<br>
                                        @if($order->confirmed_at)
                                            <strong>Ngày xác nhận:</strong> {{ $order->confirmed_at->format('d/m/Y H:i') }}<br>
                                        @endif
                                        @if($order->completed_at)
                                            <strong>Ngày hoàn thành:</strong> {{ $order->completed_at->format('d/m/Y H:i') }}<br>
                                        @endif
                                        @if($order->canceled_at)
                                            <strong>Ngày hủy:</strong> {{ $order->canceled_at->format('d/m/Y H:i') }}<br>
                                        @endif
                                    </div>

                                    <div class="text-end">
                                        <x-core::button type="submit" name="submit" value="save" color="primary" icon="ti ti-device-floppy">
                                            Save
                                        </x-core::button>
                                        <x-core::button type="submit" name="submit" value="save_exit" color="success" icon="ti ti-check">
                                            Save & Exit
                                        </x-core::button>
                                    </div>
                                </x-core::card.body>
                            </x-core::card>
                        </div>
                    </div>
                </x-core::form>
            </x-core::card.body>
        </x-core::card>
    </div>
@endsection

@push('footer')
<script>
    // Initialize Select2 for customer dropdown
    if (typeof $.fn.select2 !== 'undefined') {
        $('#customer_id').select2({
            placeholder: '-- Chọn khách hàng --',
            allowClear: true,
            width: '100%'
        });
        
        // Handle customer selection with Select2 event
        $('#customer_id').on('select2:select', function(e) {
            const data = e.params.data;
            const option = this.options[this.selectedIndex];
            
            if (option && option.value) {
                document.getElementById('customer_name').value = option.dataset.name || '';
                document.getElementById('customer_phone').value = option.dataset.phone || '';
                document.getElementById('customer_email').value = option.dataset.email || '';
                
                const address = option.dataset.address || '';
                if (address && address !== 'null' && address !== '') {
                    document.getElementById('shipping_address').value = address;
                }
            }
        });
        
        // Handle clear selection
        $('#customer_id').on('select2:clear', function() {
            document.getElementById('customer_name').value = '';
            document.getElementById('customer_phone').value = '';
            document.getElementById('customer_email').value = '';
        });
    } else {
        // Fallback for vanilla select
        document.getElementById('customer_id').addEventListener('change', function() {
            const option = this.options[this.selectedIndex];
            if (option.value) {
                document.getElementById('customer_name').value = option.dataset.name || '';
                document.getElementById('customer_phone').value = option.dataset.phone || '';
                document.getElementById('customer_email').value = option.dataset.email || '';
                
                const address = option.dataset.address || '';
                if (address && address !== 'null' && address !== '') {
                    document.getElementById('shipping_address').value = address;
                }
            } else {
                document.getElementById('customer_name').value = '';
                document.getElementById('customer_phone').value = '';
                document.getElementById('customer_email').value = '';
            }
        });
    }

    let itemIndex = {{ $order->items->count() }};
    const productsOptions = `@foreach($products as $product)<option value="{{ $product->id }}" data-name="{{ $product->name }}" data-price="{{ $product->price }}">{{ $product->name }} - {{ number_format($product->price) }}đ</option>@endforeach`;
    
    // Add new item
    document.getElementById('add-item').addEventListener('click', function() {
        const container = document.getElementById('order-items');
        const newItem = `
            <div class="order-item mb-3 p-3 border rounded" data-index="${itemIndex}">
                <div class="row">
                    <div class="col-md-5">
                        <label class="form-label">Sản phẩm</label>
                        <select name="items[${itemIndex}][product_id]" class="form-select product-select" required>
                            <option value="">Chọn sản phẩm</option>
                            ${productsOptions}
                        </select>
                        <input type="hidden" name="items[${itemIndex}][product_name]" class="product-name">
                    </div>
                    <div class="col-md-2">
                        <label class="form-label">Số lượng</label>
                        <input type="number" name="items[${itemIndex}][qty]" class="form-control item-qty" value="1" min="1" required>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Đơn giá</label>
                        <input type="number" name="items[${itemIndex}][price]" class="form-control item-price" value="0" min="0" required>
                    </div>
                    <div class="col-md-2">
                        <label class="form-label">&nbsp;</label>
                        <button type="button" class="btn btn-danger btn-sm w-100 remove-item">
                            <i class="ti ti-trash"></i> Xóa
                        </button>
                    </div>
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', newItem);
        itemIndex++;
    });
    
    // Handle product selection
    document.addEventListener('change', function(e) {
        if (e.target.classList.contains('product-select')) {
            const option = e.target.options[e.target.selectedIndex];
            const row = e.target.closest('.order-item');
            const priceInput = row.querySelector('.item-price');
            const nameInput = row.querySelector('.product-name');
            
            if (option.value) {
                priceInput.value = option.dataset.price || 0;
                nameInput.value = option.dataset.name || '';
            }
        }
    });
    
    // Remove item
    document.addEventListener('click', function(e) {
        if (e.target.closest('.remove-item')) {
            const item = e.target.closest('.order-item');
            if (document.querySelectorAll('.order-item').length > 1) {
                item.remove();
            } else {
                alert('Phải có ít nhất 1 sản phẩm!');
            }
        }
    });
</script>
@endpush
