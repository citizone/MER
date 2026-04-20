<?php

namespace Botble\Mer\Tables;

use Botble\Mer\Models\MerCustomer;
use Botble\Table\Actions\Action;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\Actions\EditAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\Column;
use Botble\Table\Columns\CreatedAtColumn;
use Botble\Table\Columns\IdColumn;
use Botble\Table\Columns\StatusColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;

class MerCustomerTable extends MerAdminTable
{
    public function setup(): void
    {
        $this
            ->model(MerCustomer::class)
            ->addActions([
                Action::make('view')
                    ->route('mer.customers.edit')
                    ->label('View')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer.customers.edit'),
                DeleteAction::make()->route('mer.customers.destroy'),
            ]);
    }

    public function query(): Relation|Builder
    {
        $query = $this
            ->getModel()
            ->query()
            ->select([
                'id',
                'email',
                'first_name',
                'last_name',
                'phone_number',
                'city',
                'status',
                'role',
                'referral_code',
                'affiliate_status',
                'created_at',
            ]);

        return $this->applyScopes($query);
    }

    public function columns(): array
    {
        return [
            IdColumn::make(),
            Column::make('email')
                ->title('Email')
                ->alignLeft(),
            Column::make('first_name')
                ->title('First Name')
                ->alignLeft(),
            Column::make('last_name')
                ->title('Last Name')
                ->alignLeft(),
            Column::make('phone_number')
                ->title('Phone')
                ->alignLeft(),
            Column::make('referral_code')
                ->title('Referral Code')
                ->alignLeft(),
            Column::make('role')
                ->title('Role')
                ->alignLeft(),
            Column::make('affiliate_status')
                ->title('Affiliate Status')
                ->alignLeft(),
            Column::make('city')
                ->title('City')
                ->alignLeft(),
            StatusColumn::make(),
            CreatedAtColumn::make(),
        ];
    }

    public function buttons(): array
    {
        return $this->addCreateButton(route('mer.customers.create'), 'mer.customers.create');
    }

    public function bulkActions(): array
    {
        return [
            DeleteBulkAction::make()->permission('mer.customers.destroy'),
        ];
    }

    public function getFilters(): array
    {
        return [
            'email' => [
                'title' => 'Email',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'first_name' => [
                'title' => 'First name',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'last_name' => [
                'title' => 'Last name',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'phone_number' => [
                'title' => 'Phone',
                'type' => 'text',
                'validate' => 'max:20',
            ],
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => [
                    'active' => 'Active',
                    'inactive' => 'Inactive',
                ],
            ],
            'role' => [
                'title' => 'Role',
                'type' => 'select',
                'choices' => [
                    'customer' => 'Customer',
                    'affiliate' => 'Affiliate',
                    'admin' => 'Admin',
                ],
            ],
            'affiliate_status' => [
                'title' => 'Affiliate status',
                'type' => 'select',
                'choices' => [
                    'inactive' => 'Inactive',
                    'pending' => 'Pending',
                    'active' => 'Active',
                    'rejected' => 'Rejected',
                ],
            ],
        ];
    }

    public function getBulkChanges(): array
    {
        return [
            'email' => [
                'title' => 'Email',
                'type' => 'text',
                'validate' => 'required|email|max:255',
            ],
            'first_name' => [
                'title' => 'First Name',
                'type' => 'text',
                'validate' => 'required|max:255',
            ],
            'last_name' => [
                'title' => 'Last Name',
                'type' => 'text',
                'validate' => 'required|max:255',
            ],
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => [
                    'active' => 'Active',
                    'inactive' => 'Inactive',
                ],
                'validate' => 'required|in:active,inactive',
            ],
            'role' => [
                'title' => 'Role',
                'type' => 'select',
                'choices' => [
                    'customer' => 'Customer',
                    'affiliate' => 'Affiliate',
                    'admin' => 'Admin',
                ],
                'validate' => 'required|in:customer,affiliate,admin',
            ],
            'affiliate_status' => [
                'title' => 'Affiliate Status',
                'type' => 'select',
                'choices' => [
                    'inactive' => 'Inactive',
                    'pending' => 'Pending',
                    'active' => 'Active',
                    'rejected' => 'Rejected',
                ],
                'validate' => 'required|in:inactive,pending,active,rejected',
            ],
            'created_at' => [
                'title' => 'Created At',
                'type' => 'datePicker',
            ],
        ];
    }
}
