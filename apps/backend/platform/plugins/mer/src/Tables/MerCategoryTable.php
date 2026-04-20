<?php

namespace Botble\Mer\Tables;

use Botble\Mer\Models\MerCategory;
use Botble\Table\Actions\Action;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\Actions\EditAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\Column;
use Botble\Table\Columns\CreatedAtColumn;
use Botble\Table\Columns\IdColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;

class MerCategoryTable extends MerAdminTable
{
    public function setup(): void
    {
        $this
            ->model(MerCategory::class)
            ->addActions([
                Action::make('view')
                    ->route('mer.categories.edit')
                    ->label('View')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer.categories.edit'),
                DeleteAction::make()->route('mer.categories.destroy'),
            ]);
    }

    public function query(): Relation|Builder
    {
        return $this->applyScopes(
            $this->getModel()->query()->select(['id', 'name', 'slug', 'status', 'order', 'created_at'])
        );
    }

    public function columns(): array
    {
        return [
            IdColumn::make(),
            Column::make('name')->title('Name')->alignLeft(),
            Column::make('slug')->title('Slug')->alignLeft(),
            Column::make('status')->title('Status')->alignCenter()->width(100),
            Column::make('order')->title('Order')->alignCenter()->width(80),
            CreatedAtColumn::make(),
        ];
    }

    public function buttons(): array
    {
        return $this->addCreateButton(route('mer.categories.create'), 'mer.categories.index');
    }

    public function bulkActions(): array
    {
        return [
            DeleteBulkAction::make()->permission('mer.categories.index'),
        ];
    }

    public function getFilters(): array
    {
        return [
            'name' => ['title' => 'Name', 'type' => 'text', 'validate' => 'max:255'],
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => ['active' => 'Active', 'inactive' => 'Inactive'],
            ],
        ];
    }

    public function getBulkChanges(): array
    {
        return [
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => ['active' => 'Active', 'inactive' => 'Inactive'],
                'validate' => 'required|in:active,inactive',
            ],
        ];
    }
}
