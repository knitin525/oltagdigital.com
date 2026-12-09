<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TurnstileService
{
    public function isEnabled(): bool
    {
        return ! empty(config('services.turnstile.site_key'))
            && ! empty(config('services.turnstile.secret_key'));
    }

    public function siteKey(): ?string
    {
        $key = trim((string) config('services.turnstile.site_key', ''));

        return $key !== '' ? $key : null;
    }

    public function verify(Request $request): bool
    {
        if (! $this->isEnabled()) {
            return true;
        }

        $token = trim((string) $request->input('cf-turnstile-response', ''));
        if ($token === '') {
            return false;
        }

        try {
            $response = Http::asForm()
                ->timeout(8)
                ->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', [
                    'secret' => config('services.turnstile.secret_key'),
                    'response' => $token,
                    'remoteip' => $request->ip(),
                ]);

            return $response->successful() && (bool) $response->json('success', false);
        } catch (\Throwable $e) {
            Log::warning('Cloudflare Turnstile verification error', ['error' => $e->getMessage()]);

            return false;
        }
    }
}
