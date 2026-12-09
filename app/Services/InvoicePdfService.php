<?php

namespace App\Services;

use App\Models\Order;
use Barryvdh\DomPDF\Facade\Pdf;

class InvoicePdfService
{
    public function filename(Order $order): string
    {
        return "Invoice-{$order->order_number}.pdf";
    }

    public function generate(Order $order): string
    {
        $order->loadMissing('items');

        return Pdf::loadView('pdf.invoice', [
            'order' => $order,
            'supportEmail' => config('mail.admin_address', 'olltagdigital@gmail.com'),
            'siteUrl' => config('app.url', 'https://oltagdigital.com'),
        ])
            ->setPaper('a4')
            ->output();
    }
}
