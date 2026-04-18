<?php

namespace Botble\Mer\Tables;

use Botble\Mer\Models\MerBlogPost;
use Botble\Table\Actions\Action;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\Actions\EditAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\Column;
use Botble\Table\Columns\IdColumn;
use Botble\Table\Columns\StatusColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Carbon;
use Throwable;

class MerBlogPostTable extends MerAdminTable
{
    public function setup(): void
    {
        $this
            ->model(MerBlogPost::class)
            ->addActions([
                Action::make('view')
                    ->route('mer.blog-posts.edit')
                    ->label('View')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer.blog-posts.edit'),
                DeleteAction::make()->route('mer.blog-posts.destroy'),
            ]);
    }

    public function query(): Relation|Builder
    {
        $query = $this
            ->getModel()
            ->query()
            ->select([
                'id',
                'title',
                'slug',
                'author_name',
                'status',
                'is_featured',
                'published_at',
                'created_at',
            ]);

        return $this->applyScopes($query);
    }

    public function columns(): array
    {
        return [
            IdColumn::make(),
            Column::make('title')
                ->title('Title')
                ->alignLeft(),
            Column::make('slug')
                ->title('Slug')
                ->alignLeft(),
            Column::make('author_name')
                ->title('Author')
                ->alignLeft(),
            Column::make('is_featured')
                ->title('Featured')
                ->alignCenter()
                ->width(80),
            StatusColumn::make(),
            Column::make('published_at')
                ->title('Published')
                ->alignLeft()
                ->renderUsing(fn ($value) => $this->formatDisplayDate($value)),
            Column::make('created_at')
                ->title('Created')
                ->alignLeft()
                ->renderUsing(fn ($value) => $this->formatDisplayDate($value)),
        ];
    }

    public function buttons(): array
    {
        return $this->addCreateButton(route('mer.blog-posts.create'), 'mer.home');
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
            'title' => [
                'title' => 'Title',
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
            'title' => [
                'title' => 'Title',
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

    protected function formatDisplayDate(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '-';
        }

        try {
            return Carbon::parse($value)->format('d/m/Y');
        } catch (Throwable) {
            return (string) $value;
        }
    }
}
