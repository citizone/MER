<?php

namespace Botble\Mer\Tables;

use Botble\Mer\Models\MerApiLog;
use Botble\Table\Abstracts\TableAbstract;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\Column;
use Botble\Table\Columns\CreatedAtColumn;
use Botble\Table\Columns\FormattedColumn;
use Botble\Table\Columns\IdColumn;
use Botble\Table\HeaderActions\HeaderAction;
use Illuminate\Database\Eloquent\Builder;

class MerApiLogTable extends TableAbstract
{
    public function setup(): void
    {
        $this->defaultSortColumnName = 'id';

        $this
            ->model(MerApiLog::class)
            ->addColumns([
                IdColumn::make(),
                FormattedColumn::make('method')
                    ->title(trans('plugins/mer::mer.method'))
                    ->alignCenter()
                    ->getValueUsing(function (FormattedColumn $column) {
                        $method = strtoupper($column->getItem()->method);
                        $color = match ($method) {
                            'GET' => 'success',
                            'POST' => 'primary',
                            'PUT' => 'warning',
                            'DELETE' => 'danger',
                            default => 'secondary',
                        };

                        return sprintf('<span class="badge bg-%s text-%s-fg">%s</span>', $color, $color, $method);
                    }),
                FormattedColumn::make('path')
                    ->title(trans('plugins/mer::mer.path'))
                    ->alignStart()
                    ->getValueUsing(function (FormattedColumn $column) {
                        return sprintf('<code>%s</code>', e($column->getItem()->path));
                    }),
                FormattedColumn::make('status_code')
                    ->title(trans('plugins/mer::mer.status_code'))
                    ->alignCenter()
                    ->getValueUsing(function (FormattedColumn $column) {
                        $status = $column->getItem()->status_code;
                        $color = match (true) {
                            $status >= 200 && $status < 300 => 'success',
                            $status >= 300 && $status < 400 => 'info',
                            $status >= 400 && $status < 500 => 'warning',
                            $status >= 500 => 'danger',
                            default => 'secondary',
                        };

                        return sprintf('<span class="badge bg-%s text-%s-fg">%d</span>', $color, $color, $status);
                    }),
                FormattedColumn::make('response_time')
                    ->title(trans('plugins/mer::mer.response_time'))
                    ->alignEnd()
                    ->getValueUsing(function (FormattedColumn $column) {
                        return sprintf('%.2f ms', $column->getItem()->response_time);
                    }),
                Column::make('ip_address')
                    ->title(trans('plugins/mer::mer.ip_address')),
                CreatedAtColumn::make(),
            ])
            ->addHeaderActions([
                HeaderAction::make('clear')
                    ->label(trans('plugins/mer::mer.clear_all_logs'))
                    ->icon('ti ti-trash')
                    ->url(route('mer.logs.clear'))
                    ->attributes([
                        'class' => 'btn-danger',
                        'onclick' => sprintf("return confirm('%s')", trans('plugins/mer::mer.confirm_clear_all_logs')),
                    ]),
            ])
            ->addAction(DeleteAction::make()->route('mer.logs.destroy'))
            ->addBulkAction(DeleteBulkAction::make()->permission('mer.logs.destroy'))
            ->queryUsing(function (Builder $query): void {
                $query->select([
                    'id',
                    'method',
                    'path',
                    'status_code',
                    'response_time',
                    'ip_address',
                    'created_at',
                ]);
            });
    }
}
