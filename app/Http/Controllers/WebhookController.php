<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\PaymentWebhookEvent;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Services\OrderFulfillmentService;
use App\Services\RazorpayService;
use App\Services\SubscriptionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function razorpay(
        Request $request,
        RazorpayService $razorpay,
        OrderFulfillmentService $fulfillment,
        SubscriptionService $subscriptions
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
            if ($order->order_type === 'subscription' && $order->subscription_plan_id) {
                if (in_array($eventType, ['payment.captured', 'order.paid'], true) && ! $order->isPaid()) {
                    $order->update([
                        'status' => 'paid',
                        'razorpay_payment_id' => $razorpayPaymentId ?? $order->razorpay_payment_id,
                        'paid_at' => now(),
                    ]);
                    $plan = SubscriptionPlan::find($order->subscription_plan_id);
                    if ($plan && $order->user) {
                        $subscriptions->activatePlanForUser($order->user, $plan, [
                            'razorpay_order_id' => $order->razorpay_order_id,
                            'razorpay_payment_id' => $razorpayPaymentId,
                            'amount_paid_paise' => $order->total_paise,
                            'metadata' => ['order_number' => $order->order_number, 'via' => 'webhook'],
                        ]);
                    }
                } elseif ($eventType === 'payment.failed') {
                    $order->update([
                        'status' => 'failed',
                        'failure_reason' => $paymentEntity['error_description'] ?? 'Payment failed via Razorpay webhook.',
                    ]);
                } elseif (in_array($eventType, ['refund.processed', 'payment.refunded'], true)) {
                    $order->update(['status' => 'refunded', 'refunded_at' => now()]);
                    if ($order->razorpay_order_id) {
                        Subscription::query()
                            ->where('razorpay_order_id', $order->razorpay_order_id)
                            ->update(['status' => 'expired', 'ends_at' => now()]);
                    }
                }
            } else {
                if (in_array($eventType, ['payment.captured', 'order.paid'], true)) {
                    $fulfillment->markOrderAsPaid($order, $razorpayPaymentId, null, 'razorpay');
                } elseif ($eventType === 'payment.failed') {
                    $reason = $paymentEntity['error_description'] ?? 'Payment failed via Razorpay webhook.';
                    $fulfillment->markOrderAsFailed($order, $reason);
                } elseif (in_array($eventType, ['refund.processed', 'payment.refunded'], true)) {
                    $fulfillment->markOrderAsRefunded($order);
                }
            }
        }

        $webhookEvent->update(['processed_at' => now()]);

        return response()->json(['status' => 'ok']);
    }
}
