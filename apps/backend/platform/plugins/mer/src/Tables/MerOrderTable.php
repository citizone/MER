<?php

namespace Botble\Mer\Tables;

use Botble\Base\Facades\Html;
use Botble\Mer\Models\MerOrder;
use Botble\Table\Actions\Action;
use Botble\Table\Actions\DeleteAction;
use Botble\Table\Actions\EditAction;
use Botble\Table\BulkActions\DeleteBulkAction;
use Botble\Table\Columns\Column;
use Botble\Table\Columns\CreatedAtColumn;
use Botble\Table\Columns\IdColumn;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;

class MerOrderTable extends MerAdminTable
{
    public function setup(): void
    {
        $this
            ->model(MerOrder::class)
            ->addActions([
                Action::make('view')
                    ->route('mer-order-list.edit')
                    ->label('View')
                    ->icon('ti ti-eye')
                    ->color('info'),
                EditAction::make()->route('mer-order-list.edit'),
                DeleteAction::make()->route('mer-order-list.destroy'),
            ]);
    }

    public function query(): Relation|Builder
    {
        $query = $this
            ->getModel()
            ->query()
            ->select([
                'id',
                'order_code',
                'customer_name',
                'customer_phone',
                'total',
                'status',
                'payment_status',
                'commission_status',
                'created_at',
            ])
            ->orderByDesc('id');

        return $this->applyScopes($query);
    }

    public function columns(): array
    {
        return [
            IdColumn::make(),
            Column::make('order_code')
                ->title('Mã đơn')
                ->alignLeft(),
            Column::make('customer_name')
                ->title('Khách hàng')
                ->alignLeft(),
            Column::make('customer_phone')
                ->title('SĐT')
                ->alignLeft(),
            Column::make('total')
                ->title('Tổng tiền')
                ->alignLeft()
                ->renderUsing(fn($value) => number_format($value) . 'đ'),
            Column::make('status')
                ->title('Trạng thái')
                ->alignLeft()
                ->renderUsing(function($value, $record) {
                    $colors = [
                        'pending' => 'warning',
                        'confirmed' => 'info',
                        'processing' => 'primary',
                        'shipping' => 'info',
                        'completed' => 'success',
                        'canceled' => 'danger',
                    ];
                    $color = $colors[$value] ?? 'secondary';
                    $label = $record->status_label ?? $value;
                    return Html::tag('span', $label, ['class' => 'badge bg-' . $color])->toHtml();
                }),
            Column::make('payment_status')
                ->title('Thanh toán')
                ->alignLeft()
                ->renderUsing(function($value, $record) {
                    $colors = [
                        'unpaid' => 'warning',
                        'paid' => 'success',
                        'refunded' => 'danger',
                    ];
                    $color = $colors[$value] ?? 'secondary';
                    $label = $record->payment_status_label ?? $value;
                    return Html::tag('span', $label, ['class' => 'badge bg-' . $color])->toHtml();
                }),
            Column::make('commission_status')
                ->title('Hoa hồng')
                ->alignLeft()
                ->renderUsing(function ($value, $record) {
                    $colors = [
                        'pending' => 'warning',
                        'approved' => 'success',
                        'canceled' => 'danger',
                        'not_applicable' => 'secondary',
                    ];
                    $color = $colors[$value] ?? 'secondary';
                    $label = $record->commission_status_label ?? ucfirst((string) $value);

                    return Html::tag('span', $label, ['class' => 'badge bg-' . $color])->toHtml();
                }),
            CreatedAtColumn::make(),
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
            'order_code' => [
                'title' => 'Mã đơn',
                'type' => 'text',
                'validate' => 'max:120',
            ],
            'customer_name' => [
                'title' => 'Khách hàng',
                'type' => 'text',
                'validate' => 'max:255',
            ],
            'customer_phone' => [
                'title' => 'SĐT',
                'type' => 'text',
                'validate' => 'max:20',
            ],
            'status' => [
                'title' => 'Trạng thái đơn',
                'type' => 'select',
                'choices' => [
                    'pending' => 'Chờ xác nhận',
                    'confirmed' => 'Đã xác nhận',
                    'processing' => 'Đang xử lý',
                    'shipping' => 'Đang giao hàng',
                    'completed' => 'Hoàn thành',
                    'canceled' => 'Đã hủy',
                ],
            ],
            'payment_status' => [
                'title' => 'Trạng thái thanh toán',
                'type' => 'select',
                'choices' => [
                    'unpaid' => 'Chưa thanh toán',
                    'paid' => 'Đã thanh toán',
                    'refunded' => 'Đã hoàn tiền',
                ],
            ],
            'commission_status' => [
                'title' => 'Hoa hồng',
                'type' => 'select',
                'choices' => [
                    'pending' => 'Pending',
                    'approved' => 'Approved',
                    'canceled' => 'Canceled',
                    'not_applicable' => 'Not applicable',
                ],
            ],
        ];
    }

    public function getBulkChanges(): array
    {
        return [
            'status' => [
                'title' => 'Trạng thái đơn',
                'type' => 'select',
                'choices' => [
                    'pending' => 'Chờ xác nhận',
                    'confirmed' => 'Đã xác nhận',
                    'processing' => 'Đang xử lý',
                    'shipping' => 'Đang giao hàng',
                    'completed' => 'Hoàn thành',
                    'canceled' => 'Đã hủy',
                ],
                'validate' => 'required|in:pending,confirmed,processing,shipping,completed,canceled',
            ],
            'payment_status' => [
                'title' => 'Trạng thái thanh toán',
                'type' => 'select',
                'choices' => [
                    'unpaid' => 'Chưa thanh toán',
                    'paid' => 'Đã thanh toán',
                    'refunded' => 'Đã hoàn tiền',
                ],
                'validate' => 'required|in:unpaid,paid,refunded',
            ],
            'commission_status' => [
                'title' => 'Trạng thái hoa hồng',
                'type' => 'select',
                'choices' => [
                    'pending' => 'Pending',
                    'approved' => 'Approved',
                    'canceled' => 'Canceled',
                    'not_applicable' => 'Not applicable',
                ],
                'validate' => 'required|in:pending,approved,canceled,not_applicable',
            ],
        ];
    }
}
