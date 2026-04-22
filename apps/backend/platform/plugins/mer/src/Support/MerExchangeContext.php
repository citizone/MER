<?php

namespace Botble\Mer\Support;

class MerExchangeContext
{
    protected ?int $exchangeId = null;

    public function set(?int $exchangeId): void
    {
        $normalized = $exchangeId !== null ? (int) $exchangeId : null;
        $this->exchangeId = $normalized && $normalized > 0 ? $normalized : null;
    }

    public function get(): ?int
    {
        return $this->exchangeId;
    }

    public function has(): bool
    {
        return $this->exchangeId !== null && $this->exchangeId > 0;
    }

    public function clear(): void
    {
        $this->exchangeId = null;
    }
}
