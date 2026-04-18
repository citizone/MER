@php
    $errorKey = $field['container'] . '.' . $field['key'];
    $name = $field['container'] . '[' . $field['key'] . ']';
    $value = old($errorKey, data_get($selectedPage, $field['container'] . '.' . $field['key']));
    $type = $field['type'] ?? 'text';
    $col = $field['col'] ?? 'col-md-6';
    $options = $field['options'] ?? [];

    if ($type === 'multiselect') {
        $value = collect(is_array($value) ? $value : [])->filter(fn ($item) => $item !== null && $item !== '')->map(fn ($item) => (string) $item)->all();
    }

    if ($type === 'tags' && is_array($value)) {
        $value = implode(', ', $value);
    }

    $isChecked = false;
    if ($type === 'checkbox') {
        $isChecked = filter_var($value, FILTER_VALIDATE_BOOL);
    }
@endphp

<div class="{{ $col }}">
    <div class="mer-page-field-card">
        <label class="form-label" for="{{ $field['container'] }}_{{ $field['key'] }}">{{ $field['label'] }}</label>

        @if($type === 'textarea')
            <textarea
                class="form-control @error($errorKey) is-invalid @enderror"
                id="{{ $field['container'] }}_{{ $field['key'] }}"
                name="{{ $name }}"
                rows="{{ $field['rows'] ?? 3 }}"
                placeholder="{{ $field['placeholder'] ?? '' }}"
            >{{ $value }}</textarea>
        @elseif($type === 'number')
            <input
                class="form-control @error($errorKey) is-invalid @enderror"
                id="{{ $field['container'] }}_{{ $field['key'] }}"
                name="{{ $name }}"
                type="number"
                step="{{ $field['step'] ?? '1' }}"
                value="{{ $value }}"
                placeholder="{{ $field['placeholder'] ?? '' }}"
            >
        @elseif($type === 'select')
            <select
                class="form-select @error($errorKey) is-invalid @enderror"
                id="{{ $field['container'] }}_{{ $field['key'] }}"
                name="{{ $name }}"
            >
                <option value="">Chọn giá trị</option>
                @foreach($options as $optionValue => $optionLabel)
                    <option value="{{ $optionValue }}" @selected((string) $value === (string) $optionValue)>{{ $optionLabel }}</option>
                @endforeach
            </select>
        @elseif($type === 'multiselect')
            <select
                class="form-select @error($errorKey) is-invalid @enderror"
                id="{{ $field['container'] }}_{{ $field['key'] }}"
                name="{{ $name }}[]"
                multiple
                size="6"
            >
                @foreach($options as $optionValue => $optionLabel)
                    <option value="{{ $optionValue }}" @selected(in_array((string) $optionValue, $value, true))>{{ $optionLabel }}</option>
                @endforeach
            </select>
        @elseif($type === 'checkbox')
            <div class="form-check form-switch">
                <input type="hidden" name="{{ $name }}" value="0">
                <input
                    class="form-check-input @error($errorKey) is-invalid @enderror"
                    type="checkbox"
                    role="switch"
                    id="{{ $field['container'] }}_{{ $field['key'] }}"
                    name="{{ $name }}"
                    value="1"
                    @checked($isChecked)
                >
                <label class="form-check-label" for="{{ $field['container'] }}_{{ $field['key'] }}">Bật tính năng này trên frontend.</label>
            </div>
        @else
            <input
                class="form-control @error($errorKey) is-invalid @enderror"
                id="{{ $field['container'] }}_{{ $field['key'] }}"
                name="{{ $name }}"
                type="text"
                value="{{ $value }}"
                placeholder="{{ $field['placeholder'] ?? '' }}"
            >
        @endif

        @if(!empty($field['help']))
            <div class="form-text">{{ $field['help'] }}</div>
        @elseif($type === 'multiselect')
            <div class="form-text">Giữ <code>Ctrl/Cmd</code> để chọn nhiều giá trị.</div>
        @else
            <div class="form-text">&nbsp;</div>
        @endif

        @error($errorKey)
            <div class="invalid-feedback d-block">{{ $message }}</div>
        @enderror
    </div>
</div>
