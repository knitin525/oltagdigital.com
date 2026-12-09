<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>New Support Query — Oltag Digital</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f4f4f5; color: #18181b; padding: 28px;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; padding: 28px;">
        <h1 style="margin: 0 0 8px; font-size: 20px; color: #18181b;">New Customer Query Received</h1>
        <p style="margin: 0 0 18px; color: #52525b; font-size: 13px;">
            Reply directly to this email to respond to the customer.
        </p>

        <div style="background-color: #f8f9fb; border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin-bottom: 18px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><strong>Name:</strong> {{ $queryRecord->name }}</div>
            <div style="margin-bottom: 6px;"><strong>Email:</strong> {{ $queryRecord->email }}</div>
            @if ($queryRecord->phone)
                <div style="margin-bottom: 6px;"><strong>Phone / WhatsApp:</strong> {{ $queryRecord->phone }}</div>
            @endif
            @if ($queryRecord->order_number)
                <div style="margin-bottom: 6px;"><strong>Order Number:</strong> {{ $queryRecord->order_number }}</div>
            @endif
            <div><strong>Subject:</strong> {{ $queryRecord->subject }}</div>
        </div>

        <div style="font-size: 14px; color: #18181b; white-space: pre-line; background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px; padding: 14px;">
            {{ $queryRecord->message }}
        </div>
    </div>
</body>
</html>
