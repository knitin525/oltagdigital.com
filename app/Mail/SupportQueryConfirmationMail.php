<?php

namespace App\Mail;

use App\Models\SupportQuery;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SupportQueryConfirmationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public SupportQuery $supportQuery) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "We received your query: {$this->supportQuery->subject} — Oltag Digital",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.support-query-confirmation',
            with: [
                'queryRecord' => $this->supportQuery,
                'supportEmail' => config('mail.admin_address', 'olltagdigital@gmail.com'),
            ],
        );
    }
}
