<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <title>Invoice {{ $order->order_number }}</title>
    <style>
        * { box-sizing: border-box; }
        body {
            font-family: 'DejaVu Sans', sans-serif;
            font-size: 12px;
            color: #18181b;
            margin: 0;
            padding: 28px;
            line-height: 1.5;
        }
        .header-table, .meta-table, .items-table, .totals-table {
            width: 100%;
            border-collapse: collapse;
        }
        .header-table {
            border-bottom: 2px solid #18181b;
            padding-bottom: 16px;
            margin-bottom: 20px;
        }
        .brand-name {
            font-size: 22px;
            font-weight: bold;
            color: #18181b;
            margin: 0;
        }
        .brand-sub {
            font-size: 11px;
            color: #52525b;
            margin-top: 4px;
        }
        .invoice-title {
            font-size: 20px;
            font-weight: bold;
            text-align: right;
            color: #28A745;
            letter-spacing: 0.5px;
        }
        .invoice-num {
            font-size: 12px;
            font-weight: bold;
            text-align: right;
            color: #18181b;
            margin-top: 2px;
        }
        .invoice-date {
            font-size: 11px;
            text-align: right;
            color: #52525b;
            margin-top: 2px;
        }
        .badge {
            display: inline-block;
            padding: 3px 8px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            border-radius: 4px;
            background-color: #dcfce7;
            color: #166534;
            margin-top: 6px;
        }
        .meta-table {
            margin-bottom: 22px;
        }
        .meta-table td {
            vertical-align: top;
            width: 50%;
            padding: 10px 12px;
            background-color: #f8f9fb;
            border: 1px solid #e4e4e7;
        }
        .section-label {
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            color: #71717a;
            margin-bottom: 4px;
        }
        .items-table {
            margin-bottom: 20px;
        }
        .items-table th {
            background-color: #18181b;
            color: #ffffff;
            text-align: left;
            font-size: 11px;
            padding: 9px 10px;
            text-transform: uppercase;
        }
        .items-table th.right,
        .items-table td.right {
            text-align: right;
        }
        .items-table td {
            padding: 10px;
            border-bottom: 1px solid #e4e4e7;
            font-size: 12px;
        }
        .totals-wrap {
            width: 48%;
            margin-left: 52%;
            margin-bottom: 28px;
        }
        .totals-table td {
            padding: 6px 8px;
            font-size: 12px;
        }
        .totals-table tr.total-row td {
            border-top: 2px solid #18181b;
            font-size: 14px;
            font-weight: bold;
            padding-top: 10px;
            color: #18181b;
        }
        .discount-row td {
            color: #15803d;
        }
        .footer {
            border-top: 1px solid #e4e4e7;
            padding-top: 14px;
            font-size: 10px;
            color: #71717a;
            text-align: center;
        }
    </style>
</head>
<body>
    <table class="header-table">
        <tr>
            <td style="vertical-align: top;">
                <div class="brand-name">Oltag Digital</div>
                <div class="brand-sub">{{ $siteUrl }}</div>
                <div class="brand-sub">{{ $supportEmail }}</div>
            </td>
            <td style="vertical-align: top; text-align: right;">
                <div class="invoice-title">TAX / PAYMENT INVOICE</div>
                <div class="invoice-num">{{ $order->order_number }}</div>
                <div class="invoice-date">
                    Date: {{ ($order->paid_at ?? $order->created_at)?->timezone('Asia/Kolkata')->format('d M Y, h:i A') }} IST
                </div>
                <div class="badge">{{ strtoupper($order->status) }}</div>
            </td>
        </tr>
    </table>

    <table class="meta-table">
        <tr>
            <td>
                <div class="section-label">Billed To</div>
                <div style="font-weight: bold; font-size: 13px;">{{ $order->customer_name }}</div>
                <div>{{ $order->customer_email }}</div>
                @if ($order->customer_phone)
                    <div>{{ $order->customer_phone }}</div>
                @endif
            </td>
            <td>
                <div class="section-label">Payment Details</div>
                <div><strong>Status:</strong> {{ ucfirst($order->status) }}</div>
                <div><strong>Gateway:</strong> {{ ucfirst($order->payment_provider) }}</div>
                @if ($order->razorpay_payment_id)
                    <div><strong>Payment ID:</strong> {{ $order->razorpay_payment_id }}</div>
                @endif
                @if ($order->razorpay_order_id)
                    <div><strong>Gateway Order ID:</strong> {{ $order->razorpay_order_id }}</div>
                @endif
            </td>
        </tr>
    </table>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width: 7%;">#</th>
                <th style="width: 53%;">Digital Asset / Bundle</th>
                <th style="width: 20%;">Licence</th>
                <th class="right" style="width: 20%;">Amount (INR)</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($order->items as $index => $item)
                <tr>
                    <td>{{ $index + 1 }}</td>
                    <td><strong>{{ $item->title_snapshot }}</strong></td>
                    <td>{{ ucfirst($item->license_type_snapshot) }} Licence</td>
                    <td class="right">&#8377;{{ number_format($item->unit_price_paise / 100, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="totals-wrap">
        <table class="totals-table">
            <tr>
                <td>Subtotal</td>
                <td style="text-align: right;">&#8377;{{ number_format($order->subtotal_paise / 100, 2) }}</td>
            </tr>
            @if ($order->discount_paise > 0)
                <tr class="discount-row">
                    <td>Discount @if($order->coupon_code)({{ $order->coupon_code }})@endif</td>
                    <td style="text-align: right;">-&#8377;{{ number_format($order->discount_paise / 100, 2) }}</td>
                </tr>
            @endif
            <tr class="total-row">
                <td>Total Paid (INR)</td>
                <td style="text-align: right;">&#8377;{{ number_format($order->total_paise / 100, 2) }}</td>
            </tr>
        </table>
    </div>

    <div class="footer">
        Thank you for purchasing from Oltag Digital. Your digital downloads are available anytime in your My Downloads dashboard.<br />
        For billing or licence support, email {{ $supportEmail }}.
    </div>
</body>
</html>
