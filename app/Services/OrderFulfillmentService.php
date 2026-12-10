<?php

namespace App\Services;

use App\Mail\AdminOrderNotificationMail;
use App\Mail\OrderConfirmedMail;
use App\Models\Bundle;
use App\Models\CartItem;
use App\Models\Coupon;
use App\Models\Entitlement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use InvalidArgumentException;

class OrderFulfillmentService
{
    /**
     * Build server-verified line items from a list of ['item_type' => 'product'|'bundle', 'item_id' => int].
     */
    public function resolveLineItems(array $requestedItems): array
    {
        $lineItems = [];
        $subtotalPaise = 0;

        foreach ($requestedItems as $entry) {
            $type = $entry['item_type'] ?? '';
            $id = (int) ($entry['item_id'] ?? 0);

            if ($type === 'product') {
                $product = Product::query()->published()->find($id);
                if (! $product) {
                    throw new InvalidArgumentException('One of the selected products is no longer available.');
                }

                $unitPrice = $product->effectivePricePaise();
                $subtotalPaise += $unitPrice;
                $lineItems[] = [
                    'item_type' => 'product',
                    'item_id' => $product->id,
                    'title_snapshot' => $product->title,
                    'unit_price_paise' => $unitPrice,
                    'license_type_snapshot' => $product->license_type,
                    'bundle_product_ids' => null,
                ];
            } elseif ($type === 'bundle') {
                $bundle = Bundle::query()->published()->with('products')->find($id);
                if (! $bundle || $bundle->products->isEmpty()) {
                    throw new InvalidArgumentException('One of the selected bundles is no longer available.');
                }

                $unitPrice = $bundle->effectivePricePaise();
                $subtotalPaise += $unitPrice;
                $lineItems[] = [
                    'item_type' => 'bundle',
                    'item_id' => $bundle->id,
                    'title_snapshot' => $bundle->title,
                    'unit_price_paise' => $unitPrice,
                    'license_type_snapshot' => $bundle->license_type,
                    'bundle_product_ids' => $bundle->products->pluck('id')->values()->all(),
                ];
            }
        }

        if (empty($lineItems)) {
            throw new InvalidArgumentException('Your checkout has no purchasable items.');
        }

        return [$lineItems, $subtotalPaise];
    }

    public function createOrder(
        User $user,
        array $requestedItems,
        ?string $couponCode,
        string $customerName,
        string $customerEmail,
        ?string $customerPhone = null,
        string $paymentProvider = 'razorpay'
    ): Order {
        [$lineItems, $subtotalPaise] = $this->resolveLineItems($requestedItems);

        $coupon = null;
        $discountPaise = 0;

        if ($couponCode !== null && trim($couponCode) !== '') {
            $normalized = strtoupper(trim($couponCode));
            $coupon = Coupon::query()->where('code', $normalized)->first();
            if (! $coupon) {
                throw new InvalidArgumentException('Invalid coupon code.');
            }
            [$valid, $message] = $coupon->isValidForSubtotal($subtotalPaise);
            if (! $valid) {
                throw new InvalidArgumentException($message ?? 'Coupon is not valid.');
            }
            $discountPaise = $coupon->calculateDiscountPaise($subtotalPaise);
        }

        $totalPaise = max(0, $subtotalPaise - $discountPaise);
        if ($totalPaise === 0) {
            $paymentProvider = 'free';
        }

        return DB::transaction(function () use (
            $user,
            $lineItems,
            $subtotalPaise,
            $discountPaise,
            $totalPaise,
            $coupon,
            $customerName,
            $customerEmail,
            $customerPhone,
            $paymentProvider
        ) {
            $order = Order::create([
                'order_number' => 'OLT-'.now()->format('Ymd').'-'.Str::upper(Str::random(6)),
                'user_id' => $user->id,
                'customer_name' => $customerName,
                'customer_email' => $customerEmail,
                'customer_phone' => $customerPhone,
                'subtotal_paise' => $subtotalPaise,
                'discount_paise' => $discountPaise,
                'total_paise' => $totalPaise,
                'currency' => 'INR',
                'coupon_id' => $coupon?->id,
                'coupon_code' => $coupon?->code,
                'status' => 'pending',
                'payment_provider' => $paymentProvider,
            ]);

            foreach ($lineItems as $item) {
                OrderItem::create(array_merge($item, ['order_id' => $order->id]));
            }

            return $order->load('items');
        });
    }

