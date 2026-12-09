<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>New Order Notification — Oltag Digital</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f4f4f5; color: #18181b; padding: 28px;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; padding: 28px;">
        <h1 style="margin: 0 0 8px; font-size: 20px; color: #18181b;">New Paid Order Received</h1>
        <p style="margin: 0 0 20px; color: #52525b; font-size: 14px;">
            An order has been paid on Oltag Digital. The generated PDF invoice is attached.
        </p>

        <div style="background-color: #f8f9fb; border: 1px solid #e4e4e7; border-radius: 8px; padding: 16px; margin-bottom: 20px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><strong>Order Number:</strong> {{ $order->order_number }}</div>
            <div style="margin-bottom: 6px;"><strong>Customer:</strong> {{ $order->customer_name }} ({{ $order->customer_email }})</div>
            @if ($order->customer_phone)
                <div style="margin-bottom: 6px;"><strong>Phone:</strong> {{ $order->customer_phone }}</div>
            @endif
            <div style="margin-bottom: 6px;"><strong>Payment Method:</strong> {{ ucfirst($order->payment_provider) }}</div>
            @if ($order->razorpay_payment_id)
                <div style="margin-bottom: 6px;"><strong>Razorpay Payment ID:</strong> {{ $order->razorpay_payment_id }}</div>
            @endif
            <div><strong>Total Paid:</strong> &#8377;{{ number_format($order->total_paise / 100, 2) }}</div>
        </div>

        <h2 style="font-size: 15px; margin: 0 0 10px;">Items Purchased</h2>
        <ul style="padding-left: 18px; margin: 0 0 24px; font-size: 13px; color: #3f3f46;">
            @foreach ($order->items as $item)
                <li style="margin-bottom: 6px;">
                    {{ $item->title_snapshot }} — &#8377;{{ number_format($item->unit_price_paise / 100, 2) }} ({{ ucfirst($item->license_type_snapshot) }})
                </li>
            @endforeach
        </ul>

        <a href="{{ $adminOrdersUrl }}" style="display: inline-block; background-color: #28A745; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 13px;">
            View Orders in Admin
        </a>
    </div>
</body>
</html>
