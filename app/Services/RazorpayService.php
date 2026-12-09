<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class RazorpayService
{
    public function isLiveConfigured(): bool
    {
        return ! empty(config('services.razorpay.key'))
            && ! empty(config('services.razorpay.secret'));
    }

    public function isSimulatorEnabled(): bool
    {
        return ! $this->isLiveConfigured()
            && (bool) config('services.razorpay.simulator_enabled', true);
    }

    public function publicKey(): string
    {
        return (string) config('services.razorpay.key', '');
    }

    /**
     * Create an order on Razorpay (or a clearly marked local simulator order when keys are missing).
     */
    public function createGatewayOrder(Order $order): array
    {
        if (! $this->isLiveConfigured()) {
            if (! $this->isSimulatorEnabled()) {
                throw new RuntimeException('Razorpay credentials are not configured.');
            }

            return [
                'provider' => 'simulator',
                'razorpay_order_id' => 'sim_order_'.Str::upper(Str::random(14)),
                'amount_paise' => $order->total_paise,
                'currency' => 'INR',
            ];
        }

        $response = Http::withBasicAuth(
            config('services.razorpay.key'),
            config('services.razorpay.secret')
        )->post('https://api.razorpay.com/v1/orders', [
            'amount' => $order->total_paise,
            'currency' => 'INR',
            'receipt' => $order->order_number,
            'notes' => [
                'order_number' => $order->order_number,
                'customer_email' => $order->customer_email,
            ],
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to initialize Razorpay order: '.$response->body());
        }

        $data = $response->json();

        return [
            'provider' => 'razorpay',
            'razorpay_order_id' => $data['id'],
            'amount_paise' => $data['amount'],
            'currency' => $data['currency'] ?? 'INR',
        ];
    }

    public function verifyCheckoutSignature(string $razorpayOrderId, string $razorpayPaymentId, string $signature): bool
    {
        $secret = (string) config('services.razorpay.secret');
        if ($secret === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $razorpayOrderId.'|'.$razorpayPaymentId, $secret);

        return hash_equals($expected, $signature);
    }

    public function verifyWebhookSignature(string $rawPayload, ?string $signature): bool
    {
        $webhookSecret = (string) config('services.razorpay.webhook_secret');
        if ($webhookSecret === '' || empty($signature)) {
            return false;
        }

        $expected = hash_hmac('sha256', $rawPayload, $webhookSecret);

        return hash_equals($expected, $signature);
    }
}
