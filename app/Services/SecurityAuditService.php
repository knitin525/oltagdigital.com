<?php

namespace App\Services;

use App\Mail\SecurityAlertMail;
use App\Models\SecurityEvent;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

class SecurityAuditService
{
    /**
     * @param  array<string, mixed>  $details
     */
    public function record(
        string $eventType,
        string $severity = 'info',
        ?Request $request = null,
        ?User $user = null,
        array $details = [],
        bool $sendEmailAlert = false
    ): ?SecurityEvent {
        try {
            if (! Schema::hasTable('security_events')) {
                return null;
            }

            $resolvedUser = $user ?? $request?->user();
            $event = SecurityEvent::create([
                'user_id' => $resolvedUser?->id,
                'event_type' => substr($eventType, 0, 80),
                'severity' => in_array($severity, ['info', 'warning', 'critical'], true) ? $severity : 'info',
                'ip_address' => $request?->ip(),
                'user_agent' => $request ? substr((string) $request->userAgent(), 0, 500) : null,
                'path' => $request ? substr('/'.ltrim($request->path(), '/'), 0, 255) : null,
                'details' => $details === [] ? null : $details,
                'created_at' => now(),
            ]);

            if ($sendEmailAlert) {
                $this->dispatchAlert($event);
            }

            return $event;
        } catch (\Throwable $e) {
            Log::warning('SecurityAuditService failed to persist event', [
                'event_type' => $eventType,
                'error' => $e->getMessage(),
            ]);

            return null;
        }
    }

    public function handleAdminLoginSuccess(Request $request, User $admin): void
    {
        $ip = (string) $request->ip();
        $knownIp = SecurityEvent::query()
            ->where('user_id', $admin->id)
            ->where('event_type', 'admin_login_success')
            ->where('ip_address', $ip)
            ->exists();

        $this->record('admin_login_success', 'info', $request, $admin, [
            'two_factor_enabled' => $admin->hasTwoFactorEnabled(),
            'new_ip' => ! $knownIp,
        ]);

        if (! $knownIp) {
            $this->record('suspicious_new_ip_admin_login', 'warning', $request, $admin, [
                'ip' => $ip,
                'email' => $admin->email,
            ], true);
        }
    }

    public function handleFailedLogin(Request $request, string $email, bool $adminPortal = false): void
    {
        $ip = (string) $request->ip();
        $eventType = $adminPortal ? 'admin_login_failed' : 'login_failed';

        $recentFailures = SecurityEvent::query()
            ->whereIn('event_type', ['admin_login_failed', 'login_failed', '2fa_failed'])
            ->where('ip_address', $ip)
            ->where('created_at', '>=', now()->subMinutes(15))
            ->count();

        $shouldAlert = $adminPortal || $recentFailures >= 4;
        $severity = $shouldAlert ? 'warning' : 'info';

        $this->record($eventType, $severity, $request, null, [
            'email' => $email,
            'recent_failures_15m' => $recentFailures + 1,
        ], $recentFailures >= 4);
    }

    private function dispatchAlert(SecurityEvent $event): void
    {
        $adminEmail = trim((string) config('mail.admin_address', ''));
        if ($adminEmail === '') {
            return;
        }

        try {
            Mail::to($adminEmail)->send(new SecurityAlertMail($event));
        } catch (\Throwable $e) {
            Log::warning('Failed sending security alert email', [
                'event_id' => $event->id,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
