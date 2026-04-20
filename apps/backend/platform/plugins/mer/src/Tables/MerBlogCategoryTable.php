<?php

namespace Botble\Mer\Tables;

use Botble\Mer\Models\MerBlogCategory;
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

class MerBlogCategoryTable extends MerAdminTable
{
    public function setup(): void
    {
        $this
            ->model(MerBlogCategory::class)
            ->addActions([
                Action::make('view')
                    ->route('mer.blog-categories.show')
                    ->label('View')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer.blog-categories.edit'),
                DeleteAction::make()->route('mer.blog-categories.destroy'),
            ]);
    }

    public function query(): Relation|Builder
    {
        $query = $this
            ->getModel()
            ->query()
            ->select([
                'id',
                'name',
                'slug',
                'description',
                'status',
                'created_at',
            ]);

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
            Column::make('description')
                ->title('Description')
                ->alignLeft(),
            StatusColumn::make(),
            CreatedAtColumn::make(),
        ];
    }

    public function buttons(): array
    {
        return $this->addCreateButton(route('mer.blog-categories.create'), 'mer.home');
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
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => [
                    'published' => 'Published',
                    'draft' => 'Draft',
                    'pending' => 'Pending',
                ],
            ],
        ];
    }

    public function getBulkChanges(): array
    {
        return [
            'name' => [
                'title' => 'Name',
                'type' => 'text',
                'validate' => 'required|max:255',
            ],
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
        ];
    }
}
