<?php

namespace App\Mail;

use App\Models\SecurityEvent;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SecurityAlertMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public SecurityEvent $event) {}

    public function envelope(): Envelope
    {
        $severity = strtoupper($this->event->severity);

        return new Envelope(
            subject: "[Oltag Security {$severity}] {$this->event->event_type}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.security-alert',
            with: [
                'event' => $this->event->loadMissing('user:id,name,email,role'),
                'securityUrl' => url('/admin/security'),
            ],
        );
    }
}
