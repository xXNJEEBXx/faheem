<?php

use App\Http\Controllers\AdminAuthController;
use App\Http\Controllers\AiEngineController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\GeminiController;
use App\Http\Middleware\EnsureAdmin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

// The deployed frontend and API are on different sites. Admin access uses
// short-lived bearer tokens held only in browser memory, without cookies.
Route::prefix('admin')->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)->group(function () {
    Route::post('/login', [AdminAuthController::class, 'login'])->middleware('throttle:5,1');
    Route::middleware(['auth:sanctum', EnsureAdmin::class])->group(function () {
        Route::post('/register', [AdminAuthController::class, 'register'])->middleware('throttle:10,1');
        Route::post('/logout', [AdminAuthController::class, 'logout']);
    });
});

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::prefix('chat')->group(function () {
    Route::post('/start', [ChatController::class, 'startConversation']);
    Route::post('/generate', [GeminiController::class, 'generate'])->middleware('throttle:gemini');
    Route::post('/message', [ChatController::class, 'sendMessage']);
    Route::post('/challenge', [ChatController::class, 'submitChallengeResult']);
    Route::get('/history', [ChatController::class, 'getConversationHistory']);
    Route::get('/challenges', [ChatController::class, 'getAllChallenges'])
        ->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)
        ->middleware(['auth:sanctum', EnsureAdmin::class]);
    Route::delete('/challenges/{id}', [ChatController::class, 'deleteChallenge'])
        ->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)
        ->middleware(['auth:sanctum', EnsureAdmin::class]);
    Route::delete('/challenges', [ChatController::class, 'deleteAllChallenges'])
        ->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)
        ->middleware(['auth:sanctum', EnsureAdmin::class]);
});

// Faheem Evolution Lab (isolated proxy to the Python FastAPI + PyTorch AI Engine)
Route::prefix('evolution')->withoutMiddleware(EnsureFrontendRequestsAreStateful::class)->group(function () {
    Route::get('/health', [AiEngineController::class, 'health']);
    Route::get('/model/info', [AiEngineController::class, 'modelInfo']);
    Route::get('/model/guesser/info', [AiEngineController::class, 'guesserInfo']);
    Route::get('/training/status', [AiEngineController::class, 'trainingStatus']);
    Route::post('/chat/interact', [AiEngineController::class, 'interact']);
    Route::post('/chat/guess', [AiEngineController::class, 'guess']);
    Route::post('/training/reset', [AiEngineController::class, 'reset']);
    Route::post('/training/distill-simulate', [AiEngineController::class, 'distill']);
});
