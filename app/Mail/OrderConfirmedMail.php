<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\InvoicePdfService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderConfirmedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Your Oltag Digital order {$this->order->order_number} & Invoice PDF",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.order-confirmed',
            with: [
                'order' => $this->order->loadMissing('items'),
                'downloadsUrl' => url('/my-downloads'),
                'invoiceUrl' => url('/orders/'.$this->order->order_number.'/invoice.pdf'),
                'supportEmail' => config('mail.admin_address', 'olltagdigital@gmail.com'),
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
