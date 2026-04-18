<?php

namespace Botble\Mer\Tables;

use Botble\Base\Contracts\BaseModel;
use Botble\Table\Abstracts\TableAbstract;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\View\Factory;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\Response;

abstract class MerAdminTable extends TableAbstract
{
    protected int $pageLength = 10;

    public function booted(): void
    {
        $this->setView('plugins/mer::table.professional-table');
        $this->setOption('class', 'table card-table table-vcenter table-hover mer-data-table');
    }

    public function html()
    {
        return parent::html()->parameters([
            'lengthMenu' => [
                [5, 10, 20, 30, 50, 100, -1],
                [5, 10, 20, 30, 50, 100, trans('core/base::tables.all')],
            ],
            'pageLength' => $this->pageLength,
            'searchDelay' => 220,
        ]);
    }

    public function getDefaultButtons(): array
    {
        $buttons = parent::getDefaultButtons();

        foreach (['reload', 'visibility'] as $button) {
            if (! in_array($button, $buttons, true)) {
                $buttons[] = $button;
            }
        }

        return array_values(array_unique($buttons));
    }

    public function renderProfessional(array $context = [], array $data = [], array $mergeData = []): View|Factory|Response
    {
        $data['merContext'] = $this->buildProfessionalContext($context);

        return $this->renderTable($data, $mergeData);
    }

    protected function buildProfessionalContext(array $context): array
    {
        $defaults = [
            'title' => $this->resolveDefaultTitle(),
            'subtitle' => 'Manage data with filters, auto-search, sortable columns, and quick actions.',
            'breadcrumbs' => [
                [
                    'label' => 'MER',
                    'url' => route('mer.index'),
                ],
                [
                    'label' => $this->resolveDefaultTitle(),
                ],
            ],
            'stats' => $this->defaultStats(),
            'filter_title' => 'Filters & search',
            'filter_hint' => 'Use quick search, sort by any column, and toggle visible columns based on your workflow.',
        ];

        return array_replace_recursive($defaults, $context);
    }

    protected function resolveDefaultTitle(): string
    {
        $name = class_basename(static::class);
        $name = (string) Str::of($name)
            ->replaceStart('Mer', '')
            ->replaceEnd('Table', '')
            ->snake()
            ->replace('_', ' ')
            ->title();

        return $name !== '' ? $name : 'Data';
    }

    protected function defaultStats(): array
    {
        $model = $this->getModel();

        if (! $model instanceof Model && ! $model instanceof BaseModel) {
            return [];
        }

        $table = $model->getTable();

        try {
            $stats = [
                [
                    'label' => 'Total records',
                    'value' => number_format((int) $model->newQuery()->count()),
                    'icon' => 'ti ti-database',
                    'tone' => 'primary',
                ],
            ];

            if (Schema::hasColumn($table, 'created_at')) {
                $stats[] = [
                    'label' => 'Today',
                    'value' => number_format((int) $model->newQuery()->whereDate('created_at', today())->count()),
                    'icon' => 'ti ti-calendar-event',
                    'tone' => 'info',
                ];

                $stats[] = [
                    'label' => 'Last 7 days',
                    'value' => number_format((int) $model->newQuery()->where('created_at', '>=', now()->subDays(7))->count()),
                    'icon' => 'ti ti-trending-up',
                    'tone' => 'success',
                ];
            }

            if (Schema::hasColumn($table, 'status')) {
                $topStatus = $model->newQuery()
                    ->selectRaw('status, COUNT(*) as aggregate')
                    ->groupBy('status')
                    ->orderByDesc('aggregate')
                    ->first();

                if ($topStatus) {
                    $stats[] = [
                        'label' => 'Top status',
                        'value' => (string) Str::of((string) $topStatus->status)->replace('_', ' ')->title() . ': ' . number_format((int) $topStatus->aggregate),
                        'icon' => 'ti ti-flag-2',
                        'tone' => 'warning',
                    ];
                }
            }

            return array_slice($stats, 0, 4);
        } catch (\Throwable) {
            return [];
        }
    }
}
