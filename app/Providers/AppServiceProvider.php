<?php

namespace App\Providers;

use App\Models\Order;
use App\Policies\OrderPolicy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::policy(Order::class, OrderPolicy::class);

        RateLimiter::for('auth', function (Request $request): array {
            $email = strtolower(trim((string) $request->input('email', '')));
            $ip = (string) ($request->ip() ?? 'unknown');

            return [
                Limit::perMinute(8)->by($email.'|'.$ip),
                Limit::perMinute(30)->by($ip),
            ];
        });

        RateLimiter::for('commerce', function (Request $request): Limit {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.($request->ip() ?? 'unknown');

            return Limit::perMinute(30)->by($key);
        });

        RateLimiter::for('admin', function (Request $request): Limit {
            $key = $request->user()?->id ? 'admin:'.$request->user()->id : 'ip:'.($request->ip() ?? 'unknown');

            return Limit::perMinute(90)->by($key);
        });
    }
}
