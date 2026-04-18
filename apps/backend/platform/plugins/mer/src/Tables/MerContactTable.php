<?php

namespace Botble\Mer\Tables;

use Botble\Base\Facades\BaseHelper;
use Botble\Base\Facades\Html;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Models\Contact;
use Botble\Table\Actions\Action;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\Actions\EditAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\CreatedAtColumn;
use Botble\Table\Columns\FormattedColumn;
use Botble\Table\Columns\IdColumn;
use Botble\Table\Columns\StatusColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Str;

class MerContactTable extends MerAdminTable
{
    public function setup(): void
    {
        $this->defaultSortColumnName = 'created_at';

        $this
            ->model(Contact::class)
            ->setOption('class', 'table card-table table-vcenter table-hover mer-data-table mer-contact-table')
            ->addActions([
                Action::make('view')
                    ->route('mer.contact.show')
                    ->label('Open')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer.contact.edit'),
                DeleteAction::make()->route('mer.contact.destroy'),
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
                'email',
                'phone',
                'subject',
                'content',
                'status',
                'created_at',
            ]);

        return $this->applyScopes($query);
    }

    public function columns(): array
    {
        return [
            IdColumn::make(),
            FormattedColumn::make('name')
                ->title('Contact')
                ->alignLeft()
                ->renderUsing(function (FormattedColumn $column) {
                    $item = $column->getItem();

                    if ($this->isExportingToCSV() || $this->isExportingToExcel()) {
                        return trim(
                            implode(' | ', array_filter([
                                (string) ($item->name ?: ''),
                                (string) ($item->email ?: ''),
                                (string) ($item->phone ?: ''),
                            ]))
                        );
                    }

                    $name = BaseHelper::clean((string) ($item->name ?: 'N/A'));
                    $email = BaseHelper::clean((string) ($item->email ?: 'N/A'));
                    $phone = BaseHelper::clean((string) ($item->phone ?: 'No phone'));

                    return Html::tag(
                        'div',
                        Html::tag('div', $name, ['class' => 'fw-semibold text-dark']) .
                        Html::tag('div', $email, ['class' => 'text-muted small']) .
                        Html::tag('div', $phone, ['class' => 'text-muted small']),
                        ['class' => 'mer-contact-meta']
                    );
                }),
            FormattedColumn::make('subject')
                ->title('Subject')
                ->alignLeft()
                ->renderUsing(function (FormattedColumn $column) {
                    $subject = trim((string) ($column->getItem()->subject ?? ''));

                    if ($this->isExportingToCSV() || $this->isExportingToExcel()) {
                        return $subject;
                    }

                    if ($subject === '') {
                        return Html::tag('span', 'No subject', ['class' => 'text-muted']);
                    }

                    return Html::tag('span', BaseHelper::clean($subject), ['class' => 'fw-medium text-dark']);
                }),
            FormattedColumn::make('content')
                ->title('Message')
                ->alignLeft()
                ->renderUsing(function (FormattedColumn $column) {
                    $content = trim((string) ($column->getItem()->content ?? ''));

                    if ($this->isExportingToCSV() || $this->isExportingToExcel()) {
                        return $content;
                    }

                    if ($content === '') {
                        return Html::tag('span', 'No message', ['class' => 'text-muted']);
                    }

                    $normalized = preg_replace('/\s+/u', ' ', $content) ?: $content;

                    return Html::tag('span', BaseHelper::clean(Str::limit($normalized, 160)), [
                        'class' => 'd-inline-block text-muted',
                        'title' => BaseHelper::clean($content),
                    ]);
                }),
            StatusColumn::make(),
            CreatedAtColumn::make()->title('Submitted At'),
        ];
    }

    public function buttons(): array
    {
        return [];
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
            'email' => [
                'title' => 'Email',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'phone' => [
                'title' => 'Phone',
                'type' => 'text',
                'validate' => 'max:50',
            ],
            'subject' => [
                'title' => 'Subject',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => ContactStatusEnum::labels(),
            ],
        ];
    }

    public function getBulkChanges(): array
    {
        return [
            'status' => [
                'title' => 'Status',
                'type' => 'select',
                'choices' => ContactStatusEnum::labels(),
                'validate' => 'required',
            ],
        ];
    }
}
