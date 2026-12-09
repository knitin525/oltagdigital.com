<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeadersMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        if (function_exists('header_remove')) {
            @header_remove('X-Powered-By');
        }

        /** @var Response $response */
        $response = $next($request);

        $isLocal = app()->environment('local');

        $scriptSrc = $isLocal
            ? "'self' 'unsafe-inline' 'wasm-unsafe-eval' http://127.0.0.1:5173 http://localhost:5173 https://checkout.razorpay.com https://challenges.cloudflare.com"
            : "'self' 'wasm-unsafe-eval' https://checkout.razorpay.com https://challenges.cloudflare.com";

        $connectSrc = $isLocal
            ? "'self' ws://127.0.0.1:5173 ws://localhost:5173 http://127.0.0.1:5173 http://localhost:5173 https://api.razorpay.com https://lumberjack.razorpay.com https://challenges.cloudflare.com"
            : "'self' https://api.razorpay.com https://lumberjack.razorpay.com https://challenges.cloudflare.com";

        $cspDirectives = [
            "default-src 'self'",
            "base-uri 'self'",
            "object-src 'none'",
            "frame-ancestors 'self'",
            "form-action 'self' https://accounts.google.com https://api.razorpay.com",
            "script-src {$scriptSrc}",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com data:",
            "img-src 'self' data: blob: https:",
            "media-src 'self' blob: https:",
            "connect-src {$connectSrc}",
            "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://challenges.cloudflare.com",
            "worker-src 'self' blob:",
        ];

        if (! $isLocal) {
            $cspDirectives[] = 'upgrade-insecure-requests';
        }

        $response->headers->set('Content-Security-Policy', implode('; ', $cspDirectives));
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'SAMEORIGIN');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set(
            'Permissions-Policy',
            'camera=(), microphone=(), geolocation=(), usb=(), payment=(self "https://checkout.razorpay.com")'
        );
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
        $response->headers->set('Cross-Origin-Resource-Policy', 'same-site');
        $response->headers->remove('X-Powered-By');

        if ($request->isSecure() || app()->environment('production')) {
            $response->headers->set(
                'Strict-Transport-Security',
                'max-age=31536000; includeSubDomains'
            );
        }

        if ($this->isPrivateOrAuthRoute($request)) {
            $response->headers->set('X-Robots-Tag', 'noindex, nofollow, noarchive');
            $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        }

        return $response;
    }

    private function isPrivateOrAuthRoute(Request $request): bool
    {
        return $request->is(
            'admin',
            'admin/*',
            'dashboard',
            'user',
            'user/*',
            'my-downloads',
            'orders/*',
            'downloads/*',
            'checkout',
            'checkout/*',
            'login',
            'register',
            'two-factor-challenge',
            'impersonation/*'
        );
    }
}
