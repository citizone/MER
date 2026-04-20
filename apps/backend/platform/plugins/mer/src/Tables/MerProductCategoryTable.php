<?php

namespace Botble\Mer\Tables;

use Botble\Mer\Models\MerProduct;
use Botble\Table\Actions\Action;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\Actions\EditAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\Column;
use Botble\Table\Columns\CreatedAtColumn;
use Botble\Table\Columns\FormattedColumn;
use Botble\Table\Columns\IdColumn;
use Botble\Table\Columns\UpdatedAtColumn;
use Illuminate\Database\Eloquent\Builder;

class MerProductCategoryTable extends MerAdminTable
{
    public function setup(): void
    {
        $this->hasOperations = false;
        $this
            ->model(MerProduct::class)
            ->addActions([
                Action::make('view')
                    ->route('mer.products.edit')
                    ->label('View')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer.products.edit'),
                DeleteAction::make()->route('mer.products.destroy'),
            ]);
    }

    public function query(): Builder
    {
        $query = $this
            ->getModel()
            ->query()
            ->select([
                'id',
                'name',
                'slug',
                'sku',
                'price',
                'sale_price',
                'quantity',
                'category_id',
                'is_featured',
                'status',
                'order',
                'last_price_update_at',
                'created_at',
            ])
            ->with('category:id,name')
            ->orderByDesc('created_at');

        return $this->applyScopes($query);
    }

    public function columns(): array
    {
        return [
            IdColumn::make(),
            Column::make('name')
                ->title('Name')
                ->alignLeft(),
            Column::make('slug')
                ->title('Slug')
                ->alignLeft(),
            Column::make('sku')
                ->title('SKU')
                ->alignLeft(),
            FormattedColumn::make('category_id')
                ->title('Category')
                ->alignLeft()
                ->orderable(false)
                ->searchable(false)
                ->withEmptyState('-')
                ->getValueUsing(fn (FormattedColumn $column) => $column->getItem()->category?->name ?: '-'),
            Column::make('price')
                ->title('Price')
                ->alignRight()
                ->renderUsing(fn ($value) => number_format((float) $value, 0, '.', ',')),
            Column::make('sale_price')
                ->title('Sale Price')
                ->alignRight()
                ->renderUsing(fn ($value) => $value === null ? '-' : number_format((float) $value, 0, '.', ',')),
            Column::make('quantity')
                ->title('Qty')
                ->alignCenter(),
            Column::make('is_featured')
                ->title('Featured')
                ->type('boolean'),
            Column::make('order')
                ->title('Order')
                ->alignCenter(),
            Column::make('status')
                ->title('Status')
                ->alignCenter(),
            UpdatedAtColumn::make('last_price_update_at')->title('Last Price Update'),
            CreatedAtColumn::make(),
        ];
    }

    public function buttons(): array
    {
        return $this->addCreateButton(route('mer.products.create'), 'mer.home');
    }

    public function bulkActions(): array
    {
        return [
            DeleteBulkAction::make()->permission('mer.home'),
        ];
    }

    public function getFilters(): array
    {
        return [
            'name' => [
                'title' => 'Name',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'slug' => [
                'title' => 'Slug',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'sku' => [
                'title' => 'SKU',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => [
                    'published' => 'Published',
                    'draft' => 'Draft',
                    'pending' => 'Pending',
                ],
            ],
            'is_featured' => [
                'title' => 'Featured',
                'type' => 'select',
                'choices' => [
                    '1' => 'Featured',
                    '0' => 'Not featured',
                ],
            ],
            'category_id' => [
                'title' => 'Category ID',
                'type' => 'text',
                'validate' => 'integer',
            ],
        ];
    }

    public function getBulkChanges(): array
    {
        return [
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => [
                    'published' => 'Published',
                    'draft' => 'Draft',
                    'pending' => 'Pending',
                ],
                'validate' => 'required|in:published,draft,pending',
            ],
            'is_featured' => [
                'title' => 'Featured',
                'type' => 'select',
                'choices' => [
                    '1' => 'Featured',
                    '0' => 'Not featured',
                ],
                'validate' => 'required|in:0,1',
            ],
            'order' => [
                'title' => 'Order',
                'type' => 'number',
                'validate' => 'required|integer|min:0|max:100000',
            ],
        ];
    }
}
