<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Models\MerApiKey;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PermissionController extends BaseController
{
    public function index(Request $request): View
    {
        $this->pageTitle(trans('plugins/mer::mer.permissions_title'));

        $perPage = (int) $request->input('per_page', 10);
        if ($perPage < 5 || $perPage > 200) {
            $perPage = 10;
        }

        $keys = MerApiKey::query()->orderByDesc('id')->paginate($perPage)->withQueryString();

        $roles = MerShellController::roles();

        return view('plugins/mer::permissions', compact('keys', 'roles'));
    }

    public function store(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'permissions' => ['nullable', 'array'],
        ]);

        $key = 'mer_pk_' . strtolower(Str::random(32));
        $secret = 'mer_sk_' . strtolower(Str::random(48));

        MerApiKey::query()->create([
            'name' => $validated['name'],
            'key' => $key,
            'secret' => $secret,
            'permissions' => $validated['permissions'] ?? ['read'],
            'status' => 'active',
        ]);

        return $response
            ->setMessage(trans('plugins/mer::mer.api_key_created_success'));
    }

    public function destroy(int|string $id, BaseHttpResponse $response): BaseHttpResponse
    {
        $key = MerApiKey::query()->findOrFail($id);
        $key->delete();

        return $response
            ->setMessage(trans('plugins/mer::mer.api_key_revoked_success'));
    }
}
