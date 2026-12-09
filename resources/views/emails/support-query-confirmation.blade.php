<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>Support Query Received — Oltag Digital</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #09090b; color: #f4f4f5; padding: 32px;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 32px;">
        <h1 style="margin: 0 0 8px; font-size: 20px; color: #ffffff;">Thanks for reaching out, {{ $queryRecord->name }}!</h1>
        <p style="margin: 0 0 20px; color: #a1a1aa; font-size: 14px;">
            We received your query and our team at Oltag Digital will get back to you shortly.
        </p>

        <div style="background-color: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 16px; margin-bottom: 20px; font-size: 13px; color: #d4d4d8;">
            <div style="margin-bottom: 6px;"><strong>Subject:</strong> {{ $queryRecord->subject }}</div>
            @if ($queryRecord->order_number)
                <div style="margin-bottom: 6px;"><strong>Order Number:</strong> {{ $queryRecord->order_number }}</div>
            @endif
            <div style="white-space: pre-line; color: #a1a1aa; margin-top: 8px;">{{ $queryRecord->message }}</div>
        </div>

        <p style="margin: 0; font-size: 12px; color: #71717a;">
            Support Email: {{ $supportEmail }}
        </p>
    </div>
</body>
</html>
