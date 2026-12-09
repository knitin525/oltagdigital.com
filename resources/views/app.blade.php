<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="csrf-token" content="{{ csrf_token() }}" />

        <title inertia>{{ config('app.name', 'Oltag Digital') }}</title>

        <link rel="icon" type="image/png" href="/favicon.png?v=2" />
        <link rel="shortcut icon" type="image/png" href="/favicon.png?v=2" />
        <link rel="apple-touch-icon" href="/favicon.png?v=2" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link
            href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap"
            rel="stylesheet"
        />

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        @inertiaHead
        @php
            $adSenseService = app(\App\Services\AdSenseService::class);
            $adSenseSettings = $adSenseService->getSettings();
        @endphp
        @if ($adSenseService->shouldLoadVerificationScript(request()))
            <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={{ e($adSenseSettings['publisher_id']) }}"
                 crossorigin="anonymous"></script>
        @endif
    </head>
    <body class="bg-white text-zinc-900 antialiased selection:bg-emerald-500/20 selection:text-emerald-900">
        @inertia
    </body>
</html>
