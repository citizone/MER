<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Http/Controllers/API/MerAuthController.php';

use Botble\Mer\Http\Controllers\API\MerAuthController;
use Illuminate\Container\Container;
use Illuminate\Contracts\Routing\ResponseFactory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Facade;
use Mockery;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use PHPUnit\Framework\TestCase;

#[RunTestsInSeparateProcesses]
#[PreserveGlobalState(false)]
class AuthCredentialsTest extends TestCase
{
    private \Mockery\MockInterface $hasher;
    protected function setUp(): void
    {
        $app = new Container();
        Container::setInstance($app);
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication($app);
        $translator = Mockery::mock();
        $translator->shouldReceive('get')->andReturnUsing(fn ($key) => $key);
        $app->instance('translator', $translator);
        $responses = Mockery::mock(ResponseFactory::class);
        $responses->shouldReceive('json')->andReturnUsing(fn ($data, $status = 200) => new JsonResponse($data, $status));
        $app->instance(ResponseFactory::class, $responses);
        $validator = Mockery::mock();
        $validator->shouldReceive('fails')->andReturnFalse();
        $factory = Mockery::mock(\Illuminate\Validation\Factory::class);
        $factory->shouldReceive('make')->andReturn($validator);
        $app->instance('validator', $factory);
        $this->hasher = Mockery::mock(\Illuminate\Contracts\Hashing\Hasher::class);
        $app->instance('hash', $this->hasher);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        Facade::clearResolvedInstances();
        Facade::setFacadeApplication(null);
        Container::setInstance(null);
    }

    #[DataProvider('formerBypassPasswords')]
    public function test_known_passwords_cannot_bypass_the_stored_hash(string $password): void
    {
        $user = (object) ['password' => 'stored-password-hash'];
        $users = Mockery::mock('alias:Botble\ACL\Models\User');
        $users->shouldReceive('query', 'where')->andReturnSelf();
        $users->shouldReceive('first')->once()->andReturn($user);
        $this->hasher->shouldReceive('check')->once()->with($password, $user->password)->andReturnFalse();
        $request = Request::create('/api/v2/auth/login', 'POST', ['login' => 'admin', 'password' => $password, 'type' => 'admin']);
        self::assertSame(401, (new MerAuthController())->login($request)->getStatusCode());
        self::assertSame('stored-password-hash', $user->password);
    }

    public static function formerBypassPasswords(): array
    {
        return [['admin'], ['12345678']];
    }

    public function test_valid_staff_credentials_issue_scoped_tokens_without_wildcard(): void
    {
        $user = Mockery::mock();
        foreach (['id' => 7, 'name' => 'Staff', 'email' => 'staff@example.test', 'password' => 'stored-password-hash'] as $key => $value) $user->$key = $value;
        $user->shouldReceive('isSuperUser')->andReturnFalse();
        $user->shouldReceive('hasPermission')->with('mer.index')->andReturnTrue();
        $user->shouldReceive('createToken')->once()->with('mer-api-token', ['read', 'write', 'delete'])->andReturn((object) ['plainTextToken' => 'test-token']);
        $users = Mockery::mock('alias:Botble\ACL\Models\User');
        $users->shouldReceive('query', 'where')->andReturnSelf();
        $users->shouldReceive('first')->andReturn($user);
        $this->hasher->shouldReceive('check')->with('correct-password', $user->password)->andReturnTrue();
        $request = Request::create('/api/v2/auth/login', 'POST', ['login' => 'staff@example.test', 'password' => 'correct-password', 'type' => 'admin']);
        $response = (new MerAuthController())->login($request);
        self::assertSame(200, $response->getStatusCode());
        self::assertNotContains('*', $response->getData(true)['data']['abilities']);
    }
}
