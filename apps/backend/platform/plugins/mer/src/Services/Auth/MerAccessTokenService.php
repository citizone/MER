<?php

namespace Botble\Mer\Services\Auth;

use Botble\Mer\Models\MerAccessToken;
use Botble\Mer\Models\MerCustomer;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class MerAccessTokenService
{
    public function issueToken(
        MerCustomer $customer,
        string $name = 'auth-token',
        array $abilities = ['*'],
        ?Carbon $expiresAt = null,
        ?Request $request = null
    ): string {
        $plainToken = Str::random(80);
        $hash = hash('sha256', $plainToken);

        $token = MerAccessToken::query()->create([
            'customer_id' => (int) $customer->getKey(),
            'name' => $this->normalizeTokenName($name),
            'token' => $hash,
            'abilities' => $abilities,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
            'expires_at' => $expiresAt,
        ]);

        return $token->getKey() . '|' . $plainToken;
    }

    public function resolveFromBearerToken(?string $bearerToken): ?MerAccessToken
    {
        $token = trim((string) $bearerToken);

        if ($token === '') {
            return null;
        }

        [$id, $plainTextToken] = $this->parsePlainToken($token);
        $hashedToken = hash('sha256', $plainTextToken);

        $query = MerAccessToken::query()
            ->with('customer')
            ->where('token', $hashedToken)
            ->whereNull('revoked_at');

        if ($id !== null) {
            $query->whereKey($id);
        }

        /** @var MerAccessToken|null $accessToken */
        $accessToken = $query->first();

        if (! $accessToken) {
            return null;
        }

        if ($accessToken->isExpired()) {
            $accessToken->forceFill(['revoked_at' => now()])->save();

            return null;
        }

        $customer = $accessToken->customer;

        if (! $customer instanceof MerCustomer) {
            return null;
        }

        $accessToken->forceFill(['last_used_at' => now()])->save();

        return $accessToken;
    }

    public function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $requestUser = $request->user();

        if ($requestUser instanceof MerCustomer) {
            return $requestUser;
        }

        $accessToken = $this->resolveFromBearerToken($request->bearerToken());

        if (! $accessToken) {
            return null;
        }

        $customer = $accessToken->customer;

        if (! $customer instanceof MerCustomer) {
            return null;
        }

        $customer->setCurrentAccessToken($accessToken);

        return $customer;
    }

    public function revokeCurrentToken(Request $request): void
    {
        $currentToken = $this->resolveCurrentTokenFromRequest($request);

        if (! $currentToken) {
            return;
        }

        $currentToken->forceFill([
            'revoked_at' => now(),
        ])->save();
    }

    public function revokeOtherTokens(MerCustomer $customer, ?int $exceptTokenId = null): void
    {
        $query = $customer->tokens();

        if ($exceptTokenId !== null) {
            $query->whereKeyNot($exceptTokenId);
        }

        $query->whereNull('revoked_at')->update([
            'revoked_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function resolveCurrentTokenFromRequest(Request $request): ?MerAccessToken
    {
        $token = $request->attributes->get('mer_access_token');

        return $token instanceof MerAccessToken ? $token : null;
    }

    protected function normalizeTokenName(string $name): string
    {
        $normalized = trim($name);

        return $normalized !== '' ? mb_substr($normalized, 0, 100) : 'auth-token';
    }

    /**
     * @return array{0:int|null,1:string}
     */
    protected function parsePlainToken(string $plainToken): array
    {
        if (! str_contains($plainToken, '|')) {
            return [null, $plainToken];
        }

        [$possibleId, $tokenPart] = explode('|', $plainToken, 2);
        $id = ctype_digit($possibleId) ? (int) $possibleId : null;

        return [$id, $tokenPart];
    }
}