    /**
     * Idempotently mark an order as paid and grant entitlements.
     */
    public function markOrderAsPaid(
        Order $order,
        ?string $razorpayPaymentId = null,
        ?string $razorpaySignature = null,
        ?string $providerOverride = null
    ): Order {
        $wasNewlyPaid = false;

        $updatedOrder = DB::transaction(function () use (
            $order,
            $razorpayPaymentId,
            $razorpaySignature,
            $providerOverride,
            &$wasNewlyPaid
        ) {
            /** @var Order $locked */
            $locked = Order::query()->whereKey($order->id)->with('items')->lockForUpdate()->firstOrFail();

            if ($locked->status === 'paid') {
                return $locked;
            }

            if ($locked->status === 'refunded') {
                return $locked;
            }

            $locked->status = 'paid';
            $locked->paid_at = now();
            if ($razorpayPaymentId) {
                $locked->razorpay_payment_id = $razorpayPaymentId;
            }
            if ($razorpaySignature) {
                $locked->razorpay_signature = $razorpaySignature;
            }
            if ($providerOverride) {
                $locked->payment_provider = $providerOverride;
            }
            $locked->failure_reason = null;
            $locked->save();

            foreach ($locked->items as $item) {
                if ($item->item_type === 'product') {
                    Entitlement::firstOrCreate(
                        [
                            'user_id' => $locked->user_id,
                            'order_id' => $locked->id,
                            'product_id' => $item->item_id,
                        ],
                        [
                            'granted_at' => now(),
                        ]
                    );

                    Product::withTrashed()->whereKey($item->item_id)->increment('sales_count');
                } elseif ($item->item_type === 'bundle') {
                    $productIds = $item->bundle_product_ids ?? [];
                    foreach ($productIds as $productId) {
                        Entitlement::firstOrCreate(
                            [
                                'user_id' => $locked->user_id,
                                'order_id' => $locked->id,
                                'product_id' => (int) $productId,
                            ],
                            [
                                'source_bundle_id' => $item->item_id,
                                'granted_at' => now(),
                            ]
                        );
                    }

                    Bundle::withTrashed()->whereKey($item->item_id)->increment('sales_count');
                }
            }

            if ($locked->coupon_id) {
                Coupon::whereKey($locked->coupon_id)->increment('used_count');
            }

            // Clear user's cart items for items that were just purchased
            foreach ($locked->items as $item) {
                CartItem::query()
                    ->where('user_id', $locked->user_id)
                    ->where('item_type', $item->item_type)
                    ->where('item_id', $item->item_id)
                    ->delete();
            }

            $wasNewlyPaid = true;

            return $locked;
        });

        if ($wasNewlyPaid) {
            if (app()->runningUnitTests()) {
                $this->sendPaidNotifications($updatedOrder);
            } else {
                dispatch(function () use ($updatedOrder): void {
                    $this->sendPaidNotifications($updatedOrder);
                })->afterResponse();
            }
        }

        return $updatedOrder;
    }

    private function sendPaidNotifications(Order $updatedOrder): void
    {
        try {
            Mail::to($updatedOrder->customer_email)->send(new OrderConfirmedMail($updatedOrder));
        } catch (\Throwable $e) {
            Log::warning('Failed sending order confirmation email', [
                'order_id' => $updatedOrder->id,
                'error' => $e->getMessage(),
            ]);
        }

        $adminEmail = trim((string) config('mail.admin_address', ''));
        if ($adminEmail !== '') {
            try {
                Mail::to($adminEmail)->send(new AdminOrderNotificationMail($updatedOrder));
            } catch (\Throwable $e) {
                Log::warning('Failed sending admin order notification email', [
                    'order_id' => $updatedOrder->id,
                    'admin_email' => $adminEmail,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }

    public function markOrderAsFailed(Order $order, ?string $reason = null): Order
    {
        return DB::transaction(function () use ($order, $reason) {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'paid' || $locked->status === 'refunded') {
                return $locked;
            }

            $locked->status = 'failed';
            $locked->failure_reason = $reason ?? 'Payment was not completed.';
            $locked->save();

            return $locked;
        });
    }

    public function markOrderAsRefunded(Order $order): Order
    {
        return DB::transaction(function () use ($order) {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === 'refunded') {
                return $locked;
            }

            $locked->status = 'refunded';
            $locked->refunded_at = now();
            $locked->save();

            Entitlement::query()
                ->where('order_id', $locked->id)
                ->whereNull('revoked_at')
                ->update(['revoked_at' => now()]);

            return $locked;
        });
    }
}
