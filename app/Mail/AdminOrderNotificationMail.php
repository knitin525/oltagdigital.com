<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\InvoicePdfService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AdminOrderNotificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Order $order) {}

    public function envelope(): Envelope
    {
        $total = number_format($this->order->total_paise / 100, 2);

        return new Envelope(
            subject: "New Paid Order {$this->order->order_number} (INR {$total}) — Oltag Digital",
            replyTo: [
                new Address($this->order->customer_email, $this->order->customer_name),
            ],
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.admin-order-notification',
            with: [
                'order' => $this->order->loadMissing('items'),
                'adminOrdersUrl' => url('/admin/orders'),
            ],
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        $invoicePdf = app(InvoicePdfService::class);

        return [
            Attachment::fromData(
                fn (): string => $invoicePdf->generate($this->order),
                $invoicePdf->filename($this->order),
            )->withMime('application/pdf'),
        ];
    }
}
