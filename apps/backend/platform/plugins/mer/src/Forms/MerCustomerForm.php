<?php

namespace Botble\Mer\Forms;

use Botble\Base\Forms\FormAbstract;
use Botble\Mer\Models\MerCustomer;

class MerCustomerForm extends FormAbstract
{
    public function setup(): void
    {
        $this
            ->model(MerCustomer::class)
            ->setValidatorClass(\Botble\Mer\Http\Requests\MerCustomerRequest::class)
            ->add('email', 'email', [
                'label' => trans('Email'),
                'required' => true,
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('password', 'password', [
                'label' => trans('Password'),
                'required' => !$this->getModel(),
                'attr' => [
                    'placeholder' => trans('Leave blank to keep current password'),
                ],
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('first_name', 'text', [
                'label' => trans('First Name'),
                'required' => true,
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('last_name', 'text', [
                'label' => trans('Last Name'),
                'required' => true,
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('phone_number', 'text', [
                'label' => trans('Phone Number'),
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('status', 'customSelect', [
                'label' => trans('Status'),
                'required' => true,
                'choices' => [
                    'active' => trans('Active'),
                    'inactive' => trans('Inactive'),
                ],
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('role', 'customSelect', [
                'label' => trans('Role'),
                'required' => true,
                'choices' => [
                    'customer' => trans('Customer'),
                    'admin' => trans('Admin'),
                    'affiliate' => trans('Affiliate'),
                ],
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('address', 'textarea', [
                'label' => trans('Address'),
                'attr' => ['rows' => 3],
            ])
            ->add('city', 'text', [
                'label' => trans('City'),
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('country', 'text', [
                'label' => trans('Country'),
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('zip_code', 'text', [
                'label' => trans('Zip Code'),
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('avatar_url', 'mediaImage', [
                'label' => trans('Avatar'),
            ])
            ->add('bank_name', 'text', [
                'label' => trans('Bank Name'),
            ])
            ->add('bank_account_number', 'text', [
                'label' => trans('Bank Account Number'),
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->add('bank_account_holder', 'text', [
                'label' => trans('Bank Account Holder'),
                'wrapper' => [
                    'class' => 'form-group mb-3 col-md-6',
                ],
            ])
            ->setBreakFieldPoint('status');
    }
}
