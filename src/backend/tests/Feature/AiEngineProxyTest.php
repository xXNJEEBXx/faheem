<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AiEngineProxyTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.ai_engine.url' => 'http://ai-engine.test:8001',
            'services.ai_engine.timeout' => 30,
        ]);
        Http::preventStrayRequests();
    }

    public function test_model_info_and_training_status_are_proxied(): void
    {
        Http::fake([
            'http://ai-engine.test:8001/api/v1/model/info' => Http::response([
                'status' => 'success',
                'info' => ['version' => 'Gen 2', 'elo' => 1016],
            ]),
            'http://ai-engine.test:8001/api/v1/model/guesser/info' => Http::response([
                'status' => 'success',
                'info' => ['version' => 'Gen 2', 'elo' => 984],
            ]),
            'http://ai-engine.test:8001/api/v1/training/status' => Http::response([
                'status' => 'success',
                'training' => ['generation' => 2, 'training_phase' => 'writer'],
            ]),
        ]);

        $this->getJson('/api/evolution/model/info')
            ->assertOk()
            ->assertJsonPath('info.version', 'Gen 2');

        $this->getJson('/api/evolution/model/guesser/info')
            ->assertOk()
            ->assertJsonPath('info.elo', 984);

        $this->getJson('/api/evolution/training/status')
            ->assertOk()
            ->assertJsonPath('training.training_phase', 'writer');
    }

    public function test_interact_and_guess_forward_validated_payloads(): void
    {
        Http::fake([
            'http://ai-engine.test:8001/api/v1/chat/interact' => Http::response([
                'status' => 'success',
                'reply' => 'هلا والله',
                'copied_tokens_count' => 1,
            ]),
            'http://ai-engine.test:8001/api/v1/chat/guess' => Http::response([
                'status' => 'success',
                'human_pct' => 64,
                'robot_pct' => 36,
                'leaning' => 'human',
                'should_terminate' => false,
            ]),
        ]);

        $this->postJson('/api/evolution/chat/interact', [
            'message' => 'هلا',
            'user_id' => 'human_evaluator_1',
            'use_context_copy' => true,
            'is_opening' => false,
            'history' => [
                ['sender' => 'USER1', 'content' => 'هلا', 'actual_sender' => 'human'],
            ],
        ])->assertOk()->assertJsonPath('reply', 'هلا والله');

        $this->postJson('/api/evolution/chat/guess', [
            'history' => [
                ['sender' => 'USER1', 'content' => 'هلا', 'actual_sender' => 'human'],
            ],
            'actual_sender' => 'human',
            'turn_count' => 1,
        ])->assertOk()->assertJsonPath('human_pct', 64);

        Http::assertSent(fn (ClientRequest $req) => $req->url() === 'http://ai-engine.test:8001/api/v1/chat/interact'
            && $req['message'] === 'هلا');
    }

    public function test_invalid_payloads_are_rejected_without_upstream_call(): void
    {
        $this->postJson('/api/evolution/chat/interact', [])->assertUnprocessable();
        $this->postJson('/api/evolution/chat/guess', ['history' => []])->assertUnprocessable();
        $this->postJson('/api/evolution/training/distill-simulate', ['rounds' => 99])->assertUnprocessable();

        Http::assertNothingSent();
    }

    public function test_reset_requires_valid_password(): void
    {
        config(['services.ai_engine.reset_password' => '123123']);

        $this->postJson('/api/evolution/training/reset', [])
            ->assertUnprocessable();

        $this->postJson('/api/evolution/training/reset', ['password' => 'wrong'])
            ->assertForbidden();

        Http::assertNothingSent();

        Http::fake([
            'http://ai-engine.test:8001/api/v1/training/reset' => Http::response([
                'status' => 'success',
                'training' => ['generation' => 1],
            ]),
        ]);

        $this->postJson('/api/evolution/training/reset', ['password' => '123123'])
            ->assertOk()
            ->assertJsonPath('status', 'success');
    }

    public function test_missing_url_or_connection_failure_returns_safe_503(): void
    {
        config([
            'services.ai_engine.url' => '',
            'services.ai_engine.reset_password' => '123123',
        ]);
        $this->getJson('/api/evolution/health')->assertStatus(503);
        Http::assertNothingSent();

        config(['services.ai_engine.url' => 'http://secret-internal-host:8001']);
        Http::fake(['*' => Http::failedConnection('secret-internal-host')]);
        $this->postJson('/api/evolution/training/reset', ['password' => '123123'])
            ->assertStatus(503)
            ->assertDontSee('secret-internal-host');
    }
}
