<?php

namespace Botble\Mer\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MerCustomerProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $customerId = $this->user()?->getKey();

        return [
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('mer_customers', 'email')->ignore($customerId)],
            'firstName' => ['sometimes', 'required', 'string', 'max:120'],
            'lastName' => ['sometimes', 'required', 'string', 'max:120'],
            'phoneNumber' => ['sometimes', 'nullable', 'string', 'max:30'],
            'city' => ['sometimes', 'nullable', 'string', 'max:120'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'country' => ['sometimes', 'nullable', 'string', 'max:120'],
            'zipCode' => ['sometimes', 'nullable', 'string', 'max:30'],
            'avatarUrl' => ['sometimes', 'nullable', 'string', 'max:500'],
        ];
    }

    public function bodyParameters(): array
    {
        return [
            'email' => [
                'description' => 'Customer email.',
                'example' => 'duy@gmail.com',
            ],
            'firstName' => [
                'description' => 'Customer first name.',
                'example' => 'Duy',
            ],
            'lastName' => [
                'description' => 'Customer last name.',
                'example' => 'Nguyen',
            ],
            'phoneNumber' => [
                'description' => 'Customer phone number.',
                'example' => '0945673399',
            ],
            'city' => [
                'description' => 'Customer city.',
                'example' => 'Ha Noi',
            ],
            'address' => [
                'description' => 'Customer address.',
                'example' => 'So 18, Huong Hoa Thuan, Ba Dinh',
            ],
            'country' => [
                'description' => 'Customer country.',
                'example' => 'Viet Nam',
            ],
            'zipCode' => [
                'description' => 'Customer zip code.',
                'example' => '100000',
            ],
            'avatarUrl' => [
                'description' => 'Customer avatar URL.',
                'example' => 'https://example.com/avatar.jpg',
            ],
        ];
    }
}
