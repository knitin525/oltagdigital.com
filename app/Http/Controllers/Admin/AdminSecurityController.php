<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SecurityEvent;
use App\Services\GoogleDriveService;
use App\Services\RazorpayService;
use App\Services\TurnstileService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSecurityController extends Controller
{
    public function index(
        Request $request,
        GoogleDriveService $drive,
        RazorpayService $razorpay,
        TurnstileService $turnstile
    ): Response {
        $severity = trim((string) $request->query('severity', ''));

        $query = SecurityEvent::query()->with('user:id,name,email');
        if ($severity !== '') {
            $query->where('severity', $severity);
        }

        $events = $query->latest('created_at')->take(50)->get()->map(fn (SecurityEvent $e): array => [
            'id' => $e->id,
            'event_type' => $e->event_type,
            'severity' => $e->severity,
            'ip_address' => $e->ip_address,
            'path' => $e->path,
            'user_email' => $e->user?->email,
            'details' => $e->details,
            'created_at' => $e->created_at?->toIso8601String(),
        ]);

        return Inertia::render('Admin/Security/Index', [
            'events' => $events,
            'severityFilter' => $severity,
            'posture' => [
                'admin_2fa_enabled' => $request->user()?->hasTwoFactorEnabled() ?? false,
                'app_debug' => (bool) config('app.debug', false),
                'session_http_only' => (bool) config('session.http_only', true),
                'turnstile_enabled' => $turnstile->isEnabled(),
                'razorpay_live' => $razorpay->isLiveConfigured(),
                'razorpay_webhook_configured' => ! empty(config('services.razorpay.webhook_secret')),
                'google_drive_connected' => $drive->isConnected(),
                'google_drive_upload_scope' => $drive->hasUploadScope(),
                'blocked_probes_24h' => SecurityEvent::query()
                    ->whereIn('event_type', ['bot_probe_blocked', 'suspicious_query_blocked', 'automated_agent_blocked'])
                    ->where('created_at', '>=', now()->subDay())
                    ->count(),
                'failed_logins_24h' => SecurityEvent::query()
                    ->whereIn('event_type', ['admin_login_failed', 'login_failed', '2fa_failed'])
                    ->where('created_at', '>=', now()->subDay())
                    ->count(),
            ],
        ]);
    }
}
