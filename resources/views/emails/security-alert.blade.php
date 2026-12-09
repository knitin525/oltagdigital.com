<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>Security Alert — Oltag Digital</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f4f4f5; color: #18181b; padding: 28px;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #fecdd3; border-radius: 12px; padding: 28px;">
        <h1 style="margin: 0 0 8px; font-size: 20px; color: #be123c;">Oltag Digital Security Alert</h1>
        <p style="margin: 0 0 18px; color: #52525b; font-size: 13px;">
            A high-priority security event was recorded on {{ config('app.url') }}.
        </p>

        <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 14px; font-size: 13px; margin-bottom: 18px;">
            <div style="margin-bottom: 5px;"><strong>Event:</strong> {{ $event->event_type }}</div>
            <div style="margin-bottom: 5px;"><strong>Severity:</strong> {{ strtoupper($event->severity) }}</div>
            <div style="margin-bottom: 5px;"><strong>IP Address:</strong> {{ $event->ip_address ?? 'unknown' }}</div>
            <div style="margin-bottom: 5px;"><strong>Path:</strong> {{ $event->path ?? '—' }}</div>
            @if ($event->user)
                <div style="margin-bottom: 5px;"><strong>Account:</strong> {{ $event->user->name }} ({{ $event->user->email }})</div>
            @endif
            <div><strong>Timestamp:</strong> {{ $event->created_at?->toIso8601String() }}</div>
        </div>

        @if (!empty($event->details))
            <pre style="background-color: #f8f9fb; border: 1px solid #e4e4e7; border-radius: 8px; padding: 12px; font-size: 12px; overflow-x: auto;">{{ json_encode($event->details, JSON_PRETTY_PRINT) }}</pre>
        @endif

        <a href="{{ $securityUrl }}" style="display: inline-block; margin-top: 16px; background-color: #18181b; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 600;">
            Open Security Console
        </a>
    </div>
</body>
</html>
