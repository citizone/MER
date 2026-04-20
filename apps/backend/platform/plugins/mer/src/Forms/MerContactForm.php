<?php

namespace Botble\Mer\Forms;

use Botble\Base\Forms\FormAbstract;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Models\Contact;

class MerContactForm extends FormAbstract
{
    public function buildForm(): void
    {
        $this
            ->setupModel(new Contact())
            ->setValidatorClass(\Botble\Mer\Http\Requests\MerContactRequest::class)
            ->withCustomFields()
            ->add('name', 'text', [
                'label' => 'Name',
                'required' => true,
                'attr' => [
                    'placeholder' => 'Enter name',
                ],
            ])
            ->add('email', 'email', [
                'label' => 'Email',
                'required' => true,
                'attr' => [
                    'placeholder' => 'Enter email',
                ],
            ])
            ->add('phone', 'text', [
                'label' => 'Phone',
                'attr' => [
                    'placeholder' => 'Enter phone number',
                ],
            ])
            ->add('address', 'text', [
                'label' => 'Address',
                'attr' => [
                    'placeholder' => 'Enter address',
                ],
            ])
            ->add('subject', 'text', [
                'label' => 'Subject',
                'attr' => [
                    'placeholder' => 'Enter subject',
                ],
            ])
            ->add('content', 'textarea', [
                'label' => 'Content',
                'attr' => [
                    'rows' => 5,
                    'placeholder' => 'Enter message content',
                ],
            ])
            ->add('status', 'customSelect', [
                'label' => 'Status',
                'choices' => ContactStatusEnum::labels(),
            ])
            ->setBreakFieldPoint('status');
    }
}
