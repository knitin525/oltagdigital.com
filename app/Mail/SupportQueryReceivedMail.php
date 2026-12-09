<?php

namespace App\Mail;

use App\Models\SupportQuery;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SupportQueryReceivedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public SupportQuery $supportQuery) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[Oltag Support Query] {$this->supportQuery->subject}",
            replyTo: [
                new Address($this->supportQuery->email, $this->supportQuery->name),
            ],
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.support-query-received',
            with: [
                'queryRecord' => $this->supportQuery,
            ],
        );
    }
}
