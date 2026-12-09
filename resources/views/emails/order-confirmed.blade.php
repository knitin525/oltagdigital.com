<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>Order Confirmation — Oltag Digital</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #09090b; color: #f4f4f5; padding: 32px;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 32px;">
        <h1 style="margin: 0 0 8px; font-size: 22px; color: #ffffff;">Thank you for your purchase!</h1>
        <p style="margin: 0 0 24px; color: #a1a1aa; font-size: 14px;">
            Hi {{ $order->customer_name }}, your payment has been confirmed and your digital files are ready. Your PDF invoice is attached to this email.
        </p>

        <div style="background-color: #09090b; border: 1px solid #27272a; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
            <div style="font-size: 13px; color: #a1a1aa; margin-bottom: 6px;">Order Number: <strong style="color: #fff;">{{ $order->order_number }}</strong></div>
            <div style="font-size: 13px; color: #a1a1aa; margin-bottom: 6px;">Total Paid: <strong style="color: #fff;">&#8377;{{ number_format($order->total_paise / 100, 2) }}</strong></div>
            @if ($order->razorpay_payment_id)
                <div style="font-size: 13px; color: #a1a1aa;">Payment ID: <strong style="color: #fff;">{{ $order->razorpay_payment_id }}</strong></div>
            @endif
        </div>

        <h2 style="font-size: 15px; margin: 0 0 12px; color: #ffffff;">Items Purchased</h2>
        <ul style="padding-left: 18px; margin: 0 0 24px; color: #d4d4d8; font-size: 14px;">
            @foreach ($order->items as $item)
                <li style="margin-bottom: 6px;">
                    {{ $item->title_snapshot }} — &#8377;{{ number_format($item->unit_price_paise / 100, 2) }} ({{ ucfirst($item->license_type_snapshot) }} Licence)
                </li>
            @endforeach
        </ul>

        <a href="{{ $downloadsUrl }}" style="display: inline-block; background-color: #28A745; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px; margin-right: 10px;">
            Go to My Downloads
        </a>

        <p style="margin: 24px 0 0; font-size: 12px; color: #71717a;">
            Need help? Contact us at {{ $supportEmail }}
        </p>
    </div>
</body>
</html>
