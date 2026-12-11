<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class AiEngineController extends Controller
{
    public function health(): JsonResponse
    {
        return $this->proxyGet('/health');
    }

    public function modelInfo(): JsonResponse
    {
        return $this->proxyGet('/api/v1/model/info');
    }

    public function guesserInfo(): JsonResponse
    {
        return $this->proxyGet('/api/v1/model/guesser/info');
    }

    public function trainingStatus(): JsonResponse
    {
        return $this->proxyGet('/api/v1/training/status');
    }

    public function interact(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'message' => ['required', 'string', 'max:2000'],
            'user_id' => ['required', 'string', 'max:120'],
            'history' => ['nullable', 'array', 'max:50'],
            'history.*.sender' => ['required_with:history', 'string', 'max:64'],
            'history.*.content' => ['required_with:history', 'string', 'max:2000'],
            'history.*.actual_sender' => ['nullable', 'string', 'in:human,generator'],
            'use_context_copy' => ['sometimes', 'boolean'],
            'is_opening' => ['sometimes', 'boolean'],
        ]);

        return $this->proxyPost('/api/v1/chat/interact', $payload);
    }

    public function guess(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'history' => ['required', 'array', 'min:1', 'max:50'],
            'history.*.sender' => ['required', 'string', 'max:64'],
            'history.*.content' => ['required', 'string', 'max:2000'],
            'history.*.actual_sender' => ['nullable', 'string', 'in:human,generator'],
            'actual_sender' => ['nullable', 'string', 'in:human,generator'],
            'turn_count' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        return $this->proxyPost('/api/v1/chat/guess', $payload);
    }

    public function reset(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'password' => ['required', 'string', 'max:128'],
        ]);

        $expectedPassword = (string) config('services.ai_engine.reset_password', '123123');
        if ($expectedPassword === '' || ! hash_equals($expectedPassword, (string) $payload['password'])) {
            return response()->json([
                'message' => 'Invalid reset password.',
            ], 403);
        }

        return $this->proxyPost('/api/v1/training/reset', [
            'password' => (string) $payload['password'],
        ]);
    }

    public function distill(Request $request): JsonResponse
    {
        $payload = $request->validate([
            'rounds' => ['sometimes', 'integer', 'min:1', 'max:10'],
        ]);

        return $this->proxyPost('/api/v1/training/distill-simulate', [
            'rounds' => $payload['rounds'] ?? 5,
        ]);
    }

    private function proxyGet(string $path): JsonResponse
    {
        return $this->forward('get', $path);
    }

    private function proxyPost(string $path, array $payload): JsonResponse
    {
        return $this->forward('post', $path, $payload);
    }

    private function forward(string $method, string $path, array $payload = []): JsonResponse
    {
        $baseUrl = rtrim((string) config('services.ai_engine.url', ''), '/');
        if ($baseUrl === '') {
            return response()->json([
                'message' => 'Evolution Lab AI Engine is not configured.',
            ], 503);
        }

        $timeout = max(5, (int) config('services.ai_engine.timeout', 60));
        $url = $baseUrl.$path;

        try {
            $client = Http::connectTimeout(5)->timeout($timeout)->acceptJson();
            $response = $method === 'post'
                ? $client->post($url, $payload)
                : $client->get($url);
        } catch (ConnectionException) {
            return response()->json([
                'message' => 'Evolution Lab AI Engine is temporarily unavailable.',
            ], 503);
        }

        if (! $response->successful()) {
            return response()->json([
                'message' => 'Evolution Lab AI Engine returned an error.',
            ], $response->status() >= 500 ? 503 : $response->status());
        }

        $decoded = $response->json();
        if (! is_array($decoded)) {
            return response()->json([
                'message' => 'Evolution Lab AI Engine returned an invalid response.',
            ], 503);
        }

        return response()->json($decoded)->header('Cache-Control', 'no-store');
    }
}
