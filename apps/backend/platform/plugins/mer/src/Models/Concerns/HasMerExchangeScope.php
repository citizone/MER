<?php

namespace Botble\Mer\Models\Concerns;

use Botble\Mer\Support\MerExchangeContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

trait HasMerExchangeScope
{
    /**
     * @var array<string, bool>
     */
    protected static array $merExchangeColumnCache = [];

    public static function bootHasMerExchangeScope(): void
    {
        static::addGlobalScope('mer_exchange', function (Builder $builder): void {
            $context = app(MerExchangeContext::class);

            if (! $context->has()) {
                return;
            }

            $model = $builder->getModel();
            $table = $model->getTable();

            if (! static::tableHasExchangeColumn($table)) {
                return;
            }

            $builder->where($table . '.exchange_id', $context->get());
        });

        static::creating(function (Model $model): void {
            if (! static::tableHasExchangeColumn($model->getTable())) {
                return;
            }

            if (! empty($model->getAttribute('exchange_id'))) {
                return;
            }

            $context = app(MerExchangeContext::class);

            if ($context->has()) {
                $model->setAttribute('exchange_id', $context->get());
            }
        });
    }

    protected static function tableHasExchangeColumn(string $table): bool
    {
        if (array_key_exists($table, static::$merExchangeColumnCache)) {
            return static::$merExchangeColumnCache[$table];
        }

        return static::$merExchangeColumnCache[$table] = Schema::hasTable($table)
            && Schema::hasColumn($table, 'exchange_id');
    }
}
