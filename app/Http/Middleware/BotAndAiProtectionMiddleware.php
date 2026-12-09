<?php

namespace App\Http\Middleware;

use App\Services\SecurityAuditService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

class BotAndAiProtectionMiddleware
{
    private const BLOCKED_PROBE_PATTERNS = [
        '~(\.\./|\.\.\\\\|%2e%2e|%00)~i',
        '~^/?(\.env|\.git|\.svn|\.hg|\.htaccess|\.htpasswd|composer\.(json|lock)|package(-lock)?\.json|phpunit\.xml|artisan|wp-login\.php|wp-admin|xmlrpc\.php|phpmyadmin|pma|adminer|phpinfo|server-status|cgi-bin)(/|$)~i',
        '~\.(sql|bak|old|orig|swp|sqlite|sqlite3|log|ini|yml|yaml)$~i',
    ];

    private const QUERY_INJECTION_PATTERNS = [
        '~(\bunion\b.*\bselect\b|\bselect\b.*\bfrom\b|\binformation_schema\b|\bsleep\s*\(|\bbenchmark\s*\()~i',
        '~(<\s*script\b|javascript\s*:|onerror\s*=|onload\s*=)~i',
    ];

    private const AUTOMATED_AGENT_SIGNATURES = [
        'gptbot',
        'chatgpt-user',
        'oai-searchbot',
        'claudebot',
        'claude-web',
        'anthropic-ai',
        'ccbot',
        'bytespider',
        'perplexitybot',
        'cohere-ai',
        'python-requests',
        'python-urllib',
        'aiohttp',
        'httpx',
        'scrapy',
        'curl/',
        'wget/',
        'libwww-perl',
        'nikto',
        'sqlmap',
        'nuclei',
        'nmap',
        'masscan',
        'gobuster',
        'dirbuster',
        'ffuf',
        'headlesschrome',
        'playwright',
        'puppeteer',
    ];

    public function __construct(private SecurityAuditService $audit) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('webhooks/razorpay')) {
            return $next($request);
        }

        $rawUri = (string) $request->getRequestUri();
        $path = '/'.ltrim($request->path(), '/');

        foreach (self::BLOCKED_PROBE_PATTERNS as $pattern) {
            if (preg_match($pattern, $rawUri) || preg_match($pattern, $path)) {
                $this->audit->record('bot_probe_blocked', 'warning', $request, null, [
                    'uri' => substr($rawUri, 0, 200),
                ]);

                abort(403, 'Forbidden.');
            }
        }

        $queryString = (string) ($request->getQueryString() ?? '');
        if ($queryString !== '') {
            $decodedQuery = urldecode($queryString);
            foreach (self::QUERY_INJECTION_PATTERNS as $pattern) {
                if (preg_match($pattern, $decodedQuery)) {
                    $this->audit->record('suspicious_query_blocked', 'warning', $request, null, [
                        'query' => substr($decodedQuery, 0, 200),
                    ]);

                    abort(403, 'Malicious request pattern rejected.');
                }
            }
        }

        if ($this->isSensitiveEndpoint($request) && $this->isAutomatedAgent($request)) {
            $this->audit->record('automated_agent_blocked', 'warning', $request, null, [
                'ua' => substr((string) $request->userAgent(), 0, 180),
            ]);

            if ($request->expectsJson()) {
                return response()->json(['message' => 'Automated access to protected resources is blocked.'], 403);
            }

            abort(403, 'Automated access to protected resources is not permitted.');
        }

        $ip = (string) ($request->ip() ?? 'unknown');
        $adaptiveKey = 'adaptive_req:'.sha1($ip);
        if (RateLimiter::tooManyAttempts($adaptiveKey, 180)) {
            $this->audit->record('adaptive_rate_limit_triggered', 'warning', $request, null, [
                'ip' => $ip,
            ]);

            return response()->json([
                'message' => 'Too many requests detected. Please wait a moment and try again.',
            ], 429);
        }
        RateLimiter::hit($adaptiveKey, 60);

        return $next($request);
    }

    private function isSensitiveEndpoint(Request $request): bool
    {
        return $request->is(
            'admin',
            'admin/*',
            'checkout',
            'checkout/*',
            'cart/*',
            'dashboard',
            'user',
            'user/*',
            'my-downloads',
            'orders/*',
            'downloads/*',
            'two-factor-challenge',
            'impersonation/*'
        );
    }

    private function isAutomatedAgent(Request $request): bool
    {
        $ua = strtolower(trim((string) $request->userAgent()));
        if ($ua === '') {
            return true;
        }

        foreach (self::AUTOMATED_AGENT_SIGNATURES as $sig) {
            if (str_contains($ua, $sig)) {
                return true;
            }
        }

        return false;
    }
}
