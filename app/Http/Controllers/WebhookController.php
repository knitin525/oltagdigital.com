<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\PaymentWebhookEvent;
use App\Services\OrderFulfillmentService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function razorpay(
        Request $request,
        RazorpayService $razorpay,
        OrderFulfillmentService $fulfillment
    ): JsonResponse {
        $rawPayload = $request->getContent();
        $signature = $request->header('X-Razorpay-Signature');

        if (! $razorpay->verifyWebhookSignature($rawPayload, $signature)) {
            return response()->json(['message' => 'Invalid webhook signature.'], 400);
        }

        $payload = json_decode($rawPayload, true);
        if (! is_array($payload)) {
            return response()->json(['message' => 'Invalid JSON payload.'], 400);
        }

        $eventType = (string) ($payload['event'] ?? 'unknown');
        $eventId = $request->header('X-Razorpay-Event-Id') ?: hash('sha256', $rawPayload);

        $existing = PaymentWebhookEvent::query()->where('event_id', $eventId)->first();
        if ($existing && $existing->processed_at !== null) {
            return response()->json(['status' => 'already_processed']);
        }

        $paymentEntity = $payload['payload']['payment']['entity'] ?? [];
        $orderEntity = $payload['payload']['order']['entity'] ?? [];
        $refundEntity = $payload['payload']['refund']['entity'] ?? [];

        $razorpayOrderId = $paymentEntity['order_id'] ?? $orderEntity['id'] ?? null;
        $razorpayPaymentId = $paymentEntity['id'] ?? $refundEntity['payment_id'] ?? null;

        $webhookEvent = $existing ?: PaymentWebhookEvent::create([
            'provider' => 'razorpay',
            'event_id' => $eventId,
            'event_type' => $eventType,
            'razorpay_order_id' => $razorpayOrderId,
            'razorpay_payment_id' => $razorpayPaymentId,
            'payload' => $payload,
        ]);

        $order = null;
        if ($razorpayOrderId) {
            $order = Order::query()->where('razorpay_order_id', $razorpayOrderId)->first();
        }
        if (! $order && $razorpayPaymentId) {
            $order = Order::query()->where('razorpay_payment_id', $razorpayPaymentId)->first();
        }

        if ($order) {
            if (in_array($eventType, ['payment.captured', 'order.paid'], true)) {
                $fulfillment->markOrderAsPaid($order, $razorpayPaymentId, null, 'razorpay');
            } elseif ($eventType === 'payment.failed') {
                $reason = $paymentEntity['error_description'] ?? 'Payment failed via Razorpay webhook.';
                $fulfillment->markOrderAsFailed($order, $reason);
            } elseif (in_array($eventType, ['refund.processed', 'payment.refunded'], true)) {
                $fulfillment->markOrderAsRefunded($order);
            }
        }

        $webhookEvent->update(['processed_at' => now()]);

        return response()->json(['status' => 'ok']);
    }
}
